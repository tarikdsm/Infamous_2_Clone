import { Vector3 } from 'three'
import type { CityLayout, HeroAction, MotionState, Queries, Solid } from '../contracts.ts'
import { HERO_HEIGHT, HERO_RADIUS } from '../motion/index.ts'
import { Arena, stepUnit, Unit, visible, type Projectile } from './arena.ts'
import { Sparring, type PracticeGroup } from './sparring.ts'
import { GridTarget, shockRange } from './grid.ts'

export interface BattleInput {
  origin: Vector3
  direction: Vector3
  aim: boolean
  shoot: boolean
  shootPressed?: boolean
  melee: boolean
  pulse: boolean
  drain: boolean
  lock: boolean
  switchTarget?: -1 | 0 | 1
  assist: boolean
  pad: boolean
}

export type BattleEvent = {
  type: 'bolt' | 'overload' | 'chain' | 'melee' | 'hit' | 'kill' | 'pulse' | 'slam' | 'enemyPulse'
    | 'damage' | 'defeat' | 'drain' | 'empty' | 'begin' | 'wave' | 'clear' | 'block' | 'missile'
  pos: Vector3
  to?: Vector3
  value?: number
  power?: number
  arena?: Arena
  unit?: Unit
}

const F = new Vector3(), A = new Vector3(), B = new Vector3()
const range = 58
const attackRange = 3.1
const contact = .42
const strikingDistance = 1.33
function stride(progress: number) {
  const x = Math.min(progress / contact, 1)
  return x * x * (3 - 2 * x)
}
const pulseCost = 35
export const launchCost = 25
export const durations: Readonly<Record<HeroAction, number>> = {
  punch: .345, kick: .49, shoot: .208, pulse: .52, land: .26, hit: .27, drain: .65,
}

/** Fixed-step arena simulation. Rendering and audio consume snapshots of the tick's events. */
export class Combat {
  readonly arenas: Arena[]
  private groups: readonly Arena[]
  private mobile: Sparring | null = null
  readonly events: BattleEvent[] = []
  readonly projectiles: Projectile[] = []
  readonly chest = new Vector3()
  readonly aimPoint = new Vector3()
  readonly aimDirection = new Vector3(0, 0, -1)
  readonly attackDir = new Vector3(0, 0, -1)
  readonly drainSource = new Vector3()
  readonly transformers: Solid[]
  readonly grid: GridTarget
  locked: Unit | null = null
  target: Unit | null = null
  action?: HeroAction
  side: 'left' | 'right' = 'right'
  clock = 0
  private life = 100
  private charge = 100
  practiceGroup:PracticeGroup='mixed'
  practiceAttacks=true
  unlimitedCharge = false
  invulnerableTraining = false
  chain = 0
  chainTime = 0
  invulnerable = 0
  flash = 0
  lastHit = 0
  cooldown = 0
  canDrain = false
  onInductor = false
  disabled = false
  private age = 0
  private combo = 0
  private comboDelay = 0
  private queuedMelee = 0
  private pulseAfterShot = false
  private triggerHeld = false
  private pressedSource: number | null = null
  private lungeTarget: Unit | null = null
  private lungeLength = 0
  private spent = 0
  private noEnergy = 0
  private healDelay = 0
  private drainEffect = 0
  private body!: MotionState

  constructor(readonly world: Queries, private map: CityLayout) {
    this.grid = new GridTarget(world,map)
    this.arenas = map.landmarks.filter(l => l.kind === 'arena').map(l => new Arena(l))
    // Standalone arena simulations can still exercise the whole district. Game
    // selects an empty list for exploration or one explicit timed challenge.
    this.groups = this.arenas
    this.transformers = map.solids.filter(s=>s.energized)
  }
  get progress() { return this.action ? Math.min(1, this.age / durations[this.action]) : 0 }
  get active() { return this.arenas.find(a => a.active) }
  get sparring() { return this.mobile?.arena ?? null }
  get encounter() { return this.sparring ?? this.active }
  get encounters() { return this.groups }
  // Gate on selection, including the frames before a formal arena activates.
  get training() { return !this.disabled && (!this.groups.length || !!this.mobile) }
  get energy() { return this.unlimitedCharge && this.training ? 100 : this.charge }
  set energy(value: number) { this.charge = this.unlimitedCharge && this.training ? 100 : value }
  get health() { return this.invulnerableTraining && this.training ? 100 : this.life }
  set health(value: number) { this.life = this.invulnerableTraining && this.training ? 100 : value }

