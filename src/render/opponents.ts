import { Group, MathUtils, Vector3 } from 'three'
import { createMachine } from '../machines/index.ts'
import type { Machine, MachineKind } from '../contracts.ts'
import type { Combat } from '../combat/index.ts'
import type { Unit } from '../combat/arena.ts'

const muzzle = new Vector3()
/** Persistent actors. Shells are recycled between waves and parked far from the camera. */
export class Opponents {
  readonly root = new Group()
  private owners = new Map<Unit, Machine>()
  private free: Record<MachineKind, Machine[]> = { hunter: [], wasp: [], warden: [] }
  constructor() {
    this.root.name = 'Máquinas'
    for (const kind of ['hunter','hunter','wasp','warden'] as const) this.grow(kind)
  }
  private grow(kind: MachineKind) {
    const model = createMachine(kind)
    model.root.visible = false
    this.free[kind].push(model)
    this.root.add(model.root)
  }
  private release(u: Unit, model: Machine) {
    model.root.visible = false
    this.free[u.kind].push(model)
    this.owners.delete(u)
  }
  getMuzzle(unit: Unit) {
    const model = this.owners.get(unit)
    return model ? model.muzzle.getWorldPosition(muzzle) : unit.center()
  }
  update(dt: number, combat: Combat) {
    const { disabled, clock, encounters } = combat
    for (const [unit, model] of this.owners) {
      const { arena } = unit
      if (disabled || !encounters.includes(arena) || arena.completed || arena.distance > 82 || !arena.units.includes(unit)
        || (!unit.hp && unit.progress >= 1)) this.release(unit, model)
    }
    if (disabled) return
    for (const a of encounters) {
      if (a.completed || a.distance > 78) continue
      for (const u of a.units) {
        if (u.hp <= 0 && u.progress >= 1) continue
        let model = this.owners.get(u)
        if (!model) {
          if (!this.free[u.kind].length) this.grow(u.kind)
          model = this.free[u.kind].pop()!
          this.owners.set(u,model)
          model.root.visible = true
        }
        model.root.position.copy(u.pos)
        model.root.rotation.y = Math.atan2(-u.facing.x,-u.facing.z)
        model.root.scale.setScalar(!u.hp ? 1 - MathUtils.smoothstep(u.progress,.72,1) : 1)
        model.update(dt,{ time:clock+u.phase*2.1, speed:u.speed, action:u.mode, progress:u.progress,
          health:u.hp/u.maxHp, hit:u.hit })
      }
    }
  }
  dispose() {
    for (const m of this.owners.values()) m.dispose()
    for (const pool of Object.values(this.free)) for (const m of pool) m.dispose()
    this.owners.clear()
    this.root.clear()
  }
}
