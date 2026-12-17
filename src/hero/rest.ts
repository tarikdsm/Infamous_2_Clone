import { Vector3 } from 'three'
import type { HeroPose } from '../contracts.ts'

function ease(a:number,b:number,x:number) {
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const pulse=(a:number,b:number,c:number,d:number,t:number)=>ease(a,b,t)*(1-ease(c,d,t))
type Hand={hand:Vector3; pole:Vector3; grip:number; wrist:number; twist:number}

/** A small power check in quiet spaces. Eyes lead the forearm, the
 * fingers test the coil, the arm drops and only then the shoulders
 * settle. This clock belongs to the pose, never to gameplay. */
export class Rest {
  private t=0
  private target=new Vector3()
  private preview=false
  private release=0
  lift=0
  scan=0
  shift=0
  lookDown=0
  focus=0
  flick=0
  curl=0
  spark=0
  reach=0

  sample(dt:number,pose:HeroPose,quiet:boolean) {
    const preview=pose.rest==='inspect'
    const active=pose.rest && quiet
    if(pose.cut || pose.action || pose.aim || pose.skimming || pose.rideVelocity || pose.mode!=='ground') {
      this.t=this.release=0
    }
    let strength=1
    if(this.t && (!active || this.release || preview!==this.preview)) {
      this.release+=dt
      strength=1-ease(0,.209,this.release)
      if(!strength)this.t=this.release=0
    }else if(active) {
      this.preview=preview
      this.t+=dt
    }
    if(!this.t) {
      this.lift=this.scan=this.shift=this.lookDown=this.focus=this.flick=this.curl=this.spark=this.reach=0
      return
    }
    const t=this.preview ? this.t%4.35 : this.t%27.71-5.8
    this.shift=strength*pulse(.03,.71,2.85,3.66,t)
    this.focus=strength*pulse(.21,.66,2.36,2.97,t)
    this.lift=strength*pulse(.25,1.08,2.47,3.39,t)
    this.reach=strength*pulse(.18,.66,2.78,3.38,t)-this.lift
    this.curl=pulse(.67,.89,1.14,1.41,t)+pulse(1.61,1.83,1.96,2.24,t)
    this.flick=pulse(1,1.42,1.79,2.41,t)
    this.spark=strength*pose.charge*pulse(1.09,1.27,1.63,1.91,t)*(.85+.15*Math.sin(t*31))
    this.lookDown=this.focus*(.56-.227*this.lift+.037*this.curl)
    this.scan=strength*(.46*pulse(9.83,10.33,11.58,12.42,t)-.33*pulse(12.71,13.22,14.46,14.99,t))
  }

  gesture(s:number,goal:Hand) {
    const {lift,shift,curl,flick,reach,target}=this
    if(!shift && !reach)return
    if(s===1) {
      goal.hand.lerp(target.set(-.039+.058*flick,.017+.026*flick-.019*curl,-.399+.034*curl),lift)
      // Lift before extending to leave the elbow flexed throughout the arc.
      goal.hand.y+=.083*reach
      goal.hand.z-=.179*reach
      goal.hand.x+=.081*reach
      goal.pole.lerp(target.set(.38,-.89,.23),lift)
      goal.grip+=lift*(.079+.848*curl-.326*flick)
      goal.wrist+=lift*(.166-.114*curl+.105*flick)
      goal.twist-=lift*(1.046+.34*flick)
    }else{
      goal.hand.z+=shift*.086
      goal.hand.x-=shift*.032
      goal.grip-=shift*(.231-.139*curl)
    }
  }
}
