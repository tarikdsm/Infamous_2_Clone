import { Euler, Quaternion, Vector3 } from 'three'
import type { HeroPose } from '../contracts.ts'
import { WallRelief } from './relief.ts'

type Target={
  hand:Vector3
  foot:Vector3
  knee:Vector3
  pole:Vector3
  pitch:number
  yaw:number
  grip:number
  wristQ:Quaternion
  contact:number
}

const halfPi=Math.PI/2
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b))
const smooth=(a:number,b:number,x:number)=>{
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}

// A stroke is measured in metres along the surface. The linear part
// cancels root travel while the fingers or toe are loaded. Use a cubic
// return with matching velocity to reach for the next hold.
const stride=2.26
function stroke(phase:number) {
  const distance=Math.abs(phase)
  const hold=.088
  if(distance<=hold) return -phase*stride
  const t=(distance-hold)/(.5-hold)
  return -Math.sign(phase)*stride*(hold*(1+2*t)+t*(.5-hold))*(1-t)**2
}

export class Grip {
  readonly relief=new WallRelief()
  private readonly origin=new Vector3()
  private readonly closest=new Vector3()
  private readonly normal=new Vector3()
  private readonly point=new Vector3()
  private readonly frame=new Quaternion()
  private readonly euler=new Euler()
  private readonly toLocal=new Quaternion()
  private box:HeroPose['grip']
  private circular=false
  private phase=0
  private up=1
  private active=0
  private height=0
  private depth=0
  private top=0
  private press=0
  private vault=0
  private descending=0
  private backToWall=0
  private handYaw=0
  private atCorner=0
  private narrow=0
  private guard=0
  private clearance=0
  private bridge=false
  private readonly lastNormal=new Vector3()
  private readonly lastPoint=new Vector3()
  private readonly previousFace=new Vector3()
  private readonly previousAnchor=new Vector3()
  side=0
  yaw=0
  x=0
  y=0
  z=0
  tilt=0
  twist=0
  pitch=0
  shoulders=0
  glance=0

  get guarded() { return this.clearance>.01 }

  release() {
    this.relief.release()
    this.box=null
    this.previousFace.set(0,0,0)
    this.side=this.active=this.phase=this.descending=0
    this.up=1
  }

  detach(shoulder:Vector3,hand:Vector3,origin:Vector3,inverse:Quaternion) {
    const gap=this.point.subVectors(origin,this.lastPoint).dot(this.lastNormal)
    const normal=this.point.copy(this.lastNormal).applyQuaternion(inverse)
    const push=.205-gap-shoulder.dot(normal)-hand.dot(normal)
    if (push>0) hand.addScaledVector(normal,push)
  }

