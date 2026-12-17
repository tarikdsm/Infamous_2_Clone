import { Vector3 } from 'three'
import type { CollisionWorld } from './collision.ts'
import { sample as onWire } from './wires.ts'

const reach=32
export const linkCost=15
const footGap=.084
const clamp=(n:number)=>Math.max(0,Math.min(1,n))

/** A deliberate aimed dash onto a conductor. The landing indicator and
 * the motion solver use the very same parabola and swept standing body. */
export class WireLink {
  private candidate=false
  private readonly point=new Vector3()
  private readonly base=new Vector3()
  private readonly from=new Vector3()
  private readonly to=new Vector3()
  private readonly ab=new Vector3()
  private readonly ray=new Vector3()
  private readonly probe=new Vector3()
  private readonly next=new Vector3()
  private readonly delta=new Vector3()
  private lift=0
  private duration=1
  readonly direction=new Vector3()
  active=false
  progress=0

  constructor(private world:CollisionWorld,private radius:number,private height:number) {}

  get target(){return this.candidate ? this.point : null}
  get anchor(){return this.active ? this.point : null}
  hide(){this.candidate=false}
  reset(){
    this.active=this.candidate=false
    this.progress=0
    this.direction.set(0,0,0)
  }

  find(feet:Vector3,eye:Vector3,look:Vector3,pad:boolean) {
    this.candidate=false
    if(this.active || !(look.lengthSq()>.01))return null
    const ray=this.ray.copy(look).normalize()
    const cone=pad?.086:.056
    let best=Infinity
    for (const line of this.world.wires.query(feet.x,feet.z,reach)){
      // Minimise distance to the centre of the projected segment, dividing
      // by depth. A Euclidean ray/segment distance favours near ends.
      const n=Math.min(16,Math.max(3,Math.ceil(line.lengthXZ/4)))
      this.from.subVectors(line.a,eye)
      this.from.y-=footGap
      for(let i=0;i<n;i++){
        this.to.copy(this.from)
        onWire(line,(i+1)/n,this.from).sub(eye)
        this.from.y-=footGap
        const a=this.to,d=this.ab.subVectors(this.from,a)
        const z=a.dot(ray),dz=d.dot(ray)
        if(Math.max(z,z+dz)<1.25)continue
        const ad=a.dot(d),den=d.lengthSq()*z-ad*dz
        const t=den>1e-7?clamp((a.lengthSq()*dz-ad*z)/den):dz>0?1:0
        const depth=z+dz*t
        if(depth<1.25) continue
        const projected=this.probe.copy(a).addScaledVector(d,t).addScaledVector(ray,-depth)
        const margin=.22+cone*depth
        if(projected.lengthSq()>(margin+.11)**2) continue
        const anchor=onWire(line,(i+t)/n,this.next)
        const distance=anchor.distanceTo(feet)
        if(distance<4 || distance>reach)continue
        const centre=this.probe.subVectors(anchor,eye)
        centre.y-=footGap
        const along=centre.dot(ray)
        const error=centre.addScaledVector(ray,-along).lengthSq()/((.22+cone*along)**2)
        const score=error+.024*(distance/reach)**2
        if(error>1 || score>=best)continue
        const sight=this.probe.subVectors(anchor,eye)
        sight.y-=footGap
        if(this.world.raycast(eye,sight,sight.length()-.16,.019)) continue
        if(!this.plan(feet,anchor))continue
        this.point.copy(anchor)
        this.candidate=true
        best=score
      }
    }
    return this.target
  }

  private heightOfArc(from:Vector3,to:Vector3) {
    return Math.min(6.8,1.22+.062*from.distanceTo(to)+.23*Math.abs(to.y-from.y))
  }
  private sample(from:Vector3,to:Vector3,lift:number,t:number,out:Vector3) {
    out.lerpVectors(from,to,t)
    out.y+=4*lift*t*(1-t)
    return out
  }
  private plan(from:Vector3,to:Vector3) {
    if(!this.world.canStand(to,this.radius,this.height))return false
    const lift=this.heightOfArc(from,to)
    this.probe.copy(from)
    const n=Math.max(8,Math.ceil(from.distanceTo(to)/2))
    for(let i=1;i<=n;i++){
      const next=this.sample(from,to,lift,i/n,this.delta)
      this.direction.subVectors(next,this.probe)
      this.world.moveBody(this.probe,this.direction,this.radius,this.height)
      if(this.probe.distanceToSquared(next)>.000001) return false
    }
    return true
  }
  begin(pos:Vector3) {
    // A target displayed on the last frame may have moved out of reach, or
    // a van might have driven between the character and the wire since then.
    if(!this.candidate || this.active) return false
    this.hide()
    const distance=pos.distanceTo(this.point)
    if(distance>reach+.2 || distance<3.75 || !this.plan(pos,this.point))return false
    this.active=true
    this.progress=0
    this.base.copy(pos)
    this.lift=this.heightOfArc(pos,this.point)
    this.duration=.214+distance*.0159
    this.direction.subVectors(this.point,pos).normalize()
    return true
  }

  /** Sweep on every physical step as traffic can move into the arc. */
  advance(pos:Vector3,velocity:Vector3,dt:number):'flight'|'arrived'|'blocked' {
    this.progress=Math.min(1,this.progress+dt/this.duration)
    const f=this.progress
    const t=f*(1.2-.2*f)
    this.sample(this.base,this.point,this.lift,t,this.next)
    this.delta.subVectors(this.next,pos)
    velocity.copy(this.delta).multiplyScalar(1/dt)
    this.world.moveBody(pos,this.delta,this.radius,this.height)
    if(pos.distanceToSquared(this.next)>.000001 || !this.world.canStand(pos,this.radius,this.height)) {
      this.active=false
      velocity.set(0,0,0)
      return 'blocked'
    }
    if(f===1){
      this.active=false
      return 'arrived'
    }
    this.direction.subVectors(this.point,pos).normalize()
    return 'flight'
  }
}
