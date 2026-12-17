import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { CollisionWorld } from '../src/motion/collision.ts'
import { LandingRoll } from '../src/render/roll.ts'
import { box, floor, idle, layout, north, v } from './motion.fixtures.ts'
import type { MotionMode, Solid } from '../src/contracts.ts'

const ground:Solid={...floor,kind:'ground'}
const dt=1/120
function setup(solids:Solid[]=[ground]){
  const body={pos:v(),vel:v(0,0,-10.8),landingSpeed:21,mode:'ground' as MotionMode}
  const input={...idle,sprint:true,move:north}
  const world=new CollisionWorld(layout(solids)),roll=new LandingRoll()
  const tick=(ok=true)=>roll.step(dt,body,input,world,ok)
  return {roll,body,input,tick}
}

test('somente uma queda alta correndo em linha reta e em exploração livre inicia o rolamento',()=>{
  for(const reason of ['ok','glide','jump','still','side','walk','drop','queue','other']){
    const {roll,input,body,tick}=setup()
    if(reason==='glide')body.landingSpeed=2.65
    if(reason==='jump')body.landingSpeed=11
    if(reason==='still')body.vel.setScalar(0)
    if(reason==='side')input.move=v(1)
    if(reason==='walk')input.sprint=false
    if(reason==='drop')input.drop=true
    if(reason==='queue')body.mode='air'
    tick(reason!=='other')
    assert.equal(roll.sample(1)!==undefined,reason==='ok',reason)
    assert.deepEqual(body.pos,v())
    assert.equal(body.vel.z,reason==='still'?0:-10.8)
  }
})

test('é preciso ter toda a faixa de contato em um piso regular e livre dos dois lados',()=>{
  const surface=box(51,v(-4,-3,-9),v(4,0,1))
  const small=box(52,v(-1,-3,-3.4),v(1,0,1))
  const wall=box(53,v(.36,0,-3),v(.63,3,-2.84))
  const kerb=box(54,v(-1,0,-2.33),v(1,.04,-2.21))
  for(const solids of [[surface],[small],[surface,wall],[ground,kerb],[{...surface,kind:'vehicle' as const}],
    [{...surface,kind:'water' as const}],[box(55,v(-.19,-1,-8),v(2,0,1))]]){
    const {roll,tick}=setup(solids)
    tick()
    assert.equal(roll.sample(1)!==undefined,solids[0]===surface&&solids.length===1)
  }
})

test('o gesto termina sobre a passada, sem pisar duas vezes e sem mover a cápsula',()=>{
  const {roll,body,tick}=setup()
  let peak=0,count=0,impact=0
  for(let i=0;i<80;i++){
    const before=body.pos.clone()
    if(tick())impact++
    assert.deepEqual(body.pos,before)
    body.pos.addScaledVector(body.vel,dt)
    body.landingSpeed=0
    const f=roll.sample(.5)
    if(f!==undefined){
      assert.ok(f>=peak&&f<=1)
      assert.ok(roll.sample(0)!<=f&&roll.sample(1)!>=f)
      peak=f
      count++
    }
  }
  assert.ok(count>=46&&count<=63)
  assert.equal(impact,1)
  assert.equal(roll.sample(1),undefined)
})

test('um corte descarta o gesto e um salto livre abrevia a saída sem voltar de costas',()=>{
  for(const when of [4,17,28,42]){
    const {roll,body,tick}=setup()
    tick()
    body.landingSpeed=0
    for(let i=1;i<when;i++)tick()
    let at=roll.sample(1)!
    body.mode='air'
    for(let i=0;i<17;i++){
      tick()
      const now=roll.sample(1)
      if(now!==undefined){assert.ok(now>=at);at=now}
    }
    assert.equal(roll.sample(1),undefined)
    body.mode='ground'
    body.landingSpeed=21
    tick()
    assert.ok(roll.sample(1)!<.06)
    roll.clear()
    assert.equal(roll.sample(1),undefined)
  }
})
