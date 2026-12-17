import { Vector3 } from 'three'
import type { CityLayout, Pole } from '../contracts.ts'
import { crown } from './bridge-plan.ts'
import { Tile, type Layers } from './geometry.ts'

/** The west grid crosses the bay at roof level. It reaches the city again
 * through the five rooftop insulators, the bridge and two street posts. */
export function extendHighline(city:CityLayout,next:()=>number) {
  function mast(x:number,y:number,z:number,height:number) {
    const base=new Vector3(x,y,z)
    city.poles.push({base,height,id:next(),radius:.17,cap:.59})
    return base.clone().setY(y+height)
  }
  const north=mast(-149.74,36,-65.33,6.8)
  const ridge=mast(-137.3,45,25.31,6.4)
  const central=mast(-110.38,39,18.13,6.85)
  const east=mast(-69.69,39,55.6,6.4)
  const beacon=mast(-101.98,62,-57.83,6.7)
  function cable(a:Vector3,b:Vector3,sag:number) {
    city.wires.push({id:city.wires.length+1,a,b,sag})
  }
  function span(a:Vector3,b:Vector3,sag:number) {
    if(a.distanceToSquared(b)<54*54) {cable(a,b,sag);return}
    const m=a.clone().lerp(b,.5)
    m.y-=sag
    cable(a,m,sag*.25)
    cable(m,b,sag*.25)
  }
  span(crown(1,0),north,2.61)
  span(north,beacon,1.85)
  span(beacon,central,3.08)
  span(crown(1,1),ridge,3.41)
  span(ridge,central,.84)
  span(central,east,2.06)
  span(north,new Vector3(-125.5,12,-114.5),1.03)
  span(east,new Vector3(-85.5,11.5,5.5),.91)
}

/** Short floodlit relay masts above the surrounding roofs. A long porcelain
 * saddle leaves clearance for a boot coming down from a steep run. */
export function drawMast({solid,nearby,detail}:Layers,{base,height,radius}:Pole) {
  const {x,y,z}=base,top=y+height
  const copper=0xbc652e, ink=0x203046, ivory=0xfff1ce, steel=0x778284, cyan=0x4edff3
  solid.tube([x,y,z],[x,top-.56,z],radius*1.14,ink,9,radius*.89,true)
  solid.tube([x,y,z],[x,y+.5,z],.235,steel,10,.215,true)
  solid.tube([x,top-.63,z],[x,top-.095,z],.095,ivory,9,.075,true)
  for (let i=0;i<4;i++) {
    const h=top-.57+i*.112
    nearby.tube([x,h,z],[x,h+.069,z],.188,i===2?cyan:ivory,10,.111,true)
  }
  solid.tube([x,top-.169,z],[x,top-.042,z],.143,copper,9,.143,true)
  for(const h of [y+.5,y+.89,top-1.26,top-.72])
    nearby.tube([x,h,z],[x,h+.14,z],.197,0xffba41,10,.197,true)
  for(const s of [-1,1]) {
    const arm=x+.76*s
    solid.tube([x,top-1.57,z],[arm,top-.89,z],.06,steel,6)
    solid.tube([x,top-.89,z],[arm,top-.89,z],.085,copper,6)
    nearby.box(arm,top-.84,z,.16,.21,.16,ink)
    nearby.box(arm,top-.73,z,.13,.08,.13,0xff8c2e,Tile.Luminaire)
    for(const a of [-1,1]) {
      detail.tube([x+.156*s,y+.34,z+a*.089],[x+.121*s,top-.98,z+a*.089],.026,copper,6)
    }
  }
  nearby.box(x,y+1.55,z+.16,.35,.48,.085,ivory,Tile.Breaker)
}
