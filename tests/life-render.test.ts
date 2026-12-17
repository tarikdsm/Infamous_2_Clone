import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  BackSide, FogExp2, InstancedMesh, PerspectiveCamera, Scene, Vector3,
  type Material, type Object3D, type WebGLRenderer,
} from 'three'
import { Film } from '../src/render/film.ts'
import { createCityLayout } from '../src/city/index.ts'
import { createLife } from '../src/life/index.ts'
import { distant } from '../src/life/distant.ts'
import { figure } from '../src/life/figure.ts'
import { hipHeight, leg } from '../src/life/gait.ts'
import { populate } from '../src/life/walks.ts'
import { CollisionWorld } from '../src/motion/index.ts'

const layout=createCityLayout()
const world=new CollisionWorld(layout)

test('pedestrian shadow warm-up borrows one batch only while issuing compilation',async()=>{
  const life=createLife(layout,world)
  const before=[...life.root.children]
  const near=before.find(m=>m instanceof InstancedMesh && m.castShadow) as InstancedMesh
  assert.ok(near.customDepthMaterial && !Array.isArray(near.material))
  const depth=near.customDepthMaterial
  let disposed=0,shared=0
  near.geometry.addEventListener('dispose',()=>shared++)
  depth.addEventListener('dispose',()=>shared++)
  const inspect=(extra:InstancedMesh)=>{
    assert.equal(life.root.children.length,before.length)
    assert.equal(extra.parent,null)
    assert.ok(extra instanceof InstancedMesh)
    assert.equal(extra.count,0)
    assert.equal(extra.visible,false)
    assert.equal(extra.geometry,near.geometry)
    assert.equal(extra.material,depth)
    assert.equal(depth.side,BackSide)
    assert.equal(depth.side,(near.material as Material).shadowSide)
    extra.addEventListener('dispose',()=>disposed++)
  }
  const restores=()=>{
    assert.equal(life.root.children.length,before.length)
    before.forEach((child,i)=>assert.equal(life.root.children[i],child))
    assert.equal(shared,0)
  }
  try {
    const result=life.prepareShadows(extra=>{inspect(extra);return Promise.resolve(42)})
    restores()
    assert.equal(await result,42)
    assert.throws(()=>life.prepareShadows(extra=>{inspect(extra);throw Error('prepare')}),/prepare/)
    restores()
    const rejected=life.prepareShadows(extra=>{inspect(extra);return Promise.reject(Error('late'))})
    restores()
    await assert.rejects(rejected,/late/)
    assert.equal(disposed,3)
  } finally {
    life.dispose()
  }
  assert.equal(shared,2)
})

test('only the detached caster uses the city lights without fog and the renderer is restored on failure',async()=>{
  const scene=new Scene(), camera=new PerspectiveCamera(), caster=new InstancedMesh(undefined,undefined,0)
  const fog=scene.fog=new FogExp2(0xffffff)
  const original={}
  let current:unknown=original,main=0,shadow=0,fail=false
  const film=new Film({
    getRenderTarget:()=>current,
    setRenderTarget:(target:unknown)=>{current=target},
    compileAsync:(mesh:Object3D, eye:PerspectiveCamera, lights?:Scene)=>{
      assert.equal(eye,camera)
      assert.notEqual(current,original)
      if(mesh===scene) {
        main++
        assert.equal(scene.fog,fog)
        assert.equal(lights,undefined)
      } else {
        shadow++
        assert.equal(mesh,caster)
        assert.equal(lights,scene)
        assert.equal(scene.fog,null)
        if(fail)throw Error('depth')
      }
      return Promise.resolve(mesh)
    },
  } as unknown as WebGLRenderer)
  try {
    const result=film.compile(scene,camera,caster)
    assert.equal(scene.fog,fog)
    assert.equal(current,original)
    await result
    fail=true
    assert.throws(()=>film.compile(scene,camera,caster),/depth/)
    assert.equal(scene.fog,fog)
    assert.equal(current,original)
    await film.compile(scene,camera)
    assert.equal(main,3)
    assert.equal(shadow,2)
  } finally {
    caster.dispose()
    film.dispose()
  }
})

