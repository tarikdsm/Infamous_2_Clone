import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Vector3 } from 'three'
import type { Hero, HeroPose, Socket } from '../src/contracts.ts'
import { createHero } from '../src/hero/index.ts'

function rise(launch:number): HeroPose {
  return { mode:'air', launch, velocity:new Vector3(0,29-26*launch,0), progress:0, charge:.7 }
}

function local(h:Hero, socket:Socket) {
  return h.root.worldToLocal(h.sockets[socket].getWorldPosition(new Vector3()))
}

test('Ascensão coils, opens the right palm above the hood and lifts the opposite knee at 30, 60 and 120 Hz',()=>{
  const samples:Vector3[][]=[]
  for (const hz of [30,60,120]) {
    const h=createHero()
    try {
      h.root.position.set(-22,12,51)
      h.root.rotation.y=1.39
      const dt=1/hz
      const draw:HeroPose={mode:'ground', action:'drain',velocity:new Vector3(), progress:.3, charge:1}
      for(let i=0;i<hz/2;i++) h.update(dt,draw)
      const pelvis=h.root.getObjectByName('pelve')!
      const idle=pelvis.position.y
      let low=idle, hand=local(h,'rightHand')
      for (let i=0;i<=hz/5;i++) {
        const pose=rise(i/hz)
        h.update(dt,pose)
        low=Math.min(low,pelvis.position.y)
        const next=local(h,'rightHand')
        assert.ok(hand.distanceTo(next)*hz<14)
        hand=next
        assert.equal(pose.velocity.y,29-26*(i/hz))
      }
      assert.ok(idle-low>.07)
      assert.ok(pelvis.position.y-low>.16)
      assert.ok(hand.y>1.96 && hand.y-local(h,'head').y>.36 && hand.x>.19)
      assert.ok(local(h,'leftHand').x<-.6 && local(h,'leftHand').y<local(h,'chest').y)
      assert.ok(local(h,'leftFoot').y-local(h,'rightFoot').y>.31)
      assert.ok(h.root.getObjectByName('dedos.D')!.rotation.z>-.06)
      assert.deepEqual(h.root.position.toArray(),[-22,12,51])
      assert.equal(h.root.rotation.y,1.39)
      samples.push([hand,local(h,'leftFoot'),local(h,'leftHand')])
    } finally {h.dispose()}
  }
  for(const sample of samples.slice(1)) sample.forEach((p,i)=>assert.ok(p.distanceTo(samples[0][i])<1e-6))
})

test('Ascensão blends into the normal jump and ignores stale, invalid or non-rising launch times',()=>{
  const h=createHero(), regular=createHero()
  const compare=(p:HeroPose)=>{
    h.update(1/60,p)
    regular.update(1/60,{...p,launch:undefined})
    for(const key of Object.keys(h.sockets) as Socket[]) {
      assert.ok(local(h,key).distanceTo(local(regular,key))<1e-5,key)
    }
  }
  try {
    for(let i=0;i<54;i++){
      h.update(1/60,rise(i/60))
      regular.update(1/60,{...rise(i/60),launch:undefined})
    }
    compare(rise(.9))
    for(const launch of [-.1,NaN,Infinity,1.2]) compare({...rise(0),launch})
    compare({...rise(.2),velocity:new Vector3(0,-2,0)})
    for(const mode of ['glide','wire','ground','down'] as const) compare({...rise(.2),mode})
  } finally {h.dispose();regular.dispose()}
})

test('a cut from full extension into glide, falling, idle or a knockdown keeps the wrist and scarf continuous',()=>{
  const h=createHero(), regular=createHero()
  try {
    for(const mode of ['glide','air','ground','down'] as const) {
      for(let i=0;i<=13;i++) {
        h.update(1/60,rise(i/60))
        regular.update(1/60,{...rise(i/60),launch:undefined})
      }
      let wrist=local(h,'rightHand')
      const scarf=h.root.getObjectByName('faixa.5')!
      const p=scarf.getWorldPosition(new Vector3())
      for(let i=0;i<14;i++){
        const pose:HeroPose={mode,velocity:new Vector3(0,mode==='air'?-4:0,0),progress:0,charge:.7}
        h.update(1/60,pose)
        regular.update(1/60,pose)
        const next=local(h,'rightHand'),tip=scarf.getWorldPosition(new Vector3())
        assert.ok(wrist.distanceTo(next)<(mode==='down' ? .3 : .24),mode)
        assert.ok(tip.distanceTo(p)<.14,mode)
        wrist=next
        p.copy(tip)
      }
      assert.ok(wrist.distanceTo(local(regular,'rightHand'))<1e-5,mode)
    }
  } finally {h.dispose();regular.dispose()}
})

test('a midair shot takes the right palm immediately and does not replay the upward strike after firing',()=>{
  const h=createHero()
  try {
    for(let i=0;i<=13;i++) h.update(1/60,rise(i/60))
    for(let i=0;i<12;i++) {
      h.update(1/60,{...rise((14+i)/60),action:'shoot',aim:new Vector3(0,.04,-1),progress:i/12})
      if(i===0) assert.ok(local(h,'rightHand').z<-.49)
    }
    const end=local(h,'rightHand')
    h.update(1/60,rise(26/60))
    assert.ok(local(h,'rightHand').distanceTo(end)<.17)
    for(let i=27;i<36;i++) h.update(1/60,rise(i/60))
    assert.ok(local(h,'rightHand').y<1.65)
  } finally { h.dispose() }
})

test('leaving a moving cable or a pole keeps the same reach even if absorb is still held',()=>{
  const h=createHero()
  try {
    for(const mode of ['wire','pole'] as const) {
      const velocity=mode==='pole' ? new Vector3(0,5,0) : new Vector3(0,0,-17.5)
      for(let i=0;i<32;i++) h.update(1/60,{mode,velocity,progress:0,charge:1})
      let hand=local(h,'rightHand')
      for(let i=0;i<=12;i++) {
        h.update(1/60,{...rise(i/60),action:'drain'})
        const next=local(h,'rightHand')
        assert.ok(next.distanceTo(hand)<.27,mode)
        hand=next
      }
      assert.ok(hand.y>1.96 && hand.y-local(h,'head').y>.36)
      assert.ok(local(h,'leftHand').z>.22)
    }
  } finally { h.dispose() }
})
