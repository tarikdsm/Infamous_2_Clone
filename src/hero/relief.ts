import { Vector3 } from 'three'
import type { HeroPose, Relief } from '../contracts.ts'

const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))
const ease=(x:number)=>{
  const a=clamp(x,0,1)
  return a*a*(3-2*a)
}

/** Clearance from shallow details on a single facade. The broad samples
 * anticipate a step with the torso. Narrow samples follow the actual
 * contact in world space, so a loaded hand stays put as the hip passes. */
export class WallRelief {
  private readonly nearby:Relief[]=[]
  private count=0
  private readonly normal=new Vector3()
  private readonly along=new Vector3()
  private readonly target=new Vector3()
  private readonly arc=new Vector3()
  private readonly axis=new Vector3()
  private u=0
  private y=0
  private distance=0
  private gain=0
  private running=false
  lift=0
  pitch=0
  glance=0
  footSwing=0
  handSwing=0

  get active() {return this.lift>0}

  release() {
    this.count=this.nearby.length=0
    this.lift=this.pitch=this.glance=0
  }

  prepare(pose:HeroPose,root:Vector3,n:Vector3,local:Vector3,depth:number,corner:number) {
    this.lift=this.pitch=this.glance=0
    const grip=pose.grip
    if(pose.mode!=='climb' || !grip?.relief?.length || grip.radius || grip.local ||
      grip.kind==='vehicle' || grip.kind==='facade' || depth>.36)return
    // Transfer back to the ordinary ledge and corner grips before either
    // the first boot crosses the roof or the active cardinal face changes.
    this.gain=ease((grip.max.y-root.y-1.12)/.81)*(1-ease(corner/.86))
    if(!this.gain)return
    const nx=Math.round(n.x),nz=Math.round(n.z)
    if(Math.abs(nx)+Math.abs(nz)!==1)return
    this.u=root.x*nz-root.z*nx
    this.y=root.y
    this.count=0
    for(const r of grip.relief) {
      if(r.nx===nx && r.nz===nz && r.u0<this.u+1.68 && r.u1>this.u-1.68
        && r.y0<this.y+2.8 && r.y1>this.y-.91)this.nearby[this.count++]=r
    }
    if(!this.count)return
    this.running=!!pose.wallRunning
    this.normal.copy(local)
    this.along.set(local.z,0,-local.x)
    this.distance=depth
    if(this.running) {
      this.lift=.87*this.sample(this.u,.18,1.53,.59,1,.57)
    }else{
      const row=this.sample(this.u,.41,.99,.32,.67,.84)
      const chest=this.sample(this.u,1.04,1.75,.36,.69,.81)
      const high=Math.max(.54*chest,chest-.167)
      this.lift=Math.max(.69*row,row-.103,.42*high,high-.08)
      this.pitch=clamp((high-this.lift)*2,-.265,.16)
      this.glance=ease((chest-.07)/.26)
    }
  }

  // Depth is measured from the facade. A grille and its housing overlap
  // and both describe that same wall, so use the outer envelope.
  private sample(u:number,lo:number,hi:number,halfWidth:number,fadeX:number,fadeY:number,above=fadeY) {
    let value=0
    lo+=this.y
    hi+=this.y
    for(let i=0;i<this.count;i++) {
      const r=this.nearby[i]
      if(r.depth<=value)continue
      const x=Math.max(r.u0-u,u-r.u1)-halfWidth
      if(x>=fadeX || r.y0>=hi+above || lo>=r.y1+fadeY)continue
      const y=r.y0>hi?(r.y0-hi)/above:(lo-r.y1)/fadeY
      value=Math.max(value,r.depth*(1-ease(x/fadeX))*(1-ease(y)))
    }
    return value*this.gain
  }

