import { Vector3 } from 'three'
import type { CityLayout, Queries, RayHit, SolidKind } from '../contracts.ts'
import type { ParkedProfile } from '../city/vehicle-profile.ts'
import { Grid } from './grid.ts'
import { parkedSections, type InnerFaces } from './parked.ts'
import { WireNetwork } from './wires.ts'

const EPS = 1e-8
/** City data gives the connection height. The physical shaft ends below the insulator. */
export const POLE_GAP = 0.15

interface Bounds {
  min: Vector3
  max: Vector3
  inner?: InnerFaces
  /** Positive for posts, whose min/max share the same XZ coordinates. */
  radius: number
}

/** A vehicle section is a box in its rotating horizontal frame. The outer
 * world-space bounds remain available for the fast candidate rejection. */
interface LocalBox extends Bounds {
  x: number
  z: number
  dx: number
  dz: number
}

export interface Collider extends Bounds {
  id: number
  kind?: SolidKind
  climbable: boolean
  local?: LocalBox
  relief?: readonly import('../contracts.ts').Relief[]
  cap?: number
  /** The next, narrower tier of a static vehicle hides the floor below it. */
  coveredBy?: Collider
  parked?: ParkedProfile
}

function intoBox(frame: LocalBox, point: Vector3, out: Vector3) {
  const x = point.x - frame.x, z = point.z - frame.z
  return out.set(x * frame.dx + z * frame.dz, point.y, z * frame.dx - x * frame.dz)
}

function rotateBack(frame: LocalBox, v: Vector3) {
  return v.set(v.x * frame.dx - v.z * frame.dz, v.y, v.z * frame.dx + v.x * frame.dz)
}

export class Contacts {
  wall: Collider | null = null
  floor: Collider | null = null
  ceiling: Collider | null = null
  readonly normal = new Vector3()

  reset() {
    this.wall = this.floor = null
    this.ceiling = null
    this.normal.set(0, 0, 0)
  }
}

function containsFootprint(c: Bounds, x: number, z: number, r: number, support = false) {
  const step=c.inner
  if(step){
    // An exact seam can support the feet on the upper surface, while the
    // adjacent wall remains tangent to a climber on the lower one.
    const margin = support ? -EPS : EPS
    if(step.x0 && x<=c.min.x+margin || step.x1 && x>=c.max.x-margin ||
       step.z0 && z<=c.min.z+margin || step.z1 && z>=c.max.z-margin)return false
  }
  const radius = r + c.radius
  const dx = Math.max(c.min.x - x, x - c.max.x, 0)
  const dz = Math.max(c.min.z - z, z - c.max.z, 0)
  if (!radius) return dx === 0 && dz === 0
  return dx * dx + dz * dz < (radius - EPS) ** 2
}

/**
 * Sweep a vertical cylinder by casting its origin against an expanded prism.
 * The XZ boundary consists of straight faces and four circular corners. The
 * slab interval also bounds the circle test, including entry through the roof.
 */
function sweep(c: Bounds, p: Vector3, d: Vector3, r: number, below: number, above: number,
  limit: number, normal: Vector3, ray: boolean) {
  const radius = c.radius + r
  let x0 = c.min.x - radius - p.x, x1 = c.max.x + radius - p.x
  const y0 = c.min.y - above - p.y, y1 = c.max.y + below - p.y
  let z0 = c.min.z - radius - p.z, z1 = c.max.z + radius - p.z
  // A shoulder reaching the next patch of windshield must not raise the
  // body early. Exterior edges still get the full rounded sweep.
  const step=c.inner
  if(step){
    if(step.x0)x0=c.min.x-p.x
    if(step.x1)x1=c.max.x-p.x
    if(step.z0)z0=c.min.z-p.z
    if(step.z1)z1=c.max.z-p.z
  }
  // A stationary coordinate exactly on a face is free to slide across it.
  const margin = ray ? -EPS : EPS
  if ((!d.x && (x0 >= -margin || x1 <= margin))
    || (!d.y && (y0 >= -margin || y1 <= margin))
    || (!d.z && (z0 >= -margin || z1 <= margin))) return Infinity

  const tx = d.x ? (d.x > 0 ? x0 : x1) / d.x : -Infinity
  const ty = d.y ? (d.y > 0 ? y0 : y1) / d.y : -Infinity
  const tz = d.z ? (d.z > 0 ? z0 : z1) / d.z : -Infinity
  const entry = Math.max(tx, ty, tz)
  if (entry > limit) return Infinity
  const exit = Math.min(
    d.x ? (d.x > 0 ? x1 : x0) / d.x : Infinity,
    d.y ? (d.y > 0 ? y1 : y0) / d.y : Infinity,
    d.z ? (d.z > 0 ? z1 : z0) / d.z : Infinity,
  )
  const t = Math.max(0, entry)
  if (exit <= t) return Infinity

  if (radius > 0) {
    const x = p.x + d.x * t, z = p.z + d.z * t
    const cx = Math.max(c.min.x, Math.min(x, c.max.x))
    const cz = Math.max(c.min.z, Math.min(z, c.max.z))
    const dx = x - cx, dz = z - cz
    const gap = dx * dx + dz * dz - radius * radius
    if (gap > EPS || (Math.abs(gap) <= EPS && (ty !== entry || entry < -EPS))) {
      const a = d.x * d.x + d.z * d.z
      const b = dx * d.x + dz * d.z
      const disc = b * b - a * gap
      // Round-off at a tangent can produce the same zero-time hit on every
      // slide iteration. A displacement parallel to the corner must be free.
      if (b >= -EPS * Math.sqrt(a) || disc <= 0) return Infinity
      const dt = Math.max(0, gap / (Math.sqrt(disc) - b))
      if (t + dt > limit || t + dt >= exit) return Infinity
      normal.set(dx + d.x * dt, 0, dz + d.z * dt).normalize()
      return t + dt
    }
  }

  if (entry < -EPS) {
    // A ray starting inside a solid must report occlusion at its origin.
    if (!ray) return Infinity
    normal.copy(d).normalize().negate()
  } else if (ty === entry) normal.set(0, -Math.sign(d.y), 0)
  else if (tx === entry) normal.set(-Math.sign(d.x), 0, 0)
  else normal.set(0, 0, -Math.sign(d.z))
  return t
}

