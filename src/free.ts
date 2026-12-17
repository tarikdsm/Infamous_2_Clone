import { Vector3 } from 'three'
import type { CityLayout, Landmark, Queries } from './contracts.ts'
import type { CollisionWorld } from './motion/collision.ts'
import { sample } from './motion/wires.ts'
import { ferryPlan } from './ferry/plan.ts'
import type { Passage } from './ferry/chart.ts'
import type { Vehicle } from './traffic/drivers.ts'
import { bayRadius } from './city/port.ts'
import { xWest,xEast,zNorth,zSouth,hall,gallery,bell,roof } from './city/estacao-plan.ts'
import { HERO_HEIGHT, HERO_RADIUS } from './motion/controller.ts'

/** Both map input methods use the same playable edge, with a little room
 * left to turn the camera around on arrival. */
export function withinBay(x:number,z:number) {
  const k=Math.min(1,(bayRadius-2.5)/Math.max(1,Math.hypot(x,z)))
  return {x:x*k,z:z*k}
}

export function overBridge(x:number,z:number) {
  const span = x>=-232 && x<=-207 && z>=-120 && z<=72.8
  const stairs = x>=-220 && x<=-168 && z>=-118 && z<=-106
  return span || stairs
}

export function overStation(x:number,z:number) {
  return x>=xWest && x<=xEast && z>=zNorth && z<=zSouth ||
    x>=76 && x<=84 && z>=168 && z<=zNorth
}

type Fleet=readonly Readonly<Vehicle>[]

// The physics broad phase follows the current player. During travel these
// poses are authoritative even when the destination is several blocks away.
// Leave a little shoulder room at bumpers and mirrors, including on bends.
function blockingCar(cars:Fleet,p:Vector3) {
  if(p.y>2.6 || p.y+HERO_HEIGHT<0) return
  for(const car of cars) {
    const dx=p.x-car.x, dz=p.z-car.z
    if(dx*dx+dz*dz>16 || p.y>car.model.roof+.22)continue
    const length=Math.hypot(car.dx,car.dz)
    if(Math.abs(dx*car.dx+dz*car.dz)<(car.model.length*.5+.62)*length &&
      Math.abs(dz*car.dx-dx*car.dz)<(car.model.width*.5+.57)*length) return car
  }
}

/** Resolve a crowded street without moving the requested mark or the traffic.
 * Probe sideways first to avoid spawning directly in front of a moving car. */
export function arrival(world:Queries,requested:Vector3,cars:Fleet):Vector3|null {
  const car=blockingCar(cars,requested)
  if(!car)return world.canStand(requested,HERO_RADIUS,HERO_HEIGHT) ? requested : null
  const bearing=Math.atan2(car.dx,-car.dz)
  const side=Math.cos(bearing)*(requested.x-car.x)+Math.sin(bearing)*(requested.z-car.z)
  const closest=bearing+(side<0?Math.PI:0)
  const point=new Vector3()
  for(const distance of [.45,.85,1.3,1.68,2.17,2.83,3.67,4.62,5.5]){
    for(let i=0;i<16;i++){
      const angle=closest+Math.PI*(i%2+(i>>1)/8)
      point.copy(requested)
      point.x+=distance*Math.cos(angle)
      point.z+=distance*Math.sin(angle)
      if(blockingCar(cars,point)||!world.canStand(point,HERO_RADIUS+.03,HERO_HEIGHT)) continue
      const floor=world.groundAt(point.x,point.z,point.y+.02)
      if(floor && floor.solidId>=0 && Math.abs(floor.y-point.y)<.025) return point.setY(floor.y)
    }
  }
  return null
}

export interface Landing extends Landmark {
  ferryOffset?: number
  wireId?: number
}

function stationLevel(y:number) {
  if(Math.abs(y-bell)<.01)return 'Torre da estação'
  if(Math.abs(y-gallery)<.01)return 'Mezanino'
  if(Math.abs(y-hall)<.01)return 'Salão da estação'
  if(y>=roof)return 'Teto da estação'
  return 'Estação das Marés'
}

function surface(city:CityLayout,pos:Vector3,id:number):Landing {
  const kind=city.solids.find(s=>s.id===id)?.kind
  const name=kind==='water'?'Baía do Farol':kind==='tree'?'Copa da árvore':kind==='vehicle'?'Veículo estacionado':
    kind==='bridge'?(overStation(pos.x,pos.z)?stationLevel(pos.y):overBridge(pos.x,pos.z)?'Ponte das Velas':'Porto'):kind==='building'||kind==='roof'?'Cobertura':
    kind==='facade'?'Marquise':kind==='ground'?'Rua':!kind?'Poste':'Apoio'
  return {id:'livre',kind:'district',name,pos,radius:3}
}

/** Choose an actual walkable surface. Use a small radial search to avoid
 * wedging a shoulder in a wall beside a rooftop, awning or mast. */
