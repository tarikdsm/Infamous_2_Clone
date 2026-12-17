import { Vector3 } from 'three'
import type { MotionEvent, MotionInput, MotionMode, MotionState } from '../contracts.ts'
import { CollisionWorld, Contacts, POLE_GAP, type Collider } from './collision.ts'
import { Ride } from './wires.ts'

export const HERO_RADIUS = 0.32
export const HERO_HEIGHT = 1.78
const COYOTE = 0.11
const BUFFER = 0.135
const STEP = 0.3
const GRAVITY = 26
const JUMP = 10.7
const LAUNCH_SPEED = 29
const LAUNCH_CLEARANCE = 1.2
const GLIDE_SPEED = 14
const DASH_TIME = 0.16
const DASH_SPEED = 25
const MANTLE_TIME = 0.31

function ease(t: number) {
  return t * t * (3 - 2 * t)
}

/** Advance once per fixed game tick. The controller owns the root of the character. */
export class MotionController implements MotionState {
  readonly pos = new Vector3()
  readonly vel = new Vector3()
  readonly facing = new Vector3(0, 0, -1)
  readonly support = new Vector3()
  readonly events: MotionEvent[] = []
  mode: MotionMode = 'air'
  progress = 0
  slamDrop = 0
  private peakY = 0

  private readonly move = new Vector3()
  private readonly delta = new Vector3()
  private readonly start = new Vector3()
  private readonly probe = new Vector3()
  private readonly offset = new Vector3()
  private readonly contacts = new Contacts()
  private readonly ride: Ride
  private readonly mantleFrom = new Vector3()
  private readonly mantleOver = new Vector3()
  private readonly mantleTo = new Vector3()
  private readonly poleFrame = new Vector3()
  private readonly dashHeading = new Vector3()
  private vaultSpeed = 0
  private wall: Collider | null = null
  private coyote = 0
  private buffered = 0
  private avoid = 0
  private dashCooldown = 0
  private airDash = true
  private dashOnFloor = false
  private launchPressed = false
  private ascending = false

  constructor(private readonly world: CollisionWorld) {
    this.ride = new Ride(world.wires)
    this.teleport(world.layout.spawn)
  }

  get wireId() { return this.ride.id }
  get canDash() {
    return this.airDash && !this.dashCooldown && this.mode !== 'mantle' && this.mode !== 'slam'
  }

  teleport(pos: Vector3) {
    this.events.length = 0
    this.pos.copy(pos)
    this.vel.set(0, 0, 0)
    this.facing.set(0, 0, -1)
    this.coyote = this.buffered = this.avoid = this.dashCooldown = 0
    this.launchPressed = false
    this.airDash = true
    this.detach()
    if (this.snapDown(0.04)) this.ground()
    this.peakY = this.pos.y
    this.slamDrop = 0
  }

  knockback(impulse: Vector3) {
    this.detach(0.24)
    this.coyote = this.buffered = 0
    this.vel.add(impulse)
  }

  private detach(lock = 0) {
    this.mode = 'air'
    this.ascending = false
    this.progress = 0
    this.wall = null
    this.vaultSpeed = 0
    this.support.set(0, 0, 0)
    this.ride.reset()
    this.avoid = Math.max(this.avoid, lock)
  }

  private ground() {
    this.mode = 'ground'
    this.peakY = this.pos.y
    this.airDash = true
    this.coyote = COYOTE
    this.vel.y = 0
  }

  private snapDown(distance: number) {
    const { x, y, z } = this.pos
    const floor = this.world.supportAt(x, z, y, HERO_RADIUS)
    if (!floor || y - floor.max.y > distance) return false
    this.pos.y = floor.max.y
    return true
  }

  private sweep(delta: Vector3) {
    this.world.moveBody(this.pos, delta, HERO_RADIUS, HERO_HEIGHT, this.contacts)
  }

