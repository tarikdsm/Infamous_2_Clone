import { Vector3 } from 'three'
import type { CityLayout, Landmark, Queries } from './contracts.ts'
import type { Vehicle } from './traffic/drivers.ts'
import { bayRadius } from './city/port.ts'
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

/** Choose an actual walkable surface. Use a small radial search to avoid
 * wedging a shoulder in a wall beside a rooftop, awning or mast. */
export function destination(city:CityLayout,world:Queries,x:number,z:number,cars:Fleet=[]):Landmark|null {
  if(!Number.isFinite(x) || !Number.isFinite(z)) return null
  for (let i=0;i<=36;i++) {
    const distance=i ? i<=12?.48:i<=24?1.13:2.5 : 0
    const angle=i*Math.PI/6
    const p=withinBay(x+Math.sin(angle)*distance,z+Math.cos(angle)*distance)
    let support=world.groundAt(p.x,p.z,128)
    if(support && support.solidId<0) support=world.groundAt(p.x,p.z,.1)
    if(!support || support.solidId<0) continue
    const pos=arrival(world,new Vector3(p.x,support.y,p.z),cars)
    if(!pos || !world.canStand(pos,HERO_RADIUS+.025,HERO_HEIGHT+.04)) continue
    const kind=city.solids.find(s=>s.id===support.solidId)?.kind
    const name=kind==='water'?'Baía do Farol':kind==='tree'?'Copa da árvore':kind==='vehicle'?'Veículo estacionado':
      kind==='bridge'?(overBridge(pos.x,pos.z)?'Ponte das Velas':'Porto'):kind==='building'||kind==='roof'?'Cobertura':kind==='ground'?'Rua':!kind?'Poste':'Apoio'
    return {id:'livre',kind:'district',name,pos,radius:3}
  }
  return null
}

export interface ReturnPoint {
  pos: Vector3
  yaw: number
  pitch: number
  name: string
}

export function canPlaceReturn(world:Queries,at:Vector3,wire:boolean) {
  if (!world.canStand(at,HERO_RADIUS,HERO_HEIGHT)) return false
  if (wire) return true
  const support=world.groundAt(at.x,at.z,at.y+.02)
  return !!support && support.solidId>=0 && Math.abs(at.y-support.y)<.025
}