/** Shortest translation out of a single overlapping collider. */
function separate(c: Bounds, p: Vector3, r: number, height: number) {
  if (p.y >= c.max.y - EPS || p.y + height <= c.min.y + EPS || !containsFootprint(c, p.x, p.z, r)) {
    return false
  }
  const radius = r + c.radius
  const dx = p.x - Math.max(c.min.x, Math.min(p.x, c.max.x))
  const dz = p.z - Math.max(c.min.z, Math.min(p.z, c.max.z))
  const distance = Math.hypot(dx, dz)
  const left = p.x - c.min.x + (c.inner?.x0 ? 0 : radius)
  const right = c.max.x - p.x + (c.inner?.x1 ? 0 : radius)
  const front = p.z - c.min.z + (c.inner?.z0 ? 0 : radius)
  const back = c.max.z - p.z + (c.inner?.z1 ? 0 : radius)
  const side = distance ? radius - distance : Math.min(left, right, front, back)
  const up = c.max.y - p.y, down = p.y + height - c.min.y
  if (Math.min(up, down) < side) p.y += up < down ? up : -down
  else if (distance) {
    p.x += dx * side / distance
    p.z += dz * side / distance
  } else if (side === left || side === right) p.x += side === left ? -side : side
  else p.z += side === front ? -side : side
  return true
}

export class CollisionWorld implements Queries {
  readonly wires: WireNetwork
  /** The traffic simulation owns this small list and culls it around the player. */
  dynamic: readonly Collider[] = []
  /** Floating structures move independently of the traffic's visibility list. */
  floating: readonly Collider[] = []
  private floatingBounds?: {
    list: readonly Collider[]
    minX: number
    maxX: number
    minZ: number
    maxZ: number
  }
  private readonly solids = new Grid<Collider>()
  private readonly direction = new Vector3()
  private readonly normal = new Vector3()
  private readonly candidateNormal = new Vector3()
  private readonly remainder = new Vector3()
  private readonly localPos = new Vector3()
  private readonly localDir = new Vector3()
  private time = Infinity

  constructor(readonly layout: CityLayout) {
    this.wires = new WireNetwork(layout.wires)
    for (const s of layout.solids) {
      if(s.kind==='vehicle'){
        const parts=parkedSections(s)
        if(parts){
          for(const c of parts)this.solids.add(c,c.min.x,c.min.z,c.max.x,c.max.z)
          continue
        }
      }
      this.solids.add({ ...s, radius: 0 }, s.min.x, s.min.z, s.max.x, s.max.z)
    }
    for (const { base, radius, height, id, cap=POLE_GAP } of layout.poles) {
      const max = base.clone()
      max.y += height - cap
      this.solids.add({ id, min: base, max, radius, cap, climbable: true },
        base.x - radius, base.z - radius, base.x + radius, base.z + radius)
    }
  }

  /** Optional envelope of the full route. Replacing the collider list
   * bypasses the old envelope, including during a passenger sweep. */
  boundFloating(minX: number, maxX: number, minZ: number, maxZ: number) {
    this.floatingBounds = { list: this.floating, minX, maxX, minZ, maxZ }
  }

  private nearby(x: number, z: number, r: number, dx=0, dz=0) {
    const list = this.solids.query(x, z, r, dx, dz)
    if (this.dynamic.length || this.floating.length) {
      const x0=x+Math.min(0,dx)-r, x1=x+Math.max(0,dx)+r
      const z0=z+Math.min(0,dz)-r, z1=z+Math.max(0,dz)+r
      for (const c of this.dynamic) {
        if (c.max.x>=x0 && c.min.x<=x1 && c.max.z>=z0 && c.min.z<=z1) list.push(c)
      }
      const b = this.floatingBounds
      if (this.floating.length && (!b || b.list !== this.floating ||
          (b.maxZ >= z0 && b.minZ <= z1 && b.maxX >= x0 && b.minX <= x1))) {
        for (const c of this.floating) {
          if (c.max.z>=z0 && c.min.z<=z1 && c.max.x>=x0 && c.min.x<=x1) list.push(c)
        }
      }
    }
    return list
  }

