import { Vector3 } from 'three'
import type { MotionState, Wire } from '../contracts.ts'
import { Grid } from './grid.ts'

const JUNCTION = 0.08
// A route gate clears 2.25 m before the pole. Leave room for a walking
// approach and for a reaction just after passing the node at sprint speed.
const END_ASSIST = 3.3
const topSpeed = (sprint: boolean) => sprint ? 17.5 : 8

export function sample(wire: Wire, t: number, out: Vector3) {
  out.lerpVectors(wire.a, wire.b, t)
  out.y -= 4 * wire.sag * t * (1 - t)
  return out
}

export class Track implements Wire {
  readonly along: Vector3
  readonly lengthXZ: number
  readonly ends: [Track[], Track[]] = [[], []]

  constructor(readonly id: number, readonly a: Vector3, readonly b: Vector3, readonly sag: number) {
    this.along = b.clone().sub(a)
    this.along.y = 0
    this.lengthXZ = this.along.length()
    this.along.normalize()
  }

  vertical(t: number) {
    return this.b.y - this.a.y + 4 * this.sag * (2 * t - 1)
  }

  metric(t: number) {
    return Math.hypot(this.lengthXZ, this.vertical(t))
  }

  project(p: Vector3) {
    const s = (p.x - this.a.x) * this.along.x + (p.z - this.a.z) * this.along.z
    return Math.max(0, Math.min(1, s / this.lengthXZ))
  }
}

function endAt(line: Track, point: Vector3) {
  return line.a.distanceToSquared(point) < JUNCTION ** 2 ? 0 : 1
}

/**
 * Most junctions are authored as shared endpoints. An interior crossing is
 * connected only if both parabolas also meet vertically. Restricting a
 * parabola to a subinterval scales its sag by the squared interval length.
 */
function splitCrossings(wires: Wire[]) {
  const cuts = wires.map(() => [0, 1])
  const point = new Vector3(), other = new Vector3()
  for (let i = 0; i < wires.length; i++) {
    const u = wires[i]
    const ux = u.b.x - u.a.x, uz = u.b.z - u.a.z
    for (let j = i + 1; j < wires.length; j++) {
      const w = wires[j]
      const wx = w.b.x - w.a.x, wz = w.b.z - w.a.z
      const cross = ux * wz - uz * wx
      if (Math.abs(cross) < 1e-8) continue
      const dx = w.a.x - u.a.x, dz = w.a.z - u.a.z
      const s = (dx * wz - dz * wx) / cross, t = (dx * uz - dz * ux) / cross
      if (s < 0 || s > 1 || t < 0 || t > 1) continue
      if (sample(u, s, point).distanceToSquared(sample(w, t, other)) >= JUNCTION ** 2) continue
      if (s > 0 && s < 1) cuts[i].push(s)
      if (t > 0 && t < 1) cuts[j].push(t)
    }
  }
  const tracks: Track[] = []
  for (let i = 0; i < wires.length; i++) {
    const w = wires[i]
    const sorted = cuts[i].sort((a, b) => a - b)
    for (let j = 1; j < sorted.length; j++) {
      const start = sorted[j - 1], end = sorted[j]
      const a = sample(w, start, new Vector3()), b = sample(w, end, new Vector3())
      const track = new Track(w.id, a, b, w.sag * (end - start) ** 2)
      if (track.lengthXZ > JUNCTION) tracks.push(track)
    }
  }
  return tracks
}

export class WireNetwork extends Grid<Track> {
  constructor(wires: Wire[]) {
    super()
    const tracks = splitCrossings(wires)
    for (const line of tracks) {
      const { a, b } = line
      this.add(line, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))
    }
    for (const line of tracks) {
      for (const p of [line.a, line.b]) {
        const links = line.ends[endAt(line, p)]
        for (const next of this.query(p.x, p.z, JUNCTION)) {
          if (next !== line && Math.min(p.distanceToSquared(next.a), p.distanceToSquared(next.b)) < JUNCTION ** 2) {
            links.push(next)
          }
        }
      }
    }
  }
}

function chooseExit(line: Track, end: number, input: Vector3, threshold: number) {
  const point = end ? line.b : line.a
  let result: Track | null = null
  for (const next of line.ends[end]) {
    const sign = endAt(next, point) ? -1 : 1
    const dot = next.along.dot(input) * sign
    if (dot > threshold) {
      threshold = dot
      result = next
    }
  }
  return result
}

/** Keep a magnetic dash visually on its conductor, including in new replays.
 * The simulation still reports dash for cooldowns, effects and challenges. */