  /** Check the whole route before moving to a contact or committing to a ledge. */
  private clear(from: Vector3, to: Vector3) {
    this.probe.copy(from)
    this.world.moveBody(this.probe, this.offset.subVectors(to, from), HERO_RADIUS, HERO_HEIGHT)
    return this.probe.distanceToSquared(to) < 1e-10 && this.world.canStand(to, HERO_RADIUS, HERO_HEIGHT)
  }

  step(input: MotionInput, dt: number) {
    this.events.length = 0
    this.slamDrop = 0
    if (dt <= 0) return
    // Continuous flight retains its peak through a glide or air dash. Any new
    // support starts a fresh descent, even if we jump straight off that support.
    const flying = this.mode === 'air' || this.mode === 'glide' || this.mode === 'dash' || this.mode === 'slam'
    this.peakY = flying ? Math.max(this.peakY, this.pos.y) : this.pos.y
    this.move.set(input.move.x, 0, input.move.z)
    if (this.move.lengthSq() > 1) this.move.normalize()
    // A launch consumes its own jump edge, even under a blocked ceiling. It
    // cannot queue itself on a future landing or use the ordinary coyote time.
    const launch = input.launchPressed && !this.launchPressed
    this.launchPressed = !!input.launchPressed
    this.buffered = input.launchPressed ? 0 : input.jumpPressed ? BUFFER : Math.max(0, this.buffered - dt)
    this.coyote = Math.max(0, this.coyote - dt)
    this.avoid = Math.max(0, this.avoid - dt)
    this.dashCooldown = Math.max(0, this.dashCooldown - dt)

    if (input.drop) {
      this.avoid = 0.16
      if (this.wall || this.ride.id !== null) {
        if (this.mode === 'dash') {
          this.ride.limitSpeed(input.sprint)
          this.applyRide()
        }
        this.detach(0.26)
        this.vel.y = -2.8
        this.coyote = 0
      }
    }

    if (input.slamPressed && this.mode !== 'ground' && this.mode !== 'slam' && !this.dashOnGround()) {
      this.detach()
      this.mode = 'slam'
      this.vel.set(this.move.x * 2.5, -30, this.move.z * 2.5)
      this.buffered = this.coyote = 0
    } else if (input.dashPressed && this.canDash) {
      this.dashOnFloor = this.mode === 'ground'
      const alongWire = this.mode === 'wire' && this.move.lengthSq() > 0.04 &&
        Math.abs(this.support.dot(this.move)) > 0.91 * this.move.length()
      if (alongWire) this.dashHeading.copy(this.move).normalize()
      else this.detach(0.23)
      this.mode = 'dash'
      this.dashCooldown = 0.42
      this.airDash = false
      this.buffered = this.coyote = 0
      this.delta.set(input.look.x, 0, input.look.z)
      if (this.move.lengthSq()) this.facing.copy(this.move).normalize()
      else if (this.delta.lengthSq()) this.facing.copy(this.delta).normalize()
      this.vel.copy(this.facing).multiplyScalar(DASH_SPEED)
      this.events.push('dash')
    } else if (launch && !input.drop) {
      this.launch()
    } else if (this.buffered && (this.coyote > 0 || this.mode === 'ground' || this.mode === 'wire' ||
      this.mode === 'climb' || this.mode === 'pole')) {
      this.jump()
    }

    switch (this.mode) {
      case 'wire': this.onWire(input, dt); break
      case 'climb':
      case 'pole': this.climb(input, dt); break
      case 'mantle': this.mantle(dt); break
      case 'dash': this.dash(input, dt); break
      default: this.free(input, dt)
    }
  }

  private dashOnGround() {
    return this.mode === 'dash' && this.dashOnFloor
  }

  private launch() {
    if (this.mode === 'ground') {
      const { x, y, z } = this.pos
      const floor = this.world.supportAt(x, z, y, HERO_RADIUS)
      if (!floor || y - floor.max.y > 0.04) return
    } else if (this.mode !== 'wire' && this.mode !== 'pole') return
    if (!this.clear(this.pos, this.delta.copy(this.pos).setY(this.pos.y + LAUNCH_CLEARANCE))) return

    // Release the stick for a vertical departure or keep speed along the
    // selected heading. Normal air steering takes over on this same tick.
    const carry = Math.max(0, this.vel.dot(this.move))
    this.detach()
    this.vel.copy(this.move).setLength(carry).setY(LAUNCH_SPEED)
    this.coyote = 0
    this.ascending = true
    this.events.push('launch')
  }

