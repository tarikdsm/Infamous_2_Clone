import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { SkinnedMesh, Vector3 } from 'three'
import { buildCharacter } from '../src/hero/rig.ts'
import { createHero } from '../src/hero/index.ts'

test('a reach lifts the jacket, without carrying the hand or copying arm twist into the collar',()=>{
  const {rig,cloth}=buildCharacter()
  const still={mode:'ground' as const,velocity:new Vector3(),progress:0,charge:1}
  const axis=new Vector3(0,-1,0)
  for(const {s,sleeve,clavicle} of rig.limbs) {
    assert.equal(clavicle.parent,rig.back)
    const socket=s===1?rig.sockets.rightHand:rig.sockets.leftHand
    const before=new Vector3(),after=new Vector3()
    let previous=.35
    for(let i=0;i<=48;i++) {
      const a=i*Math.PI/48
      sleeve.rotation.set(0,0,s*a)
      socket.getWorldPosition(before)
      cloth.update(1/60,still)
      socket.getWorldPosition(after)
      assert.ok(before.distanceTo(after)<1e-7)
      assert.ok(Math.abs(clavicle.position.y-previous)<.002)
      previous=clavicle.position.y
      const q=clavicle.quaternion.clone(),p=clavicle.position.clone()
      sleeve.rotateOnAxis(axis,2.2)
      cloth.update(1/60,still)
      assert.ok(clavicle.quaternion.angleTo(q)<1e-6)
      assert.ok(clavicle.position.distanceTo(p)<1e-7)
    }
    assert.ok(previous>.376 && previous<.392)
    sleeve.rotation.set(Math.PI/2,0,0)
    cloth.update(1/60,still)
    assert.ok(clavicle.position.z<-.015)
  }
})

test('the shoulder seam shares its movement with the torso, keeping the lower armband rigid',()=>{
  const h=createHero()
  try {
    const mesh=h.root.children.find((o):o is SkinnedMesh=>o instanceof SkinnedMesh && o.name.endsWith('cloth'))!
    const bones=mesh.skeleton.bones
    const {position,skinIndex,skinWeight}=mesh.geometry.attributes
    for(const suffix of ['.E','.D']){
      let cap=0,yoke=0
      for(let i=0;i<position.count;i++) {
        if(bones[skinIndex.getY(i)].name!=='clavícula'+suffix)continue
        const parent=bones[skinIndex.getX(i)].name
        const weight=skinWeight.getY(i)
        if(parent==='braço'+suffix && position.getY(i)<1.33)assert.equal(weight,0)
        if(weight<=.12 || weight>=.9)continue
        if(parent==='braço'+suffix)cap++
        if(parent==='coluna')yoke++
      }
      assert.ok(cap>72 && yoke>64)
    }
  } finally {h.dispose()}
})
