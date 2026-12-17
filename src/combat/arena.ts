import { Vector3 } from 'three'
import type { Landmark, MachineAction, MachineKind, Queries } from '../contracts.ts'

export const specs = {
  hunter: { name: 'Rastreador', hp: 66, center: .85, radius: .62, height: 1.34, speed: 5.6, reach: 3.9, windup: .62, attack: .29, damage: 13 },
  wasp: { name: 'Vespa', hp: 45, center: .42, radius: .65, height: .86, speed: 4, reach: 20, windup: .86, attack: .2, damage: 10 },
  warden: { name: 'Bastião', hp: 190, center: 1.46, radius: .81, height: 2.45, speed: 3.5, reach: 14, windup: 1.24, attack: .48, damage: 21 },
} as const

const waves: Record<string, MachineKind[][]> = {
  mercado: [['hunter', 'hunter', 'wasp'], ['hunter', 'wasp', 'hunter']],
  docas: [['hunter', 'wasp', 'wasp'], ['warden', 'hunter', 'wasp']],
  usina: [['hunter', 'wasp', 'hunter', 'wasp'], ['warden', 'hunter', 'hunter'], ['warden', 'wasp', 'warden']],
}
const scratch = new Vector3()
export function visible(world: Queries, a: Vector3, b: Vector3, radius = 0) {
  scratch.subVectors(b, a)
  const d = scratch.length()
  return d < .001 || !world.raycast(a, scratch.multiplyScalar(1 / d), d - .01, radius)
}

export class Unit {
  readonly pos = new Vector3()
  readonly target = new Vector3()
  readonly facing = new Vector3()
  readonly impulse = new Vector3()
  readonly spec: (typeof specs)[MachineKind]
  readonly maxHp: number
  hp: number
  mode: MachineAction = 'idle'
  duration = .1
  age = 0
  hit = 0
  cooldown: number
  speed = 0
  phase: number
  constructor(readonly arena: Arena, readonly kind: MachineKind, readonly index: number, count: number) {
    this.spec = specs[kind]
    this.hp = this.maxHp = this.spec.hp
    this.cooldown = .78 + .49 * index
    this.phase = index * 2.38
    const angle = (index / count) * Math.PI * 2 + .52
    this.pos.set(Math.sin(angle) * 6.8, kind === 'wasp' ? 2 : 0, Math.cos(angle) * 6.8).add(arena.mark.pos)
    this.facing.subVectors(arena.mark.pos, this.pos).setY(0).normalize()
    this.center()
  }
  get progress() { return Math.min(this.age / this.duration, 1) }
  center() { return this.target.copy(this.pos).setY(this.pos.y + this.spec.center) }
  start(mode: MachineAction, duration: number) {
    this.mode = mode
    this.age = 0
    this.duration = duration
  }
}

export class Arena {
  readonly pattern: MachineKind[][]
  units: Unit[] = []
  active = false
  completed = false
  wave = 0
  countdown = 0
  away = 0
  time = 0
  distance = Infinity
  constructor(readonly mark: Landmark, readonly mobile = false) {
    this.pattern = mobile ? [] : waves[mark.id] ?? waves.mercado
    if (mobile) this.active = true
    else this.reset()
  }
  reset() {
    this.completed = this.active = false
    this.away = this.time = this.countdown = 0
    if (this.mobile) this.units.length = 0
    else this.spawn(0)
  }
  spawn(n: number) {
    this.wave = n
    const pattern = this.pattern[n]
    this.units = pattern.map((kind, i) => new Unit(this, kind, i, pattern.length))
  }
}

export interface Projectile {
  pos: Vector3
  vel: Vector3
  life: number
  damage: number
  heavy: boolean
}

export interface EnemyActions {
  world: Queries
  clock: number
  projectiles: Projectile[]
  strike: (unit: Unit, origin: Vector3, heavy: boolean) => void
}
const dir = new Vector3(), step = new Vector3(), temp = new Vector3()

