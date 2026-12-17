import type { Solid } from '../contracts.ts'
import { cabinProfile, laneSign, type ParkedProfile } from '../city/vehicle-profile.ts'
import type { Collider } from './collision.ts'

/** These are changes in height under the feet, not exterior walls. Only
 * those planes omit the horizontal cylinder expansion. */
export interface InnerFaces { x0: boolean; x1: boolean; z0: boolean; z1: boolean }

/** Keep public city geometry, IDs, and the footprint of each parking bay.
 * Build nested prisms once, highest first. The outer shape remains rounded
 * in a body sweep. A van has an upright rear door, not a rear deck. */
export function parkedSections(s: Solid): Collider[] | undefined {
  const {min,max}=s
  if(s.id<0 || min.y!==0 || !s.climbable)return
  const w=max.x-min.x,d=max.z-min.z
  const van=max.y===2.3
  if((!van && max.y!==1.5) || Math.abs(Math.min(w,d)-1.9)>1e-6 ||
    Math.abs(Math.max(w,d)-(van?5.2:4.3))>1e-6)return

  const x=(min.x+max.x)*.5,z=(min.z+max.z)*.5
  const facing=laneSign(x,z,w,d)
  if(!facing)return
  const axis=d>w?'z':'x',center=d>w?z:x
  const end=Math.max(w,d)*.5
  const parked:ParkedProfile={...cabinProfile(van?'van':'car',s.id,end,max.y),axis,center,
    facing,across:d>w?x:z,roof:max.y,van}
  const {belt,nose,tail,front,rear,top}=parked
  const base=belt+.012
  const count=van?5:3
  const inner:InnerFaces={
    x0:axis==='x' && (!van || facing<0), x1:axis==='x' && (!van || facing>0),
    z0:axis==='z' && (!van || facing<0), z1:axis==='z' && (!van || facing>0),
  }
  const sections: Collider[]=[]
  for(let i=count;i>0;i--){
    // Project the mid-height of each riser onto the sloping glass. Its
    // convex bow flattens out where it meets the upper painted rail.
    const t=(i-.5)/count
    const q=(base+(max.y-base)*t-belt)/(top-belt)
    const bow=.064*Math.min(1,Math.max(0,(1.04-q)/.158))
    const f=center+facing*(nose-(nose-front)*q+bow)
    // On the short hatch never fit two risers in one sprint tick (.09 m).
    const hatch=tail-rear<.2 ? tail+.022-(i-1)*.094 : tail-(tail-rear)*q+bow
    const b=center-facing*(van?end:hatch)
    const lo=min.clone(),hi=max.clone()
    lo[axis]=Math.min(f,b)
    hi[axis]=Math.max(f,b)
    hi.y=i===count?max.y:base+(max.y-base)*i/count
    sections.push({...s,min:lo,max:hi,radius:0,inner,parked,coveredBy:sections.at(-1)})
  }
  sections.push({...s,max:max.clone().setY(base),radius:0,parked,coveredBy:sections.at(-1)})
  return sections
}
