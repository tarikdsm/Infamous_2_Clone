import assert from 'node:assert/strict'
import test from 'node:test'
import { CustomBlending, InstancedMesh, OneFactor, ZeroFactor, type ShaderMaterial } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { createHero } from '../src/hero/index.ts'
import { vehicle } from '../src/traffic/models.ts'
import { roofHeight } from '../src/traffic/roof.ts'
import { fleet, type Vehicle } from '../src/traffic/drivers.ts'
import { createTraffic } from '../src/traffic/index.ts'
import { vehicleScene } from '../src/traffic/render.ts'
import { Suspension } from '../src/traffic/suspension.ts'
import { idle, near, v } from './motion.fixtures.ts'

const dt=1/120
function setup(){
  const city=createCityLayout(),world=new CollisionWorld(city)
  const cars=fleet(city,world)
  const player=new MotionController(world)
  const suspension=new Suspension(cars)
  const place=(car:Vehicle,x:number,z:number,speed:number)=>{
    player.teleport(v(car.x-x*car.dz-z*car.dx,car.model.roof,car.z+x*car.dx-z*car.dz))
    Object.assign(player,{mode:'ground',landingSpeed:speed})
  }
  return {cars,player,suspension,place}
}

test('suspensão | carga lateral, absorção do impacto e retorno após saltar',()=>{
  const {cars,player,suspension,place}=setup()
  const car=cars.find(c=>c.kind===0)!
  const i=cars.indexOf(car)
  const run=(side:number,speed:number)=>{
    suspension.reset()
    place(car,side,.3,speed)
    let peak=0,roll=0,settled=0,rebound=0
    for(let j=0;j<290;j++){
      if(j===112){
        player.mode='air'
        player.events.push('jump')
      }
      suspension.step(dt,j<112?car:null,player)
      suspension.begin(1)
      const pose=suspension.sample(i,car,0,0,0)
      if(j<112 && pose.x<peak){peak=pose.x;roll=pose.y}
      if(j===111)settled=pose.x
      if(j===112){
        assert.ok(pose.x<settled)
        assert.ok(suspension.offset.y<-.004)
      }
      if(j>112)rebound=Math.max(rebound,pose.x)
      if(j>125)assert.equal(suspension.offset.length(),0)
      if(j===289)assert.equal(pose.length(),0)
    }
    assert.ok(rebound>.0007 && rebound<.004)
    near(settled,-.0067,.0001)
    return {peak,roll}
  }
  const left=run(-.52,13),right=run(.52,13)
  assert.ok(left.roll>.006 && right.roll<-.006)
  near(left.peak,right.peak)
  const easy=run(-.52,2)
  assert.ok(left.peak<easy.peak-.004)
})

test('suspensão | botas e luvas seguem a transformação do shader enquanto giram os quatro perfis',()=>{
  const {cars,player,suspension,place}=setup()
  for(const [index,car] of cars.entries()){
    car.dx=.6;car.dz=.8
    const z=-(car.model.cabinFront+car.model.cabinRear)/2
    for(const side of [-1,1]) for(const mantle of [false,true]){
      suspension.reset()
      const x=side*(mantle?car.model.width*.442:.48)
      place(car,x,z,17)
      if(mantle){
        player.mode='mantle'
        player.progress=.29
        player.pos.x-=side*.4*car.dz
        player.pos.z+=side*.4*car.dx
        player.pos.y-=.71
      }
      for(let j=0;j<16;j++)suspension.step(dt,car,player)
      for(const fraction of [0,.23,.8,1]){
        suspension.begin(fraction)
        const pose=suspension.sample(index,car,-.007,-side*.023,.014)
        const p=v(x,car.model.roof-.022-.38,z)
        const delta=p.clone().applyAxisAngle(v(0,0,1),pose.y)
          .applyAxisAngle(v(1,0,0),-pose.z).sub(p)
        const world=v(-car.dz*delta.x-car.dx*delta.z,pose.x+delta.y,car.dx*delta.x-car.dz*delta.z)
        assert.ok(world.distanceTo(suspension.offset)<1e-10)
        const maxTravel=[.033,.033,.041,.046][car.kind]
        for(const wheel of [-1,1])for(const axle of [-1,1]){
          const depression=-pose.x+pose.y*wheel*(car.model.width*.5-.015)+pose.z*axle*car.model.axle
          assert.ok(depression<=maxTravel+1e-9)
        }
      }
    }
  }
})

