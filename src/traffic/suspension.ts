import { Vector3 } from 'three'
import type { MotionState } from '../contracts.ts'
import type { Vehicle } from './drivers.ts'

// Softer, lighter hatchback, stiffer loaded delivery van. The travel limit
// leaves room for the steered tyre and the chord of the street LOD's arch.
const compliance=[1,.93,.74,.81]
const travel=[.033,.033,.041,.046]

/** Three damped axes in model coordinates. X is vertical displacement in
 * metres, Y and Z are bank and pitch in radians, as in the stance buffer. */
class Springs {
  readonly last=new Vector3()
  readonly pose=new Vector3()
  private readonly rate=new Vector3()
  private readonly force=new Vector3()
  active=false

  reset() {
    this.active=false
    this.last.setScalar(0)
    this.pose.setScalar(0)
    this.rate.setScalar(0)
  }

  step(dt:number,kind:number,weight:number,kick:number,x:number,z:number) {
    const {pose,rate,force}=this
    this.last.copy(pose)
    force.set(1,Math.max(-.58,Math.min(.58,x*.84)),Math.max(-.24,Math.min(.24,z*.159)))
    force.multiplyScalar(-compliance[kind])
    rate.addScaledVector(force,kick)
    // Semi-implicit 3 Hz springs with damping ratio 0.47. Split larger
    // standalone steps exactly like the regular 120 Hz game loop.
    const n=Math.ceil(120*dt)
    const step=dt/n
    for(let i=0;i<n;i++){
      rate.multiplyScalar(1-17.8*step).addScaledVector(force,357*step*.0067*weight).addScaledVector(pose,-357*step)
      pose.addScaledVector(rate,step)
    }
    this.active=!!weight || pose.lengthSq()>1e-12 || rate.lengthSq()>1e-10
    if(!this.active)this.reset()
  }
}

/** A visual load is never part of the rigid colliders, the driver or the
 * character controller. Keep the released car alive for its own rebound. */
export class Suspension {
  readonly offset=new Vector3()
  private readonly leaving=new Vector3()
  private readonly position=new Vector3()
  private readonly stance=new Vector3()
  private readonly springs:Springs[]
  private owner=-1
  private standing=false
  private fade=0
  private previous=0
  private blend=0
  private t=0

  constructor(private readonly cars:Vehicle[]) {
    this.springs=cars.map(()=>new Springs())
  }

  reset() {
    for(const spring of this.springs)if(spring.active)spring.reset()
    this.offset.setScalar(0)
    this.leaving.setScalar(0)
    this.owner=-1
    this.fade=this.previous=0
    this.standing=false
  }

  step(dt:number,car:Vehicle|null,player:MotionState) {
    if(!(dt>0) || !Number.isFinite(dt)) {this.reset();return}
    dt=Math.min(dt,.125)
    const i=car?this.cars.indexOf(car):-1
    const stand=player.mode==='ground'
    const fresh=i!==this.owner
    const contact=this.position
    let weight=0,kick=0
    if(car){
      const dx=player.pos.x-car.x,dz=player.pos.z-car.z
      const x=dz*car.dx-dx*car.dz
      const side=car.model.width*.442
      // During a mantle the hands bear the load at the roof edge.
      contact.set(stand?x:Math.max(-side,Math.min(side,x)),stand?player.pos.y:car.model.roof,
        -dx*car.dx-dz*car.dz)
      weight=stand ? 1 : .41+.59*player.progress
      if(fresh) {
        const landing=player.slamDrop>0 ? .718 : Math.min(.628,.132+(player.landingSpeed??0)*.027)
        kick=stand ? landing : .084
      } else if(stand && !this.standing)kick=.1
    }
    const jump=i<0 && this.owner>=0 && player.events.includes('jump')
    for(let j=0;j<this.springs.length;j++){
      const spring=this.springs[j]
      if(j===i)spring.step(dt,this.cars[j].kind,weight,kick,contact.x,contact.z)
      else if(spring.active)spring.step(dt,this.cars[j].kind,0,jump && j===this.owner ? .183 : 0,contact.x,contact.z)
    }
    // Fade from the rendered position at release. A spring on the empty
    // vehicle can now rebound independently of a jump, dash or fall.
    if(fresh){
      this.leaving.copy(this.offset)
      this.fade=0
    }
    this.previous=this.fade
    this.fade=Math.min(1,this.fade+dt*(car?30:11))
    this.owner=i
    this.standing=stand
  }

  /** Horizontal offsets from the avatar in world axes. Start from the
   * same local contact even on an interpolated curve. */
  floor(roofs:((x:number,z:number)=>number)[],dx:number,dz:number) {
    if(!this.standing || this.owner<0)return
    const car=this.cars[this.owner]
    const {x,y,z}=this.position
    if(Math.abs(y-car.model.roof)>.01)return
    return y+roofs[car.kind](x+dz*car.dx-dx*car.dz,z-dx*car.dx-dz*car.dz)
  }

  begin(fraction:number) {
    this.t=fraction
    this.blend=this.previous+(this.fade-this.previous)*fraction
    this.offset.copy(this.leaving).multiplyScalar(1-this.blend)
  }

  /** Borrowed stance, consumed immediately by body and windows. */
  sample(index:number,car:Vehicle,heave:number,roll:number,pitch:number) {
    const spring=this.springs[index],pose=this.stance
    if(spring.active) {
      pose.lerpVectors(spring.last,spring.pose,this.t)
      heave+=pose.x
      roll+=pose.y
      pitch+=pose.z
    }
    const m=car.model
    const worst=Math.abs(roll)*(m.width*.5-.015)+Math.abs(pitch)*m.axle-heave
    const k=worst>travel[car.kind] ? travel[car.kind]/worst : 1
    pose.set(heave*k,roll*k,pitch*k)
    if(index===this.owner)this.support(car,pose)
    return pose
  }

  // Exact rigid displacement of the contact under spring() in finish.ts.
  // Include horizontal movement high up a van during cornering and braking.
  private support(car:Vehicle,pose:Vector3) {
    const cr=Math.cos(pose.y),sr=Math.sin(pose.y),cp=Math.cos(pose.z),sp=Math.sin(pose.z)
    const {x,y,z}=this.position
    const b=y-.38-.022
    const rx=(cr-1)*x-sr*b
    const ry=sr*x+cr*b
    const rz=(cp-1)*z-sp*ry
    this.offset.x+=(-car.dz*rx-car.dx*rz)*this.blend
    this.offset.y+=(pose.x+cp*ry+sp*z-b)*this.blend
    this.offset.z+=(car.dx*rx-car.dz*rz)*this.blend
  }
}
