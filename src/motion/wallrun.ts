import { Vector3 } from 'three'
import type { Collider } from './collision.ts'

const DURATION = .85
const SPEED = 12.5
const KICK = 7.6

/** Shared with the contextual tip so it never advertises a run on a
 * drainpipe, an awning or the top edge of a wall. */
export function runway(wall:Collider,normal:Vector3,pos:Vector3){
  if ((wall.kind !== 'building' && wall.kind !== 'bridge') ||
      wall.max.y - wall.min.y < 3 || wall.max.y - pos.y < .6) return false
  const axis = Math.abs(normal.x) > .99999 ? 'z' : 'x'
  return Math.abs(normal[axis])<=.00001 && wall.max[axis]-wall.min[axis]>=4
}

/** A sideways burst on an established flat grip. The ordinary climb remains
 * responsible for catching the surface and negotiating changes of plane. */
export class WallRun {
  readonly tangent = new Vector3()
  active = false
  private elapsed = 0

  get progress() { return this.elapsed / DURATION }

  begin(wall: Collider, normal: Vector3, move: Vector3, pos: Vector3) {
    if (this.active || !runway(wall,normal,pos)) return false
    const side = move.x * normal.z - move.z * normal.x
    // The inward keyboard diagonal keeps the climb key held at takeoff.
    // The opposite diagonal stays available for an ordinary exit dash.
    if (Math.abs(side) < .58 || Math.abs(side) < .67 * move.length() || move.dot(normal) > .32) return false
    this.tangent.set(normal.z, 0, -normal.x).multiplyScalar(Math.sign(side))
    this.elapsed = 0
    this.active = true
    return true
  }

  stop() {
    this.active = false
  }

  /** Ease down over the run. Even a full burst ends slightly below takeoff. */
  stride(move: Vector3, normal: Vector3, dt: number, delta: Vector3) {
    const along = move.dot(this.tangent)
    if (DURATION - this.elapsed < 1e-8 || along < .28 || move.dot(normal) < -.8) return false
    const step = Math.min(dt, DURATION - this.elapsed)
    const middle = this.elapsed + step / 2
    this.elapsed = Math.min(DURATION, this.elapsed + step)
    delta.copy(this.tangent).multiplyScalar(SPEED * (.6 + .4 * along))
      .setY(1.75 - 5.2 * middle).multiplyScalar(step)
    return true
  }

  /** Keep the ordinary outward jump. A push straight across an alley sheds
   * lateral momentum for accuracy, continuing along it carries more speed. */
  kick(out: Vector3, normal: Vector3, move: Vector3) {
    out.copy(normal).multiplyScalar(KICK)
    if (this.active) out.addScaledVector(this.tangent, 8.2 - 5 * Math.max(0, normal.dot(move)))
    return out
  }
}
