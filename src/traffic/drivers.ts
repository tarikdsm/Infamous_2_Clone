import { Vector3 } from 'three'
import type { CityLayout, MotionState, Queries } from '../contracts.ts'
import type { Collider } from '../motion/collision.ts'
import { randomStream } from '../city/layout.ts'
import { roads, sample, type Track, type Point } from './roads.ts'
import { Passenger } from './ride.ts'

export interface Model {
  width:number
  length:number
  roof:number
  bonnet:number
  cabinFront:number
  cabinRear:number
  wheel:number
  axle:number
}

// Forward distances from the centre are positive. The front of each visual mesh points down -Z.
export const models:Model[]=[
  {width:1.62,length:3.72,roof:1.48,bonnet:.79,cabinFront:.68,cabinRear:-1.31,wheel:.291,axle:1.16},
  {width:1.72,length:4.36,roof:1.43,bonnet:.78,cabinFront:.69,cabinRear:-1.19,wheel:.315,axle:1.37},
  {width:1.79,length:4.71,roof:2.14,bonnet:1.11,cabinFront:1.27,cabinRear:-2.28,wheel:.342,axle:1.52},
  {width:1.74,length:4.41,roof:1.67,bonnet:.92,cabinFront:.83,cabinRear:-.53,wheel:.34,axle:1.43},
]

export interface Vehicle extends Point {
  kind:number
  model:Model
  paint:number
  track:Track
  mileage:number
  d:number
  speed:number
  limit:number
  nextStop:number
  waiting:number
  brakes:boolean
  indicator:boolean
  alarm:number
  timeGap:number
  lead:Vehicle
  sections:Collider[]
}

export function fleet(city:CityLayout,world:Queries) {
  const rng=randomStream(387)
  const cars:Vehicle[]=[]
  for (const track of roads(city,world)) {
    const count=Math.round(track.length/(track.name==='Mercado' ? 35 : 49))
    const first=cars.length
    for(let i=0;i<count;i++) {
      const kind = (i + first + Math.floor(rng()*2))%models.length
      const limit=7.2+rng()*2.56
      const d=track.length*(i+.31+rng()*.27)/count
      const sections=Array.from({length:kind===1 || kind===3 ? 5 : 4},(_,j)=>({
        id:-10000-5*cars.length-j,min:new Vector3(),max:new Vector3(),radius:0,climbable:false,
        // Only the two cabin sides accept a deliberate handhold. Keep all
        // sections out of automatic wall climbing, including the cabin.
        kind:j===1 || j===2 ? 'vehicle' as const : undefined,
        local:{x:0,z:0,dx:1,dz:0,min:new Vector3(),max:new Vector3(),radius:0},
      }))
      const car: Vehicle = {
        kind, model:models[kind], paint:Math.floor(rng()*10), track,
        x:0,z:0,dx:0,dz:0,turn:0,d,mileage:0,limit,speed:limit*.67,
        waiting:0, nextStop:track.stops.find(s=>s>d) ?? track.stops[0],
        timeGap:.73+rng()*.5,brakes:false,indicator:false,alarm:0,sections,lead:cars[first],
      }
      sample(track,d,car)
      cars.push(car)
    }
    for(let i=0;i<count;i++) cars[first+i].lead=cars[first+(i+1)%count]
  }
  return cars
}

export const gapTo=(d:number,target:number,track:Track)=>target>=d ? target-d : target+track.length-d

// Use oriented sections for support, rays and sweeps. The world AABB is only
// for finding nearby candidates. Its corners can overhang the bonnet in a turn.
function slice(car: Vehicle, pose:Point, id:number, from:number, to:number, top:number, width:number) {
  const half=(to-from)*.5, center=(to+from)*.5
  const box=car.sections[id]
  const local=box.local!
  const inv=1/Math.sqrt(pose.dx*pose.dx+pose.dz*pose.dz)
  local.dx=pose.dx*inv
  local.dz=pose.dz*inv
  local.x=pose.x+center*local.dx
  local.z=pose.z+center*local.dz
  local.min.set(-half,0,-width)
  local.max.set(half,top,width)
  const w=Math.abs(local.dz)*width+Math.abs(local.dx)*half
  const d=Math.abs(local.dx)*width+Math.abs(local.dz)*half
  box.min.set(local.x-w,0,local.z-d)
  box.max.set(local.x+w,top,local.z+d)
}

export function updateSections(car:Vehicle,pose:Point=car) {
  const {length,width,roof,bonnet,cabinFront,cabinRear}=car.model
  const middle=(cabinFront+cabinRear)*.5
  slice(car,pose,0,-length*.5,cabinRear,car.kind===3 ? bonnet+.143 : bonnet+.06,width*.483)
  slice(car,pose,1,cabinRear,middle,roof,width*.442)
  slice(car,pose,2,middle,cabinFront,roof,width*.442)
  slice(car,pose,3,cabinFront,length*.5,bonnet,width*.483)
  if(car.kind===1) slice(car,pose,4,.142,.338,roof+.186,.268)
  if(car.kind===3) slice(car,pose,4,cabinRear-.751,cabinRear-.218,bonnet+.381,.605)
}

