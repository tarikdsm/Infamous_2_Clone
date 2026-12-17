import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import type { MotionInput } from '../src/contracts.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { trafficState, type Vehicle } from '../src/traffic/drivers.ts'
import { sample } from '../src/traffic/roads.ts'
import { idle, near, v } from './motion.fixtures.ts'

const dt = 1 / 120

function setup() {
  const city = createCityLayout()
  const world = new CollisionWorld(city)
  const player = new MotionController(world)
  const traffic = trafficState(city, world)
  world.dynamic = traffic.colliders
  const mercado = traffic.cars.filter(c => c.track.name === 'Mercado')
  const van = mercado.find(c => c.kind === 2 && c.z > 10)!
  const events: string[] = []
  const beside = (car: Vehicle, side = -1, gap = .11, along = (car.model.cabinRear + car.model.cabinFront) / 2) => {
    const normal = v(-car.dz, 0, car.dx).normalize().multiplyScalar(side)
    const start = v(car.x + car.dx * along, 0, car.z + car.dz * along)
      .addScaledVector(normal, HERO_RADIUS + car.model.width * .442 + gap)
    player.teleport(start)
    traffic.advance(0, player, 0)
    assert.equal(player.mode, 'ground')
    assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT))
    events.length = 0
    return normal.negate()
  }
  const tick = (input: Partial<MotionInput> = {}, allowRide = true, rain = 0) => {
    player.step({ ...idle, boardingEnabled: true, ...input }, dt)
    traffic.step(dt, player, rain, allowRide)
    events.push(...player.events)
    assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT), 'overlap during '+player.mode)
  }
  const brace = (car = van, side = -1, along?: number) => {
    const move = beside(car, side, .11, along)
    for (let i = 0; i < 32; i++) tick({ move })
    assert.equal(player.mode, 'ground')
    assert.equal(traffic.riding, false)
    return move
  }
  function grab() {
    const move = brace()
    for (let i = 0; i < 15; i++) tick({ move, jumpHeld: true, jumpPressed: i === 0 })
    assert.equal(player.mode, 'mantle')
    assert.equal(traffic.riding, true)
    assert.equal(player.grip?.kind, 'vehicle')
    assert.ok(player.grip?.local)
    return move
  }
  return { world, player, traffic, mercado, van, tick, events, beside, brace, grab }
}

test('embarque | pressão intencional nas duas laterais dos quatro modelos, inclusive junto ao letreiro', () => {
  const { mercado, player, traffic, tick, events, brace } = setup()
  for (const kind of [0, 1, 2, 3]) for (const side of [-1, 1]) {
    const car = mercado.find(c => c.kind === kind)!
    const move = brace(car, side, kind === 1 ? .24 : undefined)
    for (let i = 0; i < 69; i++) tick({ move: i < 24 ? move : idle.move, jumpPressed: i === 0, jumpHeld: i < 24 })
    assert.deepEqual(events, ['jump','mantle'])
    assert.ok(traffic.riding)
    assert.equal(player.mode, 'ground')
    near(player.pos.y, car.model.roof)
    const lateral = (player.pos.z - car.z) * car.dx - (player.pos.x - car.x) * car.dz
    assert.ok(lateral * side > .23 && lateral * side < car.model.width * .442 - .1)
    assert.ok(car.sections.every(section => !section.climbable))
  }
})

test('embarque | aliviar a direção ou tocar salto novamente salva a chegada curta ao furgão', () => {
  const { player, traffic, van, tick, events, beside } = setup()
  for (const second of [false,true]) {
    const move = beside(van)
    for (let i = 0; i < 78; i++) tick({
      move: i < (second ? 29 : 17) ? move : idle.move,
      jumpPressed: i === 0 || (second && i === 16),
      jumpHeld: second ? i < 6 || i >= 16 && i < 24 : i < 38,
    })
    assert.deepEqual(events, ['jump','mantle'])
    assert.ok(traffic.riding)
    near(player.pos.y, van.model.roof)
  }
})

test('embarque | passar, correr, planar por cima, tocar salto ou tentar em prova e arena preserva o comando', () => {
  const { player, van, tick, events, beside } = setup()
  for (const action of ['walk','skim','run','sprint','glide','tap','neutral','race','arena','dash','drop','slam','launch']) {
    const move = beside(van)
    if (action === 'skim') move.set(0, 0, 1)
    if (action === 'run') player.vel.copy(move).multiplyScalar(6.5)
    const crossing = ['glide','run','skim','sprint','walk'].includes(action)
    for (let i = 0; i < 92; i++) {
      tick({
        move: (i < 17 || crossing) && !(action === 'neutral' && i === 0) ? move : idle.move,
        jumpPressed: action !== 'walk' && i === 0,
        jumpHeld: action !== 'walk' && i < (action === 'tap' ? 6 : 86),
        boardingEnabled: action !== 'race' && action !== 'arena',
        sprint: action === 'sprint',
        drop: action === 'drop' && i >= 10,
        dashPressed: action === 'dash' && i === 10,
        slamPressed: action === 'slam' && i === 10,
        launchPressed: action === 'launch' && i === 0,
      }, action !== 'race')
    }
    assert.ok(!events.includes('mantle'), action)
    if (action === 'glide') assert.ok(events.includes('glide'))
  }
})

