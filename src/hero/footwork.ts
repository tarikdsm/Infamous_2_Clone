import { Vector3, type Group } from 'three'
import type { HeroPose } from '../contracts.ts'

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
  still=0
  pivot=0
  bodyRoll=0

  update(dt:number,p:HeroPose,root:Group,local:Vector3,cycle:number,
    speed:number,run:number,walk:number,frequency:number,stride:number) {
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
      this.impactTimer=0
      for(const f of this.legs) {
        f.planted=false
        f.turn=f.reachX=f.reachZ=f.releaseAngle=f.level=0
      }
    }
    if(!grounded) {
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
    if(reset && !p.cut && this.previousVelocity.y< -3) {
      this.impactTimer=.248
      this.impact=clamp(-this.previousVelocity.y/18,.31,1)
    }
    this.impactTimer=Math.max(0,this.impactTimer-dt)
    if(!this.impactTimer)this.impact=0
    const impact=this.impact*Math.sin(Math.PI*Math.pow(1-this.impactTimer/.248,.63))
    this.crouch=.066*this.brake+.042*this.drive+.029*Math.abs(this.bank)
      +.037*movingBack+.048*side*effort+.026*rotate+(p.action==='land'?0:impact*.171)
    this.lean-=p.action==='land'?0:impact*.24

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
      if(stanceNow) {
        f.turn=yaw+f.yaw
        f.plantX=f.x*c+f.z*s
        f.plantZ=-f.x*s+f.z*c
      }

      // Sample the complete sole, including the toe overhang on a riser.
      const heading=yaw+f.yaw
      const sole=.038*Math.cos(f.pitch)+.09*Math.sin(f.pitch)
      const floor=p.terrain?.supportAt(position.x+f.x*c+f.z*s-sole*Math.sin(heading),
        position.z+f.z*c-f.x*s-sole*Math.cos(heading),position.y+.317,.172)
      const level=floor?floor.max.y-position.y:0
      const target=level>-.49 && level<.315 && floor?.kind!=='water'?level:0
      const oldLevel=reset ? target : f.level-deltaY
      f.level=Math.max(target,Math.min(.31,oldLevel+(target-oldLevel)*(1-Math.exp(-dt*29))))
      if(!f.planted && stanceNow && !reset && floor && speed>.62 && Math.abs(level)<.32 && dt>0)
        p.terrain?.step(sign,speed,floor.kind)
      f.planted=stanceNow
      if(f.level<0)lowest=Math.min(lowest,f.level*(1-smooth(.03,.22,f.lift)))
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
