import type { Vector3 } from 'three'

const limit=(v:number)=>Math.max(-1,Math.min(1,v))
const ease=(v:number)=>{
  const t=Math.max(0,Math.min(1,v))
  return t*t*(3-2*t)
}

// Measure the turn from successive world velocities. Rotating the camera
// or tracking an opponent must not apply a lateral force to the boots.
export class Surf {
  active=false
  stance=0
  tuck=0
  bank=0
  brake=0
  swell=0
  sway=0
  impact=0
  private x=0
  private z=0
  private phase=0
  private compression=0

  reset() {
    this.phase=0
    this.active=false
  }

  update(dt:number,velocity:Vector3,speed:number,touchdown:boolean) {
    const {x,z}=velocity
    const drive=ease((speed-.24)/10.1)
    const tuck=ease((speed-9)/13)
    if (!this.active) {
      this.active=true
      this.bank=this.brake=0
      this.stance=drive
      this.tuck=tuck
      this.compression=touchdown ? 0 : 1
    } else if (dt>0) {
      const follow=1-Math.exp(-dt*12)
      const previous=Math.hypot(this.x,this.z)
      const turn=(this.x*z-this.z*x)/(Math.max(3,speed,previous)*dt)
      this.bank+=(limit(turn/28)*ease(speed/6)-this.bank)*follow
      this.brake+=(limit((previous-speed)/(dt*39))-this.brake)*follow
      this.stance+=(drive-this.stance)*follow
      this.tuck+=(tuck-this.tuck)*follow
    }
    this.x=x
    this.z=z
    // Short chop under the boots sits on top of a much slower weight shift.
    this.phase+=dt*(2.7+speed*.21)
    this.swell=.7*Math.sin(this.phase)+.3*Math.sin(2.37*this.phase+.6)
    this.sway=Math.sin(this.phase*.43+.5)
    this.compression=Math.min(1,this.compression+dt/.34)
    this.impact=Math.sin(Math.PI*ease(Math.sqrt(this.compression)))
  }
}
