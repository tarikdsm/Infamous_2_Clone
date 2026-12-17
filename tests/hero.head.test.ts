import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,Ray,SkinnedMesh,Vector3,type BufferAttribute} from 'three'
import type {Hero,HeroPose,Socket} from '../src/contracts.ts'
import {createHero} from '../src/hero/index.ts'
import {headStyles,patterns} from '../src/wardrobe.ts'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const idle:HeroPose={mode:'ground',velocity:v(),charge:.82,progress:0}
const meshes=(hero:Hero):SkinnedMesh[]=>hero.root.children.filter(o=>o instanceof SkinnedMesh)
const count=(m:SkinnedMesh)=>Math.min(m.geometry.drawRange.count,m.geometry.index!.count)
const pose=(h:Hero,p=idle,n=1)=>{
  for(let i=0;i<n;i++)h.update(1/60,p)
  h.root.updateMatrixWorld()
}
const socket=(h:Hero,key:Socket)=>h.sockets[key].getWorldPosition(v())
const tip=(h:Hero)=>{
  const end=h.root.getObjectByName('trança.nuca.3')!.localToWorld(v(0,-.107))
  return h.root.getObjectByName('pescoço')!.worldToLocal(end)
}

test('each head style stays under the collision height and shares the original four draw calls',()=>{
  const h=createHero()
  try {
    const pieces=meshes(h),skeleton=pieces[0].skeleton
    const geometry=pieces.map(m=>m.geometry)
    assert.equal(pieces.length,4)
    const totals=new Set<number>()
    for(const {id} of headStyles) {
      h.setHeadStyle(id)
      pose(h,idle,42)
      const {min,max}=new Box3().setFromObject(h.root,true)
      assert.ok(min.y>-.001 && max.y>1.72 && max.y<1.78,id+' height '+max.y)
      assert.equal(meshes(h).length,4)
      let triangles=0
      for(const [i,m] of pieces.entries()) {
        assert.equal(m.geometry,geometry[i])
        assert.equal(m.skeleton,skeleton)
        const {index,attributes}=m.geometry
        const size=attributes.position.count
        assert.ok(size<65535,id+' 16-bit vertex limit '+size)
        assert.equal(m.geometry.drawRange.start,0)
        for(const a of Object.values(attributes)) {
          assert.equal(a.count,size)
          assert.ok(a.array.every(Number.isFinite))
        }
        assert.equal(count(m)%3,0)
        for(let t=0;t<count(m);t++)assert.ok(index!.getX(t)<size)
        for(let j=0;j<size;j++) {
          const w=attributes.skinWeight
          assert.ok(Math.abs(w.getX(j)+w.getY(j)-1)<1e-6)
          const joint=attributes.skinIndex
          assert.ok(joint.getX(j)<skeleton.bones.length && joint.getY(j)<skeleton.bones.length)
        }
        triangles+=count(m)/3
      }
      assert.ok(triangles<=84000,id+' triangles '+triangles)
      totals.add(triangles)
    }
    assert.equal(totals.size,headStyles.length)
  } finally { h.dispose() }
})

test('changing head style and palette in either order keeps the face, pattern mask and dyes consistent',()=>{
  const h=createHero()
  try {
    const pieces=meshes(h)
    const cloth=pieces.find(m=>m.name.endsWith('cloth'))!
    const skin=pieces.find(m=>m.name.endsWith('skin'))!
    const positions=skin.geometry.attributes.position.array.slice()
    const original=cloth.geometry.attributes.position.array.slice()
    const marks=cloth.geometry.attributes.dyed
    const tint=cloth.geometry.attributes.color as BufferAttribute
    for(const {id} of headStyles) {
      h.setHeadStyle(id)
      h.setPalette('mare')
      const color=tint.array.slice()
      const dye=marks.array.slice()
      const index=cloth.geometry.index!.array.slice(0,count(cloth))
      const selection=tint.version
      for(const p of patterns) {
        h.setHeadStyle(id)
        h.setPattern(p.id)
      }
      assert.equal(tint.version,selection)
      h.setPalette('nevoa')
      assert.notDeepEqual(color,tint.array)
      h.setHeadStyle(id==='visor' ? 'capuz' : 'visor')
      h.setPalette('mare')
      h.setHeadStyle(id)
      assert.deepEqual(tint.array,color)
      assert.deepEqual(marks.array,dye)
      assert.deepEqual(cloth.geometry.index!.array.slice(0,count(cloth)),index)
      assert.deepEqual(skin.geometry.attributes.position.array,positions)
    }
    h.setHeadStyle('capuz')
    assert.deepEqual(cloth.geometry.attributes.position.array,original)
  } finally { h.dispose() }
})

