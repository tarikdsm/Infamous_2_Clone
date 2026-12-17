import { Vector3 } from 'three'
import type { Collider, CollisionWorld } from '../motion/collision.ts'
import { HERO_HEIGHT, HERO_RADIUS, type MotionController } from '../motion/controller.ts'
import { ferryParts, ferryPlan } from './plan.ts'

const { west, east, z, halfLength, halfWidth, dwell, journey } = ferryPlan
const firstId = -20000
const halfCycle = dwell + journey
const ramp = 5.5
const cruise = (east - west) / (journey - ramp)

// Integrate a half-cosine speed ramp at each end. Both acceleration and
// velocity are continuous at the docks, independent of the fixed step.
function easeDistance(t: number) {
  return cruise * .5 * (t - ramp / Math.PI * Math.sin(Math.PI * t / ramp))
}

function distance(t: number) {
  if (t <= 0) return 0
  if (t < ramp) return easeDistance(t)
  if (t > journey - ramp) return east - west - easeDistance(journey - t)
  return cruise * (t - .5 * ramp)
}

/** The same stable collision boxes serve floors, handholds and camera rays.
 * Only their world X coordinates move. The cabin never turns at the docks. */
export class FerryRide {
  readonly colliders: Collider[] = ferryParts.map(({ min, max }, i) => ({
    id: firstId - i, radius: 0, kind: 'vehicle', climbable: true,
    min: min.clone().add(new Vector3(east, 0, z)),
    max: max.clone().add(new Vector3(east, 0, z)),
  }))
  x: number = east
  speed = 0
  direction: 1 | -1 = -1
  stop: 'station' | 'freighter' | null = 'station'
  seconds: number = dwell
  riding = false

  private elapsed = 0
  private previousX: number = east
  private readonly velocity = new Vector3()
  private readonly delta = new Vector3()
  private readonly probe = new Vector3()
  private readonly normal = new Vector3()
  private readonly target = new Vector3()
  private readonly others: readonly Collider[]

  constructor(private readonly world: CollisionWorld) {
    this.others = world.floating
    world.floating = this.others.length ? [...this.others, ...this.colliders] : this.colliders
    if (!this.others.length) world.boundFloating(west - halfLength, east + halfLength, z - halfWidth, z + halfWidth)
  }

  owns(id: number) {
    return this.colliders[firstId - id]?.id === id
  }

  /** Borrowed, signed velocity in world coordinates. */
  get rideVelocity() { return this.riding ? this.velocity : undefined }

  renderX(fraction: number) {
    return this.previousX + (this.x - this.previousX) * Math.min(1, Math.max(0, fraction))
  }

  /** A warp clears the passenger and the interpolation interval only. */
  reset() {
    this.riding = false
    this.previousX = this.x
  }

  private aboard(player: MotionController) {
    const { mode, pos, grip } = player
    if (grip && (mode === 'climb' || mode === 'mantle')) return this.owns(grip.id)
    if (mode !== 'ground') return false
    const floor = this.world.supportAt(pos.x, pos.z, pos.y + .001, HERO_RADIUS)
    return !!floor && this.owns(floor.id) && Math.abs(floor.max.y - pos.y) < .001
  }

  private place(x: number) {
    for (let i = 0; i < this.colliders.length; i++) {
      this.colliders[i].min.x = ferryParts[i].min.x + x
      this.colliders[i].max.x = ferryParts[i].max.x + x
    }
  }

  /** Sweep a surfer against the approaching bow in the hull's frame.
   * Transfer only the remaining travel after impact. A swimmer can always
   * steer sideways or start climbing without being attached to the boat. */
  private move(next: number, player: MotionController, allowRide: boolean) {
    const { world, probe, delta, target } = this
    const { pos } = player
    const dx = next - this.x
    let carry = dx
    if (!this.riding) {
      const hit = world.grip(probe.copy(pos), delta.set(-dx, 0, 0), HERO_RADIUS, HERO_HEIGHT, this.normal)
      if (!hit || !this.owns(hit.id)) {
        this.place(next)
        return true
      }
      carry = probe.x + dx - pos.x
    }
    if (!allowRide) return false
    delta.set(carry, 0, 0)
    target.copy(pos).add(delta)

    // Exclude the hull during the external sweep, then check the complete
    // proposed pose. A blocked body stops the boat before it can be crushed.
    const floating = world.floating
    world.floating = this.others
    world.moveBody(probe.copy(pos), delta, HERO_RADIUS, HERO_HEIGHT)
    world.floating = floating
    if (probe.distanceToSquared(target) > 1e-10) return false
    this.place(next)
    if (!world.canStand(target, HERO_RADIUS, HERO_HEIGHT)) {
      this.place(this.x)
      return false
    }
    player.carry(delta)
    return true
  }

  /** Call after the player and road traffic, once per fixed simulation step. */
  step(dt: number, player: MotionController, allowRide = true) {
    this.previousX = this.x
    if (!Number.isFinite(dt) || dt <= 0) return
    let elapsed = this.elapsed + dt
    if (elapsed >= 2 * halfCycle - 1e-8) elapsed = 0
    const direction = elapsed < halfCycle - 1e-8 ? -1 : 1
    const t = elapsed - (direction < 0 ? 0 : halfCycle) - dwell
    const next = (direction < 0 ? east : west) + direction * distance(t)
    const { pos, mode, vel, events } = player
    const near = Math.abs(pos.z - z) <= halfWidth + HERO_RADIUS + .01 &&
      Math.abs(pos.x - this.x) <= halfLength + HERO_RADIUS + Math.abs(next - this.x) + .01
    const passenger = near && this.aboard(player)
    if (allowRide && this.riding && !passenger && mode === 'air' && (events.includes('jump') || vel.y === 0)) {
      vel.add(this.velocity)
    }
    this.riding = allowRide && passenger
    if (this.x !== next) {
      if (!near) this.place(next)
      else if ((!allowRide && passenger) || !this.move(next, player, allowRide)) {
        this.velocity.x = this.speed = 0
        return
      }
    }
    this.elapsed = elapsed
    this.x = next
    this.direction = direction
    this.stop = t < -1e-8 ? (direction < 0 ? 'station' : 'freighter') : null
    this.seconds = this.stop ? Math.min(dwell, -t) : Math.min(journey, journey - t)
    this.velocity.x = this.speed = this.stop ? 0 : (next - this.previousX) / dt
  }
}
