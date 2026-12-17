import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { bayRadius, skimHeight } from '../src/city/port.ts'
import { CollisionWorld } from '../src/motion/collision.ts'
import { Controls } from '../src/input.ts'
import type { Game } from '../src/game.ts'
import { destination, withinBay, canPlaceReturn } from '../src/free.ts'
import { MapCursor } from '../src/ui/cursor.ts'
import { Wake } from '../src/render/wake.ts'

const city=createCityLayout()
const world=new CollisionWorld(city)

test('o mapa livre escolhe um apoio real com espaço para o corpo em todo o distrito',()=>{
  let checked=0
  for(let z=-270;z<=270;z+=4) for(let x=-270;x<=270;x+=4) {
    if(Math.hypot(x,z)>bayRadius) continue
    const point=destination(city,world,x,z)
    assert.ok(point,'mapa em '+[x,z])
    assert.ok(point.id==='livre' && point.kind!=='arena')
    const p=point.pos
    assert.ok(Math.hypot(p.x-x,p.z-z)<5.01)
    assert.ok(Math.hypot(p.x,p.z)<=bayRadius-2.49)
    assert.ok(canPlaceReturn(world,p,false))
    checked++
  }
  assert.ok(checked>14000)
  assert.equal(destination(city,world,NaN,12),null)
  assert.equal(destination(city,world,1,Infinity),null)
  assert.equal(destination(city,world,-37,242)?.pos.y,city.waterY+skimHeight)
  assert.equal(destination(city,world,114,-204)?.pos.y,45.81)
  assert.equal(destination(city,world,-8,54)?.pos.y,10)
  assert.equal(destination(city,world,-20,20)?.id,'livre')
  assert.ok(Math.abs(withinBay(1000,0).x-(bayRadius-2.5))<.001)
})

test('uma nova posição de treino exige espaço, apoio fixo ou contato com um cabo',()=>{
  const at=new Vector3(-8,10,54)
  assert.ok(canPlaceReturn(world,at,false))
  assert.equal(canPlaceReturn(world,at.setY(6),false),false)
  assert.equal(canPlaceReturn(world,at.setY(24),false),false)
  const {a,b,sag}=city.wires[0]
  at.lerpVectors(a,b,.5)
  at.y-=sag
  assert.equal(canPlaceReturn(world,at,false),false)
  assert.equal(canPlaceReturn(world,at,true),true)
})

test('cursor conserva toques curtos no teclado e se desloca com passo preciso ou acelerado',()=>{
  const input=new Controls()
  const game={city,world,player:{pos:new Vector3(0,0,0)},input} as Game
  const cursor=new MapCursor(game)
  input.key('KeyW',true)
  input.key('KeyW',false)
  assert.ok(cursor.frame(1/120))
  assert.equal(cursor.target?.pos.z,-1)
  input.key('KeyD',true)
  input.key('ShiftLeft',true)
  for(let n=0;n<120;n++)cursor.frame(1/120)
  assert.ok(cursor.target!.pos.x>230)
  for(let n=0;n<120;n++)cursor.frame(1/120)
  assert.ok(cursor.target!.pos.x<=bayRadius-2.5)
})

test('a espuma acompanha curvas sem unir dois saltos e some quando outro local é escolhido',()=>{
  const wake=new Wake()
  const g=wake.mesh.geometry, p=new Vector3(),v=new Vector3(0,0,-20)
  for(let i=0;i<350;i++) {
    const t=i/120
    v.set(20*Math.sin(1.2*t),0,-20*Math.cos(1.2*t))
    p.addScaledVector(v,1/120)
    wake.update(t,-2.6,p,v,i<75||i>260,1)
  }
  assert.ok(g.drawRange.count>0 && g.drawRange.count<=74*6)
  const positions=g.getAttribute('position')
  for(let j=0;j<g.drawRange.count;j+=6) {
    const a=g.index!.getX(j),b=g.index!.getX(j+2)
    const u=new Vector3().fromBufferAttribute(positions,a)
    const w=new Vector3().fromBufferAttribute(positions,b)
    assert.ok(u.distanceTo(w)<2)
    assert.ok(u.y>-2.6 && u.y<-2.52)
  }
  assert.ok(wake.contact.visible)
  wake.update(6,-2.6,p,v,false,1)
  assert.ok(!wake.mesh.visible && !wake.contact.visible)
  wake.update(7,-2.6,p,v.set(0,0,0),true,1)
  assert.ok(wake.contact.visible && !wake.mesh.visible)
  assert.ok(Math.abs(wake.contact.position.y+2.565)<.001)
  wake.clear()
  assert.equal(g.drawRange.count,0)
  wake.dispose()
})