// Clip the player's swept path against each section of the lane. This includes the entire
// crossing interval, even when a dash or a slam skips the lane between two predicted points.
function clearance(car:Vehicle,actor:MotionState,probe:Point) {
  const {pos,vel}=actor
  const half=car.model.length*.5, side=car.model.width*.5
  const height=car.model.roof+1.68
  const range=car.speed*car.speed/7.4+6.4
  let enter=0, leave=actor.mode==='dash' ? .19 : .8
  if(vel.y===0) {
    if(pos.y>height || pos.y<-.48) return Infinity
  } else {
    const a=(-.48-pos.y)/vel.y,b=(height-pos.y)/vel.y
    enter=Math.max(enter,Math.min(a,b))
    leave=Math.min(leave,Math.max(a,b))
    if(enter>leave) return Infinity
  }
  for(let d=0;d<range;d+=.81) {
    sample(car.track,car.d+d,probe)
    const dx=pos.x-probe.x, dz=pos.z-probe.z
    const across=dx*probe.dz-dz*probe.dx, speed=vel.x*probe.dz-vel.z*probe.dx
    // Extra safety margin for the chassis overhang on a bend.
    const diagonal=d===0 ? Math.abs(probe.dx*probe.dz) : 0
    const margin=side+.96+diagonal*.63
    let first=enter,last=leave
    if(speed===0) {
      if(Math.abs(across)>margin) continue
    } else {
      const a=(-margin-across)/speed,b=(margin-across)/speed
      first=Math.max(first,Math.min(a,b))
      last=Math.min(last,Math.max(a,b))
      if(first>last) continue
    }
    const along=dx*probe.dx+dz*probe.dz, forward=vel.x*probe.dx+vel.z*probe.dz
    const near=along+forward*(forward<0 ? last : first)
    const far=along+forward*(forward<0 ? first : last)
    if(far < -half-.69-diagonal || near>half+1.81) continue
    return Math.max(0,d+near-half-1.13)
  }
  return Infinity
}

export function drive(car:Vehicle,dt:number,player:MotionState,storm:number,probe:Point,passenger?:Passenger) {
  const {track,lead}=car
  const speed=car.speed
  const stop=gapTo(car.d,car.nextStop,track)
  const gap=gapTo(car.d,lead.d,track) - .5*(lead.model.length+car.model.length) - 2.61
  const px=player.pos.x-car.x,pz=player.pos.z-car.z
  const riding=passenger?.car===car
  const above=passenger && player.pos.y>=car.model.roof+(car.kind===1 ? .186 : 0)
  const free=!riding && !above && px*px+pz*pz < 31*31 && player.pos.y<20 ? clearance(car,player,probe) : Infinity
  const braking=4.1-1.08*storm
  const room=Math.max(0,Math.min(stop,gap,free))
  const bend=track.turn
  const s=Math.floor(car.d/track.length*bend.length)
  car.indicator=!!(car.turn || bend[(s+18)%bend.length] || bend[(s+36)%bend.length])
  let target=car.limit*(1-storm*.22)
  if(car.indicator) target=Math.min(target,4.35)
  target=Math.min(target,Math.sqrt(2*braking*Math.min(stop,free)),
    Math.sqrt(Math.max(0,lead.speed*lead.speed+2*braking*gap)))
  if(car.waiting>0) {
    car.waiting=Math.max(0,car.waiting-dt)
    target=0
  }
  if(riding) car.alarm=0
  else if(free<.18) car.alarm=.57
  else car.alarm=Math.max(0,car.alarm-dt)
  if(car.alarm>0) target=0
  car.speed=Math.min(speed+2.48*dt,Math.max(target,speed-(free<5 ? 9.8 : 6.21)*dt))
  let travel=Math.min(room,dt*(speed+car.speed)*.5)
  if(riding && travel>0) {
    sample(track,car.d+travel,probe)
    updateSections(car,probe)
    if(!passenger.move(car,probe,player,dt)) {
      updateSections(car)
      travel=0
      car.speed=0
    }
  }
  if(travel>=room) car.speed=0
  if(stop-travel<.008) {
    car.nextStop=track.stops[(track.stops.indexOf(car.nextStop)+1)%track.stops.length]
    car.speed=0
    car.waiting=car.timeGap
  }
  car.brakes=car.speed<.23 || car.speed<speed-.001 || car.waiting>0
  car.d=(car.d+travel)%track.length
  car.mileage+=travel
  sample(track,car.d,car)
}

export function trafficState(city:CityLayout,world:Queries) {
  const cars=fleet(city,world), colliders:Collider[]=[]
  const passenger=new Passenger(world,cars,colliders)
  const probe:Point={x:0,z:0,dx:0,dz:0,turn:0}
  function refresh(player:MotionState) {
    let n=0
    for(let i=0;i<cars.length;i++) {
      const car=cars[i]
      const dx=car.x-player.pos.x,dz=car.z-player.pos.z
      if(dx*dx+dz*dz>26*26) continue
      updateSections(car)
      for(let j=0;j<car.sections.length;j++) colliders[n++]=car.sections[j]
    }
    colliders.length=n
  }
  function step(dt:number,player:MotionState,storm:number,allowRide=true) {
    if(!allowRide || !dt) passenger.reset()
    let left=Number.isFinite(dt) ? Math.min(dt,.125) : 0
    while(left>1e-8) {
      const substep=Math.min(left,1/60)
      if(allowRide) passenger.contact(player)
      for(let i=0;i<cars.length;i++) drive(cars[i],substep,player,storm,probe,allowRide ? passenger : undefined)
      left-=substep
      if(left>1e-8 && allowRide) refresh(player)
    }
    refresh(player)
  }
  return {
    cars,colliders,
    get riding(){ return !!passenger.car },
    get rideCar(){ return passenger.car },
    get rideVelocity(){ return passenger.velocity },
    step,
    // Standalone traffic previews have no coupled locomotion tick. Their
    // player is an external obstacle and never moved by a visual update.
    advance(dt:number,player:MotionState,storm:number) {
      step(dt,player,storm,false)
    },
  }
}