  selectArena(id: string | null) {
    this.grid.id = null
    if (this.mobile) {
      this.mobile.arena.reset()
      this.mobile = null
    }
    for (const arena of this.arenas) {
      if (arena.active || arena.mark.id === id) arena.reset()
      if (arena.mark.id !== id) arena.distance = Infinity
    }
    this.groups = id === null ? [] : this.arenas.filter(a => a.mark.id === id)
    this.projectiles.length = 0
    this.locked = this.target = this.lungeTarget = null
    this.clearQueuedAttacks()
  }

  startSparring(body: MotionState, yaw: number) {
    if (this.disabled || this.health <= 0) return false
    if (this.mobile) return true
    this.selectArena(null)
    this.mobile = new Sparring(this.world, this.map, this.practiceGroup)
    this.groups = [this.mobile.arena]
    this.chest.copy(body.pos).setY(body.pos.y + 1.12)
    this.mobile.update(body, this.chest, yaw, 0, null)
    return true
  }

  configurePractice(body:MotionState,yaw:number,group:PracticeGroup,attacks:boolean){
    this.practiceGroup=group
    this.practiceAttacks=attacks
    if(!this.mobile)return
    // A new selection is a fresh group. Cancel the previous wind-ups, shots
    // and lock immediately, without recharging or moving the player.
    this.stopSparring()
    this.startSparring(body,yaw)
  }

  stopSparring() {
    if (this.mobile) this.selectArena(null)
  }

  canLaunch(mode: MotionState['mode']) {
    return (mode==='ground'||mode==='wire'||mode==='pole') && this.canDrain && !this.disabled &&
      this.energy>=launchCost && this.health>0 && (!this.action || this.action==='drain') && !this.active
  }
  /** Input can arrive on the first tick after travel, before the HUD has seen a source. */
  requestLaunch(body:MotionState) {
    if(this.disabled || this.groups.some(a=>!a.mobile && !a.completed && Math.abs(body.pos.y-a.mark.pos.y)<5 &&
      body.pos.distanceToSquared(a.mark.pos)<=a.mark.radius**2)) return false
    this.body=body
    this.chest.copy(body.pos).setY(body.pos.y+1.12)
    this.findSource()
    return this.canLaunch(body.mode)
  }
  /** Motion emits launch only after clearance. A blocked takeoff costs nothing. */
  launched(cost=launchCost) {
    this.action=undefined
    this.clearQueuedAttacks()
    this.pay(cost)
  }

