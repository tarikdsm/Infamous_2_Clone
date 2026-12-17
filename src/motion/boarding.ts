import { Vector3 } from 'three'
import type { MotionInput, MotionMode } from '../contracts.ts'
import type { Collider } from './collision.ts'

const BRACE = .075
const HOLD = .105
const WINDOW = .3

/** An ordinary jump held into a car is also the control for gliding over
 * it. Require one more sign of intent: leaning on that side before takeoff,
 * easing the stick after contact, or a second tap during the rise. */
export class Boarding {
  private pushing: Collider | null = null
  private braced: Collider | null = null
  private touched: Collider | null = null
  private pressure = 0
  private age = 0
  private held = 0
  private released = false
  private tapped = false
  private readonly heading = new Vector3()
  readonly normal = new Vector3()

  reset() {
    this.pushing = this.braced = this.touched = null
    this.pressure = this.age = this.held = 0
    this.released = this.tapped = false
  }

  /** Sample before the controller consumes the jump or removes a wall's
   * normal velocity. A running takeoff must never turn into a handhold. */
  begin(input: MotionInput, mode: MotionMode, move: Vector3, velocity: Vector3, dt: number) {
    if (!input.boardingEnabled || input.sprint || input.drop || input.launchPressed ||
        input.dashPressed || input.linkPressed || input.slamPressed) {
      this.reset()
      return
    }
    if (mode === 'ground') {
      if (!input.jumpPressed) {
        if (this.age) this.reset()
        return
      }
      const braced = this.pressure >= BRACE ? this.pushing : null
      this.reset()
      if (!input.jumpHeld || move.lengthSq() < .36 || velocity.lengthSq() > 3.35 ** 2) return
      this.braced = braced
      this.heading.copy(move).normalize()
      this.age = this.held = dt
      return
    }
    if (mode !== 'air' || !this.age || this.age + dt > WINDOW) {
      this.reset()
      return
    }
    this.age += dt
    if (!input.jumpHeld) this.released = true
    if (!this.released) this.held = this.age
    else if (input.jumpPressed) this.tapped = true
  }

  /** Contact comes from the regular body sweep. No search through the
   * fleet, no distance magnet, and no grips on a bonnet or rounded end. */
  contact(grounded: boolean, wall: Collider | null, normal: Vector3, move: Vector3, dt: number) {
    const frame = wall?.local
    const side = frame && wall.kind === 'vehicle' && Math.abs(normal.x * frame.dx + normal.z * frame.dz) < .025
    const inward = side ? -move.dot(normal) : 0
    const face = wall && inward > .61 && inward > .79 * move.length() ? wall : null
    if (grounded) {
      this.pressure = face ? (this.pushing === face ? this.pressure : 0) + dt : 0
      this.pushing = face
      return null
    }
    if (!this.age) return null
    if (face && -this.heading.dot(normal) > .74) {
      this.touched = face
      this.normal.copy(normal)
    }
    const edge = this.touched
    if (!edge) return null
    const pressing = face === edge
    if (pressing && this.tapped && this.age >= BRACE) return edge
    // Allow the button and stick to return to neutral a few ticks apart.
    if (this.held < HOLD || this.age - this.held > .034) return null
    return move.lengthSq() < .15 || (pressing && this.braced === edge && !this.released) ? edge : null
  }
}
