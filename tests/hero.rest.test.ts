import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Quaternion, Vector3 } from 'three'
import { buildRig } from '../src/hero/rig.ts'
import { animate } from '../src/hero/motion.ts'
import type { HeroPose } from '../src/contracts.ts'

const still:HeroPose={mode:'ground',rest:'free',velocity:new Vector3(),charge:1,progress:0}
const dir=(x:number,z:number,q:Quaternion)=>new Vector3(x,0,z).applyQuaternion(q)
function session() {
  const rig=buildRig(),energy=new Color()
  const play=animate(rig,energy)
  const wrist=()=>rig.sockets.rightHand.getWorldPosition(new Vector3())
  const orientation=()=>rig.limbs[1].hand.getWorldQuaternion(new Quaternion())
  return {rig,energy,play,wrist,orientation}
}

test('A cabeça acompanha a mão aberta, palma para cima e dedos flexionando, entre 30 e 165 Hz',()=>{
  for(const hz of [30,60,120,165]){
    const {rig,energy,play,wrist,orientation}=session()
    let low=1,high=0,glow=0,flex=0,open=2
    let last=wrist(),q=orientation()
    for(let frame=0;frame<hz*10;frame++){
      const t=(frame+1)/hz
      play(1/hz,still)
      const p=wrist(),hand=orientation()
      if(frame){
        assert.ok(p.distanceTo(last)*hz<1.65)
        assert.ok(q.angleTo(hand)*hz<4.1)
      }
      if(t<5.78 || t>9.3)assert.ok(p.y<.85)
      if(t>6.69 && t<8.11){
        const angle=Math.abs(rig.limbs[1].fingers.rotation.z)
        flex=Math.max(flex,angle)
        open=Math.min(open,angle)
        glow=Math.max(glow,energy.r)
      }
      if(t>7 && t<7.95){
        const head=rig.sockets.head.getWorldPosition(new Vector3())
        const gaze=dir(0,-1,rig.head.getWorldQuaternion(new Quaternion()))
        const palm=dir(-1,0,hand)
        const toHand=p.clone().sub(head).normalize()
        assert.ok(gaze.dot(toHand)>.96)
        assert.ok(-palm.dot(toHand)>.836)
        assert.ok(palm.y>.27)
      }
      low=Math.min(p.y,low); high=Math.max(p.y,high)
      last=p; q=hand
    }
    assert.ok(open<.11 && flex>1.17 && glow>2.6 && high-low>.61,JSON.stringify({open,flex,glow,high,low}))
  }
})

test('Sair do repouso em passo lento baixa a mão sem solavanco e sem mudar o apoio',()=>{
  const gesture=session(),normal=session()
  for(let i=0;i<432;i++){
    gesture.play(1/60,still)
    normal.play(1/60,{...still,rest:undefined})
  }
  const m={...still,velocity:new Vector3(0,0,-.16)}
  let last=gesture.wrist()
  for(let frame=0;frame<18;frame++){
    gesture.play(1/60,m)
    normal.play(1/60,{...m,rest:undefined})
    const hand=gesture.wrist()
    assert.ok(hand.distanceTo(last)<.104)
    if(frame>14)assert.ok(normal.wrist().distanceTo(hand)<.001)
    last=hand
  }
})

test('Mira, ataque, veículo e água têm prioridade sobre o gesto da luva',()=>{
  for(const interrupt of [
    {aim:new Vector3(0,0,-1)},
    {action:'punch' as const,progress:.52,side:'right' as const},
    {action:'shoot' as const,aim:new Vector3(.5,0,-.866)},
    {rideVelocity:new Vector3(8.7,0,0)}, {skimming:true}
  ]){
    const gesture=session(),normal=session()
    for(let i=0;i<432;i++){
      gesture.play(1/60,still)
      normal.play(1/60,{...still,rest:undefined})
    }
    assert.ok(gesture.wrist().distanceTo(normal.wrist())>.5)
    for(let i=0;i<(interrupt.skimming?12:1);i++){
      gesture.play(1/60,{...still,...interrupt})
      normal.play(1/60,{...still,rest:undefined,...interrupt})
    }
    assert.ok(gesture.wrist().distanceTo(normal.wrist())<.001)
    assert.ok(gesture.orientation().angleTo(normal.orientation())<.001)
    assert.equal(gesture.energy.r,normal.energy.r)
  }
})