  clearQueuedAttacks() {
    this.queuedMelee = 0
    this.pulseAfterShot = false
    this.pressedSource = null
    this.triggerHeld = false
  }
  reset(body: MotionState, resetAll = false) {
    if (this.groups !== this.arenas) this.selectArena(null)
    for (const arena of this.arenas) if (resetAll || arena.active) arena.reset()
    this.body = body
    this.health = this.energy = 100
    this.action = undefined
    this.lungeTarget = null
    this.events.length = this.projectiles.length = 0
    this.clearQueuedAttacks()
    this.flash = this.lastHit = this.cooldown = this.noEnergy = this.spent = this.healDelay = 0
    this.chain = this.chainTime = this.comboDelay = this.combo = this.drainEffect = 0
    this.invulnerable = 1.15
    this.locked = this.target = null
    this.canDrain = false
    this.onInductor = false
    this.grid.reset()
  }
  private start(action: HeroAction) {
    this.action = action
    this.age = 0
  }
  private canPay(cost: number) {
    if (this.energy >= cost) return true
    if (!this.noEnergy) {
      this.events.push({ type: 'empty', pos: this.chest.clone() })
      this.noEnergy = 1.35
    }
    return false
  }
  private pay(cost: number) {
    if (!this.canPay(cost)) return false
    this.spent = .62
    this.energy -= cost
    return true
  }
  private activate(arena: Arena) {
    if (arena.active || arena.completed) return
    arena.active = true
    arena.away = 0
    this.events.push({ type: 'begin', pos: arena.mark.pos, arena })
  }
  private hit(unit: Unit, raw: number, stagger: number, push: number, from = this.body.pos) {
    if (unit.hp <= 0) return
    this.activate(unit.arena)
    const damage = Math.min(unit.hp, raw)
    unit.hp -= damage
    unit.hit = 1
    const pos = unit.center().clone()
    this.events.push({ type: 'hit', pos, unit, value: damage })
    this.lastHit = .145
    this.chain++
    this.chainTime = 2.35
    if (unit.hp <= 0) {
      unit.start('destroyed', .6)
      this.events.push({ type: 'kill', pos, unit })
      if (this.locked === unit) this.locked = null
      if (this.target === unit) this.target = null
    } else {
      const heavy = unit.kind === 'warden'
      if (stagger && (!heavy || stagger > .4)) unit.start('stun', stagger * (heavy ? .56 : 1))
      unit.impulse.subVectors(unit.pos, from).setY(0).normalize().multiplyScalar(push * (heavy ? .45 : 1))
    }
  }
  injure(amount: number, body: MotionState, source: Vector3, contact?: Vector3) {
    if (this.disabled || this.health <= 0 || this.invulnerable > 0 || body.mode === 'dash' || body.mode === 'slam') return
    this.health = Math.max(0, this.health - amount)
    this.healDelay = 4.2
    this.chain = this.chainTime = 0
    this.invulnerable = .64
    this.flash = .44
    if (this.health <= 0) {
      this.lungeTarget = null
      this.clearQueuedAttacks()
      this.events.push({ type: 'defeat', pos: body.pos.clone() })
      this.locked = null
    } else {
      this.events.push({ type: 'damage', pos: source.clone(), to: contact?.clone(), value: amount })
      if (!this.action || this.action === 'drain') this.start('hit')
      if (amount >= 18 && body.mode === 'ground') {
        body.knockback(F.subVectors(body.pos, source).setY(0).normalize().multiplyScalar(5.5).setY(3))
      }
    }
  }
  strike(unit: Unit, origin: Vector3, heavy: boolean) {
    if (heavy) this.events.push({ type: 'enemyPulse', pos: unit.pos.clone(), unit })
    if (visible(this.world, origin, this.chest)) this.injure(unit.spec.damage, this.body, origin)
  }

  private candidate(input: BattleInput, lock: boolean) {
    const { origin, direction, pad, aim, assist } = input
    let choice: Unit | null = null
    let score = Infinity
    const cone = lock ? .88 : !assist ? 0 : aim ? (pad ? .117 : .038) : (pad ? .39 : .235)
    const obstruction = this.world.raycast(origin, direction, range)
    if (aim && !lock && this.training) this.grid.look(obstruction,this.chest,this.clock)
    this.aimPoint.copy(origin).addScaledVector(direction, obstruction?.distance ?? range)
    for (const arena of this.groups) {
      if (arena.completed || arena.distance > range + 18) continue
      for (const unit of arena.units) {
        if (unit.hp <= 0) continue
        const center = unit.center()
        A.subVectors(center, origin)
        const front = A.dot(direction)
        if (front <= .01 || front > range) continue
        const lateral = Math.sqrt(Math.max(0, A.lengthSq() - front * front))
        const margin = unit.spec.radius * (aim ? .87 : 1.09)
        if (lateral > margin + front * cone) continue
        // A deliberate shot at a conductor wins over soft aim assist.
        // Keep the direct hit if a machine actually covers the reticle.
        if (this.grid.id!==null && (lateral>margin || front-margin>obstruction!.distance)) continue
        const weight = Math.max(0, lateral - margin * .76) / front + front * .0025
        if (weight >= score || !visible(this.world, origin, center) || !visible(this.world, this.chest, center)) continue
        choice = unit
        score = weight
      }
    }
    return choice
  }

  private adjacentTarget(input: BattleInput, current: Unit, side: -1 | 1) {
    const { origin, direction } = input
    // Compare horizontal screen angles, not the units' world X or spawn order.
    // Include the flanks just beyond the viewport when zooming into an arena.
    const right = B.set(-direction.z, 0, direction.x).normalize()
    const to = A.subVectors(current.center(), origin)
    const start = Math.atan2(to.dot(right), to.dot(direction))
    let best = current
    let gap = Math.PI
    for (const unit of current.arena.units) {
      if (unit === current || unit.hp <= 0) continue
      const center = unit.center()
      if (center.distanceToSquared(this.chest) > range * range) continue
      to.subVectors(center, origin)
      const angle = Math.atan2(to.dot(right), to.dot(direction))
      const delta = side * (angle - start)
      if (delta < .001 || delta >= gap) continue
      if (!visible(this.world, origin, center) || !visible(this.world, this.chest, center)) continue
      best = unit
      gap = delta
    }
    return best
  }

