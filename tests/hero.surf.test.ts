import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Box3, Quaternion, Vector3 } from 'three'
import type { Hero, HeroPose } from '../src/contracts.ts'
import { createHero } from '../src/hero/index.ts'

function skim(speed:number,angle=0): HeroPose {
  return {
    mode:'ground', skimming:true, charge:.8, progress:0,
    velocity:new Vector3(Math.sin(angle)*speed,0,-Math.cos(angle)*speed),
  }
}

function point(h:Hero,name:string) {
  const obj=h.root.getObjectByName(name)!
  return h.root.worldToLocal(obj.getWorldPosition(new Vector3()))
}

function checkSoles(h:Hero) {
  for (const s of ['leftFoot','rightFoot']) {
    const obj=h.root.getObjectByName(s)!
    assert.ok(Math.abs(point(h,s).y)<.0001,s)
    assert.ok(new Vector3(0,1,0).applyQuaternion(obj.getWorldQuaternion(new Quaternion())).y>.99999)
  }
}

test('both magnetic soles stay level while the knees absorb the swell at rest, cruise and boost',()=>{
  const h=createHero()
  try {
    h.root.position.set(28,-2.5,77)
    h.root.rotation.y=.74
    const heights=[]
    for(const speed of [0,10.5,22]) {
      const pose=skim(speed,-.74)
      for(let i=0;i<120;i++) h.update(1/60,pose)
      const left=point(h,'leftFoot'),right=point(h,'rightFoot')
      let low=2,high=-2
      for(let i=0;i<240;i++){
        h.update(1/60,pose)
        checkSoles(h)
        assert.ok(left.distanceTo(point(h,'leftFoot'))<.0001)
        assert.ok(right.distanceTo(point(h,'rightFoot'))<.0001)
        const height=point(h,'pelve').y
        low=Math.min(low,height)
        high=Math.max(high,height)
      }
      assert.ok(high-low>.015)
      assert.ok(right.x-left.x>.35)
      if (speed) assert.ok(right.z-left.z>.54)
      else assert.ok(right.z-left.z<.16)
      heights.push((high+low)*.5)
    }
    assert.ok(heights[0]>heights[1]+.09 && heights[1]>heights[2]+.045)
    assert.deepEqual(h.root.position.toArray(),[28,-2.5,77])
  } finally { h.dispose() }
})

test('a carve shifts the hips and lowers the inside wrist independently of camera yaw',()=>{
  const h=createHero()
  try {
    for(const sign of [-1,1]) {
      for(let i=0;i<96;i++){
        const angle=sign*i*1.6/60
        h.root.rotation.y=-angle
        const pose=skim(22,angle)
        const original=pose.velocity.clone()
        h.update(1/60,pose)
        checkSoles(h)
        assert.deepEqual(pose.velocity,original)
      }
      assert.ok(sign*point(h,'pelve').x>.02)
      assert.ok(sign*(point(h,'leftHand').y-point(h,'rightHand').y)>.19)
    }
    // A stationary heading in world space is still straight travel even as
    // the model turns to track a target.
    for(let i=0;i<96;i++){
      h.root.rotation.y=i*.025
      h.update(1/60,{...skim(22),aim:new Vector3(0,0,-1)})
    }
    assert.ok(Math.abs(point(h,'pelve').x+.065)<.03)
    checkSoles(h)
  } finally { h.dispose() }
})

test('a hop out of a fast carve keeps a continuous elbow arc and brings both soles back to the waterline',()=>{
  const h=createHero()
  try {
    const elbow=h.root.getObjectByName('antebraço.D')!
    for (let i=-48;i<=80;i++) {
      const t=i/60
      const air=i>0 && i<50
      const angle=Math.min(t,0)*1.6
      h.root.position.y=-2.5+(air?t*(10.7-13*t):0)
      h.root.rotation.y=-angle
      const p=skim(22,angle)
      if (air) {
        p.mode='air'
        p.velocity.y=10.7-26*t
        p.skimming=false
      }
      const old=elbow.getWorldQuaternion(new Quaternion())
      const foot=point(h,'rightFoot')
      h.update(1/60,p)
      if (i>=0) {
        assert.ok(old.angleTo(elbow.getWorldQuaternion(new Quaternion()))<.75)
        assert.ok(foot.distanceTo(point(h,'rightFoot'))<.12)
      }
      if(!air) checkSoles(h)
      if(i===15) assert.ok(point(h,'rightFoot').y>.34)
      if(i===58) assert.ok(point(h,'pelve').y<.65)
    }
  } finally { h.dispose() }
})

test('combat keeps the support foot flat and all vertices above water at rest and both travel speeds',()=>{
  const h=createHero()
  try {
    for (const speed of [0,10.5,22]) {
      const p=skim(speed)
      for(let i=0;i<70;i++) h.update(1/60,p)
      for(const action of ['shoot','punch','pulse','drain','kick'] as const) {
        h.update(1/60,{...p,action,progress:action==='shoot'?0:.42,
          aim:action==='shoot'?new Vector3(0,.1,-1):undefined})
        h.root.updateMatrixWorld()
        assert.ok(new Box3().setFromObject(h.root,true).min.y>-.0001)
        const left=point(h,'leftHand'),right=point(h,'rightHand')
        if(action!=='kick') checkSoles(h)
        if(action==='shoot') assert.ok(right.z<-.57)
        if(action==='punch') assert.ok(right.z<-.64)
        if(action==='pulse') assert.ok(right.distanceTo(left)>1.15)
        if(action==='drain') assert.ok(right.z<-.44 && left.z<-.44)
        if(action==='kick'){
          assert.ok(point(h,'rightFoot').y>.83 && point(h,'rightFoot').z<-.73)
          assert.ok(Math.abs(point(h,'leftFoot').y)<.0001)
        }
      }
    }
  } finally { h.dispose() }
})

test('at 30, 60 and 120 Hz the torso follows a lateral shot with both feet planted',()=>{
  const h=createHero()
  try {
    const spine=h.root.getObjectByName('coluna')!
    const rest=new Quaternion()
    for(const hz of [30,60,120]) {
      const pose=skim(22)
      for(let i=0;i<hz;i++) h.update(1/hz,pose)
      for(const angle of [1.33,0,-1.33]) {
        const aim=new Vector3(-Math.sin(angle),0,-Math.cos(angle))
        for(let i=0;i<hz/4;i++) {
          h.update(1/hz,{...pose,aim,action:'shoot'})
          checkSoles(h)
          const forearm=point(h,'rightHand').sub(point(h,'braço.D'))
          assert.ok(forearm.dot(aim)>.48)
          assert.ok(spine.quaternion.angleTo(rest)<1.42)
        }
        assert.ok(spine.quaternion.angleTo(rest)<1)
      }
    }
  } finally { h.dispose() }
})
