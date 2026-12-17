import { Vector3 } from 'three'
import type { MotionEvent, MotionInput, MotionMode, MotionState } from '../contracts.ts'
import { CollisionWorld, Contacts, POLE_GAP, type Collider } from './collision.ts'
import { WireLink } from './link.ts'
import { Ride, type Track } from './wires.ts'
import { WallRun } from './wallrun.ts'
import { Descent } from './descent.ts'
import { Boarding } from './boarding.ts'

export const HERO_RADIUS = 0.32
export const HERO_HEIGHT = 1.78
const COYOTE = 0.11
const BUFFER = 0.135
const STEP = 0.3
export const GRAVITY = 26
export const JUMP = 10.7
const RAMP_CARRY = 5
const MAX_RAMP_RISE = 13.75
const LEDGE_REACH = 1.12
const LAUNCH_SPEED = 29
const LAUNCH_CLEARANCE = 1.2
const GLIDE_SPEED = 14
export const DASH_TIME = 0.16
export const DASH_SPEED = 25
const MANTLE_TIME = 0.31
const TRUNK_HOLD = 0.09
const LIP_REACH = .8

// Narrow rectangular columns use the same stable input frame as a pole.
// They remain ordinary climbable surfaces, without electrical connections.
function column(wall: Collider) {
  return wall.radius > 0 || wall.kind === 'tree' ||
    (wall.max.x - wall.min.x <= .8 && wall.max.z - wall.min.z <= .8 && wall.max.y - wall.min.y > 2)
}

function ease(t: number) {
  return t * t * (3 - 2 * t)
}