  private targetAt(input: BattleInput) {
    if (this.locked && (this.locked.hp <= 0 || !this.locked.arena.units.includes(this.locked)
        || this.locked.target.distanceTo(this.chest) > range
        || !visible(this.world, this.chest, this.locked.center()))) this.locked = null
    if (input.lock) this.locked = this.locked ? null : this.candidate(input, true)
    else if (this.locked && input.switchTarget) this.locked = this.adjacentTarget(input, this.locked, input.switchTarget)
    this.target = this.locked ?? this.candidate(input, false)
    if (this.target) {
      this.grid.id = null
      this.aimPoint.copy(this.target.center())
    }
    this.aimDirection.subVectors(this.aimPoint, this.chest).normalize()
  }

  private overload(at: Vector3, id: number) {
    const top=this.grid.fire(id)
    if (!top) return
    this.events.push({type:'overload',pos:at,to:top,value:shockRange})
    if (!this.mobile) return
    for (const unit of this.mobile.arena.units) {
      if (unit.hp<=0) continue
      const center=unit.center()
      const distance=A.subVectors(center,at).length()
      if (distance>shockRange || this.world.raycast(at,A,distance,.025,id)) continue
      this.events.push({type:'chain',pos:at,to:center.clone()})
      this.hit(unit,32,.33,5.2,at)
    }
  }

  private fire() {
    if (!this.pay(9)) return
    this.start('shoot')
    this.side = 'right'
    const end = this.aimPoint.clone()
    const obstruction = this.world.raycast(this.chest, this.aimDirection, end.distanceTo(this.chest) + (this.grid.id!==null?.012:0))
    if (obstruction) end.copy(obstruction.point)
    this.events.push({ type: 'bolt', pos: this.chest.clone(), to: end })
    const target = this.target
    if (obstruction && this.grid.id===obstruction.solidId) this.overload(end,obstruction.solidId)
    if (!target || obstruction) return
    this.hit(target, 24, .085, 1.85)
    for (const other of target.arena.units) {
      if (other === target || other.hp <= 0 || other.center().distanceToSquared(end) > 4.8 ** 2) continue
      if (!visible(this.world, end, other.target)) continue
      this.events.push({ type: 'chain', pos: end, to: other.target.clone() })
      this.hit(other, 11, .045, 1)
      break
    }
  }

  /** Sweep the whole body. An assisted step cannot slide around a corner or off a roof. */
  private groundedStep(direction: Vector3, distance: number) {
    const pos = this.body.pos
    const candidate = B.copy(pos)
    if (this.world.moveBody(candidate, F.copy(direction).multiplyScalar(distance), HERO_RADIUS, HERO_HEIGHT)) return false
    const floor = this.world.groundAt(candidate.x, candidate.z, pos.y + .01)
    if (!floor || Math.abs(floor.y - pos.y) > .01 || !this.world.canStand(candidate, HERO_RADIUS, HERO_HEIGHT)) return false
    pos.copy(candidate)
    this.chest.copy(pos).setY(pos.y + 1.12)
    return true
  }

  /** Brake only the incoming component of a run, leaving sidesteps and retreats free. */
  private blockRun(dt: number) {
    const { pos, vel, mode } = this.body
    const arena = this.encounter
    if (mode !== 'ground' || !arena) return
    for (const unit of arena.units) {
      if (unit.kind === 'wasp' || unit.hp <= 0 || Math.abs(unit.pos.y - pos.y) > .4) continue
      const normal = A.subVectors(unit.pos, pos).setY(0)
      const radius = HERO_RADIUS + unit.spec.radius
      const gap = normal.length()
      if (gap >= radius || gap < .001) continue
      normal.divideScalar(gap)
      const speed = vel.dot(normal)
      if (speed <= 0 || !visible(this.world, this.chest, unit.center())) continue
      this.groundedStep(normal, -Math.min(radius - gap, speed * dt))
      vel.addScaledVector(normal, -speed)
    }
  }

