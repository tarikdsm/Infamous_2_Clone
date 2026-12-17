import { Vector3 } from 'three'
import type { CityLayout, MachineKind, MotionState, Queries } from '../contracts.ts'
import { Arena, specs, stepUnit, Unit, visible, type EnemyActions } from './arena.ts'

export const practiceGroups={
  mixed:{label:'Dupla mista',types:['hunter','wasp']},
  melee:{label:'Rastreador',types:['hunter']},
  heavy:{label:'Bastião',types:['warden']},
  flight:{label:'Duas Vespas',types:['wasp','wasp']},
  trio:{label:'Trio',types:['hunter','wasp','warden']},
} as const satisfies Record<string,{label:string,types:readonly MachineKind[]}>
export type PracticeGroup=keyof typeof practiceGroups

class Slot {
  unit: Unit | null = null
  wait = 0
  blocked = 0
  stalled = 0
  nextCheck = 0
  fraction = 1
  initialHp = 0
  constructor(readonly index: number, public kind: MachineKind) {}
}

const pos = new Vector3(), center = new Vector3(), before = new Vector3(), sample = new Vector3()
const radii = [6.5, 4.5, 8.5, 3.5, 2.6]

/** A group of independent opponents. Only the anchor follows the player.
 * Live machines always move by collision sweep, never by shifting the group. */
export class Sparring {
  readonly arena = new Arena({
    kind: 'arena', id: 'livre', name: 'Treino livre', pos: new Vector3(), radius: 0,
  }, true)
  private readonly slots:Slot[]
  private readonly floors = new Set<number>()
  private rest = 0

  constructor(private world: Queries, private map: CityLayout,private group:PracticeGroup='mixed') {
    this.slots=practiceGroups[group].types.map((kind,i)=>new Slot(i,kind))
    for (const s of map.solids) {
      if (s.kind !== 'water' && s.kind !== 'vehicle' && s.kind !== 'tree') this.floors.add(s.id)
    }
  }

  private supported(x: number, y: number, z: number) {
    const floor = this.world.groundAt(x, z, y + .05)
    return !!floor && this.floors.has(floor.solidId) && Math.abs(floor.y - y) <= .05
  }

  private footing(p: Vector3, r: number) {
    return this.supported(p.x, p.y, p.z) && this.supported(p.x - r, p.y, p.z) &&
      this.supported(p.x + r, p.y, p.z) && this.supported(p.x, p.y, p.z - r) &&
      this.supported(p.x, p.y, p.z + r)
  }

  /** Reject a neighbouring rooftop across a gap, even when both are at the same level. */
  private walkable(from: Vector3, to: Vector3, distance: number, radius: number, height: number) {
    for (let d = .55; d < distance; d += .55) {
      sample.lerpVectors(from, to, d / distance)
      if (!this.supported(sample.x, sample.y, sample.z) || !this.world.canStand(sample, radius, height)) return false
    }
    return true
  }

  private findSite(slot: Slot, kind: MachineKind, chest: Vector3, yaw: number, elevation: number) {
    const feet = this.arena.mark.pos, spec = specs[kind]
    // On a narrow roof the first unit often has to appear to one side.
    // Put the second on the opposite side of the reticle when space allows.
    const first=this.slots[0].unit?.pos
    const right=first && (first.x-feet.x)*Math.cos(yaw)+(first.z-feet.z)*Math.sin(yaw)>.25
    const bearing=yaw+(right ? -1 : 1)*slot.index*.64
    // A nearer target in front is easier to see than one behind the
    // camera at the ideal radius. Include the axes of narrow ship aisles.
    for (let pass=0;pass<2;pass++) for (const r of radii) {
      for (let i = 0; i < 20; i++) {
        const angle = i >= 16 ? (i - 16) * Math.PI / 2 :
          bearing + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 8
        const facing=Math.cos(angle-yaw)
        if ((facing>=.62) !== (pass===0)) continue
        pos.set(feet.x + Math.sin(angle) * r, feet.y + elevation, feet.z - Math.cos(angle) * r)
        if (!this.world.canStand(pos, spec.radius + .07, spec.height)) continue
        if (this.arena.units.some(u => u !== slot.unit && u.pos.distanceToSquared(pos) < 3 ** 2)) continue
        center.copy(pos).setY(pos.y + spec.center)
        if (!visible(this.world, chest, center, .08)) continue
        if (kind === 'wasp' || (this.footing(pos, spec.radius) &&
            this.walkable(feet, pos, r, spec.radius, spec.height))) return true
      }
    }
    return false
  }