  prepare(pose:HeroPose,root:Vector3,inverse:Quaternion,dt:number) {
    const {mode,progress,grip,velocity}=pose
    this.origin.copy(root)
    const old=this.box
    this.box=grip
    this.toLocal.copy(inverse)
    const n=this.normal
    if(pose.support && pose.support.lengthSq()>.1) n.copy(pose.support).setY(0).normalize()
    else n.set(0,0,1).applyQuaternion(this.frame.copy(inverse).invert())
    const mantle=mode==='mantle'
    const radius=grip?.radius??(mode==='pole' ? .17 : 0)
    this.circular=radius>0
    this.vault=mantle?progress:0
    this.narrow=grip && Math.max(grip.max.x-grip.min.x,grip.max.z-grip.min.z)<.8 ? 1 : 0
    // Contacts follow the displayed position between physics ticks. Keep
    // the outward normal even after the pelvis crosses the lip of a roof.
    const c=this.closest
    this.height=grip ? grip.max.y-root.y : mantle ? 1.12*(1-smooth(0,.6,progress)) : 10
    const cabin=mantle && grip?.kind==='vehicle' ? grip.local : undefined
    if(cabin) {
      // A cabin is split fore and aft. Its two sides share a single straight
      // lip along local X, including across that seam. Project onto the real
      // side plane instead of the bounding box corner in a turn.
      this.depth=(root.x-cabin.x)*n.x+(root.z-cabin.z)*n.z-cabin.max.z
      c.copy(root).addScaledVector(n,-this.depth)
    } else if(grip) {
      c.copy(root).clamp(grip.min,grip.max).setY(root.y)
      if(!mantle && root.distanceToSquared(c)>.001) n.subVectors(root,c).normalize()
      if(mantle) {
        if(n.x>.01) c.x=grip.max.x
        if(n.x<-.01) c.x=grip.min.x
        if(n.z>.01) c.z=grip.max.z
        if(n.z<-.01) c.z=grip.min.z
      }
      this.depth=(root.x-c.x)*n.x+(root.z-c.z)*n.z-radius
    } else {
      this.depth=.32-(mantle ? .7*smooth(.6,1,progress) : 0)
      c.copy(root).addScaledVector(n,-this.depth-radius)
    }
    // While rounding an inside corner the trailing elbow and knee still
    // need clearance from the face we just left.
    if (old && grip && old!==grip && Math.abs(this.lastNormal.dot(n))<.06) {
      this.previousFace.copy(this.lastNormal)
      this.previousAnchor.copy(this.lastPoint)
    }
    const g=this.previousFace
    const gap=(root.x-this.previousAnchor.x)*g.x+(root.z-this.previousAnchor.z)*g.z
    if (gap>.62 || gap<.2 || Math.abs(n.dot(g))>.16) g.set(0,0,0)
    this.guard=Math.sign(n.x*g.z-n.z*g.x)
    this.clearance=smooth(.57,.32,gap)*Math.abs(this.guard)
    this.lastPoint.copy(c)
    this.lastNormal.copy(n)
    this.bridge=!mantle && this.depth>.33
    if (this.bridge) {
      c.copy(root).addScaledVector(n,-.32-radius)
      this.depth=.32
    }
    this.atCorner=this.circular || cabin ? 0 : Math.abs(n.x*n.z)*2
    this.point.copy(n).applyQuaternion(inverse)
    this.yaw=Math.atan2(this.point.x,this.point.z)
    this.frame.setFromEuler(this.euler.set(0,this.yaw,0))
    const side=velocity.x*n.z-velocity.z*n.x
    const speed=Math.hypot(velocity.y,side)
    const moving=smooth(.05,1,speed)
    if(!mantle) this.phase=(this.phase+dt*Math.min(8,speed)/stride)%1
    const damping=1-Math.exp(-dt*24)
    this.active=mix(this.active,moving,damping)
    this.side=mix(this.side,side/Math.max(1,speed),damping)
    this.up=mix(this.up,velocity.y/Math.max(1,speed),damping)
    const wave=Math.sin(this.phase*2*Math.PI)
    const extend=wave*this.active
    const h=this.height
    this.backToWall=grip?.kind==='facade' && !mantle ? smooth(.85,.06,h) : 0
    this.top=smooth(1.61,1.32,h)*(1-this.backToWall)
    const ledgeRelease=mantle ? smooth(.49,.94,progress) : 0
    this.press=smooth(1.34,.21,h)*(1-ledgeRelease)
    const load=this.press*(1-.74*this.backToWall)
    this.x=.032*extend+.035*this.side+.046*load-.074*this.guard*this.clearance
    this.y=.854+.014*this.active*Math.cos(this.phase*4*Math.PI)-.342*load
    if(mantle && this.circular) this.y-=.033*smooth(.52,.68,progress)*(1-smooth(.71,.87,progress))
    this.z=.115-.131*load+.037*Math.abs(this.side)+.042*this.clearance
    this.pitch=-.21-.875*load
    if(cabin) {
      // A low car meets the rising body sooner than a building ledge.
      // Keep the chest above the palms until the lead boot takes the load.
      const tuck=Math.max(0,.235-h)*(1-smooth(.41,.72,progress))
      this.y-=.46*tuck
      this.pitch-=1.68*tuck
    }
    this.shoulders=.089*extend-.125*this.side+.119*load
    this.twist=-.151*extend+.094*this.side+.203*load
    this.tilt=.059*extend+.073*this.side-.106*load
    const lowering=!mantle && velocity.y<-.6
    this.descending=mix(this.descending,lowering?1:0,1-Math.exp(-dt*11))
    this.glance=(.29+.079*this.up-.564*this.descending)*(1-load)
    this.relief.prepare(pose,root,n,this.point,this.depth,this.atCorner)
    this.z+=this.relief.lift
    this.pitch+=this.relief.pitch
    this.glance+=this.relief.glance*Math.max(0,.264-this.glance)
  }

  // Offset the hand or boot along the true face of the support. Around
  // an outside corner the leading hand can already be on the next face.
  private surface(x:number,gap:number) {
    const {box,normal:n,closest:c,point}=this
    const radius=box?.radius??(this.circular ? .17 : 0)
    let nx=n.x,nz=n.z
    if(radius>0) {
      const angle=x/radius,a=Math.sin(angle),b=Math.cos(angle)
      nx=n.x*b+n.z*a
      nz=n.z*b-n.x*a
      point.set(c.x+nx*radius,c.y,c.z+nz*radius)
    } else {
      point.set(c.x+n.z*x,c.y,c.z-n.x*x)
      if(box && !box.local && !this.bridge) {
        point.clamp(box.min,box.max)
        const atX=point.x===box.min.x||point.x===box.max.x
        const atZ=point.z===box.min.z||point.z===box.max.z
        if(atX&&!atZ) { nx=point.x===box.min.x?-1:1; nz=0 }
        if(atZ&&!atX) { nz=point.z===box.min.z?-1:1; nx=0 }
      }
    }
    this.handYaw=this.yaw+Math.atan2(nx*n.z-nz*n.x,nx*n.x+nz*n.z)
    point.x+=gap*nx
    point.z+=gap*nz
    point.sub(this.origin).setY(0).applyQuaternion(this.toLocal)
    return point
  }

