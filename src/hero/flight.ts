import { Vector3 } from 'three'
import { GRAVITY } from '../motion/controller.ts'
import type { HeroPose } from '../contracts.ts'

const clamp=(v:number)=>Math.max(-1,Math.min(1,v))
const smooth=(a:number,b:number,v:number)=>{
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
  return t*t*(3-2*t)
}
interface Limb {
  foot:Vector3
  hand:Vector3
  pole:Vector3
  knee:Vector3
  pitch:number
  yaw:number
  grip:number
  twist:number
  wrist:number
}

/** A ballistic arc starts from the last stride. On the way down, look
 * ahead along the velocity to prepare the legs for a real surface. */
export class Flight {
  private active=false
  private lead=-1
  private age=0
  private gather=0
  private rise=0
  private fall=0
  private ready=0
  private cruise=0
  private bank=0
  private forward=new Vector3()
  private tmp=new Vector3()
  hipY=0
  hipX=0
  hipYaw=0
  lean=0
  tilt=0
  turn=0

  prepare(dt:number,pose:HeroPose,root:Vector3,left:number,right:number) {
    const glide=pose.mode==='glide'
    if(!glide && pose.mode!=='air'){this.active=false;return}
    const v=pose.velocity
    const speed=Math.hypot(v.x,v.z)
    if(!this.active || pose.cut) {
      this.age=0
      this.lead=v.y>2 && right<left ? 1 : -1
      this.ready=this.bank=0
      this.active=true
      this.forward.copy(v)
    }
    this.age+=dt
    const bend=(this.forward.x*v.z-this.forward.z*v.x)/(Math.max(3,speed)*Math.max(dt,.001))
    this.bank+=(clamp(bend/20)-this.bank)*(1-Math.exp(-dt*9))
    this.forward.copy(v)
    const up=this.rise=smooth(0,.217,this.age)
    const fall=this.fall=smooth(4,-6,v.y)
    const gather=this.gather=smooth(0,.238,this.age)*(1-smooth(-1,-11,v.y))
    this.cruise=smooth(.21,1.41,this.age)
    let contact=0
    if(v.y<-.1 && pose.terrain) {
      const gravity=glide ? 0 : GRAVITY
      const distance=Math.max(.14,.213*(-v.y+.1065*gravity))
      const t=Math.min(.103,.48/Math.max(1,speed))
      const floor=pose.terrain.supportAt(root.x+t*v.x,root.z+t*v.z,root.y+.04,.17)
      if(floor && floor.kind!=='water') {
        const height=Math.max(0,root.y-floor.max.y)
        contact=1-smooth(.03,distance,height)
      }
    }
    this.ready=Math.max(contact,this.ready*Math.exp(-dt*18))
    const load=this.ready
    const turn=this.lead
    this.hipY=.902-.044*gather-.061*load
    this.hipX=turn*.026*(1-load)-this.bank*.06
    this.hipYaw=turn*(.227-.177*fall)*(1-load)
    this.lean=-.189-.163*(1-up)-.127*fall-.14*load
    this.turn=-turn*(.356-.305*fall)*(1-load)-this.bank*.17
    this.tilt=.077*turn*(1-load)+this.bank*.213
    if(glide){
      // Straighten the legs before a gentle glide contact. Compressing the
      // pelvis in the air made the first grounded pose spring upwards.
      this.hipY=.904+(-.044+.021*Math.sin(this.age*3.4))*(1-load)
      this.lean=-.877+.451*load+.044*Math.sin(this.age*3.15)
      this.turn=.057-.287*this.bank
      this.tilt=this.bank*.457+.058*Math.sin(this.age*3.13)
    }
  }

  limb(s:number,goal:Limb,glide:boolean) {
    const {foot,hand,knee,pole}=goal
    const load=this.ready,bank=this.bank
    const lead=s*this.lead
    if(glide) {
      const wave=Math.sin(3.57*this.age+s*.64)
      foot.set(.178*s-.075*bank,.446+s*.08+.049*wave+.12*s*bank,.512-.099*s+.037*wave)
      goal.pitch=-1.12+.09*wave
      hand.set(s*(.416-.055*s*bank),-.252+.041*wave-.166*s*bank,.237+.106*s*bank)
      goal.grip=.033
      goal.wrist=-.46*s+.106*wave
      goal.twist+=.157*s*bank
      pole.set(.271*s,-.504,1)
    } else {
      const {gather,rise,fall,cruise}=this
      const float=Math.sin(this.age*4.4+s)*cruise
      const front=lead>0
      const height=front ? .285+.249*gather-.071*fall : .172+.211*rise+.081*gather-.072*fall
      const ahead=front ? -.163-.119*gather+.089*fall : .321+.127*gather-.164*fall
      foot.set(.142*s-.054*bank,height+.033*float,ahead+.075*float)
      knee.x+=.118*s*gather
      goal.pitch=front ? -.187-.182*gather-.143*fall : -.725-.346*rise+.452*fall
      // Right arm drives the left knee. Both hands open for balance
      // after the apex, then sweep down and back before landing.
      const drive=(1-fall)*(.37+.63*rise)
      hand.set(s*(.119+.093*rise+.175*fall)-.076*bank,
        -.157+(.124-.187*lead)*drive+.182*fall+.079*float-.108*s*bank,
        (.284*lead-.095)*drive+.068*fall+.059*float)
      pole.set(.322*s,-.687,.84)
      goal.wrist=.129*s*(rise-fall)
      goal.twist-=.16*s*drive
      goal.grip=.06+.57*(1-fall)
    }
    if(load>0) {
      foot.lerp(this.tmp.set(.159*s,.104,-.128*lead),load)
      goal.pitch*=1-.94*load
      goal.yaw*=(1-load*.5)
      hand.lerp(this.tmp.set(.238*s,-.328,.143+lead*.081),load)
      goal.grip+=.183*load
    }
  }
}
