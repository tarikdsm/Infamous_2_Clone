import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createHero } from '../src/hero/index.ts'
import { WireTrail } from '../src/render/wireTrail.ts'
import { Balance } from '../src/hero/balance.ts'
import { poseMode, Ride, WireNetwork } from '../src/motion/wires.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const h=createHero()
const sole=[h.sockets.leftFoot,h.sockets.rightFoot]
const hip=h.root.getObjectByName('pelve')!
const head=h.root.getObjectByName('pescoço')!
const dt=1/120
after(()=>h.dispose())

function junction(sign:number,reverse=false) {
  const node=v(0,9,0), south=v(0,9,24), end=v(24*sign,9,0)
  return [
    {id:4,a:reverse?node:south,b:reverse?south:node,sag:0},
    {id:5,a:reverse?end:node,b:reverse?node:end,sag:0},
    {id:6,a:node,b:v(0,9,-24),sag:.9},
  ]
}

test('a intenção do cruzamento acompanha o comando até o último passo e não muda a rota',()=>{
  for(const sign of [1,-1]) for(const reverse of [true,false]) {
    const r=new Ride(new WireNetwork(junction(sign,reverse)))
    const side=v(sign)
    assert.ok(r.mount(v(0,9,8),4,north))
    while(r.target.z>2) r.advance(north,true,dt,0)
    const pos=r.target.clone()
    near(r.lookAhead(north),0)
    near(r.lookAhead(v()),0)
    near(r.lookAhead(v(0,0,1)),0)
    assert.ok(r.lookAhead(side)*sign>.31)
    assert.deepEqual(r.target,pos)
    while(r.id===4) r.advance(side,true,dt,0)
    assert.equal(r.id,5)
    near(r.lookAhead(side),0)
    near(r.tangent.dot(side),1)
  }
})

test('Íris olha para a saída antes do poste e compensa a curva de 90 graus',()=>{
  for(const sign of [1,-1]) {
    const p=new MotionController(new CollisionWorld(layout([floor],v(),junction(sign))))
    p.teleport(v(0,9,9),4)
    h.root.rotation.y=0
    let glance=0,weight=0,hand=0,switched=false
    for(let i=0;i<109;i++) {
      p.step({...idle,move:p.pos.z>3 ? north : v(sign),sprint:true},dt)
      const yaw=Math.atan2(-p.facing.x,-p.facing.z)
      h.root.rotation.y+=(yaw-h.root.rotation.y)*(1-Math.exp(-28*dt))
      h.update(dt,{mode:poseMode(p),cut:!i,velocity:p.vel,support:p.support,wireTurn:p.wireTurn,progress:0,charge:1})
      if(p.wireTurn>.9 || p.wireTurn<-.9)glance=-sign*head.getWorldDirection(v()).x
      if(p.wireId===5) {
        switched=true
        weight=Math.max(weight,sign*hip.position.x)
        const l=h.sockets.leftHand.getWorldPosition(v()),r=h.sockets.rightHand.getWorldPosition(v())
        hand=Math.max(hand,(l.y-r.y)*sign)
      }
      if(p.vel.length()>=13)for(const foot of sole) {
        const boot=foot.getWorldPosition(v())
        near(boot.y,0,.001)
        near(boot.dot(v(p.support.z,0,-p.support.x)),0,.004)
      }
    }
    assert.ok(switched)
    assert.ok(glance>.14, 'gaze '+glance)
    assert.ok(weight>.036,'bank '+weight)
    assert.ok(hand>.28,'arms '+hand)
  }
})

test('a arrancada inclinada prende as duas solas e abaixa a postura de velocidade',()=>{
  for(const slope of [-.62,.62]) {
    const p=new MotionController(new CollisionWorld(layout([floor],v(),[
      {id:7,a:v(0,24-slope*20,20),b:v(0,24+slope*20,-20),sag:0}
    ])))
    p.teleport(v(0,24,0),7)
    h.root.rotation.y=0
    let baseline=0,low=1,ticks=0
    for(let i=0;i<98;i++) {
      p.step({...idle,move:north,sprint:true,dashPressed:i===64},dt)
      const mode=poseMode(p)
      h.update(dt,{mode,cut:i===0,velocity:p.vel,support:p.support,progress:p.progress,charge:1})
      if(i===63)baseline=hip.position.y
      if(p.mode!=='dash') continue
      assert.equal(mode,'wire')
      near(p.vel.length(),25)
      ticks++
      low=Math.min(low,hip.position.y)
      for(const socket of sole) {
        const point=socket.getWorldPosition(v())
        near(point.y,-slope*point.z,.002)
        near(point.x,0,.004)
      }
    }
    assert.ok(ticks>=12)
    assert.ok(baseline-low>.065)
  }
  assert.equal(poseMode({mode:'dash',wireId:null}),'dash')
})

test('inverter a direção parado não troca a posição das botas, e o corte repõe o apoio',()=>{
  h.root.rotation.y=0
  const state={mode:'wire' as const,velocity:v(),progress:0,charge:1}
  h.update(dt,{...state,support:north,cut:true})
  const before=sole.map(s=>s.getWorldPosition(v()))
  const south=v(0,0,1)
  h.update(dt,{...state,support:south})
  sole.forEach((s,i)=>near(s.getWorldPosition(v()).distanceTo(before[i]),0,.007))
  h.update(0,{...state,support:south,cut:true})
  sole.forEach((s,i)=>near(s.getWorldPosition(v()).distanceTo(before[1-i]),0,.007))
})

test('a resposta ao impulso, à curva e à pausa é estável de 30 a 165 Hz',()=>{
  const values=[30,60,120,165].map(hz=>{
    const r=new Balance()
    r.update(0,north,17.5,0,true,true)
    for(let i=0;i<hz/5;i++)r.update(1/hz,east,25,0,false,false)
    const before={...r}
    r.update(0,east,25,0,false,false)
    assert.deepEqual({...r},before)
    return r
  })
  for(const r of values)for(const k of ['bank','glance','toe','tuck'] as const)near(r[k],values[0][k],1e-6)
})

test('a faísca sai do pé de apoio e muda de lado durante os passos',()=>{
  const trace=new WireTrail(),point=v()
  const contacts=new Set<number>()
  h.root.rotation.y=.34
  h.root.position.set(1,9,3)
  try {
    const tangent=north.clone().setY(.15).normalize()
    for(let i=0;i<200;i++) {
      const run=i<167
      h.update(dt,{cut:!i,mode:'wire',velocity:tangent.clone().multiplyScalar(run?8:17.5),
        support:tangent,progress:0,charge:1})
      trace.contact(h,h.root.position,tangent,point)
      const feet=sole.map(s=>s.getWorldPosition(v()))
      let min=Infinity
      for(let j=0;j<2;j++) {
        const distance=feet[j].distanceTo(point)
        min=Math.min(min,distance)
        if(run && distance<.025 && feet[1-j].distanceTo(point)>.07)contacts.add(j)
      }
      if(!run)assert.ok(point.z>h.root.position.z)
      if(!run || feet.some(p=>Math.abs(p.y-9+.15*(p.z-3))<.012))assert.ok(min<.032,'gap '+min)
    }
    assert.equal(contacts.size,2)
  } finally {h.root.position.setScalar(0)}
})