  private jump() {
    if (this.wall) {
      this.vel.copy(this.support).multiplyScalar(7.6)
      this.facing.copy(this.support)
    }
    this.vel.y = JUMP
    this.buffered = this.coyote = 0
    this.detach(0.19)
    this.events.push('jump')
  }

  private steer(speed: number, acceleration: number, dt: number) {
    const dx = this.move.x * speed - this.vel.x
    const dz = this.move.z * speed - this.vel.z
    const scale = Math.min(1, acceleration * dt / (Math.hypot(dx, dz) || 1))
    this.vel.x += dx * scale
    this.vel.z += dz * scale
    if (this.move.lengthSq() > 0) this.facing.copy(this.move).normalize()
  }

  private free(input: MotionInput, dt: number) {
    const grounded = this.mode === 'ground'
    const slam = this.mode === 'slam'
    if (!slam) {
      if (!grounded && input.jumpHeld && !input.drop && this.vel.y <= 0 && !this.avoid) {
        if (this.mode !== 'glide') this.events.push('glide')
        this.mode = 'glide'
        this.vel.y = Math.max(-2.65, this.vel.y - 9 * dt)
      } else if (!grounded) {
        this.mode = 'air'
        this.vel.y = Math.max(-36, this.vel.y - GRAVITY * dt)
      }
      const glide = this.mode === 'glide'
      let speed = glide ? (input.sprint ? GLIDE_SPEED : 10) : (input.sprint ? 10.8 : 6.5)
      const moving = this.move.lengthSq() > 0
      let acceleration = grounded ? (moving ? 64 : 82) : moving ? 27 : glide ? 9 : 5.5
      // Keep a fast takeoff stable as the camera finishes following a turn.
      // Apply drag along the velocity, then steer gently for small deviations.
      // A deliberate turn, braking or gliding retains full control.
      if (!grounded && !glide && moving) {
        const horizontal = Math.hypot(this.vel.x, this.vel.z)
        const alignment = horizontal > speed ? this.move.dot(this.vel) / horizontal : 0
        if (alignment > 0.93) {
          speed = Math.max(speed, horizontal - 3.6 * dt)
          if (horizontal > GLIDE_SPEED) {
            const carry = Math.min(1, (alignment - 0.93) / 0.03, horizontal - GLIDE_SPEED)
            this.vel.x *= speed / horizontal
            this.vel.z *= speed / horizontal
            acceleration += (1 - acceleration) * carry
          }
        }
      }
      this.steer(speed, acceleration, dt)
    }

    this.start.copy(this.pos)
    this.sweep(this.delta.copy(this.vel).multiplyScalar(dt))
    const { wall, normal, ceiling, floor } = this.contacts
    if (ceiling) this.vel.y = Math.min(0, this.vel.y)
    if (this.vel.y <= 0) this.ascending = false
    if (wall && grounded && this.stepUp(wall)) return
    const approach = wall ? Math.max(0, -this.vel.dot(normal)) : 0
    if (wall) this.vel.addScaledVector(normal, approach)

    if (!slam && !this.avoid && !this.ascending) {
      if (this.vel.y <= 0 && this.catchWire(grounded)) return
      if (wall?.climbable && this.intendsClimb(wall, normal) && wall.max.y - this.pos.y > 0.04) {
        this.wall = wall
        if (wall.radius) this.poleFrame.copy(this.move).normalize().negate()
        this.vaultSpeed = grounded && !wall.radius && wall.max.y - this.pos.y < 1.7 ? approach : 0
        this.support.copy(normal)
        this.facing.copy(normal).negate()
        this.vel.set(0, Math.max(0, this.vel.y), 0)
        this.mode = wall.radius ? 'pole' : 'climb'
        this.coyote = 0
        this.airDash = true
        this.events.push(this.mode)
        return
      }
    }

    if (this.vel.y <= 0 && (floor || this.snapDown(grounded ? STEP : 0.008))) {
      if (slam) this.slamDrop = Math.max(0, this.peakY - this.pos.y)
      if (!grounded) this.events.push(slam ? 'slam' : 'land')
      this.ground()
      if (this.buffered) this.jump()
    } else if (grounded) this.mode = 'air'
  }