test('the high braid responds to speed, settles independently, and leaves all gameplay sockets unchanged',()=>{
  const h=createHero(),reference=createHero()
  try {
    h.setHeadStyle('trancas')
    const run={...idle,velocity:v(0,0,-10.8)}
    for(const p of [idle,run,idle]) {
      for(let i=0;i<96;i++) {
        const yaw=.33*Math.sin(i*.047)
        h.root.rotation.y=reference.root.rotation.y=yaw
        pose(h,p)
        pose(reference,p)
      }
      const end=tip(h)
      assert.ok(end.x>.01 && end.y<.11)
      if(p===run)assert.ok(end.z>.29)
      else assert.ok(end.z<.28)
      for(const key of Object.keys(h.sockets) as Socket[]) {
        assert.ok(socket(h,key).distanceTo(socket(reference,key))<1e-7)
      }
    }
    for(const dt of [0,.1,NaN,Infinity])h.update(dt,run)
    assert.ok(tip(h).toArray().every(Number.isFinite))
  } finally {h.dispose();reference.dispose()}
})

test('the braid on the wire keeps hair on each side of the centre line along every bend',()=>{
  const h=createHero()
  try {
    h.setHeadStyle('trancas')
    pose(h,{...idle,mode:'wire',velocity:v(0,0,-17.5),support:v(0,1,0)},63)
    const mesh=meshes(h).find(m=>m.name.endsWith('cloth'))!
    const {index,attributes:a}=mesh.geometry
    const {bones}=mesh.skeleton
    const links=bones.filter(b=>b.name.startsWith('trança.nuca.'))
    const ray=new Ray(),hit=v()
    assert.equal(links.length,4)
    for(const [j,bone] of links.entries()){
      const next=links[j+1]
      const faces:Vector3[][]=[]
      for(let i=0;i<count(mesh);i+=3){
        if(bones[a.skinIndex.getX(index!.getX(i))]!==bone)continue
        faces.push([0,1,2].map(k=>mesh.getVertexPosition(index!.getX(i+k),v())))
      }
      for(let section=0;section<10;section++){
        const t=(section+.41)/10
        ray.origin.copy(bone.localToWorld(v(0,-.071*t)))
        if(next)ray.origin.lerp(next.localToWorld(v(0,.071*(1-t))),t)
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4
          ray.direction.set(Math.cos(a),0,Math.sin(a)).transformDirection(bone.matrixWorld)
          assert.ok(faces.some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit)
            && hit.distanceTo(ray.origin)>.0045),'gap in braid '+j+' at '+section)
        }
      }
    }
  } finally {h.dispose()}
})

test('the forehead, hair and visor clear a flat wall during free climbing and wall runs in both directions',()=>{
  const h=createHero()
  const pt=v()
  try {
    const climb:HeroPose={...idle,mode:'climb',support:v(0,0,1),velocity:v(0,8),
      grip:{min:v(-40,0,-5),max:v(40,18,0),radius:0}}
    for(const {id} of headStyles) {
      h.setHeadStyle(id)
      const parts=meshes(h).map(m=>{
        const weights=m.geometry.attributes.skinIndex
        const used=new Set<number>()
        for(let i=0;i<count(m);i++)used.add(m.geometry.index!.getX(i))
        const vertices=Array.from(used).filter(i=>{
          const name=m.skeleton.bones[weights.getX(i)].name
          return /^(pescoço|capuz|trança|olhos|olhar|sobrancelha)/.test(name)
        })
        return {m,vertices}
      })
      for(const dir of [0,1,-1]) {
        h.root.position.set(0,2,.32)
        h.root.rotation.y=-dir*Math.PI/2
        const p:HeroPose=dir ? {...climb,velocity:v(12.5*dir),wallRunning:true} : climb
        pose(h,p,18)
        for(let i=0;i<12;i++) {
          h.root.position.addScaledVector(p.velocity,1/30)
          pose(h,p,2)
          for(const {m,vertices} of parts)for(const j of vertices) {
            m.getVertexPosition(j,pt).applyMatrix4(m.matrixWorld)
            if(!(pt.z>.03))assert.fail(id+' dir='+dir+' z='+pt.z)
          }
        }
      }
    }
  } finally {h.dispose()}
})
