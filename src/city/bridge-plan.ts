import { Vector3 } from 'three'
import type { CityLayout } from '../contracts.ts'

// The same dimensions generate the colliders and the visible structure.
// X increases towards the city. The two sails stand north and south.
export const axis = -220, level = 7.8, water = -2.5
export const towers = [{ z: -72, h: 52.5 }, { z: 10, h: 61 }]
export const mastX = (side: number) => axis + side * 5.2
export const outer = [-1,1]
export const northSteps = 40, southSteps = 38
export const stride = (-axis-4-168)/northSteps
export const riser = level / northSteps, fall = (level - .373) / southSteps
export const tread = 40 / southSteps
export const dockStart = 72.8 - southSteps*tread
export const refuge = (side: number) => side > 0 ? -36 : -26

type Role = 'approach' | 'descent' | 'deck' | 'strut' | 'guard' | 'stepGuard' | 'foot' | 'mast' | 'beam'
  | 'terminal' | 'rescue' | 'saddle' | 'stepside'
export interface Span {
  role: Role
  min: Vector3
  max: Vector3
}
export const parts: Span[] = []
function box(role: Role, left:number, right:number, front:number, rear:number, low:number, high:number) {
  parts.push({role,min:new Vector3(left,low,front),max:new Vector3(right,high,rear)})
}
function post(role:Role,x:number,z:number,w:number,d:number,low:number,high:number) {
  box(role,x-w/2,x+w/2,z-d/2,z+d/2,low,high)
}

// Solid rail envelopes occupy the outer 18 cm of each tread. The centre lane
// never runs across a guard, including at both bends and tower entrances.
function guard(x0:number,x1:number,z0:number,z1:number,treadY?:number) {
  const y=treadY??level
  box(treadY===undefined?'guard':'stepGuard',x0,x1,z0,z1,y,y+1.02)
}
for (let i=0;i<northSteps;i++) {
  const x = -168-stride*i, y = riser*(i+1)
  box('approach',x-stride,x,-115.2,-108.8,i<7 ? water : y-.92,y)
  for(const s of outer) {
    const z = -112+3.11*s
    guard(x-stride,x,z-.09,z+.09,y)
    if (i===(s<0?13:32)) post('stepside',x-stride/2,-112+3.315*s,stride-.04,.23,water,y)
  }
  if (i===17 || i===29) post('strut',x-stride/2,-112,1.05,4.3,water,y-.92)
}
for (let i=0;i<southSteps;i++) {
  const z = dockStart+tread*i, y = level-fall*(i+1)
  box('descent',axis-3.2,axis+3.2,z,z+tread,i>=southSteps-6 ? water : y-.92,y)
  for(const s of outer) {
    const x = axis+3.11*s
    guard(x-.09,x+.09,z,z+tread,y)
    if (i===(s<0?17:6)) post('stepside',axis+3.315*s,z+tread/2,.23,tread-.04,water,y)
  }
  if (i===11 || i===23) post('strut',axis,z+tread/2,4.3,1.03,water,y-.92)
}
box('deck',axis-4,axis+4,-116,dockStart,level-1.46,level)
post('foot',axis,-112,6.9,6.24,water,level-1.46)
guard(axis-4,axis+4,-116,-115.82)
for (const s of outer) {
  const x = mastX(s), edge = axis+3.91*s
  const rail = (a:number,b:number) => guard(edge-.09,edge+.09,a,b)
  rail(s>0 ? -108.98 : -115.82, towers[0].z-2)
  rail(towers[0].z+2.8,refuge(s)-1.27)
  rail(refuge(s)+1.27,towers[1].z-2)
  rail(towers[1].z+2.8,dockStart)
  guard(axis+3.42*s-.4,axis+3.42*s+.4,dockStart-.18,dockStart)
  // Rescue ladders drop off the outside of the slab, clear of the truss.
  post('rescue',axis+4.115*s,refuge(s),.23,1.45,water,level)
  // Northern dead ends are massive anchor blocks, separate from the stair.
  post('terminal',x,-116.35,2,2,water,20.79)
  post('saddle',x,-116.35,.691,.66,20.79,21.56)
  for (const {z,h} of towers) {
    post('mast',x,z+.4,2.4,4.8,water,h)
    post('saddle',x,z+.3,.691,.66,h,h+2.55)
  }
}
// Each portal has a free climbing face above the centre of the deck opening.
for (const {z,h} of towers) box('beam',axis-4,axis+4,z+.57,z+2.8,h-2.24,h)

const v = (x:number,y:number,z:number) => new Vector3(x,y,z)
export const crown = (side:number,i:number) => v(mastX(side),towers[i].h+3.35,towers[i].z+.3)
export const anchor = (side:number) => v(mastX(side),22.35,-116.35)
export const jetty = (side:number) => v(-221+13*side,15.71,75)
export const onRamp = v(-168-stride*19.46,riser*20+.115,-110.62)
export const onSteps = v(axis+1.46,level-25*fall+.114,dockStart+tread*24.53)
export const cables: { a:Vector3; b:Vector3; sag:number }[] = []
function cable(a:Vector3,b:Vector3,sag:number) {
  cables.push({a,b,sag})
}
// A split in the middle keeps long crossings manageable for transfers and
// preserves the exact parabola and tangent on both sides of the splice.
function suspension(a:Vector3,b:Vector3,sag:number) {
  const mid = a.clone().lerp(b,.5)
  mid.y -= sag
  cable(a,mid,sag*.25)
  cable(mid,b,sag*.25)
}
for (const s of outer) {
  suspension(anchor(s),crown(s,0),3.18)
  suspension(crown(s,0),crown(s,1),14.05)
  suspension(crown(s,1),jetty(s),4.39)
}
export const suspensionCount = cables.length
for (const end of [anchor, (s:number)=>crown(s,0), (s:number)=>crown(s,1), jetty]) {
  cable(end(-1),end(1),end===jetty ? 1.16 : .63)
}
cable(v(-165.5,15,-114.5),anchor(1),1.22)
cable(jetty(1),v(-165.5,15,85.5),1.08)
// Feed the first suspended splice from the inner stair lane. A parallel run to
// the anchor would overlap the city feeder's catch area on the way downhill.
export const bridle = cables.find(c=>c.a.equals(anchor(1)))!.b
cable(onRamp,bridle,1.19)
cable(onSteps,jetty(1),.44)

/** Append after the original port and façade supports to preserve existing IDs. */
export function extendBridge(city:CityLayout,next:()=>number) {
  for(const {min,max} of parts)
    city.solids.push({id:next(),kind:'bridge',climbable:true,min:min.clone(),max:max.clone()})
  for(const {a,b,sag} of cables)
    city.wires.push({id:city.wires.length+1,a:a.clone(),b:b.clone(),sag})
  city.landmarks.push({id:'ponte',name:'Ponte das Velas',kind:'port',radius:5,
    pos:v(axis,towers[1].h,towers[1].z+1.68)})
}