  private intendsClimb(wall: Collider, normal: Vector3) {
    const strength = this.move.length()
    if (strength < 0.07) return false
    const corner = !wall.radius && Math.abs(normal.x * normal.z) > 1e-5
    return -this.move.dot(normal) > strength * (corner ? 0.85 : 0.45)
  }

  private stepUp(wall: Collider) {
    const height = wall.max.y - this.start.y
    if (height <= 0 || height > STEP) return false
    this.mantleOver.copy(this.start).setY(wall.max.y)
    this.mantleTo.copy(this.mantleOver).add(this.delta)
    if (!this.clear(this.start, this.mantleOver) || !this.clear(this.mantleOver, this.mantleTo)) return false
    this.pos.copy(this.mantleTo)
    this.ground()
    return true
  }

  private dash(input: MotionInput, dt: number) {
    const duration = Math.min(dt, (1 - this.progress) * DASH_TIME)
    this.progress = Math.min(1, this.progress + dt / DASH_TIME)
    if (this.ride.id !== null) {
      this.onWire(input, duration, true)
      if (this.ride.id !== null && (this.progress >= 1 || this.ride.atExit)) {
        this.progress = 0
        this.mode = 'wire'
        this.airDash = true
        this.ride.limitSpeed(input.sprint)
        this.applyRide()
      }
      return
    }
    this.sweep(this.delta.copy(this.vel).multiplyScalar(duration))
    const { wall, normal } = this.contacts
    if (wall) this.vel.addScaledVector(normal, -Math.min(0, this.vel.dot(normal)))
    if (!wall && this.progress < 1) return
    this.vel.multiplyScalar(0.36)
    this.detach()
    if (this.snapDown(this.dashOnFloor ? STEP : 0.02)) this.ground()
  }

  private catchWire(grounded: boolean) {
    if (!this.ride.catch(this.pos, this.vel, this.move, grounded)) return false
    if (!this.clear(this.pos, this.ride.target)) {
      this.ride.reset()
      return false
    }
    this.mode = 'wire'
    this.airDash = true
    this.coyote = this.progress = 0
    this.wall = null
    this.applyRide()
    this.events.push('wire')
    return true
  }

  private applyRide() {
    this.pos.copy(this.ride.target)
    this.support.copy(this.ride.tangent)
    this.vel.copy(this.support).multiplyScalar(this.ride.velocity)
    this.facing.copy(this.support).setY(0).normalize()
  }

  private onWire(input: MotionInput, dt: number, boosting = false) {
    const previous = this.ride.id
    this.ride.advance(boosting ? this.dashHeading : this.move, input.sprint, dt, boosting ? DASH_SPEED : 0)
    if (!this.clear(this.pos, this.ride.target)) {
      this.detach(0.2)
      return
    }
    this.applyRide()
    if (previous !== this.ride.id) this.events.push('wireSwitch')
    if (!this.ride.atExit) return
    const floor = this.world.supportAt(this.pos.x, this.pos.z, this.pos.y, HERO_RADIUS)
    if (floor && !floor.radius && this.pos.y - floor.max.y < STEP) {
      if (boosting) this.vel.multiplyScalar(0.43)
      this.detach(0.16)
      this.pos.y = floor.max.y
      this.ground()
    } else {
      // At an unconnected pole, balance until the player turns, drops or jumps.
      this.ride.stop()
      this.vel.set(0, 0, 0)
    }
  }