export function destination(city:CityLayout,world:Queries,x:number,z:number,cars:Fleet=[],ferry?:Passage):Landing|null {
  if(!Number.isFinite(x) || !Number.isFinite(z)) return null
  for (let i=0;i<=36;i++) {
    const distance=i ? i<=12?.48:i<=24?1.13:2.5 : 0
    const angle=i*Math.PI/6
    const p=withinBay(x+Math.sin(angle)*distance,z+Math.cos(angle)*distance)
    let support=world.groundAt(p.x,p.z,128)
    const floating=support && ferry?.owns(support.solidId)
    if(support && support.solidId<0 && !floating) support=world.groundAt(p.x,p.z,.1)
    if(!support || (support.solidId<0 && !floating)) continue
    const pos=arrival(world,new Vector3(p.x,support.y,p.z),cars)
    if(!pos || !world.canStand(pos,HERO_RADIUS+.025,HERO_HEIGHT+.04)) continue
    if(floating && ferry) return {id:'livre',kind:'port',name:ferryPlan.name,pos,radius:3,ferryOffset:pos.x-ferry.x}
    return surface(city,pos,support.solidId)
  }
  return null
}

/** Keep the ordinary roof or street as the default. Wires follow in order
 * of cursor distance. Then descend through the real, unobstructed floors.
 * A point below an overhang is legal. A point inside a solid never is. */
export function levels(city:CityLayout,world:CollisionWorld,x:number,z:number,cars:Fleet=[],ferry?:Passage):Landing[] {
  const top=destination(city,world,x,z,cars,ferry)
  if(!top) return []
  const {x:cx,z:cz}=withinBay(x,z)
  const cursor=new Vector3(cx,0,cz)
  const nearby=new Map<number,{point:Landing,d2:number}>()
  const reach=3.4
  for(const line of world.wires.query(cx,cz,reach)){
    // Give a pole or an insulator its own landing, just shy of the junction.
    const margin=Math.min(.18,.72/line.lengthXZ)
    const t=Math.max(margin,Math.min(1-margin,line.project(cursor)))
    const pos=sample(line,t,new Vector3())
    const d2=(pos.x-cx)**2+(pos.z-cz)**2
    if(d2>reach*reach || d2>=(nearby.get(line.id)?.d2??Infinity))continue
    if(!world.canStand(pos,HERO_RADIUS,HERO_HEIGHT)) continue
    nearby.set(line.id,{point:{id:'livre',kind:'district',name:'Fio elétrico',pos,radius:3,wireId:line.id},d2})
  }
  const result=[top]
  for(const {point} of [...nearby.values()].sort((a,b)=>a.d2-b.d2 || b.point.pos.y-a.point.pos.y)){
    result.push(point)
  }
  const p=top.pos
  let previous=p.y
  while(previous>city.waterY){
    const below=world.groundAt(p.x,p.z,previous-.012)
    if(!below || below.y>=previous)break
    previous=below.y
    if(below.solidId<0) continue
    const pos=arrival(world,new Vector3(p.x,below.y,p.z),cars)
    if(pos && world.canStand(pos,HERO_RADIUS,HERO_HEIGHT)) result.push(surface(city,pos,below.solidId))
  }
  return result
}

/** On a chosen conductor, forward on arrival follows the span.
 * Near a junction prefer the part long enough for a running start. */
export function landingYaw(city:CityLayout,point:Landing,yaw:number) {
  if(point.wireId===undefined) return yaw
  const line=city.wires.find(w=>w.id===point.wireId)
  if(!line)return yaw
  const angle=Math.atan2(line.b.x-line.a.x,line.a.z-line.b.z)
  const nearA=point.pos.distanceToSquared(line.a)<6.25
  const nearB=point.pos.distanceToSquared(line.b)<6.25
  if(nearA!==nearB)return nearA ? angle : angle+Math.PI
  return Math.cos(angle-yaw)<0 ? angle+Math.PI : angle
}

/** Neighbouring levels often sit within the ordinary destination radius. */
export function reached(point:Landing,feet:Vector3,wireId:number|null) {
  if(feet.distanceToSquared(point.pos)>=3.8**2)return false
  if(point.id!=='livre')return true
  if(point.wireId!==undefined) return point.wireId===wireId
  return Math.abs(feet.y-point.pos.y)<1.45
}

export interface ReturnPoint {
  ferryOffset?: number
  wireId?: number
  pos: Vector3
  yaw: number
  pitch: number
  name: string
}

export function canPlaceReturn(world:Queries,at:Vector3,wire:boolean,ferry?:Passage) {
  if (!world.canStand(at,HERO_RADIUS,HERO_HEIGHT)) return false
  if (wire) return true
  const support=world.groundAt(at.x,at.z,at.y+.02,HERO_RADIUS)
  return !!support && (support.solidId>=0 || !!ferry?.owns(support.solidId)) && Math.abs(at.y-support.y)<.025
}
