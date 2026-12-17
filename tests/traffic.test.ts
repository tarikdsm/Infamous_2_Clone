import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { InstancedMesh, Vector3 } from 'three'
import { createCityLayout } from '../src/city/index.ts'
import { populate } from '../src/life/walks.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { createTraffic } from '../src/traffic/index.ts'
import { gapTo, trafficState } from '../src/traffic/drivers.ts'
import { roads, sample } from '../src/traffic/roads.ts'

const city=createCityLayout()
function setup(){
  const world=new CollisionWorld(city), player=new MotionController(world)
  const state=trafficState(city,world)
  const van=state.cars.find(c=>c.kind===2 && c.z>10 && c.z<20 && Math.abs(c.x)<3)!
  const input={move:new Vector3(),look:new Vector3(0,0,-1),jumpPressed:false,jumpHeld:false,
    dashPressed:false,slamPressed:false,sprint:false,drop:false}
  world.dynamic=state.colliders
  return {state,world,player,van,input}
}

test('all six circuits clear the city and stay outside every pedestrian corridor, including corners',()=>{
  const world=new CollisionWorld(city)
  const tracks=roads(city,world)
  const sidewalks=new Set(populate(city,world).map(p=>p.walk))
  const p={x:0,z:0,dx:0,dz:0,turn:0},at=new Vector3()
  assert.equal(tracks.length,6)
  for(const track of tracks){
    assert.ok(track.stops.length)
    for(let i=0;i<track.x.length;i++) {
      // Validate in between the samples used by the route builder.
      sample(track,(i+.5)*.36,p)
      assert.ok(Math.abs(Math.hypot(p.dx,p.dz)-1)<.005)
      for(const end of [-2.28,-1.14,0,1.14,2.28]) {
        at.set(p.x+end*p.dx,0,p.z+end*p.dz)
        assert.ok(world.canStand(at,1.04,2.33),track.name)
        assert.equal(world.groundAt(at.x,at.z,.1)?.y,0)
      }
      for (const walk of sidewalks) {
        if(Math.abs(walk.cx-p.x)>20 || Math.abs(walk.cz-p.z)>20) continue
        for(let j=0;j<walk.path.length;j+=4){
          // Van half-diagonal, walker radius, avoidance and interpolation tolerance.
          const d2=(walk.path[j]-p.x)**2+(walk.path[j+1]-p.z)**2
          assert.ok(d2>3.65**2)
        }
      }
    }
    sample(track,track.length,p)
    assert.equal(p.x,track.x[0])
    assert.equal(p.z,track.z[0])
  }
})

test('driver brakes for a pedestrian, holds a queue without collisions, then resumes through the loop',()=>{
  const {state,van,player}=setup()
  player.teleport(new Vector3(van.x,0,van.z+10))
  const n=state.cars.length
  assert.ok(n>=40)
  assert.equal(new Set(state.cars.map(c=>c.kind)).size,4)
  let stops=0
  for(let i=0;i<2400;i++){
    state.advance(.05,player,1)
    for(const car of state.cars) {
      const ahead=car.lead
      assert.ok(gapTo(car.d,ahead.d,car.track)>(car.model.length+ahead.model.length)*.5+2.57)
      if(car.waiting>0) {
        assert.equal(car.speed,0)
        assert.ok(car.brakes)
        stops++
      }
    }
  }
  assert.ok(stops>n)
  const clearance=player.pos.z-van.z-van.model.length*.5
  assert.ok(clearance>1 && clearance<1.5)
  assert.equal(van.speed,0)
  assert.ok(state.cars.filter(c=>c.track===van.track && c.speed===0).length>3)
  const start=van.mileage
  player.teleport(city.spawn)
  for(let i=0;i<1000;i++) state.advance(.1,player,0)
  assert.ok(van.mileage-start>van.track.length)
})