  private climb(input: MotionInput, dt: number) {
    const wall = this.wall!
    // A curved contact rotates around a pole. Use the approach direction as
    // the control frame so that holding forward never spirals off the shaft.
    const frame = wall.radius ? this.poleFrame : this.support
    const inward = -this.move.dot(frame)
    if (inward <= 0.05) this.vaultSpeed = 0
    if (inward < -0.32) {
      this.detach(0.2)
      this.vel.copy(this.move).multiplyScalar(4)
      return
    }
    const remaining = wall.max.y - this.pos.y
    const reach = wall.radius ? 0.95 : 1.12
    if (inward > 0.05 && remaining <= reach && this.beginMantle(wall)) return
    const side = this.move.x * frame.z - this.move.z * frame.x
    const speed = input.sprint ? 8 : 5.5
    const lateral = side * (wall.radius ? 2.4 : speed * 0.78)
    const up = Math.min(speed * Math.max(0, inward), Math.max(0, remaining - 0.08) / dt)
    this.start.copy(this.pos)
    this.delta.set(this.support.z * lateral, up, -this.support.x * lateral)
    this.sweep(this.delta.multiplyScalar(dt))

    // Reacquire the actual face, including seams between coplanar boxes and
    // changes of outward normal as the player moves around a cylindrical pole.
    this.sweep(this.delta.copy(this.support).multiplyScalar(-0.07))
    const next = this.contacts.wall
    this.vel.subVectors(this.pos, this.start).multiplyScalar(1 / dt)
    if (!next?.climbable) {
      this.detach(0.1)
      return
    }
    this.wall = next
    if (next !== wall) this.vaultSpeed = 0
    if (next.radius && !wall.radius) this.poleFrame.copy(this.contacts.normal)
    this.mode = next.radius ? 'pole' : 'climb'
    this.support.copy(this.contacts.normal)
    this.facing.copy(this.support).negate()
  }

  private beginMantle(wall: Collider) {
    this.mantleFrom.copy(this.pos)
    this.mantleOver.copy(this.pos).setY(wall.max.y + (wall.radius ? POLE_GAP : 0))
    this.mantleTo.copy(this.mantleOver)
    if (wall.radius) {
      this.mantleTo.x = wall.max.x
      this.mantleTo.z = wall.max.z
    } else {
      this.mantleTo.addScaledVector(this.support, -(HERO_RADIUS + 0.38))
      this.mantleTo.x = Math.max(wall.min.x, Math.min(wall.max.x, this.mantleTo.x))
      this.mantleTo.z = Math.max(wall.min.z, Math.min(wall.max.z, this.mantleTo.z))
    }
    if (!this.clear(this.mantleFrom, this.mantleOver) || !this.clear(this.mantleOver, this.mantleTo)) return false
    this.mode = 'mantle'
    this.events.push('mantle')
    this.progress = 0
    this.vel.set(0, 0, 0)
    return true
  }

  private mantle(dt: number) {
    const duration = MANTLE_TIME - Math.min(0.09, this.vaultSpeed * 0.008)
    this.progress = Math.min(1, this.progress + dt / duration)
    this.start.copy(this.pos)
    // Both swept legs were validated against the static world before entering.
    if (this.progress < 0.6) {
      this.pos.lerpVectors(this.mantleFrom, this.mantleOver, ease(this.progress / 0.6))
    } else {
      this.pos.lerpVectors(this.mantleOver, this.mantleTo, ease((this.progress - 0.6) / 0.4))
    }
    this.vel.subVectors(this.pos, this.start).multiplyScalar(1 / dt)
    if (this.progress < 1) return
    const pole = !!this.wall?.radius
    const carry = this.move.dot(this.support) < 0 ? Math.min(this.vaultSpeed, 10.8) * 0.8 : 0
    this.detach()
    this.vel.copy(this.move).multiplyScalar(carry)
    if (pole && this.catchWire(false)) return
    if (this.snapDown(STEP)) this.ground()
  }
}
