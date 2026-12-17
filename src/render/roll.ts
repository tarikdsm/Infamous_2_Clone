import { Vector3 } from 'three'
import type { MotionInput, MotionState } from '../contracts.ts'
import type { CollisionWorld } from '../motion/collision.ts'
import { rollDuration as duration } from '../motion/landing.ts'

const width=.51
type Body=Pick<MotionState,'pos'|'vel'|'landingSpeed'|'mode'>

/** Visual only. The collision capsule, camera and command buffers keep
 * following the player's real run, including an immediate jump or turn. */
export class LandingRoll {
  private readonly forward=new Vector3()
  private readonly probe=new Vector3()
  private readonly path=new Vector3()
  private before=-1
  private now=-1
  private rate=1
  private level=0

  clear(){this.now=this.before=-1}
  get active(){return this.now>=0}

  sample(fraction:number) {
    if(!this.active)return undefined
    return this.before+(this.now-this.before)*Math.max(0,Math.min(fraction,1))
  }

  /** Check both the approach hand and the opposite hip. This only runs
   * on the first physics step of a fast touchdown. */
  private open(world:CollisionWorld,feet:Vector3,length:number) {
    const {probe,path,forward}=this
    path.copy(forward).multiplyScalar(length)
    if(world.moveBody(probe.copy(feet),path,width,1.78))return false
    const n=Math.ceil(length/.42)
    for(let i=0;i<=n;i++)for(let side=-1;side<=1;side+=2){
      const x=feet.x+path.x*i/n+forward.z*width*side
      const z=feet.z+path.z*i/n-forward.x*width*side
      const f=world.supportAt(x,z,feet.y+.025,.005)
      if(!f||f.local||f.parked||Math.abs(f.max.y-feet.y)>.015||
        (f.kind!=='ground'&&f.kind!=='building'&&f.kind!=='roof'))return false
    }
    return true
  }

  /** Returns a single shoulder contact for cloth sound and feedback. */
  step(dt:number,p:Body,m:MotionInput,world:CollisionWorld,free:boolean) {
    const {pos,vel}=p
    if(!this.active) {
      if((p.landingSpeed??0)<17 || !free || p.mode!=='ground' || !m.sprint || m.drop ||
        m.jumpPressed || m.careful || m.slamPressed)return false
      const speed=Math.hypot(vel.x,vel.z)
      if(speed<8.45 || speed>11.5)return false
      this.forward.set(vel.x/speed,0,vel.z/speed)
      if(this.forward.dot(m.move)<.74 || !this.open(world,pos,speed*duration+.46))return false
      this.now=0
      this.rate=1
      this.level=pos.y
    } else if(this.now>=1 || (p.mode!=='ground' && p.mode!=='air' && p.mode!=='dash')) {
      this.clear()
      return false
    }
    // Complete the rotation on an interruption. Blending the inverted
    // torso straight to idle here would swing the head through the floor.
    if(!free || p.mode!=='ground' || Math.abs(pos.y-this.level)>.02 || this.forward.dot(vel)<6.8 ||
        this.forward.dot(m.move)<.45 || m.drop || m.careful) {
      this.rate=Math.max(this.rate,(1-this.now)*duration/.109)
    }
    this.before=this.now
    this.now=Math.min(1,this.now+dt*this.rate/duration)
    return this.rate===1 && this.before<.393 && this.now>=.393
  }
}
