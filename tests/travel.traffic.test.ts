import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { HERO_HEIGHT, HERO_RADIUS } from '../src/motion/controller.ts'
import { trafficState } from '../src/traffic/drivers.ts'
import { arrival, destination } from '../src/free.ts'

function setup() {
  const city=createCityLayout(), world=new CollisionWorld(city)
  const traffic=trafficState(city,world), player=new MotionController(world)
  world.dynamic=traffic.colliders
  const far=city.landmarks.find(m=>m.id==='farol')!.pos
  player.teleport(far)
  traffic.advance(0,player,0)
  return {city,world,player,traffic,far}
}

test('ao voltar de longe, o trânsito da rua de chegada já conta antes de trocar os colisores',()=>{
  const {city,world,player,traffic,far}=setup()
  const initial=traffic.cars.map(c=>new Vector3(c.x,0,c.z))
  const checked=new Set<number>()
  let bends=0, cases=0, distant=0
  for(let sample=0;sample<7;sample++) {
    for(let i=0;i<traffic.cars.length;i++) {
      const car=traffic.cars[i]
      const x=car.x,z=car.z
      const requested=new Vector3(x,0,z)
      const before=traffic.colliders.slice()
      const go=arrival(world,requested,traffic.cars)
      assert.ok(go,'sem alternativa em '+requested.toArray())
      const fromMap=destination(city,world,x,z,traffic.cars)
      assert.ok(fromMap)
      assert.ok(go.distanceTo(requested)<5.8)
      assert.deepEqual(traffic.colliders,before)
      assert.equal(car.x,x)
      assert.equal(car.z,z)
      assert.deepEqual(requested.toArray(),[x,0,z])
      if(world.canStand(requested,HERO_RADIUS,HERO_HEIGHT)) distant++
      player.teleport(go)
      traffic.advance(0,player,0)
      assert.ok(!world.canStand(requested,HERO_RADIUS,HERO_HEIGHT))
      for(const at of [go,fromMap.pos]){
        assert.ok(world.canStand(at,HERO_RADIUS,HERO_HEIGHT),'sobreposição após viagem em '+at.toArray())
        assert.equal(at.y,0)
        assert.ok(world.groundAt(at.x,at.z,at.y+.1)!.solidId>=0)
      }
      if(Math.abs(car.dx*car.dz)>.1)bends++
      player.teleport(far)
      traffic.advance(0,player,0)
      cases++
      checked.add(i)
    }
    for(let tick=0;tick<56;tick++)traffic.advance(1/60,player,0)
  }
  assert.equal(checked.size,initial.length)
  assert.ok(bends>0 && distant>cases*.92)
})

test('um ponto de retorno que ficou ocupado usa uma alternativa e volta a ser exato depois da passagem',()=>{
  const {world,player,traffic}=setup()
  const van=traffic.cars.find(c=>c.kind===2&&c.speed>0)!
  const mark=new Vector3(van.x,0,van.z)
  const fallback=arrival(world,mark,traffic.cars)!
  assert.ok(fallback.distanceTo(mark)>HERO_RADIUS)
  for(let tick=0;tick<600;tick++){
    traffic.advance(1/60,player,0)
    if(traffic.cars.every(c=>Math.hypot(c.x-mark.x,c.z-mark.z)>5))break
  }
  const clear=arrival(world,mark,traffic.cars)
  assert.equal(clear,mark)
})

test('o carro embaixo de um fio não desloca a marca acima do telhado',()=>{
  const {world,traffic}=setup()
  const car=traffic.cars[0]
  const wire=new Vector3(car.x,10,car.z)
  assert.equal(arrival(world,wire,traffic.cars),wire)
})