test('embarque | a curva leva mãos e pés no mesmo referencial e a saída transfere o embalo uma vez', () => {
  const { van, player, traffic, tick, grab } = setup()
  const j = van.track.turn.findIndex(t => t > .8)
  van.d = (j + 6) * van.track.length / van.track.turn.length
  sample(van.track, van.d, van)
  const move = grab()
  const along = () => ((player.pos.x - van.x) * van.dx + (player.pos.z - van.z) * van.dz) /
    Math.hypot(van.dx, van.dz)
  const start = along(), d = van.mileage
  // Exercise the moving frame at road speed even when the driver stopped
  // defensively before contact. Do not bypass the passenger sweep.
  van.speed = 3.9
  for (let i = 0; i < 44; i++) {
    tick({}, true, .82)
    assert.ok(traffic.riding)
    if (player.mode === 'mantle') {
      near(player.support.dot(v(van.dx, 0, van.dz)), 0)
      near(player.support.dot(player.facing), -1)
    }
    near(along(), start, .002)
  }
  assert.equal(player.mode, 'ground')
  assert.ok(van.mileage - d > 1)
  const speed = traffic.rideVelocity!.clone()
  tick({ jumpPressed: true, jumpHeld: true })
  assert.equal(traffic.riding, false)
  near(player.vel.x, speed.x)
  near(player.vel.z, speed.z)
  tick({ move: move.negate() })
  assert.ok(player.vel.length() < 14)
})

test('embarque | uma nova pressão durante a subida fica na fila para sair do teto', () => {
  const { player, traffic, tick, grab, events } = setup()
  grab()
  for (let i = 0; i < 43; i++) tick({ jumpPressed: i === 19, jumpHeld: i === 19 })
  assert.deepEqual(events, ['jump','mantle','jump'])
  assert.equal(traffic.riding, false)
  assert.equal(player.mode, 'air')
  assert.ok(player.vel.y > 8)
})

test('embarque | soltar a quina, receber impacto, trocar de atividade ou viajar desfaz o vínculo', () => {
  const { player, traffic, tick, grab } = setup()
  for (const interrupt of ['drop','activity','warp','impact']) {
    grab()
    if (interrupt === 'warp') {
      player.teleport(v(1.9, 0, 10))
      traffic.advance(0, player, 0)
    } else {
      if (interrupt === 'impact') player.knockback(v(2, 1, 0))
      tick({ drop: interrupt === 'drop', boardingEnabled: interrupt !== 'activity' }, interrupt !== 'activity')
    }
    assert.equal(player.grip, null)
    assert.equal(traffic.riding, false)
    assert.equal(traffic.rideVelocity, undefined)
    assert.notEqual(player.mode, 'mantle')
  }
})

test('embarque | viga sobre a quina recusa a subida sem atravessar o teto', () => {
  const { world, player, traffic, tick, van, events, brace } = setup()
  const move = brace()
  const z = player.pos.z, y = van.model.roof + 1.5
  world.floating = [{ id: 99101, min: v(-4, y, z - .2), max: v(1, y + .25, z + .2), radius: 0, climbable: false }]
  for (let i = 0; i < 112; i++) {
    tick({ move: i < 19 ? move : idle.move, jumpPressed: i === 0, jumpHeld: i < 25 })
    assert.ok(player.pos.y + HERO_HEIGHT <= y + 1e-6)
  }
  assert.ok(!events.includes('mantle'))
  assert.equal(traffic.riding, false)
})

test('embarque | o motorista freia antes de levar uma subida para baixo da viga, depois retoma', () => {
  const { world, player, traffic, tick, van, grab } = setup()
  grab()
  const z = player.pos.z + .73, y = van.model.roof + 1.68
  world.floating = [{ id: 99102, min: v(-4, y, z), max: v(1, y + .2, z + .3), radius: 0, climbable: false }]
  van.speed = 4
  let anticipated = false
  for (let i = 0; i < 95; i++) {
    tick()
    if (player.mode === 'mantle' && van.brakes && van.speed === 0 && player.pos.y + HERO_HEIGHT < y) anticipated = true
    assert.ok(traffic.riding && player.pos.z < z - HERO_RADIUS)
  }
  assert.ok(anticipated)
  assert.equal(player.mode, 'ground')
  world.floating = []
  for (let i = 0; i < 105; i++) tick()
  assert.ok(player.pos.z > z && van.speed > 1)
})

test('embarque | para-choques e quinas do furgão continuam sem pega, mesmo segurando salto', () => {
  const { van, player, tick, traffic, events } = setup()
  const { width, length } = van.model
  for (const sign of [-1, 1]) for (const corner of [true, false]) {
    const move = v(corner ? -1 : 0, 0, -sign).normalize()
    const x = van.x + (corner ? width * .483 : 0)
    const z = van.z + sign * length * .5
    player.teleport(v(x, 0, z).addScaledVector(move, -.43))
    traffic.advance(0, player, 0)
    events.length = 0
    for (let i = 0; i < 31; i++) tick({ move })
    for (let i = 0; i < 46; i++) tick({ move, jumpPressed: i === 0, jumpHeld: true })
    assert.ok(!events.includes('mantle'))
  }
})

test('embarque | um obstáculo novo durante a subida cancela o apoio sem penetração', () => {
  const { player, world, tick, traffic, van, grab } = setup()
  grab()
  const z = player.pos.z, y = van.model.roof + 1.46
  world.floating = [{ id: 99103, min: v(-4, y, z - .3), max: v(1, y + .2, z + .4), radius: 0, climbable: false }]
  for (let i = 0; i < 64; i++) {
    tick()
    assert.ok(player.pos.y + HERO_HEIGHT <= y + 1e-6)
  }
  assert.equal(player.grip, null)
  assert.equal(traffic.riding, false)
})
