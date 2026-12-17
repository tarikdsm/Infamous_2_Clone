import type { Game } from '../game.ts'
import { passage } from '../ferry/chart.ts'
import { runway } from '../motion/wallrun.ts'
import { launchCost } from '../combat/index.ts'
import type { Arena } from '../combat/arena.ts'
import type { Device } from '../input.ts'
import { icon } from './art.ts'
import { key } from './bindings.ts'

type Context = Pick<Game, 'input' | 'player' | 'world' | 'camera' | 'battle' | 'activities'
  | 'save' | 'hideHud' | 'down' | 'active' | 'realTime' | 'notice' | 'skimming'> & {
  ferry?: Pick<Game['ferry'], 'riding' | 'stop' | 'direction' | 'seconds'>
  city: Pick<Game['city'], 'spawn'>
  traffic: Pick<Game['traffic'], 'riding' | 'colliders'>
}

function commands(d: Device) {
  const sprint = key(d,'sprint') + (d === 'keys' ? ' Segure para correr' : ' Alternar corrida')
  const jump = key(d,'jump') + ' Saltar &nbsp; ' + key(d,'drop') + ' Soltar'
  const ranged = key(d,'lock') + ' Fixar alvo &nbsp; ' + key(d,'shoot') + ' Disparar'
  const cycle = key(d,'cycle') + ' Trocar alvo &nbsp; ' + key(d,'shoot') + ' Disparar'
  return {
    path: key(d,'forward') + ' Siga a faixa até o fio',
    race: key(d,'forward') + ' Avançar &nbsp; ' + sprint,
    recover: key(d,'reset') + ' Voltar ao arco',
    sprint, jump,
    turn: key(d,'move') + ' No cruzamento, aponte para a saída',
    climb: key(d,'move') + ' Subir &nbsp; ' + jump,
    lower: key(d,'careful') + ' Descer segurando &nbsp; ' + key(d,'drop') + ' Soltar',
    ledge: 'Solte a direção e segure ' + key(d,'careful') + ' para continuar descendo',
    wall: 'Avance contra uma parede ou poste para subir',
    wallRun: 'Aponte para o lado e use ' + key(d,'dash') + ' para correr pela parede',
    wallKick: key(d,'jump') + ' Saltar da parede &nbsp; ' + key(d,'drop') + ' Soltar',
    glide: key(d,'jump') + ' Segure para planar',
    ride: 'Para pegar carona, encoste na lateral e segure ' + key(d,'jump'),
    riding: 'De carona &nbsp; ' + key(d,'jump') + ' Saltar &nbsp; ' + key(d,'dash') + ' Impulso',
    ascent: key(d,'ascent') + ' Ascensão elétrica',
    water: key(d,'sprint') + ' Acelerar na água &nbsp; ' + key(d,'jump') + ' Saltar',
    map: key(d,'map') + ' Escolha onde explorar no mapa',
    drain: key(d,'drain') + ' Segure para absorver carga',
    dive: key(d,'melee') + ' Mergulho de impacto',
    ranged, cycle,
    aim: ranged + ' &nbsp; ' + key(d,'melee') + ' Golpear',
    locked: cycle + ' &nbsp; ' + key(d,'dash') + ' Esquivar',
  }
}
const copy = { keys: commands('keys'), ps: commands('ps'), pad: commands('pad') }

function fightCommands(g: Context, arena: Arena) {
  const labels = copy[g.input.device]
  const onFoot = g.player.mode === 'ground' && !g.skimming && !g.traffic.riding
  if (g.battle.locked) return onFoot ? labels.locked : labels.cycle
  // Away from the ground the melee button starts a dive, even on a wire.
  return onFoot && arena.units.some(u => u.hp > 0 && u.kind !== 'wasp')
    ? labels.aim : labels.ranged
}

// Use the same split spans and exits as locomotion. The short feeder off the
// starting roof takes a fraction of a second, too little time to read a turn.
function approachingTurn({ player, world }: Context) {
  const { pos, support, wireId } = player
  for (const line of world.wires.query(pos.x, pos.z, .1)) {
    if (line.id !== wireId || line.lengthXZ < 12) continue
    const end = line.along.dot(support) > 0 ? 1 : 0
    if (line.ends[end].length < 2) continue
    const distance = (end ? line.b : line.a).distanceToSquared(pos)
    if (distance < 24 ** 2) return true
  }
  return false
}

function carAhead({ player, traffic, camera }: Context) {
  const { pos } = player, { front } = camera
  for (const { min, max } of traffic.colliders) {
    if (max.y < 1.3) continue // Cabin, not the bumper or hood.
    const x = (min.x + max.x) * .5 - pos.x, z = (min.z + max.z) * .5 - pos.z
    const distance = x*x + z*z
    if (distance < 8*8 && x*front.x + z*front.z > .72 * Math.sqrt(distance)) return true
  }
  return false
}

/** One line at a time. Only the line that wins this frame spends its reading time. */
export class Hints {
  private left = {
    path: 6, race: 3, sprint: 2.5, jump: 2.5, turn: 3.5, climb: 6, lower: 4, ledge: 3, wall: 5, wallRun: 5, wallKick: 3, ascent: 3.5,
    water: 5, glide: 3, ride: 4, riding: 4, map: 5, drain: 6, dive: 2.5, aim: 6, locked: 5,
  }
  private idle = 0
  private sparring = 3
  private staged = 0
  private quiet = 0
  private moved = false
  private turnWire: number | null = null
  private vehicleTime = 0

  mapOpened() { this.left.map = 0 }

  private show(id: keyof Hints['left'], dt: number, d: Device, label = copy[d][id]) {
    if (!this.left[id]) return ''
    this.left[id] = Math.max(0, this.left[id] - dt)
    return label
  }