test('all four adult figures keep visible faces, articulated limbs, sane normals and bounded geometry',()=>{
  for(let kind=0;kind<4;kind++) for(const close of [true,false]) {
    const g=close ? figure(kind) : distant(kind)
    assert.ok(g.index!.count/3 <= (close ? 5500 : 370))
    g.computeBoundingBox()
    assert.ok(g.boundingBox!.max.y>1.7 && g.boundingBox!.max.y<1.81)
    assert.ok(g.boundingBox!.min.y===0 && g.boundingBox!.max.x<.29)
    const channels=g.getAttribute('anatomy'),normals=g.getAttribute('normal')
    const limbs=new Set<number>(),details=new Set<number>()
    for(let i=0;i<channels.count;i++) {
      limbs.add(channels.getX(i))
      details.add(channels.getZ(i))
      assert.ok(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<.001)
    }
    assert.deepEqual(limbs,new Set([-4,-3,-2,0,1,2,3,4]))
    if(close) for(const id of [1,2,3,5,6]) assert.ok(details.has(id))
    g.dispose()
  }
})

test('the foot stays grounded in stance and both leg lengths blend smoothly from walking to running',()=>{
  const people=populate(layout,world)
  const angles=new Float32Array(4),contact=new Float32Array(4)
  for(const p of people.filter((_,i)=>i%7===0)) for(const sprint of [0,.25,.5,.75,1]) {
    p.sprint=sprint
    const duty=.522-.224*sprint
    for(const side of [-1,1]) {
      let prev=NaN
      for(let i=0;i<=120;i++) {
        const u=i/120
        p.phase=((u+(side<0?.5:0))%1)*Math.PI*2
        const hip=hipHeight(p)
        const z=leg(p,hip,side,angles,0,contact)
        const [thigh,shin,foot,stretch]=angles
        assert.ok(stretch>=1 && stretch<1.05)
        assert.ok(!Number.isFinite(prev) || Math.abs(thigh-prev)<.07)
        prev=thigh
        const ankleZ=-stretch*(.415*Math.sin(thigh)+.41*Math.sin(shin))
        const ankleY=hip-stretch*(.415*Math.cos(thigh)+.41*Math.cos(shin))
        const sole=ankleY-.09*Math.cos(foot)-Math.sin(foot)*(foot>0?.079:-.183)
        assert.ok(sole>=-1e-6)
        assert.ok(Math.abs(z-ankleZ)<1e-6)
        if(u<duty) {
          assert.ok(Math.abs(sole)<1e-6)
          assert.equal(contact[side<0?2:3],0)
          const travel=(u-duty*.5)*(1.38+1.11*sprint)*p.size.y
          assert.ok(Math.abs(z*p.size.z-travel)<1e-6)
        }
      }
    }
  }
})

test('blink and gaze are independent of the gait and all shared rendering resources are released',()=>{
  const life=createLife(layout,world)
  const at=new Vector3(-7,1,20)
  const player=new Vector3(-20,0,20)
  life.update(0,0,at,player,false,'ultra')
  const residents=(life.root.children as InstancedMesh[]).filter(m=>m.geometry.hasAttribute('anatomy'))
  const materials=new Set<Material>()
  let geometries=0,instances=0,released=0
  for(const mesh of residents) {
    assert.ok(!Array.isArray(mesh.material))
    materials.add(mesh.material)
    if(mesh.castShadow) {
      assert.ok(mesh.customDepthMaterial)
      materials.add(mesh.customDepthMaterial)
    }
    mesh.geometry.addEventListener('dispose',()=>geometries++)
    mesh.addEventListener('dispose',()=>instances++)
  }
  assert.equal(materials.size,3)
  for(const material of materials) material.addEventListener('dispose',()=>released++)
  const active=residents.find(m=>m.castShadow && m.visible)!
  const step=active.geometry.getAttribute('stepState')
  const behavior=active.geometry.getAttribute('behavior')
  const start=step.getX(0)
  let blink=0,min=1,max=-1
  for(let i=0;i<300;i++) {
    life.update(0,i/60,at,player,false,'ultra')
    blink=Math.max(blink,behavior.getX(0))
    min=Math.min(min,step.getZ(0))
    max=Math.max(max,step.getZ(0))
    assert.equal(step.getX(0),start)
  }
  assert.ok(blink>.87 && max-min>.28)
  life.dispose()
  assert.equal(geometries,8)
  assert.equal(instances,8)
  assert.equal(released,3)
})