/** Transform a point in the same rotating frame as the passenger. */
function carried(point: Vector3, origin: Vector3, target: Vector3, cos: number, sin: number, out: Vector3) {
  const x = point.x - origin.x, z = point.z - origin.z
  return out.set(target.x + cos * x - sin * z, point.y + target.y - origin.y, target.z + sin * x + cos * z)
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
  landingSpeed = 0
  private peakY = 0

  private readonly move = new Vector3()
  private readonly delta = new Vector3()
  private readonly start = new Vector3()
  private readonly probe = new Vector3()
  private readonly offset = new Vector3()
  private readonly contacts = new Contacts()
  readonly link: WireLink
  private readonly run = new WallRun()
  private readonly ride: Ride
  private readonly descent: Descent
  private readonly mantleFrom = new Vector3()
  private readonly mantleOver = new Vector3()
  private readonly mantleTo = new Vector3()
  private readonly boarding = new Boarding()
  private readonly destination = new Vector3()
  private readonly poleFrame = new Vector3()
  private readonly cornerFrame = new Vector3()
  private readonly cornerInput = new Vector3()
  private readonly wallKick = new Vector3()
  private inputYaw = 0
  private frameYaw = 0
  private readonly dashHeading = new Vector3()
  private vaultSpeed = 0
  private joint: 0 | 1 | 2 = 0
  private jointSpeed = 6
  private wall: Collider | null = null
  private trunk: Collider | null = null
  private trunkTime = 0
  private coyote = 0
  private wallGrace = 0
  private buffered = 0
  private avoid = 0
  private dashCooldown = 0
  private airDash = true
  private dashOnFloor = false
  private launchPressed = false
  private ascending = false
  private ramp: Track | null = null

  constructor(private readonly world: CollisionWorld) {
    this.link = new WireLink(world,HERO_RADIUS,HERO_HEIGHT)
    this.ride = new Ride(world.wires)
    this.descent = new Descent(world,HERO_RADIUS,HERO_HEIGHT,LEDGE_REACH)
    this.teleport(world.layout.spawn)
  }

  get wireId() { return this.ride.id }
  get wireTurn() { return this.ride.lookAhead(this.mode==='dash' ? this.dashHeading : this.move) }
  get wallRunning() { return this.run.active }
  get grip() { return this.wall }
  get lowering(){ return this.descent.active }
  get settingFeet(){ return this.descent.turning }
  get canDash() {
    return this.airDash && !this.dashCooldown && this.mode !== 'mantle' && this.mode !== 'slam'
  }

  /** Apply a swept displacement of the support. During a pull-up the
   * validated path belongs to the same moving frame as the player's hands. */
  carry(delta: Vector3, cos = 1, sin = 0) {
    if (this.mode === 'mantle' && this.wall?.local) {
      const next = this.destination.copy(this.pos).add(delta)
      const over = carried(this.mantleOver, this.pos, next, cos, sin, this.start)
      const to = carried(this.mantleTo, this.pos, next, cos, sin, this.delta)
      // A beam ahead of a turning car can block the rest of the pull-up
      // while the current pose still fits. Reject the whole car step.
      if (this.progress < .6 && !this.clear(next, over)) return false
      if (!this.clear(this.progress < .6 ? over : next, to)) return false
      carried(this.mantleFrom, this.pos, next, cos, sin, this.mantleFrom)
      this.mantleOver.copy(over)
      this.mantleTo.copy(to)
      const n = this.support
      n.set(cos * n.x - sin * n.z, 0, sin * n.x + cos * n.z)
      this.facing.copy(n).negate()
      this.pos.copy(next)
      return true
    }
    this.pos.add(delta)
    if (this.mode === 'mantle' || this.joint) {
      this.mantleFrom.add(delta)
      this.mantleOver.add(delta)
      this.mantleTo.add(delta)
    }
    return true
  }

  teleport(pos: Vector3,wireId?:number,yaw=0) {
    this.boarding.reset()
    this.events.length = 0
    this.pos.copy(pos)
    this.vel.set(0, 0, 0)
    this.facing.set(Math.sin(yaw),0,-Math.cos(yaw))
    this.coyote = this.buffered = this.avoid = this.dashCooldown = 0
    this.launchPressed = false
    this.airDash = true
    this.detach()
    if (wireId!==undefined && this.ride.mount(pos,wireId,this.facing)) {
      this.mode='wire'
      this.applyRide()
    } else if (this.snapDown(0.04)) this.ground()
    this.peakY = this.pos.y
    this.slamDrop = this.landingSpeed = 0
  }

  knockback(impulse: Vector3) {
    this.boarding.reset()
    this.detach(0.24)
    this.coyote = this.buffered = 0
    this.vel.add(impulse)
  }

  private detach(lock = 0, keepLink=false) {
    this.descent.reset()
    if(!keepLink)this.link.reset()
    this.run.stop()
    this.mode = 'air'
    this.ascending = false
    this.ramp = null
    this.progress = 0
    this.wall = null
    this.wallGrace = 0
    this.trunk = null
    this.cornerFrame.set(0, 0, 0)
    this.vaultSpeed = 0
    this.joint = 0
    this.support.set(0, 0, 0)
    this.ride.reset()
    this.avoid = Math.max(this.avoid, lock)
  }

  private ground() {
    this.mode = 'ground'
    this.ramp = null
    this.peakY = this.pos.y
    this.airDash = true
    this.coyote = COYOTE
    this.wallGrace = 0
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
    this.slamDrop = this.landingSpeed = 0
    if (dt <= 0) return
    // Continuous flight retains its peak through a glide or air dash. Any new
    // support starts a fresh descent, even if we jump straight off that support.
    const flying = this.mode === 'air' || this.mode === 'glide' || this.mode === 'dash' || this.mode === 'slam'
    this.peakY = flying ? Math.max(this.peakY, this.pos.y) : this.pos.y
    this.move.set(input.move.x, 0, input.move.z)
    if (this.move.lengthSq() > 1) this.move.normalize()
    if (this.descent.held(this.move,input.look))this.move.setScalar(0)
    this.boarding.begin(input, this.mode, this.move, this.vel, dt)
    if (this.mode === 'mantle' && this.wall?.local && (!input.boardingEnabled || input.drop)) {
      this.detach(.2)
      this.vel.set(0, -2.8, 0)
      this.buffered = 0
    }
    // A launch consumes its own jump edge, even under a blocked ceiling. It
    // cannot queue itself on a future landing or use the ordinary coyote time.
    const launch = input.launchPressed && !this.launchPressed
    this.launchPressed = !!input.launchPressed
    // A fresh tap while pulling up belongs to the next foothold. Holding
    // jump from the previous takeoff never creates a second request.
    if (input.launchPressed || (input.drop && this.mode === 'mantle')) this.buffered = 0
    else if (input.jumpPressed) this.buffered = BUFFER
    else if (this.mode !== 'mantle') this.buffered = Math.max(0, this.buffered - dt)
    this.coyote = Math.max(0, this.coyote - dt)
    this.wallGrace = input.drop ? 0 : Math.max(0, this.wallGrace - dt)
    this.avoid = Math.max(0, this.avoid - dt)
    this.dashCooldown = Math.max(0, this.dashCooldown - dt)

    if(this.link.active) {
      if(!input.drop && !input.jumpPressed && !input.slamPressed) {
        this.followLink(input,dt)
        return
      }
      this.detach(.19)
      this.buffered=0
      this.vel.clampLength(0,10)
      if(input.drop)this.vel.y=-2.8
    }
    if(input.linkPressed && this.canDash && !input.drop && !input.slamPressed) {
      if (this.link.begin(this.pos)) {
        this.detach(0,true)
        this.mode='dash'
        this.dashOnFloor=false
        this.airDash=false
        this.dashCooldown=.46
        this.coyote=this.buffered=0
        this.delta.copy(this.link.direction).setY(0)
        if(this.delta.lengthSq()>.0001)this.facing.copy(this.delta).normalize()
        this.events.push('link')
        this.followLink(input,dt)
        return
      }
    }
    if (input.drop) {
      this.ramp = null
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
    } else if (input.wallRunEnabled && input.dashPressed && !input.linkPressed && this.canDash &&
        this.mode === 'climb' && !this.joint && this.run.begin(this.wall!, this.support, this.move, this.pos)) {
      this.cornerFrame.set(0, 0, 0)
      this.buffered = this.coyote = this.vaultSpeed = 0
      this.dashCooldown = .42
    } else if (input.dashPressed && !input.linkPressed && this.canDash) {
      this.dashOnFloor = this.mode === 'ground'
      const alongWire = this.mode === 'wire' && this.move.lengthSq() > 0.04 &&
        Math.abs(this.support.dot(this.move)) > .91 * this.move.length() * Math.hypot(this.support.x, this.support.z)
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
    } else if (this.buffered && (this.coyote > 0 || this.wallGrace > 0 || this.mode === 'ground' || this.mode === 'wire' ||
      this.mode === 'climb' || this.mode === 'pole')) {
      this.jump()
    }

    switch (this.mode) {
      case 'wire': this.onWire(input, dt); break
      case 'climb':
      case 'pole': this.climb(input, dt); break
      case 'mantle':
        if(!this.lowering)this.mantle(dt)
        else if(!this.descent.advance(this,dt)) {
          this.detach(.12)
          this.vel.setScalar(0)
          if(this.snapDown(.04))this.ground()
        }
        break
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
    const ramp = this.mode === 'wire' ? this.ride.uphillDeparture(this.move) : null
    let up = JUMP
    if (this.wall || this.wallGrace > 0) {
      if (this.wall) this.run.kick(this.wallKick, this.support, this.move)
      if (this.run.active) this.dashCooldown = 0
      this.vel.copy(this.wallKick)
      this.facing.copy(this.vel).normalize()
    } else if (ramp && this.vel.y > RAMP_CARRY) {
      // Keep the existing rise, never add it to the jump. Shorten the
      // uphill stride so the rising wire clears the soles at takeoff.
      up = Math.max(JUMP, Math.min(MAX_RAMP_RISE, this.vel.y))
      this.vel.multiplyScalar(RAMP_CARRY / this.vel.y)
    }
    this.vel.y = up
    this.buffered = this.coyote = 0
    this.detach(0.19)
    this.ramp = ramp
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
      const surface = this.pos.y - this.world.layout.waterY
      if (grounded && surface >= .05 && surface <= .15) {
        speed = input.sprint ? 22 : 10.5
        acceleration = moving ? 38 : 43
      } else if(grounded && input.careful) {
        speed=1.64
        const hold=moving && !this.avoid && this.descent.begin(this.pos,this.move,input.look,this.facing)
        if(hold) {
          this.wall=hold
          this.support.copy(this.descent.outward)
          this.mode='mantle'
          this.progress=1
          this.vel.setScalar(0)
          this.buffered=this.coyote=this.vaultSpeed=0
          return
        }
      }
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
    if (wall !== this.trunk || input.drop) this.trunk = null
    if (ceiling) this.vel.y = Math.min(0, this.vel.y)
    if (this.vel.y <= 0) {
      this.ascending = false
      this.ramp = null
    }
    if (wall && grounded && this.stepUp(wall)) return
    const approach = wall ? Math.max(0, -this.vel.dot(normal)) : 0
    if (wall) this.vel.addScaledVector(normal, approach)

    // Only a deliberate ground jump can use a vehicle side during the
    // normal post-jump lockout. Airborne wall catching stays unchanged.
    if (input.boardingEnabled && !input.sprint && !input.drop && (grounded || this.mode === 'air')) {
      const cabin = this.boarding.contact(grounded, wall, normal, this.move, dt)
      if (cabin && this.vel.y > 0 && this.beginBoarding(cabin)) return
    }

    if (!slam && !this.avoid && !this.ascending) {
      if ((this.vel.y <= 0 || this.ramp) && this.catchWire(grounded)) return
      if (!(grounded && input.careful) && wall?.climbable && this.intendsClimb(wall, normal, input, dt) && wall.max.y - this.pos.y > 0.04) {
        this.wall = wall
        if (column(wall)) {
          this.poleFrame.copy(this.move).normalize().negate()
          this.frameYaw = Math.atan2(input.look.x, -input.look.z)
        }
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
      if (!grounded) {
        this.landingSpeed = Math.max(0, -this.vel.y)
        this.events.push(slam ? 'slam' : 'land')
      }
      this.ground()
      if (this.buffered) this.jump()
    } else if (grounded) this.mode = 'air'
  }

  private intendsClimb(wall: Collider, normal: Vector3, input: MotionInput, dt: number) {
    const strength = this.move.length()
    if (wall.kind === 'tree') {
      const frontal = strength >= .07 && -this.move.dot(normal) > strength * (input.jumpHeld ? .64 : .85)
      this.trunkTime = frontal ? (this.trunk === wall ? this.trunkTime : 0) + dt : 0
      this.trunk = frontal ? wall : null
      return frontal && (input.jumpHeld || this.trunkTime >= TRUNK_HOLD)
    }
    if (strength < 0.07) return false
    const corner = !wall.radius && Math.abs(normal.x * normal.z) > 1e-5
    return -this.move.dot(normal) > strength * (corner ? 0.85 : 0.45)
  }

  private beginBoarding(cabin: Collider) {
    const rise = cabin.max.y - this.pos.y
    if (rise < .1 || rise > LEDGE_REACH) return false
    const frame = cabin.local!
    const along = (this.pos.x - frame.x) * frame.dx + (this.pos.z - frame.z) * frame.dz
    if (along < frame.min.x - 1e-6 || along > frame.max.x + 1e-6) return false
    const n = this.boarding.normal
    // Confirm the very same face, including after the stick is released.
    const first = this.world.grip(this.probe.copy(this.pos), this.offset.copy(n).multiplyScalar(-.044),
      HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
    if (first !== cabin || this.contacts.normal.dot(n) < .999) return false
    this.mantleFrom.copy(this.pos)
    this.mantleOver.copy(this.pos).setY(cabin.max.y)
    if (!this.clear(this.mantleFrom, this.mantleOver)) return false
    this.mantleTo.copy(this.mantleOver).addScaledVector(n, -(HERO_RADIUS + .38))
    if (!this.clear(this.mantleOver, this.mantleTo)) {
      // A taxi's raised sign can occupy the middle of the landing. Finish
      // on the clear strip beside it, never on the sign or through a beam.
      const blocker = this.world.grip(this.probe.copy(this.mantleOver),
        this.offset.subVectors(this.mantleTo, this.mantleOver), HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
      if (!blocker?.local || blocker.max.y <= cabin.max.y) return false
      this.mantleTo.copy(this.mantleOver).addScaledVector(n, -(HERO_RADIUS + .15))
      if (!this.clear(this.mantleOver, this.mantleTo)) return false
    }
    this.wall = cabin
    this.support.copy(n)
    this.facing.copy(n).negate()
    this.mode = 'mantle'
    this.coyote = this.buffered = this.progress = this.vaultSpeed = 0
    this.vel.set(0, 0, 0)
    this.events.push('mantle')
    this.boarding.reset()
    return true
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

  private followLink(input:MotionInput,dt:number) {
    const result=this.link.advance(this.pos,this.vel,dt)
    this.progress=this.link.progress
    if(result==='flight')return
    if(result==='arrived'){
      // Neutral arrives at rest. A held direction is projected onto the
      // conductor so the player can turn either way before touching it.
      this.vel.copy(this.move).multiplyScalar(input.sprint?17.5:8)
      if(this.move.lengthSq()<.001)this.move.copy(input.look)
      if(this.catchWire(false)){
        this.link.reset()
        return
      }
    }
    this.detach(.16)
    this.vel.set(0,0,0)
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
    if (!this.ride.catch(this.pos, this.vel, this.move, grounded, this.ramp)) return false
    if (!this.clear(this.pos, this.ride.target)) {
      this.ride.reset()
      return false
    }
    this.mode = 'wire'
    this.ramp = null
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
    if(!boosting && input.careful)this.move.multiplyScalar(.25)
    this.ride.advance(boosting ? this.dashHeading : this.move, input.sprint, dt, boosting ? DASH_SPEED : 0)
    if (!this.clear(this.pos, this.ride.target)) {
      this.detach(0.2)
      return
    }
    this.applyRide()
    if (previous !== this.ride.id) this.events.push('wireSwitch')
    const side = !boosting && this.ride.stepAside(this.move)
    if (!this.ride.atExit && !side) return
    const floor = this.world.supportAt(this.pos.x, this.pos.z, this.pos.y, HERO_RADIUS)
    if (side) {
      // Require real footing under the current position and the next step.
      // A sideways stick over empty space still balances on the conductor.
      if (!floor || floor.local || column(floor) || this.pos.y - floor.max.y > STEP) return
      this.start.copy(this.pos).setY(floor.max.y)
      this.delta.copy(this.start).addScaledVector(this.move, .45 / this.move.length())
      if (this.world.supportAt(this.delta.x, this.delta.z, this.delta.y, .19) !== floor ||
        !this.clear(this.pos, this.start) || !this.clear(this.start, this.delta)) return
      this.pos.copy(this.start)
      this.detach(.16)
      this.vel.set(0, 0, 0)
      this.ground()
      return
    }
    if (floor && !column(floor) && this.pos.y - floor.max.y < STEP) {
      if (boosting) this.vel.multiplyScalar(0.43)
      this.detach(0.16)
      this.pos.y = floor.max.y
      this.ground()
    } else if (floor?.kind === 'bridge' && !column(floor) && this.pos.y - floor.max.y <= .85) {
      // Port insulators sit above the catwalk. Step off the line and let a
      // swept fall cover the gap instead of snapping down or stopping short.
      this.vel.setY(0).clampLength(0, input.sprint ? 10.8 : 6.5)
      this.detach(.18)
    } else {
      // At a pole or a ship mast, balance until the player turns, drops or jumps.
      this.ride.stop()
      this.vel.set(0, 0, 0)
    }
  }

  private leaveWall() {
    this.run.kick(this.wallKick, this.support, this.move)
    if (this.run.active) this.dashCooldown = 0
    this.detach(.2)
    this.wallGrace = COYOTE
  }

  private alongWall(input: MotionInput, dt: number) {
    if (this.move.dot(this.support) > .32) {
      this.leaveWall()
      this.vel.copy(this.wallKick)
      return true
    }
    if (!input.wallRunEnabled || !this.run.stride(this.move, this.support, dt, this.delta)) {
      this.run.stop()
      this.progress = 0
      return false
    }
    this.start.copy(this.pos)
    this.sweep(this.delta)
    this.vel.subVectors(this.pos, this.start).multiplyScalar(1 / dt)
    this.progress = this.run.progress
    this.facing.copy(this.run.tangent)
    const { floor, wall, normal } = this.contacts
    if (floor) {
      this.detach()
      this.ground()
    } else if (wall) {
      this.run.stop()
      this.progress = 0
      if (wall.climbable && wall.kind !== 'tree' && -this.move.dot(normal) > .45) this.transferGrip(wall)
    } else {
      const next = this.world.grip(this.probe.copy(this.pos), this.offset.copy(this.support).multiplyScalar(-.07),
        HERO_RADIUS, HERO_HEIGHT, normal)
      if (next !== this.wall || normal.dot(this.support) < .99999) this.leaveWall()
    }
    return true
  }

  private climb(input: MotionInput, dt: number) {
    this.inputYaw = Math.atan2(input.look.x, -input.look.z)
    if (this.run.active && this.alongWall(input, dt)) return
    if (this.joint) {
      this.crossJoint(dt)
      return
    }
    const wall = this.wall!
    const narrow = column(wall)
    const strength = this.move.length()
    // Compare commands in the camera frame where the turn began. Rotating
    // the view changes worldMove even while the player's stick stays still.
    let x = this.move.x, z = this.move.z
    if (narrow || this.cornerFrame.lengthSq()) {
      const yaw = this.inputYaw - this.frameYaw
      const c = Math.cos(yaw), s = Math.sin(yaw)
      x = this.move.x * c + this.move.z * s
      z = this.move.z * c - this.move.x * s
      if (!narrow && (strength < .07 || this.cornerInput.x * x + this.cornerInput.z * z < .88 * strength)) {
        this.cornerFrame.set(0, 0, 0)
        x = this.move.x
        z = this.move.z
      }
    }
    // A curved contact rotates around a pole. Use the approach direction as
    // the control frame so that holding forward never spirals off the shaft.
    const frame = narrow ? this.poleFrame : this.cornerFrame.lengthSq() ? this.cornerFrame : this.support
    const inward = -x * frame.x - z * frame.z
    if (inward <= 0.05) this.vaultSpeed = 0
    if (!input.careful && inward < -0.32) {
      // The stick often crosses the release threshold one frame before
      // the jump button arrives. Keep the last wall normal for that push.
      this.leaveWall()
      this.vel.copy(this.move).multiplyScalar(4)
      return
    }
    const remaining = wall.max.y - this.pos.y
    const reach = wall.radius ? 0.95 : LEDGE_REACH
    const speed = input.sprint ? 8 : 5.5
    if (!input.careful && inward > 0.05 && remaining <= reach && this.beginMantle(wall)) {
      if (this.joint) this.jointSpeed = wall.kind === 'facade' ? Math.max(6, 2 * speed * inward) : 6
      return
    }
    const side = x * frame.z - z * frame.x
    const lateral = side * (input.careful ? 1.58 : narrow ? 2.4 : speed * 0.78)
    const up = input.careful ? -3.3 : Math.min(speed * Math.max(0, inward), Math.max(0, remaining - 0.08) / dt)
    this.start.copy(this.pos)
    this.delta.set(this.support.z * lateral, up, -this.support.x * lateral)
    this.sweep(this.delta.multiplyScalar(dt))

    if (up<0 && this.contacts.floor) {
      this.landingSpeed=-up
      this.detach(.11)
      this.vel.setScalar(0)
      this.ground()
      this.events.push('land')
      return
    }
    if (up>0 && this.contacts.ceiling && this.beginLip(this.contacts.ceiling)) {
      // Crossing the front and back of an awning nearly doubles the path
      // length over this short stretch. Keep the vertical cadence intact.
      this.jointSpeed = this.contacts.ceiling.kind === 'facade' ? Math.max(6, 2 * up) : 6
      this.vel.subVectors(this.pos, this.start).multiplyScalar(1 / dt)
      return
    }

    // Inside a corner a lateral sweep can hit a second face. Prefer that
    // face when the stick clearly points into it, without oscillating on a
    // diagonal. Otherwise seek contact again along the old normal.
    const adjacent = this.contacts.wall
    const transfer = adjacent?.climbable && adjacent !== wall && adjacent.kind !== 'tree' &&
      -this.move.dot(this.contacts.normal) > Math.max(.45 * strength, inward + .12 * strength)
    const next = transfer ? adjacent : this.world.grip(this.pos, this.delta.copy(this.support).multiplyScalar(-.07),
      HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
    this.vel.subVectors(this.pos, this.start).multiplyScalar(1 / dt)
    if (!next?.climbable) {
      this.detach(0.1)
      return
    }
    if (next !== wall) {
      this.transferGrip(next)
      return
    } else if (!narrow && !this.cornerFrame.lengthSq() && Math.abs(side) > .05 &&
        this.support.dot(this.contacts.normal) < 1 - 1e-8) {
      this.cornerFrame.copy(this.support)
      this.cornerInput.copy(this.move).normalize()
      this.frameYaw = this.inputYaw
    }
    this.mode = next.radius ? 'pole' : 'climb'
    this.support.copy(this.contacts.normal)
    this.facing.copy(this.support).negate()
  }

  private transferGrip(next: Collider) {
    this.wall = next
    this.vaultSpeed = 0
    this.cornerFrame.set(0, 0, 0)
    this.support.copy(this.contacts.normal)
    this.facing.copy(this.support).negate()
    if (column(next)) {
      this.poleFrame.copy(this.support)
      this.frameYaw = this.inputYaw
    }
    this.mode = next.radius ? 'pole' : 'climb'
  }

  /** A shallow outward lip is reachable by leaning out, then climbing the
   * leading edge. A deep canopy, a diagonal gap or a blocked path is not. */
  private beginLip(ceiling: Collider) {
    if (!ceiling.climbable || ceiling.radius || ceiling.local || ceiling.kind === 'tree' ||
      ceiling.min.y > this.wall!.max.y + .08) return false
    // At a building corner the wall normal is diagonal. A storefront awning
    // still has a distinct leading edge along its shortest horizontal axis.
    const awning = ceiling.kind === 'facade'
    const alongX = awning ? ceiling.max.x - ceiling.min.x < ceiling.max.z - ceiling.min.z
      : Math.abs(this.support.x) > .99999
    const axis = alongX ? 'x' : 'z', side = alongX ? 'z' : 'x'
    if (Math.abs(this.support[axis]) < (awning ? .65 : .99999)) return false
    const sign = Math.sign(this.support[axis])
    const edge = sign > 0 ? ceiling.max[axis] : ceiling.min[axis]
    const reach = (edge - this.pos[axis]) * sign + HERO_RADIUS
    if (reach <= 0 || reach > LIP_REACH + 1e-6) return false
    this.mantleOver.copy(this.pos)
    this.mantleOver[axis] = edge + sign * HERO_RADIUS
    // A shoulder can touch the underside while the centre is outside its
    // width. Aim for the nearest end of the straight edge, at most one body
    // radius sideways. Otherwise the next grip misses the rounded corner.
    this.mantleOver[side] = Math.max(ceiling.min[side], Math.min(ceiling.max[side], this.pos[side]))
    this.mantleTo.copy(this.mantleOver).y += .4
    if (!this.clear(this.pos, this.mantleOver) || !this.clear(this.mantleOver, this.mantleTo)) return false
    const hit = this.world.grip(this.probe.copy(this.mantleTo), this.delta.copy(this.support).multiplyScalar(-.03),
      HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
    if (hit !== ceiling) return false
    this.joint = 1
    return true
  }

  /** Keep the climbing pose through a lip or a narrow setback. Both legs of
   * the transition are swept again in case traffic has moved into the gap. */
  private crossJoint(dt: number) {
    const target = this.joint === 1 ? this.mantleOver : this.mantleTo
    this.start.copy(this.pos)
    this.delta.subVectors(target, this.pos).clampLength(0, this.jointSpeed * dt)
    const blocked = this.world.moveBody(this.pos, this.delta, HERO_RADIUS, HERO_HEIGHT)
    this.vel.subVectors(this.pos, this.start).multiplyScalar(1 / dt)
    if (this.pos.distanceToSquared(target) > 1e-10) {
      if (blocked) this.detach(.1)
      return
    }
    // Remove sub-millimetre drift before starting the perpendicular leg.
    this.pos.copy(target)
    if (this.joint === 1 && this.pos.distanceToSquared(this.mantleTo) > 1e-10) {
      this.joint = 2
      return
    }
    this.joint = 0
    if (this.wall?.kind === 'facade' && this.move.dot(this.support) >= -.05 &&
        this.world.supportAt(this.pos.x, this.pos.z, this.pos.y, HERO_RADIUS) === this.wall) {
      this.detach()
      this.ground()
      return
    }
    const next = this.world.grip(this.pos, this.delta.copy(this.support).multiplyScalar(-.07),
      HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
    if (next?.climbable) this.transferGrip(next)
    else this.detach(.1)
  }

  /** A shoulder can reach the next tread while the feet are over the lower
   * one. Only a coplanar seam permits a correction, never a corner. */
  private sharedEdge(wall: Collider, next: Collider) {
    const hull = wall.kind === 'vehicle' && next.kind === 'vehicle' &&
      !wall.local && wall.id < 0 && next.id < 0
    if (!hull && (wall.kind !== 'bridge' || next.kind !== 'bridge' || next.max.y - wall.max.y > STEP)) return
    const axis = Math.abs(this.support.x) > .99999 ? 'x' : 'z'
    if (Math.abs(this.support[axis]) < .99999) return
    const edge = this.support[axis] > 0 ? 'max' : 'min'
    const side = axis === 'x' ? 'z' : 'x'
    // A cut around a skylight can split a tread into two coplanar pieces.
    // The centre stays over the original tread, only a shoulder reaches past it.
    const gap = Math.max(wall.min[side] - next.max[side], next.min[side] - wall.max[side])
    if (Math.abs(wall[edge][axis] - next[edge][axis]) < 1e-6 && gap >= -1e-6 && gap < HERO_RADIUS) return side
  }

  private beginMantle(wall: Collider) {
    this.mantleFrom.copy(this.pos)
    this.mantleOver.copy(this.pos).setY(wall.max.y + (wall.radius ? (wall.cap ?? POLE_GAP) : 0))
    this.mantleTo.copy(this.mantleOver)
    if (column(wall)) {
      this.mantleTo.x = (wall.min.x + wall.max.x) * .5
      this.mantleTo.z = (wall.min.z + wall.max.z) * .5
    } else {
      this.mantleTo.addScaledVector(this.support, -(HERO_RADIUS + 0.38))
      this.mantleTo.x = Math.max(wall.min.x, Math.min(wall.max.x, this.mantleTo.x))
      this.mantleTo.z = Math.max(wall.min.z, Math.min(wall.max.z, this.mantleTo.z))
    }
    if (!this.clear(this.mantleFrom, this.mantleOver)) return false
    if (wall.kind === 'facade') {
      // A storefront lip is shallow. Reach across to the façade in one
      // climb, or come to rest on the ledge if the player lets go of forward.
      const next = this.world.grip(this.probe.copy(this.mantleOver), this.offset.copy(this.support).multiplyScalar(-LIP_REACH),
        HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
      if (next?.kind === 'building' && next.climbable && this.support.dot(this.contacts.normal) > .95) {
        this.mantleTo.copy(this.probe)
        this.joint = 1
        return true
      }
    }
    if (!this.clear(this.mantleOver, this.mantleTo)) {
      // A wall can continue flush or just inside the lip, leaving less
      // than a full stride of roof. Move only to the new point of contact.
      const next = this.world.grip(this.probe.copy(this.mantleOver), this.offset.subVectors(this.mantleTo, this.mantleOver),
        HERO_RADIUS, HERO_HEIGHT, this.contacts.normal)
      if (!next?.climbable || next.local || next.radius || next.kind === 'tree' || column(wall) ||
        next.max.y <= wall.max.y + .04) return false
      const side = this.sharedEdge(wall, next)
      if (side) {
        if (next.max.y - wall.max.y <= STEP) {
          if (next.max.y - this.pos.y > LEDGE_REACH) return false
          this.mantleOver.y = this.mantleTo.y = next.max.y
        } else {
          // At a high cabin wall, move one shoulder clear of the seam and
          // land on the *lower* deck. Sweep both legs of the adjusted path.
          const landing = next.min[side] > wall.min[side] ? next.min[side] - HERO_RADIUS : next.max[side] + HERO_RADIUS
          if (Math.abs(landing - this.pos[side]) > HERO_RADIUS + 1e-6) return false
          this.mantleOver[side] = this.mantleTo[side] = landing
        }
        if (!this.clear(this.mantleFrom, this.mantleOver) || !this.clear(this.mantleOver, this.mantleTo)) return false
      } else {
        // A corner of the bumper has a diagonal normal, even when the next
        // riser on this same hatch is square. The swept probe has already
        // stopped at its first contact. Do not transfer to other vehicles.
        const sameHatch = next.inner && next.id === wall.id && next.max.y - wall.max.y <= STEP
        if (!sameHatch && this.support.dot(this.contacts.normal) < .95) return false
        this.mantleTo.copy(this.probe)
        this.joint = 1
        return true
      }
    }
    this.mode = 'mantle'
    this.events.push('mantle')
    this.progress = 0
    this.vel.set(0, 0, 0)
    return true
  }

  private mantle(dt: number) {
    const duration = MANTLE_TIME - Math.min(0.09, this.vaultSpeed * 0.008)
    const rising = this.progress < .6
    this.progress = Math.min(1, this.progress + dt / duration)
    this.start.copy(this.pos)
    // Both swept legs were validated against the static world before entering.
    if (this.progress < 0.6) {
      this.pos.lerpVectors(this.mantleFrom, this.mantleOver, ease(this.progress / 0.6))
    } else {
      this.pos.lerpVectors(this.mantleOver, this.mantleTo, ease((this.progress - 0.6) / 0.4))
    }
    if (this.wall?.local) {
      // A tick crossing the lip has two legs. A diagonal sweep here would
      // clip the very roof we just cleared and reject a valid handhold.
      const free = rising && this.progress >= .6
        ? this.clear(this.start, this.mantleOver) && this.clear(this.mantleOver, this.pos)
        : this.clear(this.start, this.pos)
      if (!free) {
        this.pos.copy(this.start)
        this.detach(.2)
        this.vel.set(0, -2.8, 0)
        return
      }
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