  private punch(input: BattleInput) {
    this.queuedMelee = 0
    if (!this.comboDelay) this.combo = 0
    this.start(this.combo === 2 ? 'kick' : 'punch')
    this.side = this.combo === 1 ? 'left' : 'right'
    this.combo = (this.combo + 1) % 3
    this.comboDelay = .87
    this.attackDir.copy(input.direction).setY(0).normalize()
    let closest = attackRange + .65
    let best: Unit | null = null
    for (const arena of this.groups) if (arena.distance < 20) {
      for (const unit of arena.units) {
        if (unit.hp <= 0 || !visible(this.world, this.chest, unit.center())) continue
        const d = A.subVectors(unit.target, this.chest).length()
        if (d < closest && (d < 1.8 || A.normalize().dot(this.attackDir) > -.18 || unit === this.locked)) {
          closest = d
          best = unit
        }
      }
    }
    this.lungeTarget = best
    if (best) {
      this.attackDir.subVectors(best.pos, this.body.pos).setY(0)
      this.lungeLength = Math.min(1.09, Math.max(0, this.attackDir.length() - strikingDistance))
      this.attackDir.normalize()
    }
    this.events.push({ type: 'melee', pos: this.body.pos.clone() })
  }
  private lunge(prev: number, dt: number) {
    const unit = this.lungeTarget
    if (!unit) return
    const body = this.body
    const room = A.subVectors(unit.pos, body.pos).dot(this.attackDir) - strikingDistance
    if (body.mode !== 'ground' || !unit.hp || !unit.arena.units.includes(unit) || room <= 0 ||
        !this.lungeLength || !visible(this.world, this.chest, unit.center())) {
      this.lungeTarget = null
      return
    }
    // Keep the committed heading. Running into a punch must not double the ground speed.
    const travel = this.lungeLength * (stride(this.progress) - stride(prev))
    const budget = Math.max(0, 14 - body.vel.dot(this.attackDir)) * dt
    const distance = Math.min(travel, budget, room)
    if (distance > 0 && !this.groundedStep(this.attackDir, distance)) this.lungeTarget = null
  }
  private meleeContact() {
    const kick = this.action === 'kick'
    for (const arena of this.groups) if (arena.distance < 20) {
      for (const unit of arena.units) {
        if (unit.hp <= 0) continue
        const d = A.subVectors(unit.center(), this.chest).length()
        if (d > (kick ? attackRange : 2.52) || Math.abs(A.y) > 1.58) continue
        if (d > .5 && A.normalize().dot(this.attackDir) < (kick ? -.18 : .13)) continue
        if (!visible(this.world, this.chest, unit.target)) continue
        this.hit(unit, kick ? 54 : 29, kick ? .82 : .39, kick ? 22 : 3.5)
        this.energy = Math.min(100, this.energy + 12)
      }
    }
  }
  private pulse(slam: boolean) {
    // Scale with the speed gained in a fall. An eight-metre roof gives the full
    // blast, while even a very short drop still has a small contact response.
    const power = slam ? .15 + .85 * Math.sqrt(Math.min(1, this.body.slamDrop / 8)) : 1
    // Catch the opening group at 6.8 m. A wasp that retreats to its 7.4 m
    // orbit needs a follow-up shot or a step toward it before the next pulse.
    const rad = slam ? 1.25 + 7 * power : 7.2
    const damage = slam ? 90 * power : 62
    this.events.push({ type: slam ? 'slam' : 'pulse', pos: this.body.pos.clone(), value: rad, power })
    for (const arena of this.groups) if (arena.distance < 24) {
      for (const unit of arena.units) {
        if (unit.hp <= 0 || !visible(this.world, this.chest, unit.center())) continue
        const d = this.chest.distanceTo(unit.target)
        if (d <= rad) this.hit(unit, Math.round(damage * (1 - d * .054)), 1.18 * power, 26 * power)
      }
    }
  }

