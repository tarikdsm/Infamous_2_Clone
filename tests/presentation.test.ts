import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Presentation, type DisplayMotion } from '../src/render/pose.ts'

function fixture() {
  const body: DisplayMotion={
    pos:new Vector3(),vel:new Vector3(0,0,-18),support:new Vector3(0,0,-1),
    facing:new Vector3(0,0,-1),mode:'wire',
  }
  return {body,shown:new Presentation(body)}
}
test('camera and model advance uniformly at fractional and high refresh rates',()=>{
  for(const hz of [30,59.94,60,75,90,120,144,165,240]){
    const {body,shown}=fixture()
    let accumulator=0,prior=0
    const step=1/120
    for(let i=0;i<800;i++){
      accumulator+=1/hz
      while(accumulator>=step) {
        shown.beforeTick()
        body.pos.addScaledVector(body.vel,step)
        accumulator-=step
      }
      const sim=body.pos.z
      const at=shown.sample(accumulator/step).pos.z
      assert.equal(body.pos.z,sim)
      if(i>1) assert(Math.abs((prior-at)*hz-18)<1e-8,'refresh '+hz)
      assert(at-sim>=-1e-8 && at-sim<=18/120+1e-8)
      prior=at
    }
  }
})

test('a teleport or recovery snaps the display without interpolating across the city',()=>{
  const {body,shown}=fixture()
  body.pos.set(98,41,-130)
  assert.deepEqual(shown.sample(.15).pos,body.pos)
  shown.reset()
  shown.beforeTick()
  body.pos.x+=.2
  assert.equal(shown.sample(.25).pos.x,98.05)
  shown.reset()
  assert.deepEqual(shown.sample(0).pos,body.pos)
})