  limb(s:number,shoulder:Vector3,out:Target) {
    const {foot,hand,pole,knee}=out
    const h=this.height, phase=this.vault
    const t=(this.phase+(s===1 ? .5 : 0))%1-.5
    const opposite=t<0?t+.5:t-.5
    const swing=stroke(t),step=stroke(opposite)
    const release=this.active*smooth(.086,.29,Math.abs(t))
    const lift=this.active*smooth(.086,.3,Math.abs(opposite))
    const thin=this.narrow || this.circular
    const lateral=thin ? 0 : this.side
    const balance=.13*this.side
    const high=thin ? .088 : .197
    const width=thin ? .064 : .139-.077*this.atCorner
    const edge=this.top
    const clear=this.atCorner*.013
    const tuck=s===this.guard ? this.clearance : 0
    const strideSide=Math.abs(lateral)
    const footX=clamp(width+step*lateral*s,.049,.241)*s*(1-.72*tuck)
    const reachX=clamp(high+swing*lateral*s,.057,.327)*s*(1-.45*tuck)
    foot.copy(this.surface(footX,.166+.066*lift+clear))
    foot.y=mix(.318+step*this.up+.043*s*(1-this.active)+.066*lift-.112*strideSide-.048*this.atCorner,.164,tuck)
    out.pitch=-.35-.11*lift
    out.yaw=this.yaw-.132*s
    const spread=.615+.39*this.press-.46*tuck-.185*strideSide-.49*this.atCorner
    knee.set(s*spread,-.14,-.7+.12*this.press).applyQuaternion(this.frame)
    const stepUp=phase ? smooth(s===1 ? .235 : .53,s===1 ? .556 : .88,phase)
      : s===1 ? this.backToWall : 0
    if(stepUp) {
      // A pole ends below the wire. Push off its cap with one boot and
      // bring the other boot forward into the narrow balancing stance.
      const cap=this.circular && s===1
      const gather=this.circular ? smooth(.72,.986,phase) : 0
      const width=this.circular ? mix(.074,.004,gather) : .142
      const plant=this.circular ? .154*s : s===1 ? -.155 : .201
      const rest=cap ? h+.09-Math.min(h,0)*gather : Math.max(.09,h+.09)
      const rise=smooth(0,.58,stepUp), over=smooth(.57,1,stepUp)
      const y=mix(foot.y,rest,rise)+.063*Math.sin(stepUp*Math.PI)
      this.point.set(s*width,y,mix(-this.depth-.13,plant,smooth(.72,1,phase))).applyQuaternion(this.frame)
      foot.lerp(this.point,over)
      foot.y=y
      out.pitch*=1-rise
      if(over<.01) foot.addScaledVector(this.point.set(0,0,1).applyQuaternion(this.frame),.036*rise)
    }
    const releaseHand=phase ? smooth(s===1 ? .42 : .51,s===1 ? .74 : .83,phase) : 0
    const turnOver=edge*(1-releaseHand)
    const wallGap=.049+.089*release*(1-edge)+clear
    hand.copy(this.surface(reachX,wallGap))
    hand.y=1.473+swing*this.up+.064*s*(1-this.active)-.064*Math.abs(this.side)
    if (this.bridge && this.box?.kind!=='facade') hand.y=1.598
    let angle=this.handYaw
    hand.y=mix(hand.y,h+.051,smooth(1.93,1.555,h)*(1-this.backToWall))
    if(edge) {
      const dx=(thin ? .071 : .205)*s
      this.point.set(dx,h+.051,-this.depth+.028+.015*smooth(1.15,1.38,h)).applyQuaternion(this.frame)
      hand.lerp(this.point,edge)
      angle=mix(angle,this.yaw,edge)
    }
    if(releaseHand) {
      this.point.set(s*.318,.981-.152*s,.145*s-.147).applyQuaternion(this.frame)
      hand.lerp(this.point,releaseHand)
    }
    hand.sub(shoulder)
    const elbow=.636-.63*tuck-.476*this.atCorner
    pole.set(s*elbow-balance,-.84,.371+.18*edge+.069*strideSide).applyQuaternion(this.frame)
    out.grip=.039+.29*release*(1-edge)
    out.wristQ.setFromEuler(this.euler.set(Math.PI,angle-halfPi*s,-s*halfPi*turnOver,'YXZ'))
    out.contact=1-releaseHand
    this.relief.footSwing=lift
    this.relief.handSwing=release
  }
}
