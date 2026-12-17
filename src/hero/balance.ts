import type { Vector3 } from 'three'

const clamp=(x:number)=>Math.max(-1,Math.min(1,x))

/** Weight and foot placement on a live wire. Work in the horizontal world
 * frame so a camera orbit, the sag of a span or root lag cannot fake a turn. */
export class Balance {
  order=1
  stance=1
  toe=0
  glance=0
  bank=0
  drive=0
  tuck=0
  impact=0
  private x=0
  private z=0
  private speed=0
  private catchTime=0

  update(dt:number, tangent:Vector3|undefined, speed:number, next:number, entering:boolean, cut:boolean) {
    const x=tangent?.x ?? 0, z=tangent?.z ?? -1
    const tuck=Math.min(1,Math.max(0,(speed-17.5)/7.5))
    if(entering) {
      this.order=this.stance=1
      this.drive=this.toe=this.bank=0
      this.glance=next
      this.tuck=tuck
      this.catchTime=cut ? .27 : 0
    } else if(dt>0) {
      const angle=Math.atan2(this.x*z-this.z*x,this.x*x+this.z*z)
      // At a reversal the back foot becomes the leading foot. At a branch
      // the ankles trail the change of heading while the soles stay planted.
      if (Math.abs(angle)>2.36) this.order*=-1
      this.toe=clamp((this.toe+angle)/Math.PI)*Math.PI*Math.exp(-dt*13)
      this.stance+=(this.order-this.stance)*(1-Math.exp(-dt*14))
      this.glance+=(next-this.glance)*(1-Math.exp(-dt*26))
      const corner=Math.abs(angle)>2.36 ? 0 : Math.sin(angle)*Math.min(1,speed/10)
      const lean=this.glance*.85
      this.bank=clamp(lean+(this.bank-lean+.53*corner)*Math.exp(-dt*8.8))
      this.drive=clamp((this.drive+(speed-this.speed)/7)*Math.exp(-dt*9.2))
      this.tuck+=(tuck-this.tuck)*(1-Math.exp(-dt*23))
    }
    this.catchTime=Math.min(.27,this.catchTime+dt)
    this.impact=Math.sin(Math.PI*Math.sqrt(this.catchTime/.27))
    this.speed=speed
    this.x=x
    this.z=z
  }
}
