import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Solid, Wire } from '../src/contracts.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { WireLink } from '../src/motion/link.ts'
import { box, east, floor, idle, layout, near, v } from './motion.fixtures.ts'

const wire:Wire={id:1,a:v(-16,13,-15),b:v(16,13,-15),sag:2}
const eye=v(.58,1.6,3), aim=v(0,10.916,-15).sub(eye).normalize()
function scene(blocks:Solid[]=[], lines:Wire[]=[wire]){
  const world=new CollisionWorld(layout([floor,...blocks],v(),lines))
  const link=new WireLink(world,HERO_RADIUS,HERO_HEIGHT)
  const p=new MotionController(world)
  return {world,link,p}
}
const dt=1/120
const dash={...idle,dashPressed:true,linkPressed:true}

test('indica o contato com a parábola visível, não com a reta entre postes',()=>{
  const {link}=scene()
  const result=link.find(v(),eye,aim,false)
  assert.ok(result)
  near(result.x,0,.006)
  near(result.y,11)
  near(result.z,-15)
  const wrong=v(0,13.1,-15).sub(eye).normalize()
  assert.equal(link.find(v(),eye,wrong,false),null)
  assert.equal(link.find(v(),eye,v(1,0,0),true),null)
  assert.equal(link.find(v(),eye,v(),true),null)
  assert.equal(link.find(v(),eye,v(0,0,1),false),null)
})

test('o cabo perto do centro tem prioridade, com tolerância maior para analógico',()=>{
  const alt={...wire,id:2,a:v(-4,9,-7),b:v(4,9,-7)}
  const {link}=scene([],[alt,wire])
  const result=link.find(v(),eye,aim,false)
  assert.equal(result?.z,-15)
  const {link:other}=scene()
  const soft=v(0,9.2,-15).sub(eye).normalize()
  assert.equal(other.find(v(),eye,soft,false),null)
  assert.ok(other.find(v(),eye,soft,true))
})

test('uma parede, uma cobertura baixa e uma passagem sem folga vertical impedem o impulso',()=>{
  for(const obstacle of [
    box(2,v(-20,0,-7),v(20,35,-6)),
    box(2,v(-20,2,-3.6),v(20,2.18,.1)),
    box(2,v(-20,12,-15.9),v(20,12.17,-14.5)),
  ]) {
    const {link}=scene([obstacle])
    assert.equal(link.find(v(),eye,aim,false),null)
  }
  const long={...wire,a:v(-18,10,-36),b:v(18,10,-36)}
  const {link}=scene([],[long])
  assert.equal(link.find(v(),eye,v(0,8,-36).sub(eye).normalize(),true),null)
})

test('o impulso magnético é contínuo, emite o custo uma vez e termina apoiado no fio',()=>{
  for(const hz of [30,60,120,144]){
    const {p,world}=scene()
    assert.ok(p.link.find(p.pos,eye,aim,false))
    let start=0,end=0,peak=0
    const last=p.pos.clone()
    for(let k=0;k<hz;k++){
      p.step(k?{...idle,move:east}:dash,1/hz)
      if(p.events.includes('link')) start++
      if(p.events.includes('wire')) end++
      assert.ok(p.pos.distanceTo(last)<96/hz)
      assert.ok(world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT))
      if(p.link.active) {
        assert.equal(p.mode,'dash')
        near(p.link.direction.length(),1)
        assert.ok(p.progress>=0&&p.progress<=1)
      }
      peak=Math.max(peak,p.pos.y)
      last.copy(p.pos)
    }
    assert.equal(start,1)
    assert.equal(end,1)
    assert.ok(peak>=11)
    assert.equal(p.mode,'wire')
    assert.equal(p.wireId,1)
    assert.ok(p.pos.x>1)
    assert.equal(p.link.active,false)
  }
})

test('soltar, reiniciar ou encontrar um obstáculo em movimento interrompe a ligação sem atravessar o mundo',()=>{
  for(const cancel of ['soltar','reiniciar','bloquear']){
    const {p,world}=scene()
    p.link.find(p.pos,eye,aim,false)
    p.step(dash,dt)
    for(let i=0;i<8;i++)p.step(idle,dt)
    assert.ok(p.link.active)
    if(cancel==='reiniciar')p.teleport(v())
    if(cancel==='bloquear')world.dynamic=[{...box(7,v(-20,0,-10),v(20,21,-9)),radius:0}]
    for(let i=0;i<54;i++){
      p.step({...idle,drop:cancel==='soltar'},dt)
      assert.ok(world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT))
    }
    assert.ok(!p.link.active)
    assert.equal(p.wireId,null)
    assert.ok(p.pos.z>-9)
  }
})

test('a mira alcança cabos reais a partir da rua, do cais e da cobertura da Gráfica',()=>{
  const city=createCityLayout()
  const world=new CollisionWorld(city)
  const p=new MotionController(world)
  for(const [x,y,z] of [[-8,10,54],[-1,0,19],[-10,-2.5,178]]){
    p.teleport(v(x,y,z))
    const target=z===178?v(-11,15.5,165.5):v(-5.5,9, z===54?31:2)
    const origin=v(x+.48,y+1.62,z+2.2)
    const direction=target.sub(origin).normalize()
    const result=p.link.find(p.pos,origin,direction,true)
    assert.ok(result,`sem cabo visível em ${x},${z}`)
    const contact=result.clone()
    p.step(dash,dt)
    for(let i=0;i<120&&p.link.active;i++)p.step(idle,dt)
    assert.equal(p.mode,'wire')
    assert.ok(p.pos.distanceTo(contact)<.04)
  }
})