  frame(g: Context, dt: number): string {
    if (!g.active || g.hideHud || !g.save.settings.hints || g.down) return ''
    const { activities: a, battle: b, player: p, input: c } = g
    const d = c.device, mode = p.mode, left = this.left
    if (a.running) {
      if (a.next && a.next.pos.distanceToSquared(p.pos) > 56 ** 2) return copy[d].recover
      if (a.current || !left.race) return ''
      if (!a.started) {
        this.staged += dt
        return this.staged <= 6 ? copy[d].race : ''
      }
      return this.show('race', dt, d)
    }

    const falling = (mode === 'air' || mode === 'glide') && p.vel.y < 0
    const arena = b.active
    if (arena) {
      if (mode === 'slam') left.dive = 0
      if (arena.away > 1) return 'Volte à arena em ' + Math.ceil(5 - arena.away) + ' s'
      if (mode === 'slam' || mode === 'mantle' || mode === 'dash') return ''
      if (b.canDrain && b.energy < 40 && left.drain) return this.show('drain', dt, d)
      if (falling && left.dive && arena.units.some(u => u.hp > 0 && u.kind !== 'wasp')) return this.show('dive', dt, d)
      return this.show(b.locked ? 'locked' : 'aim', dt, d, fightCommands(g, arena))
    }
    // The marker and distance remain visible while a short contextual instruction is shown.
    const hint = this.explore(g, dt, falling)
    return !hint && a.waypoint ? icon('pin') + ' ' + a.waypoint.name : hint
  }

  private explore(g: Context, dt: number, falling: boolean) {
    const { activities: a, battle: b, player: p, input: c } = g
    const d = c.device, mode = p.mode, left = this.left
    if(p.lowering)return this.show('ledge',dt,d)
    if (mode === 'slam' || mode === 'mantle' || mode === 'dash') return ''
    if (b.onInductor && !b.locked && !c.held('aim')) {
      if (b.canLaunch(mode)) return copy[d].ascent
      if (b.energy<launchCost) return copy[d].drain
    }
    if (b.action === 'drain' && b.canLaunch(mode)) return copy[d].ascent
    if (g.traffic.riding) {
      left.ride = 0
      if (left.riding) return this.show('riding', dt, d)
    }
    if (g.skimming && left.water) return this.show('water', dt, d)
    if (mode === 'glide') left.glide = 0
    if (mode === 'climb' || mode === 'pole') {
      left.wall = 0
      if (p.wallRunning) {
        left.wallRun=0
        return this.show('wallKick',dt,d)
      }
      if (b.training && !b.locked && left.lower && (p.vel.y<-.3 || p.vel.lengthSq()<.016 && left.climb<4))
        return this.show('lower',dt,d)
      if (left.climb) return this.show('climb', dt, d)
      if (mode==='climb' && left.wallRun && b.training && p.canDash && !c.held('aim') && !b.locked &&
          p.grip && runway(p.grip,p.support,p.pos)) {
        return this.show('wallRun',dt,d)
      }
    }
    if (falling && left.glide && !c.held('drop')) return this.show('glide', dt, d)
    if (mode === 'wire') {
      left.path = 0
      if (this.turnWire !== null && p.wireId !== this.turnWire) left.turn = 0
      if (left.turn && approachingTurn(g)) {
        this.turnWire = p.wireId
        // Skip a short repeat after the turn, but keep the instruction if
        // this junction was the first frame with the HUD enabled.
        if (left.sprint <= 1.5) left.sprint = 0
        return this.show('turn', dt, d)
      }
    }
    if (b.canDrain && (b.energy < 72 || b.health < 83) && left.drain) return this.show('drain', dt, d)
    // Free training follows the player. It must not consume the arena tutorial
    // or take over navigation while the machines keep respawning.
    const mobile = b.sparring
    if (mobile && this.sparring && mobile.units.some(u => u.hp > 0)) {
      this.sparring = Math.max(0, this.sparring - dt)
      return fightCommands(g, mobile)
    }
    if (g.ferry?.riding && mode==='ground' && !b.locked && !mobile && !a.waypoint) return passage(g.ferry)
    if (g.traffic.riding || g.skimming) return ''
    if (mode === 'wire') {
      if (left.sprint) return this.show('sprint', dt, d)
      if (left.jump) return this.show('jump', dt, d)
    } else if (mode === 'ground') {
      const start = g.city.spawn.distanceToSquared(p.pos) < 120 && Math.abs(p.pos.y - g.city.spawn.y) < .5
      if (start && !a.waypoint && !mobile && left.path) {
        // Fade while idle, but keep the full introduction for the first steps.
        if (p.vel.lengthSq() > .25) this.moved = true
        if (!this.moved) {
          this.idle += dt
          return this.idle <= 7 ? copy[d].path : ''
        }
        return this.show('path', dt, d)
      }
      if (start) return ''
      if (p.pos.y < .3 && !b.locked && !c.held('aim')) {
        if (left.ride && carAhead(g)) {
          this.vehicleTime += dt
          if (this.vehicleTime >= .2) return this.show('ride', dt, d)
          return ''
        }
        if (this.vehicleTime >= 1.5) left.ride = 0
        this.vehicleTime = 0
        if (left.wall) return this.show('wall', dt, d)
      }
    } else if (mode !== 'pole') return ''
    if (left.ascent && b.canLaunch(mode)) return this.show('ascent', dt, d)
    if (a.waypoint || mobile || mode === 'pole' || !left.map || g.notice.expires > g.realTime) return ''
    this.quiet += dt
    return this.quiet > 1 ? this.show('map', dt, d) : ''
  }
}
