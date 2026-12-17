import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { MotionState, Queries } from './contracts.ts'
import type { Controls } from './input.ts'
import type { Settings } from './save.ts'

const { clamp, damp } = MathUtils
export function angleDelta(a: number, b: number) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a))
}
const initialPitch = -.156
type Body = Pick<MotionState, 'mode' | 'pos' | 'vel'> & Partial<Pick<MotionState, 'support'|'lowering'>>

/** Clockwise yaw starting at north (-Z). Independent of the player's turn animation. */
export class FollowCamera {
  readonly camera = new PerspectiveCamera(56, 16 / 9, .06, 850)
  readonly focus = new Vector3()
  readonly front = new Vector3(0, 0, -1)
  readonly right = new Vector3(1, 0, 0)
  yaw = 0
  pitch = initialPitch
  shoulder = 1
  distance = 3.85
  zoom = 0
  private offset = .49
  private lateral = .49
  private arm = new Vector3()
  private view = { focus: new Vector3(), y: 0, zoom: 0, boost: 0, offset: 0, length: 0, climb: false, speed: 0 }
  private temp = new Vector3()
  private trauma = 0
  private clock = 0
  private boost = 0
  private y = 0
  private idle = 0
  private wallNormal = new Vector3()
  private followingBend = false
  private manualYaw = false
  private followingEdge = false
  private priorEdge = false
  private edgeSide = 1
  private landingView = 0

  constructor(private world: Queries) {}

  snap(feet: Vector3, yaw = 0, pitch = initialPitch) {
    this.yaw = yaw
    this.pitch = pitch
    this.distance = 3.85
    this.y = feet.y
    this.offset = this.shoulder * .49
    this.landingView = this.idle = this.zoom = this.trauma = this.boost = 0
    this.manualYaw = false
    this.frame({ pos: feet, vel: this.temp.set(0,0,0), mode: 'ground' }, 0, false, null, 0)
  }

  direction(out: Vector3) {
    const c = Math.cos(this.pitch)
    return out.set(Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c)
  }

  input(controls: Controls, dt: number, settings: Readonly<Settings>, aiming: boolean, targetLocked = false) {
    let x = 0, y = 0
    const zoomFactor = aiming ? .65 : 1
    if (controls.device === 'keys') {
      const sensitivity = .00235 * settings.camera
      x = controls.mouseX * sensitivity
      if (!targetLocked) x += (+controls.held('east') - +controls.held('west')) * dt * 2.65
      y = controls.mouseY * sensitivity + (+controls.held('down') - +controls.held('up')) * dt * 1.95
    } else if (!targetLocked) {
      const strength = Math.hypot(controls.padLookX, controls.padLookY)
      const speed = (1.08 + strength * 2.55) * dt * settings.padCamera
      x = controls.padLookX * speed
      y = controls.padLookY * speed * .76
    }
    controls.mouseX = controls.mouseY = 0
    if (x || y || targetLocked) this.landingView = 0
    this.manualYaw = x !== 0
    this.yaw += x * zoomFactor
    this.pitch = clamp(this.pitch + (settings.invert ? y : -y) * zoomFactor, -1.36, 1.22)
    this.idle = (x || y || aiming) ? 0 : this.idle + dt
  }
  /** A steeply aimed transfer may leave only sky or pavement in view.
   * Give the camera a short chance to reveal the landing, never steal a turn. */
  followLink() {
    if (this.pitch > .24 || this.pitch < -.53) this.landingView = 1.08
  }
  impact(amount: number) {
    this.trauma = Math.min(this.trauma + amount, 1)
  }

  // Simulation may request several aim rays before one draw. Predict from the last
  // rendered state each time, so only frame() advances smoothing, tracking and shake.
  private projectView(body: Body, dt: number, aiming: boolean, locked=false) {
    const { pos, vel, mode } = body
    const view = this.view
    view.climb = mode === 'climb' || mode === 'pole'
    view.speed = Math.hypot(vel.x, vel.z)
    view.zoom = damp(this.zoom, +aiming, 17, dt)
    const rising=mode==='air' ? (vel.y-12)/18 : 0
    view.boost = damp(this.boost, mode === 'dash' ? 1 : clamp(Math.max(rising,(view.speed - 7) / 15), 0, 1), 8, dt)
    view.y = clamp(damp(this.y, pos.y, aiming ? 32 : 16, dt), pos.y - .4, pos.y + .34)
    const lift = 1.34 + view.zoom * .16 + (view.climb ? .12 : 0)
    // Never let vertical smoothing lift the ray origin through a low ceiling.
    view.focus.set(pos.x, Math.min(view.y + lift, pos.y + 1.56), pos.z)
    // Looking along the facade, a shoulder on its inside would place most
    // of the boom inside concrete. Slide towards the centre before the arm
    // sweep. Leave yaw, player input and the preferred shoulder untouched.
    const n=(body.mode==='climb' || body.lowering) && !aiming && !locked ? body.support : undefined
    const pressure=n ? -this.shoulder*(Math.cos(this.yaw)*n.x+Math.sin(this.yaw)*n.z) : 0
    const side=this.shoulder * (.49 + view.zoom * .24) * (1-MathUtils.smoothstep(pressure,.52,.94))
    view.offset = damp(this.offset, side, 15, dt)
    view.length = 3.82 + .55 * view.boost - view.zoom * 1.72
    return view
  }