  private place(slot: Slot, kind: MachineKind, chest: Vector3, yaw: number) {
    const flying = kind === 'wasp'
    if (!this.findSite(slot, kind, chest, yaw, flying ? 2 : 0) &&
        !(flying && this.findSite(slot, kind, chest, yaw, 7))) return false
    const u = new Unit(this.arena, kind, slot.index, this.slots.length)
    u.pos.copy(pos)
    u.center()
    u.facing.subVectors(this.arena.mark.pos, pos).setY(0).normalize()
    u.cooldown = 1.15 + slot.index * .65
    u.hp = Math.max(1, Math.round(u.maxHp * slot.fraction))
    slot.initialHp = u.hp
    this.remove(slot)
    slot.unit = u
    this.arena.units.push(u)
    return true
  }

  private remove(slot: Slot) {
    if (slot.unit) this.arena.units.splice(this.arena.units.indexOf(slot.unit), 1)
    slot.unit = null
    slot.blocked = 0
    slot.stalled = 0
    slot.nextCheck = 0
  }

  update(body: MotionState, chest: Vector3, yaw: number, dt: number, locked: Unit | null) {
    const feet = this.arena.mark.pos.copy(body.pos)
    this.arena.distance = 0
    // A slot already waiting for a replacement must also respect the last kill.
    const units = this.arena.units
    this.rest = units.length && units.every(u => u.hp <= 0) ? 4.4 : Math.max(0, this.rest - dt)
    const water = feet.y <= this.map.waterY + .2
    const grounded = !water && body.mode === 'ground'
    for (const slot of this.slots) {
      slot.wait = Math.max(0, slot.wait - dt)
      slot.nextCheck = Math.max(0, slot.nextCheck - dt)
      const u = slot.unit
      if (!u) {
        if (this.rest || slot.wait) continue
        if (grounded && slot.kind !== 'wasp' && this.place(slot, slot.kind, chest, yaw)) continue
        if (!this.place(slot, 'wasp', chest, yaw)) slot.wait = .4
        slot.nextCheck = 1.25
        continue
      }
      if (u.hp <= 0) {
        if (u.progress >= 1) {
          this.remove(slot)
          slot.fraction = 1
          slot.wait = 4.4 + slot.index * .5
          if (this.group==='mixed' && u.kind !== 'wasp') slot.kind = u.kind === 'hunter' ? 'warden' : 'hunter'
        }
        continue
      }

      const flying = u.kind === 'wasp'
      // Keep the original fraction across land/air changes until the next hit.
      if (u.hp !== slot.initialHp) slot.fraction = u.hp / u.maxHp
      const far = u.pos.distanceToSquared(feet) > 29 ** 2
      const wrongLevel = !flying && Math.abs(u.pos.y - feet.y) > 2.6
      if (far || wrongLevel || !visible(this.world, u.center(), chest, .05)) slot.blocked += dt
      else slot.blocked = 0
      // Allow ordinary jumps, brief cover and a missed turn without replacing an attacker.
      if ((water && !flying) || slot.blocked > (far ? .35 : 1.7) || slot.stalled > 1.5 ||
          !this.world.canStand(u.pos, u.spec.radius, u.spec.height)) {
        this.remove(slot)
        slot.wait = .4 + slot.index * .2
      } else if (grounded && flying && slot.kind !== 'wasp' && !slot.nextCheck && u !== locked && u.mode === 'idle') {
        // An aerial substitute may stand down when a landing site becomes available.
        this.place(slot, slot.kind, chest, yaw)
        slot.nextCheck = 1.25
      }
    }
  }

  step(game: EnemyActions, u: Unit, chest: Vector3, dt: number, attacks=true) {
    before.copy(u.pos)
    stepUnit(game, u, chest, dt, attacks)
    if (!u.hp || u.kind === 'wasp') return
    if (!u.pos.equals(before) && !this.footing(u.pos, u.spec.radius)) {
      u.pos.copy(before)
      u.impulse.set(0, 0, 0)
      u.speed = 0
      u.center()
    }
    const slot = this.slots[u.index]
    const stuck = u.mode === 'idle' && u.pos.distanceToSquared(chest) > u.spec.reach ** 2 &&
      u.pos.distanceToSquared(before) < 1e-5
    slot.stalled = stuck ? slot.stalled + dt : 0
  }
}
