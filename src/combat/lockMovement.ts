import { MathUtils, Vector3 } from 'three'
import { angleDelta, type FollowCamera } from '../camera.ts'
import type { MotionState } from '../contracts.ts'
import { HERO_RADIUS } from '../motion/controller.ts'
import type { Unit } from './arena.ts'

/** The camera looks past a shoulder. Forward must close the gap to the
 * opponent, not follow that offset around it. Leave traversal controls alone. */
export function lockMovement(move: Vector3, body: Pick<MotionState, 'mode' | 'pos' | 'vel'>,
  target: Unit | null, x: number, z: number) {
  if (!target || !target.hp || body.mode !== 'ground' || (!x && !z)) return
  const dx = target.pos.x - body.pos.x, dz = target.pos.z - body.pos.z
  const distance = Math.hypot(dx, dz)
  if (distance < .05) {
    // No stable horizontal bearing. Allow the player to step away in view space.
    if (!x && z < 0) move.set(0, 0, 0)
    return
  }
  const nx = dx / distance, nz = dz / distance
  const contact = HERO_RADIUS + target.spec.radius
  const stop = target.kind === 'wasp' ? 2.8 : contact + .38
  const approach = Math.max(0, nx * body.vel.x + nz * body.vel.z)
  // Allow for the longer stopping distance when skimming (38 m/s²).
  const brake = Math.max(1.65, approach * approach / 76 + .35)
  // A dodge can end inside a ground unit. Ease back to contact while
  // advancing, without moving an idle character or impeding a retreat.
  const overlap = target.kind !== 'wasp' && distance < contact && Math.abs(target.pos.y - body.pos.y) < .4
  const forward = z < 0 ? -z * MathUtils.clamp((distance - stop) / brake, overlap ? -.35 : 0, 1) : -z
  move.set(nx * forward - nz * x, 0, nz * forward + nx * x)
    .divideScalar(Math.max(1, Math.hypot(x, z)))
}

const proxy = new Vector3()

/** A vertical target has no bearing. Fade out its influence on yaw near
 * that axis and limit the turn following a crossing. Never alter the actual
 * combat target, which may also be used for a shot on this frame. */
export function lockFocus(body: Pick<MotionState, 'pos'>, target: Unit | null, camera: FollowCamera) {
  if (!target || !target.hp) return null
  const center = target.center()
  const dx = center.x - body.pos.x, dz = center.z - body.pos.z
  const distance = Math.hypot(dx, dz)
  // Match FollowCamera's last swept shoulder, including a shortened boom.
  const side = proxy.subVectors(camera.camera.position, camera.focus).dot(camera.right)
  const radius = Math.max(1, distance)
  const correction = Math.asin(MathUtils.clamp(side / radius, -.74, .74))
  const bearing = camera.yaw + correction
  const turn = angleDelta(bearing, Math.atan2(dx, -dz))
  // FollowCamera eases at 12/s. This bounds even an instantaneous reversal.
  const limit = .38 * MathUtils.smoothstep(distance, .22, 1)
  if (distance >= 1 && Math.abs(turn) <= limit) return center
  const yaw = bearing + MathUtils.clamp(turn, -limit, limit)
  return proxy.set(body.pos.x + radius * Math.sin(yaw), center.y, body.pos.z - radius * Math.cos(yaw))
}
