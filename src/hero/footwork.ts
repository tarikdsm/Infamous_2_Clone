import { landingWeight } from '../motion/landing.ts'
import { Vector3, type Group } from 'three'
import type { HeroPose } from '../contracts.ts'
import { parkedHeight, type ParkedProfile } from '../city/vehicle-profile.ts'

const clamp=(n:number,min=-1,max=1)=>Math.min(max,Math.max(min,n))
function smooth(a:number,b:number,x:number) {
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
const angle=(r:number)=>Math.atan2(Math.sin(r),Math.cos(r))

class Step {
  x=0
  z=0
  pitch=0
  yaw=0
  lift=0
  level=0
  planted=false
  plantX=0
  plantZ=0
  turn=0
  reachX=0
  reachZ=0
  releaseAngle=0
}

/** The physical steps under the car roof are for the capsule. Follow the
 * actual glass instead, using the sole axis after yaw and pitch. */
function onCar(f:Step,p:ParkedProfile,position:Vector3,c:number,s:number,heading:number,body:number) {
  const alongX=p.axis==='x',facing=p.facing
  const x=position.x+f.x*c+f.z*s,z=position.z+f.z*c-f.x*s
  let v=((alongX?x:z)-p.center)*facing
  const u=(alongX?z:x)-p.across
  const dx=Math.sin(heading),dz=Math.cos(heading)
  const length=(alongX?dx:dz)*facing
  const cross=alongX?dz:dx
  const radius=.05*Math.abs(cross)
  // Shorten the stride where a van would put the leading knee above the
  // hip. Keep the transverse separation between the two boots.
  const sign=v<0?-1:1
  const original=v
  const limit=.217
  const bias=.048*length+sign*radius
  const h=parkedHeight(p,v-bias,u)
  if(h>body+limit || h<body-.14) {
    let a=v,b=v+sign*(h>body?1:-1)*.94
    const goal=clamp(h,body-.14,body+limit)
    for(let i=0;i<8;i++) {
      const mid=(a+b)*.5
      if((parkedHeight(p,mid-bias,u)>goal)===(h>body))a=mid
      else b=mid
    }
    v=(a+b)*.5
    const shift=(v-original)*facing
    f.x+=shift*(alongX?c:-s)
    f.z+=shift*(alongX?s:c)
  }
  const contact=(d:number)=>parkedHeight(p,v+d*length-sign*radius,u+d*cross)
  const slope=Math.atan2(contact(-.175)-contact(.065),.24)
  const incline=smooth(.015,.35,Math.abs(slope))
  f.pitch=clamp(slope+f.pitch*(1-.84*incline),-.84,.9)
  const sn=Math.sin(f.pitch),cs=Math.cos(f.pitch)
  // Pitch is about the ankle, 9 cm above the sole. Cancel the flat-ground
  // ankle offset already in the leg solver before applying this envelope.
  const rise=(t:number)=>contact(t*cs-.09*sn)+t*sn
  const floor=Math.max(rise(-.175),rise(-.02),rise(.065))
  f.level=floor-position.y-Math.max(.085*sn,-.187*sn)
}

/** Foot targets in the pelvis' horizontal frame. During stance a boot stays
 * over a patch of ground. Orientations and offsets left over from a turn
 * unwind during the airborne part of the step, not on the pavement. */
export class Footwork {
  readonly legs=[new Step(),new Step()]
  private position=new Vector3()
  private previousVelocity=new Vector3()
  private yaw=0
  private onGround=false
  private speed=0
  private onRoof=false
  private impactTimer=0
  private strength=0
  private stepDown=0
  private switchTime=0
  private pivotSide=0
  private angleDebt=0
  private freeYaw=0
  bank=0
  drive=0
  brake=0
  lead=0
  lean=0
  bodyTurn=0
  crouch=0
  impact=0
  followThrough=0
  still=0
  pivot=0
  bodyRoll=0
  onParked=false
  hipX=0
  hipZ=0

  private kickSurface?:ParkedProfile

  /** A chambered kick can hit the steep delivery-van windshield. Limit
   * extension along its strike, leaving simulation and impact timing alone.
   * Project the toe and heel after the attacking boot has rotated. */
  stopKick(goal:{foot:Vector3,knee:Vector3,pitch:number,yaw:number}) {
    const p=this.kickSurface
    if(!p)return
    const {foot,pitch}=goal
    const sign=p.axis==='x',yaw=this.yaw
    const c=Math.cos(yaw),s=Math.sin(yaw),heading=yaw+goal.yaw
    const dx=Math.sin(heading),dz=Math.cos(heading)
    const sn=Math.sin(pitch),cs=Math.cos(pitch)
    const origin=this.position,stance=this.legs[1]
    const clear=(t:number)=>{
      const x=stance.x+(foot.x-stance.x)*t,z=stance.z+(foot.z-stance.z)*t
      const xx=origin.x+x*c+z*s,zz=origin.z+z*c-x*s
      const ankle=origin.y+foot.y-.09*cs
      for(let i=0;i<3;i++){
        const at=i===0?-.175:i===1?-.02:.065,d=at*cs-.09*sn
        const a=xx+dx*d,b=zz+dz*d
        const v=((sign?a:b)-p.center)*p.facing,u=(sign?b:a)-p.across
        if(ankle-at*sn<parkedHeight(p,v,u)-.004)return false
      }
      return true
    }
    if(clear(1))return
    let lo=0,hi=1
    for(let i=0;i<9;i++){
      const mid=(lo+hi)*.5
      if(clear(mid))lo=mid
      else hi=mid
    }
    foot.x=stance.x+(foot.x-stance.x)*lo
    foot.z=stance.z+(foot.z-stance.z)*lo
    goal.knee.x+=.342*(1-lo)
  }

  update(dt:number,p:HeroPose,root:Group,local:Vector3,cycle:number,
    speed:number,run:number,walk:number,frequency:number,stride:number,brace=0) {
    const position=root.position,yaw=root.rotation.y
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const grounded=p.mode==='ground' && !p.skimming
    const deltaY=position.y-this.position.y
    const ride=p.rideVelocity
    const reset=p.cut || !this.onGround || this.onRoof!==!!ride ||
      position.distanceToSquared(this.position)>2.3**2
    if(!dt && grounded && !reset)return
    const turning=reset||!dt||(!p.terrain && !speed) ? 0 : angle(yaw-this.yaw)
    const previousSpeed=this.speed
    this.speed=speed
    this.onRoof=!!ride
    this.onGround=grounded

    if(!grounded || reset) {
      this.stepDown=this.switchTime=this.angleDebt=this.freeYaw=0
      this.bank=this.drive=this.brake=this.lead=this.pivot=this.impact=0
      this.impactTimer=this.followThrough=this.strength=0
      for(const f of this.legs) {
        f.planted=false
        f.turn=f.reachX=f.reachZ=f.releaseAngle=f.level=0
      }
    }
    if(!grounded) {
      this.onParked=false
      this.hipX=this.hipZ=0
      this.position.copy(position)
      this.yaw=yaw
      this.previousVelocity.copy(p.velocity)
      return
    }
    const rate=dt>0 && !reset ? 1/dt : 0
    const deltaX=(p.velocity.x-this.previousVelocity.x)*rate
    const deltaZ=(p.velocity.z-this.previousVelocity.z)*rate
    const lateralAccel=deltaX*c-deltaZ*s
    const acceleration=(speed-previousSpeed)*rate
    const damp=1-Math.exp(-dt*13)
    const steer=clamp(turning*rate*.165)
    const push=clamp(acceleration/57,0,1)
    const braking=clamp(-acceleration/56,0,1)
    const bank=clamp(lateralAccel*.041)*smooth(.4,4.9,speed)
    this.drive+=(push-this.drive)*(push>this.drive ? 1-Math.exp(-dt*22) : 1-Math.exp(-dt*8))
    this.brake+=(braking-this.brake)*(braking>this.brake ? damp : 1-Math.exp(-dt*8.8))
    this.bank+=(bank-this.bank)*damp
    this.lead+=(steer-this.lead)*damp
    this.still=(speed<.22 && !p.action && !p.aim && !ride) ? this.still+dt : 0
    if(reset)this.still=0

    const inv=1/Math.max(speed,.01)
    const lateral=local.x*inv,side=Math.abs(lateral),forward=-local.z*inv
    // Step towards the new heading, including in-place target changes.
    // The opposite sole stays loaded until the pivoting one is back down.
    const canPivot=!!p.terrain && walk<.05 && !ride && !p.action
    this.angleDebt=canPivot ? this.angleDebt+turning : 0
    if(canPivot && !this.switchTime && Math.abs(this.angleDebt)>.22) {
      const turn=Math.sign(this.angleDebt)
      this.pivotSide=turn!==this.freeYaw ? -turn : -this.pivotSide
      this.freeYaw=turn
      this.angleDebt=0
      this.switchTime=.161
    }
    this.switchTime=canPivot ? Math.max(0,this.switchTime-dt) : 0
    const rotate=Math.sin(Math.PI*this.switchTime/.161)
    this.pivot=rotate*this.pivotSide

    // Strafe steps use a shorter stance interval rather than dragging a
    // planted sole sideways. The feet pass on separate fore/aft tracks.
    const length=stride*(1-.39*side*side)
    const stance=clamp(length*frequency/Math.max(.01,speed),.096,.61)
    const stepLength=speed*stance/Math.max(.001,frequency)
    const right=p.velocity.x*c-p.velocity.z*s
    const movingBack=Math.max(0,-forward)*walk
    const intensity=1-(p.action==='kick'||p.action==='punch'?1:0)
    const effort=walk*intensity
    this.lean=effort*(movingBack*.31+side*side*.09)-this.drive*.174*Math.max(0,forward)+this.brake*.24
    this.bodyRoll=-this.bank*.272+this.lead*.039
    this.bodyTurn=this.lead*.178-clamp(right*.15)*effort*.124
    // Retain the fixed-step impact through the following display frames.
    // A recorded ghost and the studio can estimate it from the last fall.
    if(reset && !p.cut && !p.action) {
      const fall=p.landingSpeed??-this.previousVelocity.y
      if(fall>1) {
        this.strength=landingWeight(fall)
        this.impactTimer=0
      }
    }
    if(p.action)this.strength=0
    if(this.strength) {
      const t=this.impactTimer+=dt
      const peak=.057+.041*this.strength
      const end=.187+.21*this.strength
      // Knees take the first load. Shoulders and palms settle later.
      const scale=this.strength*(1-.273*run)
      this.impact=scale*(.173+.827*smooth(0,peak,t))*(1-smooth(peak,end,t))
      this.followThrough=scale*smooth(0,peak+.029,t)*(1-smooth(peak+.029,end+.03,t))
      if(t>end+.03)this.strength=0
    }else this.impact=this.followThrough=0
    this.crouch=.066*this.brake+.042*this.drive+.029*Math.abs(this.bank)
      +.037*movingBack+.048*side*effort+.026*rotate

    let displaceX=position.x-this.position.x-(ride?.x??0)*dt
    let displaceZ=position.z-this.position.z-(ride?.z??0)*dt
    if(!p.terrain) {
      // Wardrobe and animation tests can play the stride on a treadmill.
      displaceX=p.velocity.x*dt
      displaceZ=p.velocity.z*dt
    }
    this.yaw=yaw
    this.previousVelocity.copy(p.velocity)
    this.position.copy(position)
    // The display position may be interpolated between two physical
    // samples. Accept either stair height while crossing a pane.
    const floorAtRoot=!ride && position.y>.9 && position.y<=2.31 ?
      p.terrain?.supportAt(position.x,position.z,position.y+.3,.32) : undefined
    const car=floorAtRoot?.kind==='vehicle' && floorAtRoot.id>=0 && Math.abs(position.y-floorAtRoot.max.y)<.3 ?
      floorAtRoot.parked : undefined
    this.onParked=!!car && (!p.action || p.action==='kick' || p.action==='punch') && !reset
    this.kickSurface=p.action==='kick' && car?.van ? car : undefined
    this.hipX=this.hipZ=0
    if(car?.van){
      // Make room for the knee over a steep delivery van. Ramp the offset
      // in and out spatially, so a paused rig never accumulates drift.
      const v=(position[car.axis]-car.center)*car.facing
      const away=.174*smooth(car.front-.14,car.front+.196,v)*smooth(car.nose+.4,car.nose,v)*car.facing
      this.hipX=away*(car.axis==='x'?c:-s)
      this.hipZ=away*(car.axis==='x'?s:c)
    }
    const body=car ? parkedHeight(car,(position[car.axis]-car.center)*car.facing,
      (car.axis==='x'?position.z:position.x)-car.across) : position.y
    let lowest=0
    for(let i=0;i<2;i++) {
      const f=this.legs[i],sign=i?1:-1
      const gait=(cycle+i*.5)%1,contact=gait/stance
      const planted=gait<stance
      const t=clamp((gait-stance)/(1-stance),0,1)
      const arc=Math.sin(Math.PI*t)
      const sweep=.5-smooth(.083,.92,t)+arc*(.143+.315*run)*(1-t)*(1-side*.76)
      // Match the relative speed at heel strike and toe-off. Blend back
      // to the flight arc after about two centimetres of travel.
      const reach=(t<.5?t:1-t)*(1-stance)/stance
      const tangent=(t<.5?1:-1)*(.5+reach)
      const travel=(planted?contact-.5:tangent+(sweep-tangent)*smooth(.035,.218,reach))*stepLength
      const roll=.311+.29*run
      const flex=planted ? .136*(1-smooth(0,.182,contact))-roll*smooth(.664,1,contact)
        : -roll*(1-smooth(.09,.71,t))-(.157+.51*run)*arc*(1-smooth(.26,.75,t))+.136*smooth(.64,.95,t)
      const pivoting=rotate>0 && sign===this.pivotSide
      f.pitch=flex*walk*Math.max(0,forward)
      f.lift=arc*(1.16-.72*t)*(.086+run*.29)*(1-.26*side)*walk+(pivoting?.077*rotate:0)
      f.yaw=-.14*sign*(1-.76*walk)-.188*lateral*walk
      f.x=.151*sign+((.093+.105*side)*sign-.151*sign-lateral*travel)*walk
      f.z=.075*sign+(forward*travel+.144*sign*side-.075*sign)*walk
      const stanceNow=(planted || walk<.05) && !pivoting && !!intensity
      if(stanceNow && f.planted && dt>0 && (p.terrain || speed>.01)) {
        const dx=f.plantX-displaceX,dz=f.plantZ-displaceZ
        f.reachX=dx*c-dz*s-f.x
        f.reachZ=dx*s+dz*c-f.z
        const distance=Math.hypot(f.reachX,f.reachZ)
        const maxAdjust=.164*walk+.069*(1-walk)
        if(distance>maxAdjust) {
          f.reachX*=maxAdjust/distance
          f.reachZ*=maxAdjust/distance
        }
        f.releaseAngle=clamp(angle(f.turn-yaw-f.yaw),-.385,.385)
      } else if(stanceNow || !intensity) f.releaseAngle=f.reachX=f.reachZ=0
      const weight=stanceNow ? 1 : pivoting ? 1-smooth(0,.8,1-this.switchTime/.161) : 1-smooth(0,.46,t)
      const orient=weight*(walk+.96*(1-walk))
      f.yaw+=f.releaseAngle*orient
      f.x+=f.reachX*weight
      f.z+=f.reachZ*weight
      const heading=yaw+f.yaw
      if(car)onCar(f,car,position,c,s,heading,body)
      if(stanceNow) {
        f.turn=yaw+f.yaw
        f.plantX=f.x*c+f.z*s
        f.plantZ=-f.x*s+f.z*c
      }

      // Sample the complete sole, including the toe overhang on a riser.
      const sole=.038*Math.cos(f.pitch)+.09*Math.sin(f.pitch)
      const floor=car?floorAtRoot:p.terrain?.supportAt(position.x+f.x*c+f.z*s-sole*Math.sin(heading),
        position.z+f.z*c-f.x*s-sole*Math.cos(heading),position.y+.317,.172)
      // Widen the riding stance before sampling a curved roof. The sole
      // socket is two centimetres ahead of its ankle at rest.
      if(brace>.001){
        f.x+=.048*brace*sign
        f.z+=.075*brace*sign
      }
      const roof=p.rideFloor?.(f.x*c+f.z*s-.02*Math.sin(heading),f.z*c-f.x*s-.02*Math.cos(heading))
      const level=(roof??floor?.max.y??position.y)-position.y
      const target=level>-.49 && level<.315 && floor?.kind!=='water'?level:0
      const oldLevel=reset ? target : f.level-deltaY
      if(!car)f.level=Math.max(target,Math.min(.31,oldLevel+(target-oldLevel)*(1-Math.exp(-dt*29))))
      if(!f.planted && stanceNow && !reset && floor && (p.roll===undefined || p.roll>.85) && speed>.62 && Math.abs(level)<.32 && dt>0)
        p.terrain?.step(sign,speed,floor.kind)
      f.planted=stanceNow
      if(f.level<0)lowest=Math.min(lowest,f.level*(1-smooth(.03,.22,f.lift)))
    }
    if(car) {
      this.stepDown=position.y-body
      this.crouch+=this.stepDown
      return
    }
    // Let the pelvis ride through a succession of stair risers. Absorb
    // the body's discrete rise without lifting the trailing leg with it.
    if(p.terrain && speed>.12 && (lowest<0 || Math.abs(this.stepDown)>.002 || Math.abs(deltaY)>.001)) {
      const leadTime=Math.min(.047,.297/speed)
      const ahead=p.terrain.supportAt(position.x+p.velocity.x*leadTime,
        position.z+p.velocity.z*leadTime,position.y+.317,.01)
      if(ahead && ahead.kind!=='water') {
        const drop=ahead.max.y-position.y
        if(drop<0 && drop>-.49)lowest=Math.min(lowest,drop*.94)
      }
    }
    this.stepDown=reset ? -lowest : this.stepDown+clamp(deltaY,-.34,.34)
    this.stepDown=clamp(this.stepDown+(-lowest-this.stepDown)*(1-Math.exp(-dt*16)),-.228,.502)
    this.crouch+=this.stepDown
  }
}
