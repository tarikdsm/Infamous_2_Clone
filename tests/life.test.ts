import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { createCityLayout } from '../src/city/index.ts'
import { createLife } from '../src/life/index.ts'
import { populate, sample, stroll } from '../src/life/walks.ts'
import { CollisionWorld } from '../src/motion/index.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const plaza = new Vector3(-20,0,20)

test('a telephoto lens resolves more pedestrians without advancing the paused crowd',()=>{
  const life=createLife(city,world)
  const matrix=new Matrix4()
  const camera=new PerspectiveCamera(56,16/9,.06,850)
  camera.position.copy(plaza).setY(1.64)
  const subject=populate(city,world).find(p=>p.position.distanceTo(plaza)>27 && p.position.distanceTo(plaza)<40)!
  camera.lookAt(subject.position)
  camera.updateMatrixWorld()
  function positions(fov:number) {
    camera.fov=fov
    camera.updateProjectionMatrix()
    life.update(0,1,camera,city.spawn,false,'ultra')
    const all:string[]=[]
    let detailed=false, found=false
    for(const batch of life.root.children) {
      if(!(batch instanceof InstancedMesh) || !batch.name.startsWith('Moradores')) continue
      for(let i=0;i<batch.count;i++) {
        batch.getMatrixAt(i,matrix)
        if(new Vector3().setFromMatrixPosition(matrix).distanceTo(subject.position)<.01) {
          found=true
          detailed=batch.name.endsWith('perto')
        }
        all.push(matrix.elements.slice(12,15).join(','))
      }
    }
    assert.ok(found)
    return {detailed,all:all.sort()}
  }
  try {
    const wide=positions(56),zoom=positions(24),reset=positions(56)
    assert.ok(!wide.detailed && zoom.detailed && !reset.detailed)
    assert.deepEqual(reset.all,wide.all)
  } finally { life.dispose() }
})

test('complete pedestrian tracks including both lateral limits fit between static colliders', () => {
  const people = populate(city,world)
  const tracks = new Set(people.map(p=>p.walk))
  assert.ok(people.length>=100)
  assert.ok(people.some(p=>p.position.distanceToSquared(plaza)<14**2))
  assert.equal(new Set(people.map(p=>p.kind)).size,4)
  const p = new Vector3(),tangent=new Vector3()
  for (const walk of tracks) {
    for (let d=0;d<walk.length;d+=.139) {
      for (const side of [-.28,.28]) {
        sample(walk,d,p,tangent,side)
        assert.ok(world.canStand(p,.298,1.96))
        assert.equal(world.groundAt(p.x,p.z,.1)?.y,0)
      }
    }
  }
})

test('nearby street crowds flee combat and running players, rooftops and distant crowds stay calm', () => {
  const p=populate(city,world)[0]
  const danger=p.position.clone().addScaledVector(p.tangent,3)
  const high=danger.clone().setY(10)
  const far=p.position.clone().addScalar(60)
  stroll(p,1/60,high,true,true)
  stroll(p,1/60,far,true,true)
  assert.equal(p.sprint,0)
  stroll(p,1/60,danger,false,true)
  assert.ok(p.sprint>0 && p.direction===-1)
  for(let i=0;i<360;i++) stroll(p,1/60,far,false,false)
  assert.ok(p.sprint<.001)
  for(let i=0;i<40;i++) stroll(p,1/60,p.position,true,false)
  assert.ok(p.sprint>.97)
  assert.ok(Math.abs(p.shift)<=.28)
})

test('quality adapts the visible triangle count and all instance transforms are finite', () => {
  const n=city.solids.length, poles=city.poles.length
  const life=createLife(city,world)
  const totals:number[]=[]
  const camera=new PerspectiveCamera(56,16/9,.06,850)
  camera.position.copy(plaza).setY(1.64)
  camera.lookAt(-20,1.63,19)
  camera.updateMatrixWorld()
  for (const quality of ['low','medium','high','ultra'] as const) {
    life.update(1/60,1,camera,plaza,false,quality)
    let vertices=0, calls=0
    for (const m of life.root.children) {
      assert.ok(m instanceof InstancedMesh)
      if (!m.visible) continue
      calls++
      assert.ok(m.count<=m.instanceMatrix.count)
      assert.ok(m.instanceMatrix.array.every(Number.isFinite))
      vertices+=m.geometry.index!.count*m.count
    }
    assert.ok(calls<=12)
    totals.push(vertices/3)
  }
  assert.ok(totals[0]<totals[1] && totals[1]<totals[2] && totals[2]<totals[3])
  assert.ok(totals[3]<=70000)
  for(const fov of [56,42,24]) {
    camera.fov=fov
    camera.updateProjectionMatrix()
    for(let i=0;i<36;i++) {
      const a=i*Math.PI/18
      camera.lookAt(-20+Math.sin(a),1.63,20+Math.cos(a))
      camera.updateMatrixWorld()
      life.update(0,1,camera,plaza,false,'ultra')
      const visible=life.root.children as InstancedMesh[]
      const sum=visible.reduce((total,m)=>total+m.geometry.index!.count*m.count/3,0)
      assert.ok(sum>0 && sum<=70000)
    }
  }
  assert.equal(city.solids.length,n)
  assert.equal(city.poles.length,poles)
  life.dispose()
  assert.equal(life.root.children.length,0)
})

test('seagulls on the print shop take off when the player approaches and settle after departure', () => {
  const life=createLife(city,world)
  const birds=life.root.getObjectByName('Gaivotas') as InstancedMesh
  const target=new Vector3(-11,10,49)
  const matrix=new Matrix4()
  const pos=new Vector3()
  function roosting() {
    let n=0
    for(let i=0;i<birds.count;i++) {
      birds.getMatrixAt(i,matrix)
      pos.setFromMatrixPosition(matrix)
      if (pos.distanceToSquared(target)<4 && Math.abs(pos.y-10)<.12) n++
    }
    return n
  }
  life.update(0,0,target,city.spawn,false,'high')
  assert.ok(roosting()>=2)
  for(let i=0;i<60;i++) life.update(1/60,i/60,target,target,false,'high')
  assert.equal(roosting(),0)
  for(let i=0;i<180;i++) life.update(1/60,1+i/60,target,plaza,false,'high')
  assert.ok(roosting()>=2)
  life.dispose()
})

test('the entire take-off spiral avoids nearby rooftop structures', () => {
  const life=createLife(city,world)
  const birds=life.root.getObjectByName('Gaivotas') as InstancedMesh
  const matrix=new Matrix4()
  const pos=new Vector3()
  const roofs:Vector3[]=[]
  life.update(0,0,plaza,plaza,false,'ultra')
  const flight=birds.geometry.getAttribute('flight')
  for(let i=0;i<birds.count;i++) {
    if (flight.getZ(i)>0) continue
    birds.getMatrixAt(i,matrix)
    pos.setFromMatrixPosition(matrix)
    if (!roofs.some(p=>p.distanceToSquared(pos)<9)) roofs.push(pos.clone())
  }
  assert.ok(roofs.length>0)
  for(const roof of roofs) {
    for(let i=0;i<80;i++) {
      life.update(.1,i*.1,roof,roof,false,'ultra')
      for(let j=0;j<birds.count;j++) {
        birds.getMatrixAt(j,matrix)
        pos.setFromMatrixPosition(matrix)
        assert.ok(world.canStand(pos,.22,.29), 'flight at '+pos.toArray().join(', '))
      }
    }
  }
  life.dispose()
})