test('suspensão | a abertura da base das botas também acompanha o teto curvo do compacto',()=>{
  const {cars,player,suspension,place}=setup()
  const car=cars.find(c=>c.kind===0)!
  car.x=car.z=car.dx=0
  car.dz=-1
  const i=cars.indexOf(car)
  const shell=vehicle(0,true)
  const height=roofHeight(shell,car.model),maps=[height]
  const rideFloor=(x:number,z:number)=>suspension.floor(maps,x,z)
  const hero=createHero()
  place(car,.38,.315,17)
  for(let j=0;j<120;j++){
    suspension.step(dt,car,player)
    hero.root.position.copy(player.pos)
    hero.update(dt,{mode:'ground',velocity:v(),rideVelocity:v(0,0,-6),rideFloor,
      landingSpeed:j===0?17:undefined,progress:0,charge:1})
    suspension.begin(1)
    const pose=suspension.sample(i,car,0,0,0)
    hero.root.position.add(suspension.offset)
    if(j<10)continue
    for(const boot of [hero.sockets.leftFoot,hero.sockets.rightFoot]){
      const q=boot.getWorldPosition(v())
      q.y-=.402+pose.x
      q.applyAxisAngle(v(1,0,0),pose.z).applyAxisAngle(v(0,0,1),-pose.y)
      q.y+=.402
      near(q.y,car.model.roof+height(q.x,q.z),.008)
    }
  }
  shell.dispose()
  hero.dispose()
})

test('suspensão | a pose visual não acumula movimento no controlador nem no teleporte',()=>{
  const city=createCityLayout(),world=new CollisionWorld(city)
  const traffic=createTraffic(city,world),player=new MotionController(world)
  world.dynamic=traffic.colliders
  const van=traffic.cars.find(c=>c.kind===2 && c.z>10 && c.z<20 && Math.abs(c.x)<3)!
  const eye=v(van.x+4,3,van.z+4)
  player.teleport(v(van.x+.48,van.model.roof+.8,van.z+.44))
  player.vel.y=-11
  traffic.update(0,0,eye,player,'ultra',0,0)
  for(let i=0;i<36;i++){
    player.step(idle,dt)
    traffic.step(dt,player,0)
    const position=player.pos.clone()
    for(const t of [0,.5,1]){
      traffic.present(i*dt,eye,'ultra',0,0,t)
      assert.deepEqual(player.pos,position)
    }
  }
  assert.ok(traffic.riding && traffic.rideOffset.length()>.001)
  near(player.pos.y,van.model.roof)
  traffic.step(dt,player,0,false)
  traffic.present(.4,eye,'ultra',0,0)
  assert.equal(traffic.rideOffset.length(),0)
  traffic.step(dt,player,0)
  traffic.present(.41,eye,'ultra',0,0)
  assert.ok(traffic.rideOffset.length()>0)
  traffic.update(0,.42,eye,player,'ultra',0,0)
  assert.equal(traffic.rideOffset.length(),0)
  traffic.dispose()
})

test('chuva | só lança borrifo quando o pneu gira perto, sem desenho extra nem alterar a máscara de reflexos',()=>{
  const {cars}=setup(),car=cars[0]
  const scene=vehicleScene([car])
  const road=scene.root.children.find(m=>m.name==='Reflexos no asfalto') as InstancedMesh
  const material=road.material as ShaderMaterial
  assert.equal(material.blending,CustomBlending)
  assert.equal(material.blendSrcAlpha,ZeroFactor)
  assert.equal(material.blendDstAlpha,OneFactor)
  assert.equal(material.depthWrite,false)
  const count=(speed:number,rain:number,d:number,reduced=false,quality:'low'|'medium'|'high'|'ultra'='ultra')=>{
    car.speed=speed
    scene.present(1,v(car.x+d,1,car.z),quality,rain,0,1,reduced)
    assert.ok(road.visible && road.count===1)
    return road.geometry.drawRange.count/3
  }
  assert.equal(count(7,0,4),2)
  assert.equal(count(0,1,3),2)
  assert.equal(count(7,1,35),2)
  assert.equal(count(7,1,5,true),2)
  assert.equal(count(7,1,5,false,'low'),2)
  assert.equal(count(7,1,5,false,'medium'),34)
  assert.equal(count(7,1,5,false,'high'),66)
  assert.equal(count(7,1,5),98)
  const attrs=road.geometry.getAttribute('footprint')
  near(attrs.getX(0),2*car.model.axle/car.model.length,1e-6)
  assert.ok(attrs.getZ(0)>.94)
  assert.equal(count(7,0,4),2)
  scene.dispose()
})
