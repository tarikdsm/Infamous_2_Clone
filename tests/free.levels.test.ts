import test from 'node:test'
import assert from 'node:assert/strict'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { sample } from '../src/motion/wires.ts'
import { destination, levels, landingYaw, canPlaceReturn, reached } from '../src/free.ts'
import { Controls } from '../src/input.ts'
import type { Game } from '../src/game.ts'
import { scoutEye } from '../src/ui/scout.ts'
import { MapCursor } from '../src/ui/cursor.ts'
import { idle, v } from './motion.fixtures.ts'

const city=createCityLayout(),world=new CollisionWorld(city)

test('ponte permite viajar ao topo, à passarela ou à baía sem entrar dentro dos pilares',()=>{
  const points=levels(city,world,-220,11)
  assert.equal(points[0].pos.y,61)
  assert.ok(points.some(p=>p.pos.y===7.8))
  assert.ok(points.some(p=>p.pos.y < -2))
  for(const p of points)assert.ok(canPlaceReturn(world,p.pos,p.wireId!==undefined))
  assert.equal(levels(city,world,NaN,0).length,0)
  assert.equal(levels(city,world,0,-Infinity).length,0)
})

test('destino normal prevalece e um nível inferior nunca esconde uma ocupação sólida',()=>{
  for(let x=-260;x<265;x+=6) for(let z=-260;z<265;z+=6) {
    const a=levels(city,world,x,z),b=destination(city,world,x,z)
    assert.deepEqual(a[0],b)
    for(const p of a)assert.ok(canPlaceReturn(world,p.pos,p.wireId!==undefined))
  }
  const roof=levels(city,world,-8,54)
  assert.ok(roof.every(p=>p.wireId!==undefined || p.pos.y>=10))
})

test('a prévia enxerga a superfície escolhida mesmo sob a passarela',()=>{
  const dir=v()
  let count=0
  for(let x=-260;x<265;x+=3.2)for(let z=-260;z<265;z+=3.2){
    if(x*x+z*z>269**2) continue
    for(const p of levels(city,world,x,z)){
      const eye=scoutEye(world,p,landingYaw(city,p,0)),distance=eye.distanceTo(p.pos)
      assert.ok(distance>=1.5,'câmera perto demais de '+p.pos.toArray())
      const block=world.raycast(eye,dir.subVectors(p.pos,eye).normalize(),distance-.15)
      assert.ok(!block,'vista obstruída para '+p.pos.toArray())
      count++
    }
  }
  assert.ok(count>27000)
})

test('o marcador não confunde a cobertura ou a rua com o fio escolhido',()=>{
  const wire=levels(city,world,-8,54).find(p=>p.wireId!==undefined)!
  const mark=wire.pos.clone()
  assert.ok(!reached(wire,mark,null))
  assert.ok(!reached(wire,mark,wire.wireId!+1))
  assert.ok(reached(wire,mark,wire.wireId!))
  const roof=destination(city,world,-8,54)!
  assert.ok(reached(roof,roof.pos.clone().add(v(1)),null))
  assert.ok(!reached(roof,roof.pos.clone().add(v(0,-2.4)),null))
  assert.ok(!reached(roof,roof.pos.clone().add(v(0,4)),null))
})

test('todo ponto médio pode ser selecionado, e chega em equilíbrio com direção para avançar',()=>{
  const middle=v(),actor=new MotionController(world)
  for(const line of city.wires) {
    sample(line,.5,middle)
    const points=levels(city,world,middle.x,middle.z)
    const chosen=points.find(p=>p.wireId===line.id)
    assert.ok(chosen,'ausência do fio '+line.id)
    assert.ok(middle.distanceTo(chosen.pos)<.0001)
    for(const yaw of [0,Math.PI,1.05]) {
      const look=landingYaw(city,chosen,yaw)
      actor.teleport(chosen.pos,chosen.wireId,look)
      assert.equal(actor.mode,'wire')
      assert.equal(actor.wireId,line.id)
      const forward=v(Math.sin(look),0,-Math.cos(look))
      assert.ok(actor.facing.dot(forward)>.999)
      assert.equal(actor.events.length,0)
      for(let i=0;i<10;i++)actor.step(idle,1/120)
      assert.equal(actor.mode,'wire')
      assert.ok(middle.distanceTo(actor.pos)<.0001)
      actor.step({...idle,move:forward,look:forward},1/120)
      assert.ok(actor.vel.dot(forward)>0)
    }
  }
})

test('o cursor conserva o nível ao fazer ajuste fino e volta ao padrão em outro lugar',()=>{
  const input=new Controls()
  const game={city,world,player:{pos:v(-220,61,11)},input} as Game
  const cursor=new MapCursor(game)
  assert.ok(cursor.count>=3)
  assert.equal(cursor.target?.pos.y,61)
  for(let i=0;i<cursor.count && cursor.target!.pos.y>0;i++)cursor.cycle()
  assert.ok(cursor.target!.pos.y<0)
  input.key('KeyW',true)
  input.key('KeyW',false)
  cursor.frame(1/60)
  assert.ok(cursor.target!.pos.y<0)
  cursor.set(-8,54)
  assert.equal(cursor.target?.pos.y,10)
  assert.equal(cursor.level,0)
})