  private placeEye(eye: Vector3, direction: Vector3, view: typeof this.view, dt: number) {
    this.direction(direction)
    this.arm.set(Math.cos(this.yaw), 0, Math.sin(this.yaw)).multiplyScalar(view.offset)
      .addScaledVector(direction, -view.length)
    const desired = this.arm.length()
    this.arm.multiplyScalar(1 / desired)
    const collision = this.world.raycast(view.focus, this.arm, desired, .205)
    const free = collision ? Math.max(0, collision.distance - .035) : desired
    const distance = Math.min(free, damp(this.distance, free, 11, dt))
    eye.copy(view.focus).addScaledVector(this.arm, distance)
    // Preserve the shoulder gap when a rear wall shortens the arm. Swing the
    // eye sideways at constant distance, leaving the original safe pose as
    // fallback near a corner. A very short arm cannot swing past the player.
    const side = clamp(view.offset, -.55 * distance, .55 * distance)
    if (Math.abs(side - view.offset * distance / desired) > .001) {
      this.arm.set(Math.cos(this.yaw), 0, Math.sin(this.yaw)).multiplyScalar(side)
        .addScaledVector(direction, -Math.sqrt(distance * distance - side * side))
        .add(view.focus).sub(eye)
      // Slide up to an oblique wall instead of popping between two eye positions.
      const travel = this.arm.length()
      const wall = this.world.raycast(eye, this.arm, travel, .205)
      if (wall) this.arm.multiplyScalar(Math.max(0, wall.distance - .005) / travel)
      this.arm.add(eye).sub(view.focus)
      const adjusted = this.arm.length()
      if (!this.world.raycast(view.focus, this.arm, adjusted, .205)) {
        eye.copy(view.focus).add(this.arm)
        return adjusted
      }
    }
    return distance
  }

  aimRay(body: Body, frameDt: number, aiming: boolean, origin: Vector3, direction: Vector3) {
    this.placeEye(origin, direction, this.projectView(body, frameDt, aiming), frameDt)
  }

  /** A convex corner turns the contact normal gradually. Follow that bend
   * before the wall folds behind the camera, leaving straight climbs, inside
   * corners, aiming and deliberate camera input in the player's hands. */
  private orbitWall(normal: Vector3 | undefined, dt: number) {
    if (!normal || this.manualYaw) {
      this.wallNormal.set(0, 0, 0)
      this.followingBend = false
      return
    }
    const dot = this.wallNormal.dot(normal)
    if (dot < .2) this.followingBend = false
    else if (dot < 1 - 1e-6) this.followingBend = true
    this.wallNormal.copy(normal)
    if (!this.followingBend) return
    const turn = angleDelta(this.yaw, Math.atan2(-normal.x, normal.z))
    const limit = 5.5 * dt
    this.yaw += clamp(turn * (1 - Math.exp(-9 * dt)), -limit, limit)
    if (Math.abs(turn) < .003) this.followingBend = false
  }

  // On a narrow roof an upper storey can fill one side of the turn. Probe
  // only on entry, before either the pivot or the camera has moved.
  private sideClearance(pos:Vector3,sign:number) {
    const origin=this.temp.copy(pos)
    origin.y+=1.18
    let room=3.82
    for(let i=1;i<=2;i++) {
      const heading=this.yaw+.71*i*sign
      this.arm.set(-Math.sin(heading),.19,Math.cos(heading)).normalize()
      const hit=this.world.raycast(origin,this.arm,room,.205)
      if(hit)room=hit.distance
    }
    return room
  }