export function poseMode(player: Pick<MotionState, 'mode'|'wireId'>) {
  return player.mode==='dash' && player.wireId!==null ? 'wire' : player.mode
}

/** Parametric position and signed speed on the wire network. */
export class Ride {
  readonly target = new Vector3()
  readonly tangent = new Vector3()
  private readonly scratch = new Vector3()
  private track: Track | null = null
  private t = 0
  private speed = 0
  private sign = 1
  atExit = false

  constructor(private readonly network: WireNetwork) {}

  get id() { return this.track?.id ?? null }
  get velocity() { return Math.abs(this.speed) }

  /** Signed bend, positive to the rider's right. Read the chosen exit, never
   * pre-commit it. The input can still change on the last simulation tick. */
  lookAhead(move: Vector3) {
    const line=this.track
    if (!line || !this.speed) return 0
    const end=this.speed>0 ? 1 : 0
    const remaining=Math.abs(this.t-end)*line.lengthXZ
    const reach=Math.min(END_ASSIST,.22*this.velocity)
    if (remaining>=reach || !line.ends[end].length) return 0
    const strength=move.length()
    if (!strength) return 0
    const along=line.along.dot(move)*this.sign
    const next=chooseExit(line,end,move,along<-.28*strength
      ? Math.max(.45*strength,-along+.03*strength) : .28*strength)
    if (!next) return 0
    const direction=endAt(next,end ? line.b : line.a) ? -1 : 1
    const bend=(line.along.x*next.along.z-line.along.z*next.along.x)*direction*this.sign
    const t=1-remaining/reach
    return bend*t*t*(3-2*t)
  }

  /** A deliberate jump up a steep conductor can land before its world-space
   * apex. Keep only this span as a candidate for that earlier contact. */
  uphillDeparture(move: Vector3) {
    const line = this.track
    if (!line) return null
    const dot = move.lengthSq() ? line.along.dot(move) : this.speed
    return Math.abs(dot) > .96 * move.length() &&
      Math.sign(dot) * line.vertical(this.t) > .25 * line.lengthXZ ? line : null
  }

  /** A transverse command at a landing belongs to an outgoing wire first. */
  stepAside(move: Vector3) {
    const line = this.track!
    const end = this.t > .5 ? 1 : 0
    const strength = move.length()
    return strength > .2 && Math.abs(this.t - end) * line.lengthXZ <= .5 &&
      Math.abs(line.along.dot(move)) <= .28 * strength && !chooseExit(line, end, move, .28 * strength)
  }

  stop() {
    this.speed = 0
  }

  limitSpeed(sprint: boolean) {
    this.speed = Math.sign(this.speed) * Math.min(this.velocity, topSpeed(sprint))
  }

  reset() {
    this.track = null
    this.speed = 0
    this.atExit = false
  }

  private updatePose(track: Track) {
    sample(track, this.t, this.target)
    if (this.speed !== 0) this.sign = Math.sign(this.speed)
    this.tangent.copy(track.along).multiplyScalar(track.lengthXZ)
    this.tangent.y = track.vertical(this.t)
    this.tangent.normalize().multiplyScalar(this.sign)
  }

  /** Restore an exact standing position, even where two lines intersect. */
  mount(position:Vector3,id:number,look:Vector3) {
    for(const track of this.network.query(position.x,position.z,.02)){
      if(track.id!==id)continue
      const t=track.project(position)
      if(sample(track,t,this.scratch).distanceToSquared(position)>.0001)continue
      this.track=track
      this.t=t
      this.speed=0
      this.sign=track.along.dot(look)<0?-1:1
      this.atExit=false
      this.updatePose(track)
      return true
    }
    return false
  }

