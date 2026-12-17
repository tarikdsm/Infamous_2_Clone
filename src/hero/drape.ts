import { Quaternion, Vector3 } from 'three'
import type { HeroPose } from '../contracts.ts'
import type { Rig } from './rig.ts'
import { Joint } from './sculpt.ts'

const limit=(x:number,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,x))

// Exact solution between samples. Rapid speed changes produce a brief
// overshoot, but a paused simulation does not accumulate impulses.
class Spring {
  value=0
  private rate=0
  follow(target:number,h:number,frequency:number,loss:number,reset:boolean) {
    if(reset) {
      this.rate=0
      return this.value=target
    }
    const x=this.value-target,u=this.rate+loss*x
    const sn=Math.sin(frequency*h)/frequency,c=Math.cos(frequency*h)
    const decay=Math.exp(-loss*h)
    this.value=target+(x*c+u*sn)*decay
    this.rate=(this.rate*c-(loss*u+frequency*frequency*x)*sn)*decay
    return this.value
  }
}

const length=.09
const forward=new Vector3(0,0,1)
const hood=new Vector3(0,.57,.022)
const shoulder=new Vector3(-.211,.349,0)
const pivot=new Vector3(0,.143,0)

// The scarf's first nine centimetres are tied. The remaining embroidered
// strip follows the authored gesture, with inertia at each free point.
// All nodes and contacts are expressed in the local frame of the rib cage.
class Ribbon {
  private readonly points:Vector3[]=[]
  private readonly velocity:Vector3[]=[]
  private readonly rest:Vector3[]=[]
  private readonly frames:Quaternion[]=[]
  private readonly axis=new Vector3()
  private readonly origin=new Vector3()
  private readonly before=new Vector3()
  private readonly away=new Vector3()
  private readonly heading=new Vector3()
  private readonly up=new Vector3()
  private readonly arm=new Vector3()
  private readonly inverse=new Quaternion()
  private readonly previous=new Quaternion()
  private readonly rotation=new Quaternion()

  constructor(private rig:Rig) {
    for(let i=0;i<=rig.scarf.length;i++){
      this.points.push(new Vector3())
      this.velocity.push(new Vector3())
      this.rest.push(new Vector3())
      this.frames.push(new Quaternion())
    }
  }

  private exclude(p:Vector3,centre:Vector3,radius:number) {
    const delta=this.away.subVectors(p,centre)
    const d=delta.lengthSq()
    if(d<radius*radius) p.addScaledVector(delta,radius/Math.sqrt(Math.max(1e-9,d))-1)
  }

  update(dt:number,lag:Vector3,spin:number,wind:number,wet:number,reset:boolean) {
    const {rig,rest,points,velocity,frames,axis,up,arm}=this
    const bones=rig.scarf
    const n=bones.length
    rest[0].copy(bones[0].position)
    this.previous.identity()
    for(let i=0;i<n;i++){
      frames[i].multiplyQuaternions(this.previous,bones[i].quaternion)
      this.previous.copy(frames[i])
      axis.copy(forward).applyQuaternion(frames[i])
      rest[i+1].copy(rest[i]).addScaledVector(axis,length)
    }
    for(let i=0;i<=(reset?n:1);i++) {
      points[i].copy(rest[i])
      velocity[i].set(0,0,0)
    }
    const sleeve=rig.limbs[0].sleeve
    arm.set(0,-.163,0).applyQuaternion(sleeve.quaternion).add(sleeve.position)
    up.set(0,1,0).applyQuaternion(this.inverse.copy(rig.hip.quaternion).invert())
    const floor=.058-rig.hip.position.y-up.dot(rig.back.position)
    up.applyQuaternion(this.inverse.copy(rig.back.quaternion).invert())

    // Semi-implicit integration with small bounded substeps. Reprojection
    // removes the radial component of velocity after a length constraint.
    const steps=Math.max(1,Math.ceil(dt*120))
    const h=dt/steps,decay=Math.exp(-(10.6+2.7*wet+1.36*wind)*h)
    for(let step=0;step<steps;step++) for(let i=2;i<=n;i++) {
      const parent=points[i-1],p=points[i],v=velocity[i],t=i/n
      this.before.copy(p)
      this.origin.copy(rest[i])
      this.origin.x+=t*(.116*spin-.044*lag.x)
      this.origin.z-=t*.056*lag.z
      this.origin.y-=t*(.083*lag.y+.019*wet)
      v.addScaledVector(axis.subVectors(this.origin,p),h*(476-278*t)).multiplyScalar(decay)
      p.addScaledVector(v,h)
      // A short distance from the spine, behind the rolling left shoulder.
      for(let k=0;k<2;k++) {
        this.exclude(p,shoulder,.119)
        this.exclude(p,arm,.109)
        this.exclude(p,hood,.195)
        p.x=Math.min(p.x,-.061)
        p.z=Math.max(p.z,.143-.132*limit((-p.x-.207)*6,0,1))
        const under=floor-p.dot(up)
        if(under>0)p.addScaledVector(up,under)
        axis.subVectors(p,parent)
        if(axis.lengthSq()<1e-10)axis.subVectors(rest[i],rest[i-1])
        p.copy(parent).addScaledVector(axis,length/axis.length())
      }
      if(h>0)v.subVectors(p,this.before).multiplyScalar(1/h).clampLength(0,3.1)
    }

    // Convert the solved points back to local rotations. A minimal swing
    // preserves the original ribbon twist, including the embroidered edge.
    this.previous.copy(frames[0])
    for(let i=1;i<n;i++) {
      this.heading.copy(forward).applyQuaternion(frames[i])
      axis.subVectors(points[i+1],points[i]).multiplyScalar(1/length)
      this.rotation.setFromUnitVectors(this.heading,axis).multiply(frames[i])
      bones[i].quaternion.copy(this.previous).invert().multiply(this.rotation)
      this.previous.copy(this.rotation)
    }
  }
}

