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

test('a linha elétrica segue o caminho da curva, congela na foto e recomeça após o salto',()=>{
  const {body,shown}=fixture()
  body.pos.set(0,14,3)
  for(let i=0;i<30;i++){
    shown.beforeTick()
    body.pos.z=Math.max(0,body.pos.z-.1)
  }
  body.pos.z=0
  body.wireId=0
  body.mode='dash'
  for(let i=0;i<8;i++) {
    shown.beforeTick()
    body.pos.x+=.2
  }
  function sample(brightness=1) {
    const end=shown.sample(.7)
    const segments:number[][]=[],arcs:number[][]=[]
    end.wireTrail.draw({
      brightness,
      segment:(a,b,width,_c,power)=>segments.push([...a.toArray(),...b.toArray(),width,power]),
      bolt:(a,b,_w,_p,_c,seed)=>arcs.push([...a.toArray(),...b.toArray(),seed]),
    },end.pos,3.15,true)
    return {segments,arcs}
  }
  const data=sample()
  assert.equal(data.segments.length,22)
  assert.ok(data.arcs.length>0 && data.arcs.length<=8)
  assert.deepEqual(sample(),data)
  assert.deepEqual(sample(.41),{segments:data.segments,arcs:[]})
  let inTurn=false,outTurn=false
  for(const [x,y,z,ex,ey,ez,width,power] of data.segments) {
    assert.ok(width>0 && power>0)
    assert.equal(y,14)
    assert.equal(ey,14)
    const before=x===0 && ex===0,after=z===0 && ez===0
    assert.ok(before || after)
    inTurn ||= before
    outTurn ||= after
  }
  assert.ok(inTurn && outTurn)
  body.mode='air'
  body.wireId=null
  shown.beforeTick()
  assert.equal(sample().segments.length,0)
  body.mode='wire'
  shown.beforeTick()
  body.pos.z+=.08
  assert.equal(sample().segments.length,1)
  body.pos.z+=3
  assert.equal(sample().segments.length,0)
  shown.reset()
  assert.equal(sample().segments.length,0)
})
