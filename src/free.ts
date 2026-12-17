import { Vector3 } from 'three'
import type { CityLayout, Landmark, Queries } from './contracts.ts'
import { bayRadius } from './city/port.ts'
import { HERO_HEIGHT, HERO_RADIUS } from './motion/controller.ts'

/** Both map input methods use the same playable edge, with a little room
 * left to turn the camera around on arrival. */
export function withinBay(x:number,z:number) {
  const k=Math.min(1,(bayRadius-2.5)/Math.max(1,Math.hypot(x,z)))
  return {x:x*k,z:z*k}
}

/** Choose an actual walkable surface. Use a small radial search to avoid
 * wedging a shoulder in a wall beside a rooftop, awning or mast. */
export function destination(city:CityLayout,world:Queries,x:number,z:number):Landmark|null {
  if(!Number.isFinite(x) || !Number.isFinite(z)) return null
  for (let i=0;i<=36;i++) {
    const distance=i ? i<=12?.48:i<=24?1.13:2.5 : 0
    const angle=i*Math.PI/6
    const p=withinBay(x+Math.sin(angle)*distance,z+Math.cos(angle)*distance)
    const support=world.groundAt(p.x,p.z,128)
    if(!support || support.solidId<0) continue
    const pos=new Vector3(p.x,support.y,p.z)
    if(!world.canStand(pos,HERO_RADIUS+.025,HERO_HEIGHT+.04)) continue
    const kind=city.solids.find(s=>s.id===support.solidId)?.kind
    const name=kind==='water'?'Baía do Farol':kind==='tree'?'Copa da árvore':kind==='vehicle'?'Veículo estacionado':
      kind==='bridge'?'Porto':kind==='building'||kind==='roof'?'Cobertura':kind==='ground'?'Rua':!kind?'Poste':'Apoio'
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
