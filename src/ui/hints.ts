import type { Game } from '../game.ts'
import type { Device } from '../input.ts'
import { icon } from './art.ts'
import { key } from './bindings.ts'

type Context = Pick<Game, 'input' | 'player' | 'world' | 'camera' | 'battle' | 'activities'
  | 'save' | 'hideHud' | 'down' | 'active' | 'realTime' | 'notice'> & {
  city: Pick<Game['city'], 'spawn'>
  traffic: Pick<Game['traffic'], 'riding' | 'colliders'>
}

function commands(d: Device) {
  const sprint = key(d,'sprint') + (d === 'keys' ? ' Segure para correr' : ' Alternar corrida')
  const jump = key(d,'jump') + ' Saltar &nbsp; ' + key(d,'drop') + ' Soltar'
  return {
    path: key(d,'forward') + ' Siga a faixa até o fio',
    race: key(d,'forward') + ' Avançar &nbsp; ' + sprint,
    recover: key(d,'reset') + ' Voltar ao arco',
    sprint, jump,
    turn: key(d,'move') + ' No cruzamento, aponte para a saída',
    climb: key(d,'move') + ' Subir &nbsp; ' + jump,
    wall: 'Avance contra uma parede ou poste para subir',
    glide: key(d,'jump') + ' Segure para planar',
    ride: key(d,'jump') + ' Pule no teto para pegar carona',
    riding: 'De carona &nbsp; ' + key(d,'jump') + ' Saltar &nbsp; ' + key(d,'dash') + ' Impulso',
    ascent: key(d,'ascent') + ' Ascensão elétrica',
    water: key(d,'sprint') + ' Acelerar na água &nbsp; ' + key(d,'jump') + ' Saltar',
    map: key(d,'map') + ' Escolha onde explorar no mapa',
    drain: key(d,'drain') + ' Segure para absorver carga',
    dive: key(d,'melee') + ' Mergulho de impacto',
    aim: key(d,'lock') + ' Fixar alvo &nbsp; ' + key(d,'shoot') + ' Disparar &nbsp; ' + key(d,'melee') + ' Golpear',
    locked: key(d,'cycle') + ' Trocar alvo &nbsp; ' + key(d,'shoot') + ' Disparar &nbsp; ' + key(d,'dash') + ' Esquivar',
  }
}
const copy = { keys: commands('keys'), ps: commands('ps'), pad: commands('pad') }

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
    path: 6, race: 3, sprint: 3.5, jump: 4, turn: 3.5, climb: 6, wall: 5, ascent: 5,
    water: 5, glide: 3, ride: 4, riding: 4, map: 5, drain: 6, dive: 2.5, aim: 6, locked: 5,
  }
  private idle = 0
  private staged = 0
  private quiet = 0
  private moved = false
  private turnWire: number | null = null
  private vehicleTime = 0

  mapOpened() { this.left.map = 0 }

  private show(id: keyof Hints['left'], dt: number, d: Device) {
    if (!this.left[id]) return ''
    this.left[id] = Math.max(0, this.left[id] - dt)
    return copy[d][id]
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
    const arena = b.encounter
    if (arena) {
      if (mode === 'slam') left.dive = 0
      if (arena.away > 1) return 'Volte à arena em ' + Math.ceil(5 - arena.away) + ' s'
      if (b.canDrain && b.energy < 40 && left.drain) return this.show('drain', dt, d)
      if (falling && left.dive) return this.show('dive', dt, d)
      if (mode === 'slam') return ''
      return this.show(b.locked ? 'locked' : 'aim', dt, d)
    }
    if (b.action==='drain' && b.canLaunch(mode)) return copy[d].ascent
    if (g.traffic.riding) {
      left.ride = 0
      if (left.riding) return this.show('riding', dt, d)
    }
    if (a.waypoint) return icon('pin') + ' ' + a.waypoint.name
    if (g.traffic.riding) return ''
    if (b.canDrain && (b.energy < 72 || b.health < 83) && left.drain) return this.show('drain', dt, d)

    if (mode === 'glide') left.glide = 0
    if (mode === 'climb' || mode === 'pole') {
      left.wall = 0
      return this.show('climb', dt, d)
    }
    if (falling) return c.held('drop') ? '' : this.show('glide', dt, d)
    if (mode === 'wire') {
      left.path = 0
      if (this.turnWire !== null && p.wireId !== this.turnWire) left.turn = 0
      if (left.turn && approachingTurn(g)) {
        this.turnWire = p.wireId
        // Skip a short repeat after the turn, but keep the instruction if
        // this junction was the first frame with the HUD enabled.
        if (left.sprint <= 2.5) left.sprint = 0
        return this.show('turn', dt, d)
      }
      if (left.sprint) return this.show('sprint', dt, d)
      if (left.jump) return this.show('jump', dt, d)
      if (left.ascent && b.canLaunch(mode)) return this.show('ascent', dt, d)
    } else if (mode === 'ground') {
      const start = g.city.spawn.distanceToSquared(p.pos) < 120 && Math.abs(p.pos.y - g.city.spawn.y) < .5
      if (start && left.path) {
        // Fade while idle, but keep the full introduction for the first steps.
        if (p.vel.lengthSq() > .25) this.moved = true
        if (!this.moved) {
          this.idle += dt
          return this.idle <= 7 ? copy[d].path : ''
        }
        return this.show('path', dt, d)
      }
      if (start) return ''
      if (p.pos.y < -1) return this.show('water',dt,d)
      if (p.pos.y < .3) {
        if (left.ride && carAhead(g)) {
          this.vehicleTime += dt
          if (this.vehicleTime >= .2) return this.show('ride', dt, d)
          return ''
        }
        if (this.vehicleTime >= 1.5) left.ride = 0
        this.vehicleTime = 0
        if (left.wall) return this.show('wall', dt, d)
      }
    } else return ''
    if (!left.map || g.notice.expires > g.realTime) return ''
    this.quiet += dt
    return this.quiet > 1 ? this.show('map', dt, d) : ''
  }
}
