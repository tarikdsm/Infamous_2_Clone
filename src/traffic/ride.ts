import { Vector3 } from 'three'
import type { MotionState, Queries } from '../contracts.ts'
import { HERO_HEIGHT, HERO_RADIUS, MotionController } from '../motion/controller.ts'
import type { Collider } from '../motion/collision.ts'
import type { Vehicle } from './drivers.ts'
import type { Point } from './roads.ts'

/** The controller owns motion relative to the roof. Apply only the rigid
 * displacement of its supporting vehicle after each locomotion step. */
export class Passenger {
  private readonly owner = new Map<number, Vehicle>()
  private readonly momentum = new Vector3()
  private readonly delta = new Vector3()
  private readonly target = new Vector3()
  private readonly swept = new Vector3()
  car: Vehicle | null = null

  constructor(private world: Queries, cars: Vehicle[], private colliders: Collider[]) {
    for (const car of cars) for (const section of car.sections) this.owner.set(section.id, car)
  }

  /** Borrowed world-space speed of the actual contact point, including turns. */
  get velocity() { return this.car ? this.momentum : undefined }

  reset() {
    this.car = null
    this.momentum.set(0, 0, 0)
  }

  contact(player: MotionState) {
    const { mode, pos, vel } = player
    const previous = this.car
    this.car = null
    if (mode === 'mantle' && player instanceof MotionController && player.grip?.local) {
      this.car = this.owner.get(player.grip.id) ?? null
    } else if (mode === 'ground' && pos.y > 0.5 && pos.y < 2.5) {
      const floor = this.world.groundAt(pos.x, pos.z, pos.y + 0.001, HERO_RADIUS)
      if (floor && Math.abs(pos.y - floor.y) < 0.001) this.car = this.owner.get(floor.solidId) ?? null
    } else if (previous && mode === 'air' && (player.events.includes('jump') || vel.y === 0)) {
      // Jumping or walking off transfers the velocity of this particular
      // point on the roof once. A dash or an impact owns its own velocity.
      vel.add(this.momentum)
    }
    this.momentum.set(0, 0, 0)
  }

  /** The car's proposed collision slices are available for the final check.
   * Both car and passenger stay put if the full standing body cannot pass. */
  move(car: Vehicle, next: Point, player: MotionState, dt: number) {
    const { pos, facing } = player
    const x = pos.x - car.x, z = pos.z - car.z
    // Sampled headings can be slightly shorter than one between road points.
    const dot = car.dx * next.dx + car.dz * next.dz
    const cross = car.dx * next.dz - car.dz * next.dx
    const length = Math.hypot(dot, cross)
    const cos = dot / length, sin = cross / length
    this.target.set(next.x + cos * x - sin * z, pos.y, next.z + sin * x + cos * z)
    this.delta.subVectors(this.target, pos)

    // Sweep against the street and other traffic, excluding only the moving
    // support. Restore it before checking headroom and neighbouring bodywork.
    const list = this.colliders
    let n = 0
    for (let i = 0; i < list.length; i++) {
      if (this.owner.get(list[i].id) !== car) list[n++] = list[i]
    }
    list.length = n
    this.world.moveBody(this.swept.copy(pos), this.delta, HERO_RADIUS, HERO_HEIGHT)
    for (const part of car.sections) list.push(part)
    if (this.swept.distanceToSquared(this.target) > 1e-10 ||
      !this.world.canStand(this.target, HERO_RADIUS, HERO_HEIGHT)) return false
    const boarding = player.mode === 'mantle' && player instanceof MotionController
    if (boarding) {
      if (!player.carry(this.delta, cos, sin)) return false
    } else pos.copy(this.target)
    this.momentum.copy(this.delta).multiplyScalar(1 / dt)
    if (!boarding && player.vel.lengthSq() < 0.01) {
      facing.set(cos * facing.x - sin * facing.z, 0, sin * facing.x + cos * facing.z)
    }
    return true
  }
}
