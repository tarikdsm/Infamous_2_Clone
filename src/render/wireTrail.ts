import { Vector3 } from 'three'
import type { Hero } from '../contracts.ts'
import { CYAN, ICE, type Ribbons } from './particles.ts'

// Positions from the last 183 ms of fixed simulation. Keeping the actual
// path matters where a second conductor leaves the first at a right angle.
const samples=22
export class WireTrail {
  private readonly path=Array.from({length:samples},()=>new Vector3())
  private readonly left=new Vector3()
  private readonly right=new Vector3()
  private next=0
  private size=0

  clear(){this.size=0}
  push(point:Vector3) {
    this.path[this.next].copy(point)
    this.next=(this.next+1)%samples
    this.size=Math.min(samples,this.size+1)
  }

  /** Project the planted foot onto the wire. During a slide both feet
   * contact, so choose the trailing boot rather than alternating on noise. */
  contact(hero:Hero,pos:Vector3,tangent:Vector3,out:Vector3) {
    const left=hero.sockets.leftFoot.getWorldPosition(this.left).sub(pos)
    const right=hero.sockets.rightFoot.getWorldPosition(this.right).sub(pos)
    const l=left.dot(tangent),r=right.dot(tangent)
    const gapL=left.lengthSq()-l*l,gapR=right.lengthSq()-r*r
    const onLeft=Math.abs(gapL-gapR)<.025**2 ? l<r : gapL<gapR
    return out.copy(pos).addScaledVector(tangent,onLeft?l:r)
  }

  draw(lines:Pick<Ribbons,'segment'|'bolt'|'brightness'>,pos:Vector3,time:number,boost:boolean) {
    let last=pos,start=pos
    const seed=Math.floor(time*33)
    const width=boost?.137:.091
    for(let i=0;i<this.size;i++) {
      const at=this.path[(this.next+samples-1-i)%samples]
      const d=last.distanceToSquared(at)
      if(d>.75**2)break
      if(d<.00001)continue
      const f=1-i/samples
      lines.segment(last,at,width*(.59+.41*f),CYAN,f*(boost?1.09:.79),.96)
      // Keep a thin live arc beside the conductor. Limit the span of
      // each fork so it cannot cut straight across a junction.
      if(lines.brightness>.5 && (i%3===2 || i===this.size-1)) {
        lines.bolt(start,at,.047*f,.79*f,ICE,seed*571+i,false)
        start=at
      }
      last=at
    }
  }
}
