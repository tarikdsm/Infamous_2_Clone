import { Quaternion, Vector3 } from 'three'
import type { HeroPose } from '../contracts.ts'
import type { Rig } from './rig.ts'
import { Joint } from './sculpt.ts'
import { ClothFloor } from './clothFloor.ts'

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
const vertical=new Vector3(0,1,0)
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
  private readonly filtered:Vector3[]=[]
  private readonly frames:Quaternion[]=[]
  private readonly axis=new Vector3()
  private readonly origin=new Vector3()
  private readonly before=new Vector3()
  private readonly away=new Vector3()
  private readonly heading=new Vector3()
  private readonly up=new Vector3()
  private readonly arm=new Vector3()
  private readonly elbow=new Vector3()
  private readonly nape=new Vector3()
  private readonly inverse=new Quaternion()
  private readonly previous=new Quaternion()
  private readonly rotation=new Quaternion()

  constructor(private rig:Rig) {
    for(let i=0;i<=rig.scarf.length;i++){
      this.points.push(new Vector3())
      this.velocity.push(new Vector3())
      this.rest.push(new Vector3())
      this.filtered.push(new Vector3())
      this.frames.push(new Quaternion())
    }
  }

  private exclude(p:Vector3,centre:Vector3,radius:number) {
    const delta=this.away.subVectors(p,centre)
    const d=delta.lengthSq()
    if(d<radius*radius) p.addScaledVector(delta,radius/Math.sqrt(Math.max(1e-9,d))-1)
  }

  update(dt:number,lag:Vector3,flow:Vector3,spin:number,wind:number,wet:number,reset:boolean) {
    const {rig,rest,points,velocity,frames,axis,up,arm}=this
    const bones=rig.scarf
    const n=bones.length
    rest[0].copy(bones[0].position)
    const nape=this.nape.set(0,.146,.119).applyQuaternion(rig.head.quaternion).add(rig.head.position)
    this.previous.identity()
    for(let i=0;i<n;i++){
      frames[i].multiplyQuaternions(this.previous,bones[i].quaternion)
      this.previous.copy(frames[i])
      axis.copy(forward).applyQuaternion(frames[i])
      rest[i+1].copy(rest[i]).addScaledVector(axis,length)
    }
    // With a stationary tie, a paused frame only reconstructs rotations.
    // Iterating the contact projections again would shift a tucked scarf.
    const project=reset || dt>0 || points[1].distanceToSquared(rest[1])>1e-12
    for(let i=0;i<=(reset?n:1);i++) {
      points[i].copy(rest[i])
      this.filtered[i].copy(rest[i])
      velocity[i].set(0,0,0)
    }
    const sleeve=rig.limbs[0].sleeve
    const elbow=this.elbow.set(0,-.29,0).applyQuaternion(sleeve.quaternion)
    up.set(0,1,0).applyQuaternion(this.inverse.copy(rig.hip.quaternion).invert())
    const floor=.058-rig.hip.position.y-up.dot(rig.back.position)
    up.applyQuaternion(this.inverse.copy(rig.back.quaternion).invert())

    // Semi-implicit integration with small bounded substeps. Reprojection
    // removes the radial component of velocity after a length constraint.
    const steps=Math.max(1,Math.ceil(dt*120))
    const h=dt/steps,decay=Math.exp(-(10.6+3.8*wet+1.36*wind)*h)
    // A wet scarf answers a change of heading more slowly. Filter the
    // authored wave, leaving the actual contacts and tether lengths exact.
    const settle=1-Math.exp(-(39-31*wet)*h)
    const weight=.066*wet
    const drag=1-.28*wet
    for(let step=0;project && step<steps;step++) for(let i=2;i<=n;i++) {
      const parent=points[i-1],p=points[i],v=velocity[i],t=i/n
      this.before.copy(p)
      this.filtered[i].lerp(rest[i],settle)
      this.origin.copy(rest[i]).lerp(this.filtered[i],wet)
      this.origin.x+=t*(.116*spin-.044*lag.x+drag*flow.x)
      this.origin.z+=t*(drag*flow.z-.056*lag.z)
      this.origin.y+=t*(drag*flow.y-.083*lag.y-weight)
      v.addScaledVector(axis.subVectors(this.origin,p),h*(476-278*t)).multiplyScalar(decay)
      p.addScaledVector(v,h)
      // A short distance from the spine, behind the rolling left shoulder.
      for(let k=0;k<2;k++) {
        this.exclude(p,shoulder,.119)
        // Project onto the full sleeve, accounting for the width of the
        // hem of the scarf as it swings towards the elbow.
        const reach=limit(this.away.subVectors(p,sleeve.position).dot(elbow)/(.29*.29),0,1)
        arm.copy(sleeve.position).addScaledVector(elbow,reach)
        this.exclude(p,arm,.159-.032*reach)
        this.exclude(p,hood,.195)
        this.exclude(p,nape,.165)
        p.x=Math.min(p.x,-.061)
        p.z=Math.max(p.z,.143-.132*limit((-p.x-.207)*6,0,1))
        // Frayed corners extend beyond the last nine-centimetre segment.
        const under=floor+(i===n?.015:0)-p.dot(up)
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
  readonly collar:Joint
  readonly roll:Joint
  private readonly ribbon:Ribbon
  private readonly floor=new ClothFloor()
  private readonly hemPitch=new Spring()
  private readonly hemRoll=new Spring()
  private readonly lift=new Spring()
  private readonly cable=new Spring()
  private readonly second=new Spring()
  private readonly brim=new Spring()
  private readonly swivel=new Spring()
  private readonly neck=new Spring()
  private readonly gather=new Spring()
  private readonly flutter=new Spring()
  private readonly velocity=new Vector3()
  private readonly current=new Vector3()
  private readonly lag=new Vector3()
  private readonly flow=new Vector3()
  private readonly probe=new Vector3()
  private readonly up=new Vector3()
  private readonly localUp=new Vector3()
  private readonly adjust=new Quaternion()
  private readonly inverse=new Quaternion()
  private readonly last=new Vector3()
  private yaw=0
  private turn=0
  private initialized=false
  private phase=0

  constructor(private rig:Rig) {
    this.hem=new Joint('barra',rig.bones,rig.back,0,14.3,0)
    this.lead=new Joint('cabo',rig.bones,rig.hip,12.39,8.38,9.45)
    this.collar=new Joint('gola',rig.bones,rig.back,0,41.1,0)
    this.roll=new Joint('capuz.recolhido',rig.bones,rig.back,0,41.5,8.2)
    this.ribbon=new Ribbon(rig)
  }

  // Follow the upper arm's direction, ignoring twist about its own axis.
  // The shoulder girdle protracts on a reach, retracts on the backswing,
  // and elevates the top of the armhole when the elbow rises.
  private shoulders() {
    for(let i=0;i<2;i++){
      const {s,sleeve,clavicle}=this.rig.limbs[i]
      const elbow=this.probe.set(0,-1,0).applyQuaternion(sleeve.quaternion)
      const high=.5*(1+elbow.y),front=-elbow.z
      const spread=elbow.x*s
      const lift=.034*high+.0044*front+.0042*spread
      clavicle.position.set(s*(.20+.009*spread-.014*high-.013*front*front),
        .35+lift,-.022*front)
      clavicle.rotation.set(.24*front,.154*s*front,s*(.37*high+.13*spread))
      clavicle.scale.set(1+.066*high,1+.081*high,1+.069*high+.046*front*front)
    }
  }

  // Project the sewn band onto the plane of the belt in pelvis space.
  // At a deep bend the band rolls around its lower seam first. Only the
  // residual overlap needs to lift the fabric away from the buckle.
  private beltGap() {
    const {up,localUp,hem}=this
    localUp.copy(up).applyQuaternion(this.inverse.copy(hem.quaternion).invert())
    const x=localUp.x*.158*hem.scale.x,z=localUp.z*.115*hem.scale.z
    return up.dot(hem.position)-.092*localUp.y-.011-Math.sqrt(x*x+z*z)
  }

  private clearBelt() {
    const {hem,probe,up}=this
    up.copy(vertical).applyQuaternion(this.inverse.copy(this.rig.back.quaternion).invert())
    const overlap=.001-this.beltGap()
    if(overlap<=0)return
    probe.copy(vertical).applyQuaternion(hem.quaternion)
    this.adjust.setFromUnitVectors(probe,up)
    const fold=limit(overlap*8.7,0,.62)
    hem.position.addScaledVector(probe,-.092)
    hem.quaternion.premultiply(this.inverse.identity().slerp(this.adjust,fold))
    hem.position.addScaledVector(probe.copy(vertical).applyQuaternion(hem.quaternion),.092)
    const flare=Math.sqrt(up.x*up.x+up.z*up.z)*fold
    hem.scale.x+=.14*flare
    hem.scale.z+=.36*flare
    hem.position.y+=limit((.001-this.beltGap())/Math.max(.51,up.y),0,.042)
  }

  // Estimate compression at the top fold using the same bias as the scarf
  // loft. Coordinates are relative to the chest, including the head turn.
  private pressure(p:Vector3) {
    const a=Math.atan2(p.x,-p.z)
    const lip=.4714+.0138*Math.sin(a+.111)+.0122*(Math.sin(2*a+2.647)+Math.sin(a+.26))
      +.0024*Math.cos(3*a+5.29)
    return (lip-p.y+.006)*limit((-p.z-.055)*18,0,1)
  }

  private fitCollar(dt:number,lag:Vector3,sway:number,wind:number,wet:number,gust:number,reset:boolean) {
    const {rig,probe,collar,roll}=this
    const {head}=rig
    let press=0
    for(let i=0;i<2;i++) {
      const {s,braid}=rig.limbs[i]
      probe.set(.018*s,.0297,-.102).applyQuaternion(head.quaternion).add(head.position)
      press=Math.max(press,this.pressure(probe))
      probe.set(.011*s,s===1?-.099:-.077,-.014).applyQuaternion(braid.quaternion).add(braid.position)
        .applyQuaternion(head.quaternion).add(head.position)
      press=Math.max(press,this.pressure(probe))
    }
    press=limit(press,0,.05)
    const breath=.0021*Math.sin(this.phase-.46)
    const drop=this.neck.follow(-press-.0042*wet+breath-.004*lag.y+.022*this.flow.y,
      dt,15.6,13.1,reset)
    const side=this.gather.follow(-.029*lag.x-.042*sway+.009*Math.sin(this.phase),
      dt,11.2,9.7+wet,reset)
    const fold=limit(Math.max(press,-drop)-.021,0,.03)
    collar.position.set(0,.411+limit(Math.min(drop,.003-1.10*press),-.04,.006),-.96*fold)
    collar.rotation.set(gust*.48+.024*lag.z-1.22*fold,side*.41,side*.63)
    collar.scale.set(1+.014*wind,1-.048*wet-.94*fold,1+.027*wind+.43*press)
    roll.position.set(0,.415+breath-.005*wet,.082+.006*wind+.0031*lag.z)
    roll.rotation.set(.7*gust-.032*lag.y,side-.054*head.rotation.y,.72*side)
  }

  update(dt:number,pose:HeroPose) {
    const {rig,hem,lead,velocity,current,lag}=this
    this.shoulders()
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
    // Resolve the air in the frame of the ribs. Falling pulls the tip up,
    // while a jump draws it down even at the same vertical speed.
    const flow=this.flow.copy(current).negate()
      .applyQuaternion(inverse.copy(rig.hip.quaternion).invert())
      .applyQuaternion(inverse.copy(rig.back.quaternion).invert())
    const launch=pose.mode==='air' && pose.launch!==undefined && pose.launch>=0
      ? limit(1-pose.launch*2.81,0,1):0
    flow.set(.119*limit(flow.x/12),.221*limit(flow.y/14)*(1-.49*launch),.057*limit(flow.z/13))
    const sway=limit(this.turn+.058*current.x)
    this.phase=((reset?0:this.phase)+h*(3.31+wind*10.1))%(2*Math.PI)
    const ripple=Math.sin(this.phase)*(.014+.042*wind)*(1-.49*wet)
    const lean=limit(rig.back.rotation.x+.11,0,1)
    const roll=this.hemRoll.follow(-.138*lag.x-.09*sway+ripple,h,14.8,9.6,reset)
    const pitch=this.hemPitch.follow(.069*lag.z-.057*stream+.063*lag.y+ripple*.64,h,13.6,8.9,reset)
    const raise=this.lift.follow(.009*wind-.009*lag.y+.011*lean+.027*ripple
      +.041*flow.y-.0041*wet,h,18.1,10.2+2*wet,reset)
    hem.rotation.set(limit(pitch,-.089,.084),-.09*sway,limit(roll,-.129,.129))
    // Keep the lowest edge clear of the belt under large combined rotations.
    const low=.16*Math.abs(hem.rotation.z)+.114*Math.abs(hem.rotation.x)
    hem.position.copy(pivot)
    hem.position.y+=Math.max(raise,low-.021)
    hem.scale.set(1+.044*wind+.019*lag.y-.013*wet,1,1+.043*wind-.019*wet+.023*Math.sin(this.phase+.84))
    this.clearBelt()

    const spool=this.cable.follow(.214*lag.z-.15*stream+.04*Math.sin(this.phase-.31),h,13.8,7.6,reset)
    const swing=this.second.follow(.096-.22*lag.x-.24*sway+.096*wind,h,10.5,6.7,reset)
    // Negative pitch moves the loop clear of the rear pocket. A flexible
    // anchor blends the top two turns into the stationary belt clip.
    lead.rotation.set(limit(spool,-.436,-.029),.093*this.turn,limit(swing,-.078,.382))

    const bow=this.brim.follow(.052*lag.y+.065*lag.z+.014*ripple,h,15.1,7.9,reset)
    const drift=this.swivel.follow(.061*lag.x-.113*sway,h,13.7,7.3,reset)
    const gust=this.flutter.follow(.139*flow.y-.016*wet+.046*Math.sin(this.phase-.64)*wind*(1-.51*wet),
      h,16.3,9.1+3*wet,reset)
    rig.hood.rotation.x+=limit(bow+gust,-.089,.092)
    rig.hood.rotation.y+=limit(drift,-.106,.106)
    // When the head tucks into the left shoulder, compress the hood
    // lining and turn the first fold edge-on under the rear seam.
    const rear=this.probe.set(0,.146,.119).applyQuaternion(rig.head.quaternion).add(rig.head.position)
    const tuck=limit((.515-rear.y)*16,0,1)
    rig.hood.position.set(.011*tuck,.15,.035-.016*tuck)
    rig.hood.rotation.y-=.089*tuck
    rig.scarf[0].rotation.y-=.26*tuck
    rig.scarf[0].rotation.z-=.79*tuck
    this.fitCollar(h,lag,sway,wind,wet,gust,reset)
    if(pose.roll!==undefined){
      this.floor.begin(rig.hip)
      this.floor.lift(lead,.004,-.135,.033,.036)
      this.floor.enter(rig.back)
      this.floor.compress(this.roll)
      this.floor.lift(rig.scarf[0],0,0,.09,.056)
    }
    this.ribbon.update(h,lag,flow,this.turn,wind,wet,reset)
  }
}