  catch(p: Vector3, velocity: Vector3, move: Vector3, grounded: boolean, ramp: Track | null = null) {
    let best = Infinity
    const reach = grounded ? 0.62 : 0.58
    for (const line of this.network.query(p.x, p.z, reach)) {
      let t = line.project(p)
      const dot = line.along.dot(move)
      // Running off a roof must aim onto a cable. Passing below a line, or
      // running back onto the roof, should never pull the player backwards.
      if (grounded && (Math.abs(dot) < 0.08 || (dot > 0 ? t : 1 - t) * line.lengthXZ > 0.5)) continue
      const q = sample(line, t, this.scratch)
      // Near the base of a steep ramp, the player's closest foothold lies
      // slightly behind the vertical projection. Respect a clear uphill
      // command without pulling sideways jumps onto passing lines.
      const rise = line.vertical(t)
      const steep = Math.abs(rise) > .25 * line.lengthXZ
      const aligned = !grounded && Math.abs(dot) > .96 * move.length() &&
        (steep || Math.min(t, 1 - t) * line.lengthXZ < END_ASSIST)
      if (ramp) {
        const speed = line.along.dot(velocity)
        const following = move.lengthSq() ? aligned && dot * rise > 0 :
          Math.abs(speed) > .96 * Math.hypot(velocity.x, velocity.z)
        if (!following || velocity.y >= speed * rise / line.lengthXZ) continue
        // Some long ramps are split at a straight splice. A branching line,
        // a different level or a jump across the network gets no early catch.
        if (line !== ramp && (Math.abs(ramp.along.dot(line.along)) < .9999 ||
          !(ramp.ends[0].includes(line) || ramp.ends[1].includes(line)))) continue
        if (Math.abs(p.y - q.y) > .04) continue
      }
      const uphill = aligned && Math.sign(dot) * rise > .25 * line.lengthXZ && p.y < q.y
      if (uphill) {
        t += (p.y - q.y) * rise / (line.lengthXZ ** 2 + rise ** 2)
        t = Math.max(0, Math.min(1, t))
        sample(line, t, q)
      }
      // Allow lateral thumbstick drift without grabbing the player further
      // back on the roof. Along the approach the trigger stays one foot away.
      if (grounded && (q.x - p.x) * move.x + (q.z - p.z) * move.z > 0.32 * move.length()) continue
      // Measure reach normal to an inclined cable, with a cap on foot travel.
      const above = aligned ? Math.min(.35, .24 * line.metric(t) / line.lengthXZ) : .21
      if (p.y - q.y < (uphill ? -.29 : -.19) || p.y - q.y > above) continue
      const d2 = (p.x - q.x) ** 2 + (p.z - q.z) ** 2
      if (d2 > reach * reach) continue
      const score = d2 + (p.y - q.y) ** 2 * (aligned ? .25 : 1) -
        .05 * (t === 1 ? -dot : t === 0 ? dot : Math.abs(dot))
      if (score >= best) continue
      best = score
      this.track = line
      this.t = t
      this.sign = Math.sign(dot) || (t === 1 ? -1 : 1)
      // On the steep harbour descents part of the falling velocity already
      // points along the line. Preserve that momentum instead of braking.
      const horizontal = line.along.dot(velocity)
      const grade = line.vertical(t) / line.lengthXZ
      this.speed = Math.abs(grade) > .25 && horizontal * grade < 0 ?
        (horizontal + velocity.y * grade) / Math.hypot(1, grade) : horizontal
    }
    if (!this.track) return false
    this.updatePose(this.track)
    return true
  }

  advance(move: Vector3, sprint: boolean, dt: number, boostSpeed: number) {
    let line = this.track!
    const strength = move.length()
    const along = line.along.dot(move)
    const nearEnd = this.t > 0.5 ? 1 : 0
    let intent = Math.abs(along) > 0.28 * strength ? Math.sign(along) : 0
    // A perpendicular command just before a junction carries the player to
    // the node. A deliberate reversal on the current span always wins ties.
    const turn = Math.abs(this.t - nearEnd) * line.lengthXZ < END_ASSIST && strength > 0 &&
      chooseExit(line, nearEnd, move, Math.max(0.45 * strength, Math.abs(along) + 0.03 * strength))
    if (turn) intent = nearEnd ? 1 : -1
    const goal = intent * strength * topSpeed(sprint)
    const returning = turn && goal * this.speed < 0
    const rate = (returning ? 220 : goal && goal * this.speed >= 0 ? 60 : 86) * dt
    if (boostSpeed) this.speed = boostSpeed * Math.sign(along)
    else this.speed += Math.max(-rate, Math.min(rate, goal - this.speed))
    this.atExit = false
    const distance = this.speed * dt
    const mid = this.t + distance / (2 * line.metric(this.t))
    this.t += distance / line.metric(mid)
    if (this.t > 1 || this.t < 0) {
      const end = this.t > 1 ? 1 : 0
      const overshoot = Math.abs(this.t - end) * line.metric(end)
      this.t = end
      const next = chooseExit(line, end, move, 0.28 * strength)
      if (next) {
        const start = endAt(next, end ? line.b : line.a)
        const sign = start ? -1 : 1
        this.speed = sign * Math.abs(this.speed)
        this.t = start + sign * Math.min(1, overshoot / next.metric(start))
        this.track = line = next
      } else {
        this.atExit = !!intent
        if (!this.atExit) this.speed = 0
      }
    }
    this.updatePose(line)
  }
}
