import { Vector3 } from 'three'
import type { Queries } from '../contracts.ts'
import type { Landing } from '../free.ts'
import { HERO_HEIGHT, HERO_RADIUS } from '../motion/controller.ts'
import { ferryPlan as plan } from './plan.ts'
import type { FerryRide } from './ride.ts'

export type Passage = Pick<FerryRide,'owns'|'x'>
export interface Berth { pos:Vector3; ferryOffset?:number }

/** The official destination sits back far enough to frame the open deck. */
export function ferryMark(ferry:Passage):Landing {
  const offset=5.6
  return {id:'barca',name:plan.name,kind:'port',radius:7,
    pos:new Vector3(ferry.x+offset,plan.roof,plan.z),ferryOffset:offset}
}

export function followFerry(ferry:Passage,mark:Berth | null | undefined) {
  if(mark?.ferryOffset!==undefined)mark.pos.x=ferry.x+mark.ferryOffset
}

export function deckOffset(world:Queries,ferry:Passage,pos:Vector3) {
  if(Math.abs(pos.z-plan.z)>plan.halfWidth+HERO_RADIUS+.01 || Math.abs(pos.x-ferry.x)>plan.halfLength+HERO_RADIUS+.01) return
  const floor=world.groundAt(pos.x,pos.z,pos.y+.01,HERO_RADIUS)
  if(floor && ferry.owns(floor.solidId) && Math.abs(floor.y-pos.y)<.02)return pos.x-ferry.x
}

export function passage(ferry:Pick<FerryRide,'stop'|'direction'|'seconds'>) {
  const dest=ferry.direction<0?'Cargueiro Sul':'Estação das Marés'
  return dest+'   ·   '+(ferry.stop?'Saída em ':'Chegada em ')+Math.max(1,Math.ceil(ferry.seconds))+' s'
}

/** An old water return point can fall inside the passing hull. Keep its
 * requested altitude and choose open water on the nearest side instead. */
export function openWater(world:Queries,ferry:Passage,pos:Vector3) {
  if(pos.y>=plan.rescue || Math.abs(pos.z-plan.z)>plan.halfWidth+HERO_RADIUS ||
      Math.abs(pos.x-ferry.x)>plan.halfLength+HERO_RADIUS) return null
  const side=pos.z<plan.z?-1:1
  for(const sign of [side,-side]) {
    const z=plan.z+sign*(plan.halfWidth+1.05)
    const floor=world.groundAt(pos.x,z,128)
    if(!floor || Math.abs(floor.y-pos.y)>.02) continue
    const safe=new Vector3(pos.x,floor.y,z)
    if(world.canStand(safe,HERO_RADIUS,HERO_HEIGHT))return safe
  }
  return null
}
