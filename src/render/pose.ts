import { Vector3 } from 'three'
import { WireTrail } from './wireTrail.ts'
import { LandingRoll } from './roll.ts'
import type { MotionState } from '../contracts.ts'

export type DisplayMotion = Pick<MotionState,'pos'|'vel'|'mode'|'facing'|'support'|'wallRunning'|'lowering'> & {
  wireId?:number|null
  wireTrail?:WireTrail
}

/** Sample the last two completed physics states. On a 165 Hz panel the camera
 * may be presented twice between ticks. Never extrapolate through a wall. */
export class Presentation implements DisplayMotion {
  private readonly previous = new Vector3()
  readonly pos = new Vector3()
  readonly wireTrail = new WireTrail()
  readonly roll = new LandingRoll()
  constructor(private body: DisplayMotion) { this.reset() }
  get mode(){ return this.body.mode }
  get vel(){ return this.body.vel }
  get facing(){ return this.body.facing }
  get support(){ return this.body.support }
  get wallRunning(){ return this.body.wallRunning }
  get wireId(){ return this.body.wireId }
  get lowering(){ return this.body.lowering }

  reset() {
    this.roll.clear()
    this.wireTrail.clear()
    this.previous.copy(this.body.pos)
    this.pos.copy(this.body.pos)
  }
  beforeTick() {
    if(this.mode==='wire' || this.wireId!=null)this.wireTrail.push(this.body.pos)
    else this.wireTrail.clear()
    this.previous.copy(this.body.pos)
  }
  sample(fraction: number) {
    const current=this.body.pos
    // A warp or a contact correction larger than a running step is a cut.
    if(fraction>=1 || this.previous.distanceToSquared(current)>.75**2) this.pos.copy(current)
    else this.pos.lerpVectors(this.previous,current,Math.max(0,fraction))
    return this
  }
}
