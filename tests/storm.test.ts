import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { DistantStorm } from '../src/render/storm.ts'

const origin=new Vector3(0,11,30)
test('a storm lights the bay once before each delayed thunder, never in clear weather',()=>{
  for(const hz of [25,60,165]) {
    const sim = new DistantStorm()
    let onset=-1, sounds=0
    for(let i=0;i<hz*55;i++) {
      sim.step(1/hz,1,origin,0)
      if(sim.flash>.18 && onset===-1) onset=i
      if(sim.thunder) {
        assert(onset>=0)
        const seconds=(i-onset)/hz
        assert(seconds>.7 && seconds<2.6)
        assert(sim.origin.distanceTo(origin)>300)
        onset=-1
        sounds++
      }
    }
    assert(sounds>=2 && sounds<=5)
    for(let i=0;i<hz*30;i++) {
      sim.step(1/hz,0,origin,0)
      assert(!sim.thunder && !sim.flash)
    }
  }
})
test('the pause frame never advances a storm or repeats a sound',()=>{
  const sim=new DistantStorm()
  for(let i=0;i<1000 && !sim.thunder;i++) sim.step(1/60,1,origin,.58)
  assert(sim.thunder)
  const before=sim.origin.clone()
  sim.step(0,1,origin,1)
  assert(!sim.thunder)
  assert(before.equals(sim.origin))
})
