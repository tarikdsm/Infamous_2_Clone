import { Euler, Vector3, type Quaternion } from 'three'
import type { HeroPose } from '../contracts.ts'
import type { Side } from './rig.ts'

type Target={
  hand:Vector3,foot:Vector3,knee:Vector3,pole:Vector3,wristQ:Quaternion
  pitch:number,yaw:number,roll:number,grip:number,contact:number
}

export const wallStep=2.43
const stride=2*wallStep,contact=.307,tau=2*Math.PI
const smooth=(a:number,b:number,x:number)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

/** The wall is a vertical running surface. Track travel along the actual
 * face so a slower stick, a render between ticks or a late camera yaw do
 * not drag the supporting boot. All outputs are in the rig's root frame. */
export class WallStride {
  private readonly previous=new Vector3()
  private readonly tangent=new Vector3()
  private readonly normal=new Vector3()
  private readonly euler=new Euler()
  private travel=0
  private speed=0
  private rise=0
  private distance=.32
  private side=1
  private previousAge=0
  active=false
  readonly hip=new Vector3()
  yaw=0
  twist=0
  turn=0
  bank=0
  lean=0

  prepare(pose:HeroPose,root:Vector3,normal:Vector3,velocity:Vector3) {
    const n=this.normal.copy(normal).setY(0).normalize()
    this.side=velocity.z*n.x-velocity.x*n.z<0?-1:1
    this.tangent.set(-this.side*n.z,0,this.side*n.x)
    this.yaw=Math.atan2(-this.tangent.x,-this.tangent.z)
    this.speed=Math.max(1,this.tangent.dot(velocity))
    this.rise=velocity.y
    this.distance=.32
    if(pose.grip && pose.support){
      const wall=pose.grip,w=pose.support
      const gap=w.x>.5?root.x-wall.max.x:w.x<-.5?wall.min.x-root.x:w.z>0?root.z-wall.max.z:wall.min.z-root.z
      this.distance=Math.max(.31,Math.min(.36,gap))
    }
    const moved=Math.hypot(root.x-this.previous.x,root.z-this.previous.z)
    if(!this.active || pose.progress<this.previousAge || moved>1.4)this.travel=.014
    else this.travel=(this.travel+moved)%stride
    this.active=true
    this.previousAge=pose.progress
    this.previous.copy(root)

    const phase=this.travel*tau/stride
    const load=Math.cos(2*phase-.24)
    this.hip.copy(n).multiplyScalar(.19+.024*load)
    this.hip.y=.771-.021*load
    this.hip.addScaledVector(this.tangent,-.047)
    this.twist=this.yaw-this.side*.19*Math.cos(phase+.9)
    this.turn=this.side*(.22+.166*Math.cos(phase+.52))
    this.bank=this.side*(.312+.029*load)
    this.lean=-.38+.032*load
  }

  limb(s:Side,shoulder:Vector3,goal:Target) {
    const {normal:n,tangent:f}=this
    const near=s===this.side
    const d=(this.travel+(near?.5:1)*stride)%stride-stride*.5
    const away=Math.abs(d),takeoff=Math.max(0,away-contact)
    const swing=smooth(0,1.35,takeoff)
    // The middle of the step stays fixed for 61 cm of horizontal travel.
    // Match its vertical displacement to the curve in WallRun.stride.
    const step=Math.min(away,contact)+takeoff*Math.exp(-takeoff*3.9)
    const along=-Math.sign(d)*step*(1-smooth(.57,stride*.5,away))
    const at=along/this.speed
    const forward=Math.sin(d*tau/stride)
    const h=(near?.273:.423)+at*(this.rise-2.6*at)
    goal.foot.copy(n).multiplyScalar(.095-this.distance+(near?.25:.512)*swing)
      .addScaledVector(f,along)
    goal.foot.y=h+swing*(.196-.26*forward)
    goal.roll=this.side*(Math.PI/2-(near?.64:.92)*swing)
    goal.yaw=this.yaw+this.side*.11*swing
    goal.pitch=-(.21+.38*forward)*swing
    goal.knee.copy(f).addScaledVector(n,near?.03:.61)
    goal.knee.y=near?.17:.43

    if(near) {
      // The trailing hand glides, with the elbow kept out of the surface.
      goal.hand.copy(n).multiplyScalar(.044-this.distance).addScaledVector(f,-.184+.032*forward)
      goal.hand.y=1.197+.035*forward
      goal.hand.sub(shoulder)
      goal.pole.copy(n).multiplyScalar(.35).addScaledVector(f,-.78).setY(-1)
      goal.grip=.075
      goal.wristQ.setFromEuler(this.euler.set(Math.PI,this.yaw-s*Math.PI,.108*s,'YXZ'))
      goal.contact=1
    }else{
      const arm=Math.cos(d*tau/stride+.21)
      goal.hand.copy(n).multiplyScalar(.21+.087*arm).addScaledVector(f,.09-.348*arm)
      goal.hand.y=-.115-.189*arm
      goal.pole.copy(n).multiplyScalar(.31).addScaledVector(f,-.75).setY(-1)
      goal.grip=.48+.31*arm
    }
  }
}