  feet(hip:Vector3,foot:Vector3,pole:Vector3) {
    const run=this.running,u=this.u+foot.dot(this.along)
    const lift=run?1:this.footSwing
    // Leave space for the shin below a lip. Once the toe passes over
    // the top, bring it back sooner to plant on the next support.
    const rise=this.sample(u,foot.y-.122,foot.y+.119,run?.228:.114,
      run?.68:.181+.245*lift,.16+.253*lift,.286+.192*lift)
    const direct=rise+Math.min(.007,rise*.07)
    if(rise) {
      const release=(.066-.039*ease(rise/.25))*lift
      const correction=direct+.166+release-this.distance-foot.dot(this.normal)
      foot.addScaledVector(this.normal,run?direct:correction*ease(rise/.01))
    }
    if(!run && lift<1 && rise<.094) {
      // With the hip held out over a step, let a loaded toe slide up
      // the backing wall slightly instead of hanging short of it.
      const x=hip.x-foot.x,z=hip.z-foot.z
      const length=Math.sqrt(Math.max(0,.838**2-x*x-z*z))
      if(hip.y-foot.y>length)foot.y+=(hip.y-foot.y-length)*(1-lift)*ease(1-rise/.094)*ease(this.lift/.12)
    }
    this.clearArc(hip,foot,pole,.43,.41,.126)
  }

  hands(side:number,shoulder:Vector3,hand:Vector3,pole:Vector3) {
    const u=this.u+shoulder.dot(this.along)+hand.dot(this.along)
    const y=shoulder.y+hand.y
    const lift=this.running?1:this.handSwing
    const rise=this.sample(u,y-.168,y+.18,this.running?.24:.108,this.running?.71:.196+.312*lift,.196+.378*lift)
    const direct=rise+Math.min(.008,rise*.08)
    const approach=this.distance+shoulder.dot(this.normal)+hand.dot(this.normal)
    if(rise)hand.addScaledVector(this.normal,this.running?direct:Math.max(0,direct+.049+.089*lift-approach))
    if(!this.running && rise>0) {
      // Open the reach on a high step. A wrist drawn straight into the
      // shoulder would fold the arm through the face of the obstacle.
      const open=ease((.307-Math.hypot(hand.y,hand.dot(this.normal)))/.177)
      const spread=Math.max(0,.127-side*hand.dot(this.along))*open*ease(rise/.145)
      hand.addScaledVector(this.along,side*spread)
    }
    this.target.addVectors(hand,shoulder)
    this.clearArc(shoulder,this.target,pole,.3,.26,.087)
  }

  // Steer the bend around the line from socket to socket. This keeps the
  // endpoints fixed and uses the same two segment lengths as the solver.
  private clearArc(start:Vector3,end:Vector3,pole:Vector3,a:number,b:number,radius:number) {
    const dir=this.axis.subVectors(end,start)
    const len=dir.length()
    if(len>=a+b || len<=Math.abs(a-b))return
    dir.multiplyScalar(1/len)
    const d=(a*a+len*len-b*b)/(2*len)
    const r=Math.sqrt(Math.max(0,a*a-d*d))
    const bend=this.arc.copy(pole).addScaledVector(dir,-dir.dot(pole)).normalize()
    const u=this.u+this.along.dot(start)+d*this.along.dot(dir)+r*this.along.dot(bend)
    const y=start.y+d*dir.y+r*bend.y
    const depth=this.sample(u,y-radius,y+radius,radius,.25,.34)
    if(!depth)return
    const dot=dir.dot(this.normal)
    const extent=Math.sqrt(Math.max(0,1-dot*dot))
    if(r*extent<.001)return
    const aim=(depth+radius-this.distance-start.dot(this.normal)-d*dot)/(r*extent)
    const current=bend.dot(this.normal)/extent
    if(aim<=current || current>=.65)return
    const z=Math.min(.65,aim)
    const axis=dir.multiplyScalar(-dot).add(this.normal).normalize()
    pole.copy(bend).addScaledVector(axis,-current).normalize()
      .multiplyScalar(Math.sqrt(1-z*z)).addScaledVector(axis,z)
  }
}