  /** While the feet pivot on the roof, swing the camera to the open
   * side of the wall. A manual pan takes over for the rest of this move. */
  private lower(body: Body, dt:number, aiming:boolean, locked:boolean) {
    const edge=!!body.lowering
    if(!this.priorEdge && edge && body.support){
      this.followingEdge=true
      const gap=angleDelta(this.yaw,Math.atan2(-body.support.x,body.support.z))
      this.edgeSide=Math.abs(gap)>Math.PI-.0001 ? this.shoulder : Math.sign(gap)
      if(!locked && !this.manualYaw && Math.abs(gap)>2.89) {
        const room=this.sideClearance(body.pos,this.edgeSide)
        if(room<2.5 && this.sideClearance(body.pos,-this.edgeSide)>room+.36)this.edgeSide*=-1
      }
    }
    this.priorEdge=edge
    // A momentary aim (L2 between grip presses) can pause this turn.
    // A manual pan or a target lock owns the camera for the rest of it.
    if(!edge || locked || this.manualYaw)this.followingEdge=false
    if(aiming || !this.followingEdge || !body.support)return
    const n=body.support
    let turn=angleDelta(this.yaw,Math.atan2(-n.x,n.z))
    if(Math.abs(turn)>2.89 && this.edgeSide*turn<0)turn+=this.edgeSide*2*Math.PI
    // Leave a three-quarter view of the leading foot and the landing.
    const arc=Math.sign(turn)*Math.max(0,Math.abs(turn)-.57)
    this.yaw+=clamp(arc*(1-Math.exp(-9*dt)),-4.93*dt,4.93*dt)
    if(this.idle>.13)this.pitch=damp(this.pitch,-.39,4.9,dt)
  }

  frame(body: Body, dt: number, aiming: boolean, lock: Vector3 | null, shake: number) {
    this.lower(body,dt,aiming,!!lock)
    const { vel, mode } = body
    const camera = this.camera
    const view = this.projectView(body, dt, aiming,!!lock)
    const { climb, speed } = view
    this.clock += dt
    this.zoom = view.zoom
    this.boost = view.boost
    this.y = view.y
    this.focus.copy(view.focus)
    this.offset = view.offset
    this.orbitWall(climb && !aiming && !lock ? body.support : undefined, dt)
    this.landingView = mode === 'wire' || mode === 'dash' ? Math.max(0, this.landingView - dt) : 0
    if (lock) {
      const to = this.temp.subVectors(lock, this.focus)
      const d = Math.max(.1, Math.hypot(to.x, to.z))
      // Use the actual lateral clearance of the last swept arm, including corners.
      const offset = this.lateral
      const targetYaw = Math.atan2(to.x, -to.z) - Math.asin(clamp(offset / d, -.74, .74))
      this.yaw += angleDelta(this.yaw, targetYaw) * (1 - Math.exp(-12 * dt))
      this.pitch = damp(this.pitch, Math.atan2(to.y, Math.sqrt(Math.max(.25, d*d - offset**2))), 13, dt)
    } else if (this.landingView && this.idle > .09 && !aiming) {
      this.pitch += clamp((initialPitch - this.pitch) * (1 - Math.exp(-6.5 * dt)), -3.4*dt, 3.4*dt)
    } else if (this.idle > .65 && !aiming) {
      if (climb && vel.y < -1) this.pitch=damp(this.pitch,-.39,2.7,dt)
      else if (climb && vel.y > 1) this.pitch = damp(this.pitch, .19, 2.7, dt)
      else if (mode === 'slam') this.pitch = damp(this.pitch, -.89, 4, dt)
      else if ((mode === 'wire' || mode === 'ground') && speed > 2) {
        if (mode === 'wire') {
          const diff = angleDelta(this.yaw, Math.atan2(vel.x, -vel.z))
          if (Math.abs(diff) < .95) this.yaw += diff * (1 - Math.exp(-2.8 * dt))
        }
        this.pitch = damp(this.pitch, mode === 'wire' ? -.27 : initialPitch, 1.75, dt)
      }
    }

    this.right.set(Math.cos(this.yaw), 0, Math.sin(this.yaw))
    this.distance = this.placeEye(camera.position, this.front, view, dt)
    this.lateral = this.temp.subVectors(camera.position, this.focus).dot(this.right)
    const amplitude = this.trauma ** 2 * shake * .028
    const t = this.clock
    const yawKick = amplitude * (Math.sin(t * 115) + .55 * Math.sin(t * 57))
    const pitchKick = amplitude * Math.cos(t * 98)
    camera.rotation.set(this.pitch + pitchKick, -this.yaw + yawKick, amplitude * Math.cos(t * 66) * .55, 'YXZ')
    this.trauma = Math.max(0, this.trauma - dt * 2.4)
    const fov = 56 + 11 * this.boost - this.zoom * 14 + clamp(1.35 - camera.aspect, 0, .7) * 30
    if (Math.abs(camera.fov - fov) > .001) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }
}