  private findSource() {
    this.canDrain = false
    this.onInductor = false
    // The power line below the feet always wins over a more distant substation.
    if (this.body.mode === 'wire' || this.body.mode === 'pole') {
      this.drainSource.copy(this.body.pos)
      this.canDrain = true
      return
    }
    if (this.training && this.body.mode==='ground' && this.map.inductors) {
      const feet=this.body.pos
      for (const coil of this.map.inductors) {
        if (Math.abs(feet.y-coil.y)>.08 || feet.distanceToSquared(coil)>1.6**2) continue
        this.drainSource.copy(coil)
        this.canDrain = this.onInductor = true
        return
      }
    }
    let best = 9.2 ** 2
    for (const p of this.map.poles) {
      const height = p.base.y + p.height
      const dx = this.chest.x - p.base.x, dz = this.chest.z - p.base.z
      const d = dx * dx + dz * dz + Math.max(0, p.base.y - this.chest.y, this.chest.y - height) ** 2
      if (d > best) continue
      A.copy(p.base).setY(Math.min(height, Math.max(p.base.y, this.chest.y + 1.7)))
      const ray = this.world.raycast(this.chest, B.subVectors(A, this.chest).normalize(), A.distanceTo(this.chest), 0, p.id)
      if (!ray) {
        best = d
        this.drainSource.copy(A)
        this.canDrain = true
      }
    }
    for (const s of this.transformers) {
      // Touch the closest face. Keep the contact on this side of walls and roofs.
      A.copy(this.chest).clamp(s.min,s.max)
      const d=A.distanceToSquared(this.chest)
      if (d>best || d>7.5**2) continue
      const delta=B.subVectors(A,this.chest)
      if (!this.world.raycast(this.chest,delta,Math.sqrt(d),0,s.id)) {
        best=d
        this.drainSource.copy(A)
        this.canDrain=true
      }
    }
  }
  private handleInput(input: BattleInput, dt: number) {
    const { mode } = this.body
    this.findSource()
    if (mode === 'dash' || mode === 'slam' || mode === 'mantle' || this.body.events.includes('slam')) {
      this.action = undefined
      this.lungeTarget = null
      this.clearQueuedAttacks()
      if (this.body.events.includes('slam')) { this.pulse(true); this.start('land') }
      return
    }
    // A fresh press can still fire a normal bolt at a recovering source.
    // Keep that intent through recoil only while holding on the same source.
    if (input.shoot && (input.shootPressed ?? !this.triggerHeld)) this.pressedSource = this.grid.id
    else if (!input.shoot || this.grid.id !== this.pressedSource) this.pressedSource = null
    this.triggerHeld = input.shoot
    if (this.action) {
      const prev = this.progress
      this.age += dt
      if (prev < contact && (this.action === 'punch' || this.action === 'kick')) {
        this.lunge(prev, dt)
        if (this.progress >= contact) {
          this.lungeTarget = null
          this.meleeContact()
        }
      }
      if (this.progress >= 1 || (this.action === 'drain' && (!input.drain || !this.canDrain))) this.action = undefined
    }
    if (input.melee && mode === 'ground') this.queuedMelee = .32
    // Keep one eligible tap only until this shot ends. Charge is spent on execution.
    if (this.action === 'shoot' && input.pulse && !this.cooldown && !this.queuedMelee && this.canPay(pulseCost)) {
      this.pulseAfterShot = true
    }
    if (this.action && this.action !== 'drain' && this.action !== 'hit') return
    const pulse = input.pulse || this.pulseAfterShot
    this.pulseAfterShot = false
    const shoot = input.shoot && (!this.grid.remaining || this.pressedSource !== null)
    this.pressedSource = null
    if (this.queuedMelee && mode === 'ground') this.punch(input)
    else if (pulse && !this.cooldown && this.pay(pulseCost)) {
      this.cooldown = 1.9
      this.start('pulse')
      this.pulse(false)
    } else if (shoot) this.fire()
    else if (input.drain && this.canDrain) {
      if (this.action !== 'drain') this.start('drain')
      this.energy = Math.min(100, this.energy + 54 * dt)
      this.health = Math.min(100, this.health + 11 * dt)
      if (!this.drainEffect) {
        this.drainEffect = .086
        this.events.push({ type: 'drain', pos: this.drainSource.clone(), to: this.chest.clone() })
      }
    }
  }
  private updateShots(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]
      p.life -= dt
      const delta = A.copy(p.vel).multiplyScalar(dt)
      const impact = this.world.raycast(p.pos, delta, delta.length(), p.heavy ? .25 : .1)
      if (impact) {
        this.events.push({ type: 'block', pos: impact.point.clone() })
        p.life = 0
      } else {
        p.pos.add(delta)
        B.subVectors(p.pos, this.body.pos)
        B.y -= Math.max(.32, Math.min(1.43, B.y))
        if (B.lengthSq() < (p.heavy ? .77 : .55) ** 2) {
          // Reconstruct the incoming bearing even on a centre hit. Keep the
          // separate contact for sparks, and use the same bearing for recoil.
          const source = A.copy(p.vel).normalize().multiplyScalar(-4).add(p.pos)
          this.injure(p.damage, this.body, source, p.pos)
          p.life = 0
        }
      }
      if (p.life <= 0) this.projectiles.splice(i, 1)
    }
  }
  private wave(arena: Arena, dt: number) {
    if (!arena.countdown) arena.countdown = 1.5
    arena.countdown = Math.max(0, arena.countdown - dt)
    if (arena.countdown > 0) return
    if (arena.wave + 1 < arena.pattern.length) {
      arena.spawn(arena.wave + 1)
      this.events.push({ type: 'wave', pos: arena.mark.pos, arena })
    } else {
      arena.active = false
      arena.completed = true
      this.health = this.energy = 100
      this.events.push({ type: 'clear', pos: arena.mark.pos, value: arena.time, arena })
    }
  }
  step(dt: number, body: MotionState, input: BattleInput) {
    this.events.length = 0
    this.grid.id = null
    if (this.health <= 0) return
    this.body = body
    this.clock += dt
    this.chest.copy(body.pos).setY(body.pos.y + 1.12)
    this.queuedMelee = Math.max(0, this.queuedMelee - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.comboDelay = Math.max(0, this.comboDelay - dt)
    this.chainTime = Math.max(0, this.chainTime - dt)
    if (!this.chainTime) this.chain = 0
    this.spent = Math.max(0, this.spent - dt)
    this.healDelay = Math.max(0, this.healDelay - dt)
    this.noEnergy = Math.max(0, this.noEnergy - dt)
    this.drainEffect = Math.max(0, this.drainEffect - dt)
    this.flash = Math.max(0, this.flash - dt)
    this.lastHit = Math.max(0, this.lastHit - dt)
    this.invulnerable = Math.max(0, this.invulnerable - dt)
    if (!this.healDelay) this.health = Math.min(100, this.health + dt * 8)
    // During pulse recovery only hits, draining and riding cables restore charge.
    if (body.mode === 'wire') this.energy = Math.min(100, this.energy + dt * 36)
    else if (!this.spent && !this.cooldown) this.energy = Math.min(100, this.energy + dt * 12)
    for (const arena of this.groups) arena.distance = arena.mark.pos.distanceTo(body.pos)
    if (this.disabled) {
      this.stopSparring()
      this.clearQueuedAttacks()
      this.lungeTarget = null
      this.target = this.locked = null
      this.action = undefined
      return
    }
    this.mobile?.update(body, this.chest, Math.atan2(input.direction.x, -input.direction.z), dt, this.locked)
    this.blockRun(dt)
    this.targetAt(input)
    this.handleInput(input, dt)
    for (const arena of this.groups) {
      if (arena.completed) continue
      if (!arena.active && arena.distance <= arena.mark.radius && Math.abs(body.pos.y - arena.mark.pos.y) < 5) this.activate(arena)
      if (!arena.active) continue
      if (!arena.mobile) {
        arena.time += dt
        arena.away = arena.distance > 35 ? arena.away + dt : 0
        if (arena.away > 5) {
          if (this.groups !== this.arenas) this.selectArena(null)
          else {
            if (this.locked?.arena === arena) this.locked = null
            if (this.target?.arena === arena) this.target = null
            arena.reset()
          }
          continue
        }
      }
      let live = 0
      for (const unit of arena.units) {
        const prev = this.projectiles.length
        if (this.mobile) this.mobile.step(this, unit, this.chest, dt, this.practiceAttacks)
        else stepUnit(this, unit, this.chest, dt)
        if (this.projectiles.length > prev) this.events.push({ type: 'missile', pos: unit.center().clone(), unit })
        if (unit.hp > 0) live++
      }
      if (!live && !arena.mobile) {
        this.wave(arena, dt)
        if (arena.completed && this.groups !== this.arenas) this.selectArena(null)
      }
    }
    this.updateShots(dt)
  }
}