export class Drape {
  readonly hem:Joint
  readonly lead:Joint
  private readonly ribbon:Ribbon
  private readonly hemPitch=new Spring()
  private readonly hemRoll=new Spring()
  private readonly lift=new Spring()
  private readonly cable=new Spring()
  private readonly second=new Spring()
  private readonly brim=new Spring()
  private readonly swivel=new Spring()
  private readonly velocity=new Vector3()
  private readonly current=new Vector3()
  private readonly lag=new Vector3()
  private readonly inverse=new Quaternion()
  private readonly last=new Vector3()
  private yaw=0
  private turn=0
  private initialized=false
  private phase=0

  constructor(private rig:Rig) {
    this.hem=new Joint('barra',rig.bones,rig.back,0,14.3,0)
    this.lead=new Joint('cabo',rig.bones,rig.hip,12.39,8.38,9.45)
    this.ribbon=new Ribbon(rig)
  }

  update(dt:number,pose:HeroPose) {
    const {rig,hem,lead,velocity,current,lag}=this
    const root=rig.root
    const reset=!this.initialized || !!pose.cut || (Number.isFinite(dt) && dt>.2)
      || this.last.distanceToSquared(root.position)>9
    this.initialized=true
    const h=Number.isFinite(dt)?limit(dt,0,.1):0
    this.last.copy(root.position)
    const yaw=root.rotation.y
    const spin=h>0 && !reset ? limit(Math.sin(yaw-this.yaw)*.144/h) : 0
    this.yaw=yaw
    this.turn=reset?0:this.turn+(spin-this.turn)*(1-Math.exp(-14*h))
    current.copy(pose.velocity)
    if(pose.rideVelocity)current.add(pose.rideVelocity)
    if(reset)velocity.copy(current)
    const inverse=this.inverse.copy(root.quaternion).invert()
    lag.subVectors(current,velocity).applyQuaternion(inverse).multiplyScalar(.139)
    lag.set(limit(lag.x),limit(lag.y),limit(lag.z))
    velocity.lerp(current,1-Math.exp(-9*h))
    current.applyQuaternion(inverse)
    const stream=limit(-current.z/11.8,-.43,1)
    const wind=limit(current.length()*.083,0,1)
    const wet=limit(pose.storm??0,0,1)
    const sway=limit(this.turn+.058*current.x)
    this.phase=((reset?0:this.phase)+h*(3.31+wind*10.1))%(2*Math.PI)
    const ripple=Math.sin(this.phase)*(.014+.042*wind)
    const lean=limit(rig.back.rotation.x+.11,0,1)
    const roll=this.hemRoll.follow(-.138*lag.x-.09*sway+ripple,h,14.8,9.6,reset)
    const pitch=this.hemPitch.follow(.069*lag.z-.057*stream+.063*lag.y+ripple*.64,h,13.6,8.9,reset)
    const raise=this.lift.follow(.008*wind-.009*lag.y+.011*lean+.002*ripple,h,18.1,10.2,reset)
    hem.rotation.set(limit(pitch,-.089,.084),-.09*sway,limit(roll,-.129,.129))
    // Keep the lowest edge clear of the belt under large combined rotations.
    const low=.16*Math.abs(hem.rotation.z)+.114*Math.abs(hem.rotation.x)
    hem.position.copy(pivot)
    hem.position.y+=Math.max(raise,low-.021)
    hem.scale.set(1+.044*wind+.019*lag.y,1,1+.043*wind+.023*Math.sin(this.phase+.84))

    const spool=this.cable.follow(.214*lag.z-.15*stream+.04*Math.sin(this.phase-.31),h,13.8,7.6,reset)
    const swing=this.second.follow(.096-.22*lag.x-.24*sway+.096*wind,h,10.5,6.7,reset)
    // Negative pitch moves the loop clear of the rear pocket. A flexible
    // anchor blends the top two turns into the stationary belt clip.
    lead.rotation.set(limit(spool,-.436,-.029),.093*this.turn,limit(swing,-.078,.382))

    const bow=this.brim.follow(.052*lag.y+.065*lag.z+.014*ripple,h,15.1,7.9,reset)
    const drift=this.swivel.follow(.061*lag.x-.113*sway,h,13.7,7.3,reset)
    rig.hood.rotation.x+=limit(bow,-.067,.069)
    rig.hood.rotation.y+=limit(drift,-.106,.106)
    this.ribbon.update(h,lag,this.turn,wind,wet,reset)
  }
}
