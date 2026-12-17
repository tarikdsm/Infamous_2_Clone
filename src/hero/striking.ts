import { Vector3 } from 'three'
import { contact,durations } from '../combat/timing.ts'
import type { HeroPose } from '../contracts.ts'

const ease=(a:number,b:number,x:number)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const arc=(a:number,b:number,c:number,d:number,t:number)=>ease(a,b,t)*(1-ease(c,d,t))
type LimbTarget={
  hand:Vector3; pole:Vector3; grip:number; wrist:number; twist:number
  foot:Vector3; knee:Vector3; pitch:number; yaw:number
}

/** Root-relative targets. Melee turns the hips into each strike while
 * keeping the free glove up. The gameplay controller owns the lunge. */
export class Striking {
  private release=0
  private start=0
  private target=new Vector3()
  private side=1
  private balance=0
  guard=0
  wind=0
  extend=0
  chamber=0
  drive=0
  cross=0
  brace=0
  recoil=0

  prepare(dt:number,p:HeroPose) {
    const {action,progress:t}=p
    const arm=action==='punch'
    const leg=action==='kick'
    const active=arm || leg
    this.side=p.side==='left'?-1:1
    if(p.cut)this.guard=0
    if(active){
      this.guard=Math.max(this.guard,ease(0,.108,t*durations[action]))
      this.release=0
      this.start=this.guard
    }else if(p.mode==='ground' && !action && !p.aim && this.guard){
      this.release+=dt
      this.guard=this.start*(1-ease(.016,.246,this.release))
    }else this.guard=0

    this.balance=leg ? (.468-t)*durations.kick : 0
    this.wind=active?arc(0,.165,.167,.357,t):0
    this.extend=active?arc(leg?.229:.155,contact,contact+.039,leg?.762:.858,t):0
    // Advance the belt before the fist. Load the standing leg before
    // the foot leaves the ground, then take the impact on the way down.
    this.drive=active?arc(.07,.366,.442,.838,t):0
    this.cross=arm?arc(.051,.26,.303,.468,t):0
    this.chamber=leg?arc(.036,.298,.632,.951,t):0
    this.brace=leg?arc(0,.254,.617,.984,t):0
    this.recoil=active?arc(.428,.551,.576,.841,t):0
  }

  hand(s:number,goal:LimbTarget,arm:boolean) {
    if(!this.guard && !this.wind)return
    const {guard,extend,cross,side,wind,target,drive,recoil,brace}=this
    const {hand,pole}=goal
    const striking=arm && s===side
    const counter=striking?0:drive
    // The guard rests in front of the jaw. The opposite hand remains
    // clear of the face as the torso turns and the rear elbow opens.
    hand.lerp(target.set(-s*.037+s*.082*counter,-.012-.063*counter,
      -.308+.049*counter+.061*brace*s),guard)
    pole.lerp(target.set(s*(.41+.43*counter),-.869,.293),guard)
    goal.grip+=(1.368-goal.grip)*guard
    goal.wrist+=.072*s*guard
    goal.twist-=.226*s*guard
    if(striking) {
      // The second strike comes across a wider arc from the left side.
      const sweep=side<0?.111:.054
      hand.lerp(target.set(.084*s,-.109,-.201),wind*guard)
      hand.x+=s*(cross*sweep+.044*recoil)
      hand.z-=.081*cross
      hand.lerp(target.set(-.079*s,.021,-.539),extend)
      pole.lerp(target.set(s*(side<0?1.31:.712),-.71,.144),extend)
      goal.grip+=.241*extend
      goal.twist-=s*(.731*extend+.228*cross)
      goal.wrist+=s*(.085*extend-.115*recoil)
    } else if(brace) {
      hand.lerp(target.set(s*.153,-.16-.046*s,-.267+.169*s),brace)
    }
  }

  boot(s:number,goal:LimbTarget,keepSupport:boolean,velocity:Vector3,level:number) {
    const {target,chamber,extend,brace}=this
    if(s<0) {
      if(!keepSupport && brace){
        // Move over the planted left boot. Limit travel when running
        // so an unusually long lunge cannot pull the leg straight.
        const x=.192*Math.tanh(velocity.x*this.balance/.192)
        const z=.265*Math.tanh(velocity.z*this.balance/.265)
        goal.foot.lerp(target.set(-.151+x,.09+level,-.075+z),brace)
        goal.pitch*=1-brace
        goal.yaw+=(.529-goal.yaw)*brace
      }
      return
    }
    if(!chamber)return
    // Bend the knee first. A straight interpolation from the floor to
    // the target can send the IK pole through the axis of the shin.
    const {foot,knee}=goal
    foot.lerp(target.set(.183,.615,-.168),chamber)
    foot.lerp(target.set(.107,1.071,-.786),extend)
    knee.lerp(target.set(.226,1.148,-.411),chamber)
    goal.pitch+=(-.626-goal.pitch)*chamber
    goal.pitch+=(.599-goal.pitch)*extend
    goal.yaw+=(-.115-goal.yaw)*chamber
  }
}