/** A committed wind-up never tracks a last-moment dodge. */
export function stepUnit(game: EnemyActions, unit: Unit, target: Vector3, dt: number, attacks=true) {
  const { pos, spec, kind, arena, facing } = unit
  const flying = kind === 'wasp'
  unit.age += dt
  unit.hit = Math.max(0, unit.hit - 6 * dt)
  unit.speed = 0
  if (unit.hp <= 0) {
    if (flying && pos.y > arena.mark.pos.y) {
      game.world.moveBody(pos, step.set(0, -28 * unit.age * dt, 0), spec.radius, spec.height)
    }
    return
  }
  unit.cooldown = Math.max(0, unit.cooldown - dt)
  const from = unit.center()
  dir.subVectors(target, from)
  const distance = dir.length()
  const dy = dir.y
  const horizontal = Math.max(.001, dir.setY(0).length())
  dir.multiplyScalar(1 / horizontal)
  if (unit.mode === 'stun' && unit.progress >= 1) unit.start('idle', 1)
  if (unit.mode === 'idle') {
    if (horizontal > .05) facing.lerp(dir, 1 - Math.exp(-dt * 10)).normalize()
    const ready = attacks && unit.cooldown <= 0 && distance <= spec.reach && (kind !== 'hunter' || Math.abs(dy) < 1.5)
    if (ready && visible(game.world, from, target, .07)) {
      if (horizontal > .05) facing.copy(dir)
      unit.start('windup', spec.windup)
    } else {
      // Get into range, leaving room for other attackers to telegraph their strikes.
      const range = flying ? 7.4 : kind === 'warden' ? 4.5 : 1.6
      const speed = Math.min(1, Math.max(flying ? -.65 : 0, (horizontal - range) * .85)) * spec.speed
      step.copy(dir).multiplyScalar(speed)
      if (flying) {
        const orbit = Math.cos(game.clock * .95 + unit.phase) * 2.9
        step.x -= dir.z * orbit
        step.z += dir.x * orbit
      }
      for (const other of arena.units) {
        if (other === unit || other.hp <= 0 || Math.abs(other.pos.y - pos.y) > 1.45) continue
        temp.subVectors(pos, other.pos).setY(0)
        const gap = temp.length()
        if (gap < 2 && gap > .001) step.addScaledVector(temp, (2 - gap) * 3 / gap)
      }
      unit.speed = step.length()
      game.world.moveBody(pos, step.multiplyScalar(dt), spec.radius, spec.height)
    }
  } else if (unit.mode === 'windup' && unit.progress >= 1) {
    unit.start('attack', spec.attack)
    unit.cooldown = kind === 'hunter' ? 1.46 : flying ? 1.78 : 2.25
    if (kind !== 'hunter') {
      const heavy = kind === 'warden'
      if (heavy && distance < 4.5) game.strike(unit, from, true)
      else {
        const speed = heavy ? 14 : 17
        const p = from.clone().addScaledVector(facing, heavy ? 1.16 : .68)
        if (heavy) p.add(temp.set(facing.z,0,-facing.x).multiplyScalar(.68))
        p.y -= heavy ? .13 : .14
        // Test the gun barrel as well as the trajectory. It cannot fire through a corner.
        if (visible(game.world,from,p,.09)) {
          const vel = temp.subVectors(target,p).normalize().multiplyScalar(speed)
          game.projectiles.push({ pos:p, vel:vel.clone(), life:2.1, damage:spec.damage, heavy })
        }
      }
    }
  } else if (unit.mode === 'attack') {
    if (kind === 'hunter' && unit.progress < .8) {
      const drive = unit.progress < .5 ? 15 : 6
      if (horizontal > 1.03 && facing.dot(dir) > .2) {
        game.world.moveBody(pos, step.copy(facing).multiplyScalar(dt * drive), spec.radius, spec.height)
        unit.speed = drive
      }
      if (distance < 2.08 && facing.dot(dir) > .18) game.strike(unit, from, false)
    }
    if (unit.progress >= 1) unit.start('idle', 1)
  }
  if (unit.impulse.lengthSq() > .0001) {
    game.world.moveBody(pos, step.copy(unit.impulse).multiplyScalar(dt), spec.radius, spec.height)
    unit.impulse.multiplyScalar(Math.exp(-6.5 * dt))
  }
  if (flying) {
    const hover = arena.mark.pos.y + 2 + .32 * Math.sin(game.clock * 2.8 + unit.phase)
    const height = unit.mode === 'stun' ? arena.mark.pos.y + .35 : hover
    const dy = Math.max(-.12, Math.min(.12, (height - pos.y) * dt * 6))
    game.world.moveBody(pos, step.set(0, dy, 0), spec.radius, spec.height)
  }
  // Machines patrol their training square and cannot pursue across the seawall.
  if (!arena.mobile) {
    const leash = temp.subVectors(pos, arena.mark.pos).setY(0)
    const d = leash.length()
    if (d > 12) game.world.moveBody(pos, leash.multiplyScalar((12 - d) / d), spec.radius, spec.height)
  }
  unit.center()
}
