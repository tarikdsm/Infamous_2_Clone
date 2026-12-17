import { Euler, Quaternion, Vector3 } from 'three'
import type { HeroPose } from '../contracts.ts'
import type { Rig } from './rig.ts'
import type { CollisionWorld } from '../motion/index.ts'

const probe=new Vector3()
const step=new Vector3()
const normal=new Vector3()
const distance=.925
const radius=.31
const sweep=.96

/** Visual anticipation. CollisionWorld.grip writes only to our scratch point
 * and normal. Query a narrow band above kerbs, once per forward running frame. */
export function approach(world:CollisionWorld,feet:Vector3,velocity:Vector3,yaw:number):HeroPose['approach'] {
  const speedSq=velocity.x**2+velocity.z**2
  if(speedSq<.25 || !Number.isFinite(speedSq)) return null
  const speed=Math.sqrt(speedSq)
  const x=-Math.sin(yaw),z=-Math.cos(yaw)
  if(velocity.x*x+velocity.z*z<speed*.68) return null
  probe.copy(feet).y+=.51
  // Leave enough travel for a diagonal approach, then reject candidates
  // outside the same short perpendicular reach as a head-on approach.
  step.set(velocity.x,0,velocity.z).multiplyScalar(sweep/speed)
  const hit=world.grip(probe,step,radius,1.03,normal)
  if(!hit?.climbable || hit.local || hit.kind==='vehicle' || hit.max.y-feet.y<.83) return null
  probe.copy(feet).clamp(hit.min,hit.max).setY(feet.y)
  if(probe.distanceToSquared(feet)>=(distance+hit.radius)**2)return null
  const corner=!hit.radius && Math.abs(normal.x*normal.z)>1e-5
  if(-step.dot(normal)<sweep*(corner || hit.kind==='tree' ? .85 : .45))return null
  return normal.x*x+normal.z*z<-.43 ? hit : null
}

type Limb={
  hand:Vector3
  foot:Vector3
  pole:Vector3
  knee:Vector3
  grip:number
}

const smooth=(a:number,b:number,x:number)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

/** A temporary overlay on top of the running pose. Never feed these values
 * back into the gait or a subsequent jump, shot or landing. */
export class Approach {
  private readonly face=new Vector3()
  private readonly point=new Vector3()
  private readonly angles=new Euler()
  private readonly pelvis=new Vector3()
  private readonly spine=new Quaternion()
  private readonly forward=new Quaternion()
  private gap=0
  private yaw=0
  private width=0
  readonly hand=new Vector3()
  readonly foot=new Vector3()
  readonly pole=new Vector3()
  readonly knee=new Vector3()
  readonly wristQ=new Quaternion()
  grip=0
  contact=0

  // Keep the ordinary stride as the input to the next animation update.
  // An interrupted approach must leave no residual lean in the jump.
  restore(rig:Rig) {
    rig.hip.position.copy(this.pelvis)
    rig.back.quaternion.copy(this.spine)
  }

  brace(rig:Rig,chest:Quaternion) {
    const {hip,back}=rig
    this.pelvis.copy(hip.position)
    this.spine.copy(back.quaternion)
    hip.position.addScaledVector(this.face,.066*this.contact)
    this.forward.setFromEuler(this.angles.set(-.19,this.yaw,.025,'YXZ'))
    chest.slerp(this.forward,this.contact)
    back.quaternion.copy(hip.quaternion).invert().multiply(chest)
  }

  prepare(box:NonNullable<HeroPose['approach']>,root:Vector3,inverse:Quaternion,speed:number) {
    const point=this.point.copy(root).clamp(box.min,box.max)
    const face=this.face.subVectors(root,point).setY(0)
    this.gap=face.length()-box.radius
    if(this.gap<.2 || this.gap>=distance || speed<.5)return false
    face.normalize().applyQuaternion(inverse)
    if(face.z<.38)return false
    this.yaw=Math.atan2(face.x,face.z)
    this.width=box.radius ? .092 : .195
    // A short start beside a wall needs a few frames to open the hands.
    this.contact=smooth(distance,.364,this.gap)*smooth(.14,3.72,speed)
    return true
  }

  overlay(s:number,shoulder:Vector3,raw:Limb) {
    const {face,gap,contact,point}=this
    // A shortening last stride protects the toe. Open the knee on the
    // swinging side, leaving the height and roll of the foot intact.
    this.foot.copy(raw.foot).addScaledVector(face,Math.max(0,.215-gap-raw.foot.dot(face)))
    point.set(.95*s*face.z-.64*face.x,-.12,-.95*s*face.x-.64*face.z)
    this.knee.copy(raw.knee).lerp(point,contact)
    const side=this.width*s
    point.set(face.z*side,1.354-.085*s,-face.x*side)
      .addScaledVector(face,.059+.096*(1-contact)-gap).sub(shoulder)
    this.hand.copy(raw.hand).lerp(point,contact)
    const room=.208-.151*contact*contact
    this.hand.addScaledVector(face,Math.max(0,room-gap-shoulder.dot(face)-this.hand.dot(face)))
    point.set(.56*s*face.z+.46*face.x,-.86,-.56*s*face.x+.46*face.z)
    this.pole.copy(raw.pole).lerp(point,contact)
    this.grip=raw.grip+(.067-raw.grip)*contact
    this.wristQ.setFromEuler(this.angles.set(Math.PI,this.yaw-s*Math.PI/2,0,'YXZ'))
  }
}
