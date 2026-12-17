import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { approachTime, threatAngle } from '../src/ui/threats.ts'

test('attack directions are relative to camera yaw, even after multiple orbits',()=>{
  const near=(a:number,b:number)=>assert(Math.abs(a-b)<1e-9)
  near(threatAngle(0,-1,0),0)
  near(Math.abs(threatAngle(0,1,0)),Math.PI)
  near(threatAngle(1,0,0),Math.PI/2)
  near(threatAngle(0,-1,6.5*Math.PI),-Math.PI/2)
  near(threatAngle(-1,0,-Math.PI/2),0)
})

test('incoming warnings reject shots passing overhead, expired or moving away',()=>{
  const shot={pos:new Vector3(-6,1,0),vel:new Vector3(12,0,0),life:1,damage:12,heavy:false}
  assert.equal(approachTime(shot,new Vector3(0,1.12,0)),.5)
  assert.equal(approachTime(shot,new Vector3(0,4,0)),Infinity)
  assert.equal(approachTime(shot,new Vector3(-8,1,0)),Infinity)
  assert.equal(approachTime(shot,new Vector3(24,1,0)),Infinity)
  shot.life=.4
  assert.equal(approachTime(shot,new Vector3(0,1,0)),Infinity)
})