  private cast(p: Vector3, d: Vector3, limit: number, r: number, below: number, above: number,
    ray: boolean, ignoreId?: number) {
    const list = this.nearby(p.x, p.z, r, d.x && d.x * limit, d.z && d.z * limit)
    let first: Collider | null = null
    this.time = limit
    for (const c of list) {
      if (c.id === ignoreId) continue
      const box = c.local
      if (box) {
        intoBox(box, p, this.localPos)
        this.localDir.set(d.x * box.dx + d.z * box.dz, d.y, d.z * box.dx - d.x * box.dz)
      }
      const t = sweep(box ?? c, box ? this.localPos : p, box ? this.localDir : d,
        r, below, above, this.time, this.candidateNormal, ray)
      if (t === Infinity || (t === this.time && first && (c.id > first.id ||
          c.id === first.id && c.max.y<=first.max.y))) continue
      first = c
      this.time = t
      this.normal.copy(this.candidateNormal)
      if (box) rotateBack(box, this.normal)
    }
    return first
  }

  raycast(origin: Vector3, dir: Vector3, maxDistance: number, radius = 0, ignoreId?: number): RayHit | null {
    if (dir.lengthSq() === 0 || maxDistance < 0) return null
    const d = this.direction.copy(dir).normalize()
    const hit = this.cast(origin, d, maxDistance, radius, radius, radius, true, ignoreId)
    if (!hit) return null
    return {
      distance: this.time, point: origin.clone().addScaledVector(d, this.time),
      normal: this.normal.clone(), solidId: hit.id,
    }
  }

  /** Same query as groundAt, with a borrowed collider for the simulation. */
  supportAt(x: number, z: number, ceilingY: number, radius: number): Collider | null {
    let best: Collider | null = null
    for (const c of this.nearby(x, z, radius)) {
      if (c.max.y > ceilingY + EPS || (best && (c.max.y < best.max.y
        || (c.max.y === best.max.y && c.id >= best.id)))) continue
      if (this.contains(c, x, z, radius, true) &&
          !(c.coveredBy && this.contains(c.coveredBy, x, z, radius))) best = c
    }
    return best
  }

  groundAt(x: number, z: number, ceilingY: number, radius = 0) {
    const c = this.supportAt(x, z, ceilingY, radius)
    return c && { y: c.max.y, solidId: c.id }
  }

  private contains(c: Collider, x: number, z: number, radius: number, support = false) {
    const box = c.local
    if (!box) return containsFootprint(c, x, z, radius, support)
    const dx = x - box.x, dz = z - box.z
    return containsFootprint(box, dx * box.dx + dz * box.dz, dz * box.dx - dx * box.dz, radius)
  }

  canStand(pos: Vector3, radius: number, height: number) {
    for (const c of this.nearby(pos.x, pos.z, radius)) {
      if (pos.y < c.max.y - EPS && pos.y + height > c.min.y + EPS
        && this.contains(c, pos.x, pos.z, radius)) return false
    }
    return true
  }

  /** Follow a horizontal grip probe only to its first contact. Sliding the
   * unused distance around a corner would artificially accelerate the player. */
  grip(pos: Vector3, delta: Vector3, radius: number, height: number, normal: Vector3) {
    const hit = this.cast(pos, delta, 1, radius, 0, height, false)
    if (!hit || this.normal.y !== 0) return null
    normal.copy(this.normal)
    pos.addScaledVector(delta, this.time)
    return hit
  }

  moveBody(pos: Vector3, delta: Vector3, radius: number, height: number, contacts?: Contacts) {
    contacts?.reset()
    let blocked = false
    for (let pass = 0; pass < 4; pass++) {
      let changed = false
      for (const c of this.nearby(pos.x, pos.z, radius)) {
        const box = c.local
        const p = box ? intoBox(box, pos, this.localPos) : pos
        if (!separate(box ?? c, p, radius, height)) continue
        if (box) {
          rotateBack(box, p)
          pos.set(box.x + p.x, p.y, box.z + p.z)
        }
        changed = blocked = true
      }
      if (!changed) break
    }
    const remaining = this.remainder.copy(delta)
    for (let pass = 0; pass < 5 && remaining.lengthSq() > EPS * EPS; pass++) {
      const hit = this.cast(pos, remaining, 1, radius, 0, height, false)
      if (!hit) {
        pos.add(remaining)
        break
      }
      blocked = true
      pos.addScaledVector(remaining, this.time)
      remaining.multiplyScalar(1 - this.time)
      remaining.addScaledVector(this.normal, -remaining.dot(this.normal))
      if (contacts) {
        if (this.normal.y > 0) contacts.floor = hit
        else if (this.normal.y < 0) contacts.ceiling = hit
        else {
          contacts.wall = hit
          contacts.normal.copy(this.normal)
        }
      }
    }
    return blocked
  }
}