test('player lands on the cabin, remains supported and can jump off again',()=>{
  const {state,van,player,world,input}=setup()
  player.teleport(new Vector3(van.x,van.model.roof+1,van.z))
  player.vel.y=-4
  state.advance(0,player,0)
  const roof=world.raycast(player.pos,new Vector3(0,-1,0),2)
  assert.ok(roof && roof.solidId<0 && Math.abs(roof.distance-1)<1e-6)
  for(let i=0;i<240;i++){
    player.step(input,1/120)
    state.advance(1/120,player,0)
  }
  assert.equal(player.pos.y,van.model.roof)
  assert.equal(player.mode,'ground')
  assert.equal(van.mileage,0)
  input.jumpPressed=true
  input.move.x=1
  player.step(input,1/120)
  input.jumpPressed=false
  for(let i=0;i<80;i++) {
    state.advance(1/120,player,0)
    player.step(input,1/120)
  }
  assert.ok(player.pos.x>van.x+2.5)
  assert.ok(player.pos.y>van.model.roof)
})

test('sideways dash at a long frame interval hits the flank and the driver waits',()=>{
  const {state,van,player,world,input}=setup()
  player.teleport(new Vector3(-4.5,0,van.z))
  state.advance(0,player,0)
  input.move.x=1
  for(let i=0;i<12;i++){
    input.dashPressed=i===0
    player.step(input,.125)
    state.advance(.125,player,0)
    assert.ok(world.canStand(player.pos,.32,1.78))
    assert.ok(player.pos.x<van.x-1)
  }
  assert.equal(van.speed,0)
  assert.equal(van.mileage,0)
})

test('the taxi sign and pickup cargo support landings above the chassis',()=>{
  for(const kind of [1,3]) {
    const {state,player,input}=setup()
    const car=state.cars.find(c=>c.kind===kind && c.turn===0 && c.z>70)!
    const along=kind===1 ? .24 : car.model.cabinRear-.484
    const top=kind===1 ? car.model.roof+.186 : car.model.bonnet+.381
    player.teleport(new Vector3(car.x+car.dx*along,top+.65,car.z+car.dz*along))
    state.advance(0,player,0)
    for(let i=0;i<120;i++) {
      player.step(input,1/120)
      state.advance(1/120,player,0)
    }
    assert.equal(player.mode,'ground')
    assert.equal(player.pos.y,top)
    assert.equal(car.mileage,0)
  }
})

test('a fast crossing between predictions is detected before the body reaches the lane',()=>{
  const {state,van,player}=setup()
  player.teleport(new Vector3(van.x-3.1,0,van.z))
  player.mode='dash'
  player.vel.x=35
  state.advance(.125,player,0)
  assert.equal(van.speed,0)
  assert.equal(van.mileage,0)
})

test('fast travel only refreshes the local collider set and keeps persistent vehicle identities',()=>{
  const {state,van,player,world}=setup()
  player.pos.set(van.x,4,van.z)
  state.advance(0,player,0)
  const before=state.colliders.slice()
  assert.ok(before.length>0)
  assert.equal(new Set(before.map(c=>c.id)).size,before.length)
  player.pos.set(156,0,-39)
  state.advance(0,player,0)
  assert.equal(state.colliders,world.dynamic)
  assert.ok(!before.some(c=>state.colliders.includes(c)))
  player.pos.set(van.x,4,van.z)
  state.advance(0,player,0)
  for(let i=0;i<before.length;i++) assert.equal(state.colliders[i],before[i])
  assert.ok(state.cars.every(c=>c.mileage===0))
})

test('traffic uses bounded instanced batches, finite transforms and disposable geometry',()=>{
  const world=new CollisionWorld(city)
  const traffic=createTraffic(city,world)
  const player=new MotionController(world)
  player.teleport(new Vector3(-1,0,22))
  let previous=0
  for (const quality of ['low','medium','high','ultra'] as const) {
    traffic.update(0,0,player.pos,player,quality,.7,.2)
    let triangles=0, calls=0
    for (const m of traffic.root.children) {
      assert.ok(m instanceof InstancedMesh)
      if(!m.visible) continue
      calls++
      assert.ok(m.count<=m.instanceMatrix.count)
      assert.ok(m.instanceMatrix.array.every(Number.isFinite))
      triangles+=m.geometry.index!.count*m.count/3
    }
    assert.ok(calls<=10)
    // The parked camera sees one close van and three mid-distance cars on Ultra.
    assert.ok(triangles>=previous && triangles<85000)
    previous=triangles
  }
  traffic.dispose()
  assert.equal(traffic.root.children.length,0)
  assert.equal(traffic.colliders.length,0)
})
