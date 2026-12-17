import type { Limb } from './rig.ts'
import type { Joint } from './sculpt.ts'

// The limb solver puts the bend in the local YZ plane. A parallel joint
// holds the contour half way round the arc. Use the short rotation even
// when consecutive samples have opposite quaternion signs.
function bend(lower:Joint,centre:Joint,offset:number) {
  const {x,w}=lower.quaternion
  const c=Math.abs(w),s=w<0?-x:x
  const quarter=Math.sqrt((1+c)*.5)
  centre.quaternion.set(s/(2*quarter),0,0,quarter)
  // A small displacement in the rotated local Z direction compensates
  // the change in contour at the tip without translating the whole limb.
  const push=(1-c)*offset
  const p=lower.position
  centre.position.set(p.x,p.y-s*push,p.z+c*push)
  return 1-c
}

export function fitBends({shin,knee,cuff,elbow,fold}:Limb) {
  bend(shin,knee,.0008)
  const flex=bend(cuff,elbow,.003)
  elbow.scale.set(1+.115*flex,1-.126*flex,1-.106*flex)
  // The forearm gathers the rolled sleeve against the biceps. The seam
  // lifts most on the inside of the elbow and stays near its anchor behind.
  const contact=Math.min(1,Math.max(0,(flex-.205)*2.07))
  const gather=.17*flex+.88*contact*contact*(3-2*contact)
  fold.position.set(0,-.195+.033*gather,.0053*gather)
  fold.rotation.x=.36*gather
  fold.scale.set(1+.053*gather,1-.19*gather,1-.04*gather)
}
