import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import { ferryParts, ferryPlan } from '../src/ferry/plan.ts'
import { FerryRide } from '../src/ferry/ride.ts'
import { canPlaceReturn } from '../src/free.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { box, east, idle, near, north, v } from './motion.fixtures.ts'

const city = createCityLayout()
const dt = 1 / 120
const south = v(0, 0, 1)
const left = v(-1)
const { east: station, west: freighter, z, deck, roof, rescue, water, halfLength, halfWidth } = ferryPlan

function simulate(seconds = 0) {
  const world = new CollisionWorld(city)
  const boat = new FerryRide(world)
  const p = new MotionController(world)
  for (let i = 0; i < seconds * 120; i++) boat.step(dt, p)
  function walk(move = idle.move, ticks = 1, jump = false) {
    const input = { ...idle, move, jumpPressed: jump }
    for (let i = 0; i < ticks; i++) {
      p.step(input, dt)
      input.jumpPressed = false
      boat.step(dt, p)
      assert.ok(world.canStand(p.pos, HERO_RADIUS, HERO_HEIGHT), 'Colisão em ' + p.pos.toArray())
    }
  }
  function waitFor(stop: 'station' | 'freighter') {
    const local = p.pos.x - boat.x
    for (let i = 0; i < 3000 && boat.stop !== stop; i++) {
      walk()
      assert.ok(boat.riding)
      near(p.pos.x - boat.x, local)
    }
    assert.equal(boat.stop, stop)
  }
  return { world, boat, p, walk, waitFor }
}

test('planta fecha o casco sem sobreposição e deixa a área de viagem livre', () => {
  near(water, city.waterY + .1)
  let area = 0
  for (const a of ferryParts) {
    assert.ok(a.min.x >= -halfLength && a.max.x <= halfLength)
    assert.ok(a.min.z >= -halfWidth && a.max.z <= halfWidth)
    assert.equal(a.min.y, water)
    area += (a.max.x - a.min.x) * (a.max.z - a.min.z)
    for (const b of ferryParts) if (b !== a) {
      assert.ok(a.min.x >= b.max.x || b.min.x >= a.max.x || a.min.z >= b.max.z || b.min.z >= a.max.z)
    }
  }
  near(area, 4 * halfLength * halfWidth)
  for (const s of city.solids) {
    if (s.max.y <= water || s.min.y >= roof + HERO_HEIGHT) continue
    const dx = Math.max(0, freighter - halfLength - s.max.x, s.min.x - station - halfLength)
    const dz = Math.max(0, z - halfWidth - s.max.z, s.min.z - z - halfWidth)
    assert.ok(Math.hypot(dx, dz) >= 1.799, 'Margem insuficiente no sólido ' + s.id)
  }
})

test('ciclo de 50 s, partidas e frenagens suaves, passageiro e render no mesmo referencial', () => {
  const { p, world, boat, walk } = simulate()
  p.teleport(v(station + 6, roof, z + 1))
  const id = world.groundAt(p.pos.x, p.pos.z, roof)!.solidId
  assert.ok(boat.owns(id))
  assert.equal(boat.owns(-10000), false)
  assert.equal(canPlaceReturn(world, p.pos, false), false)
  let maximum = 0
  for (let tick = 1; tick <= 6000; tick++) {
    const previous = boat.x, velocity = boat.speed, oldX = p.pos.x
    walk()
    assert.equal(boat.direction, tick < 3000 || tick === 6000 ? -1 : 1)
    assert.equal(boat.stop, tick % 3000 < 780 ? (boat.direction === -1 ? 'station' : 'freighter') : null)
    assert.ok(Math.abs(boat.speed - velocity) <= 1.97 * dt)
    assert.ok(boat.speed * boat.direction >= -1e-7)
    maximum = Math.max(maximum, Math.abs(boat.speed))
    assert.equal(boat.rideVelocity?.x, boat.speed)
    assert.equal(world.groundAt(p.pos.x, p.pos.z, roof)!.solidId, id)
    near(boat.renderX(0), previous)
    near(boat.renderX(.35) + 6, .65 * oldX + .35 * p.pos.x)
    near(boat.renderX(1) + 6, p.pos.x)
    near(p.pos.y, roof)
    if (tick === 3000) near(boat.x, freighter)
  }
  near(maximum, 6.86154, .00001)
  near(boat.x, station)
  near(boat.seconds, 6.5)
})

test('ida e volta real da estação ao cargueiro por saltos, escada e escalada, sem reposicionar', () => {
  const { boat, p, walk, waitFor } = simulate()
  p.teleport(v(42.7, roof, z + 1))
  walk(left, 98, true)
  assert.ok(boat.riding)
  near(p.pos.y, roof)
  walk(undefined, 1550)
  assert.ok(boat.speed < -6.8)

  // Descend the outer steps and walk forward through the narrow gangway
  // while the boat heads west faster than the player's walking speed.
  walk(south, 28)
  walk(undefined, 12)
  walk(left, 185)
  walk(undefined, 12)
  near(p.pos.y, deck)
  walk(north, 92)
  walk(undefined, 15)
  walk(east, 198)
  walk(undefined, 15)
  assert.ok(boat.riding)
  near(p.pos.x - boat.x, 8.42, .01)
  waitFor('freighter')
  walk(north, 98, true)
  assert.equal(boat.riding, false)
  assert.equal(p.mode, 'ground')
  near(p.pos.y, deck)
  assert.ok(p.pos.z < 212.05)

  walk(undefined, 15)
  walk(south, 98, true)
  assert.ok(boat.riding)
  near(p.pos.y, deck)
  walk(south, 100)
  near(p.pos.y, roof)
  waitFor('station')
  walk(east, 98, true)
  assert.equal(boat.riding, false)
  assert.equal(p.mode, 'ground')
  near(p.pos.y, roof)
  assert.ok(p.pos.x > 42)
})

test('sobe os dois lances desde o resgate em cruzeiro, desce e não perde o contato', () => {
  const { p, boat, walk } = simulate(13)
  p.teleport(v(boat.x - 9, rescue, z + 2.5))
  for (const move of [east, left]) {
    let y = p.pos.y
    for (let tick = 0; tick < 365; tick++) {
      walk(move)
      assert.equal(p.mode, 'ground')
      assert.ok(boat.riding)
      assert.ok(Math.abs(p.pos.y - y) < .24)
      y = p.pos.y
      if (move === east ? p.pos.x - boat.x >= 7 : p.pos.x - boat.x <= -9) break
    }
    near(p.pos.y, move === east ? roof : rescue)
  }
})

test('548 contatos no perímetro, incluindo os dois lados das juntas, permitem subir sem atravessar o convés', () => {
  const { boat, p, walk } = simulate()
  const gap = HERO_RADIUS + .001
  const directions = new Set<number>()
  function board(x: number, localZ: number, toward: typeof north) {
    // Start one millimetre from contact, even when the bow is receding.
    p.teleport(v(boat.x + x, water, z + localZ))
    for (let i = 0; i < 225; i++) {
      walk(toward)
      assert.ok(boat.riding, 'Perdeu o casco em ' + [x, localZ])
      if (p.mode === 'ground') break
    }
    assert.equal(p.mode, 'ground', 'Junta bloqueou a subida em ' + [x, localZ])
    if (!boat.stop) directions.add(boat.direction)
    const localX = p.pos.x - boat.x
    const shift = toward.x ? Math.abs(p.pos.z - z - localZ) : Math.abs(localX - x)
    assert.ok(shift <= HERO_RADIUS + 1e-6)
    if (x < -8 && localZ < -halfWidth) near(p.pos.y, rescue)
    if (x > halfLength && localZ < -1.5) near(p.pos.y, deck)
  }
  for (let i = -100; i <= 100; i++) {
    board(i / 10, -halfWidth - gap, south)
    board(i / 10, halfWidth + gap, north)
  }
  for (let j = -36; j <= 36; j++) {
    board(-halfLength - gap, j / 10, east)
    board(halfLength + gap, j / 10, left)
  }
  assert.equal(directions.size, 2)
})

test('um salto ou saída a pé herda só uma vez o impulso do convés', () => {
  for (const age of [13, 38]) {
    const { p, boat, walk } = simulate(age)
    p.teleport(v(boat.x - 4, deck, z))
    walk()
    const speed = boat.speed
    walk(undefined, 1, true)
    assert.equal(p.mode, 'air')
    assert.equal(boat.rideVelocity, undefined)
    near(p.vel.x, speed)
    walk()
    near(Math.abs(p.vel.x), Math.abs(speed) - 5.5 * dt)
    walk(undefined, 115)
    assert.ok(boat.riding)
    near(p.pos.y, deck)
    for (let i = 0; i < 120 && boat.riding; i++) walk(north)
    near(p.vel.x, speed)
    walk(north, 85)
    assert.equal(boat.riding, false)
    near(p.pos.y, water)
  }
})

test('a proa desloca apenas o necessário, permite sair de lado ou subir pelas duas faces', () => {
  for (const age of [13, 38]) for (const climb of [true, false]) {
    const { p, boat, walk } = simulate(age)
    const sign = boat.direction
    p.teleport(v(boat.x + sign * 13, water, z))
    walk(undefined, 90)
    assert.equal(boat.riding, false)
    near(p.pos.x - boat.x, sign * (halfLength + HERO_RADIUS))
    if (climb) {
      for (let i = 0; i < 240; i++) {
        walk(sign > 0 ? left : east)
        assert.ok(boat.riding)
        if (p.mode === 'ground') break
      }
      assert.equal(p.mode, 'ground')
      near(p.pos.y, sign > 0 ? roof : rescue)
    } else {
      walk(south, 82)
      assert.equal(boat.riding, false)
      assert.ok(p.pos.z > z + halfWidth + HERO_RADIUS)
      near(p.pos.y, water)
    }
  }
})

test('mantém a programação no retorno, dispensa carona em provas e freia antes de esmagar', () => {
  const { world, p, boat, walk } = simulate(13)
  p.teleport(v(boat.x + 6, roof, z))
  walk()
  assert.ok(boat.riding)
  const time = boat.seconds
  boat.reset()
  assert.equal(boat.rideVelocity, undefined)
  near(boat.renderX(0), boat.x)
  near(boat.seconds, time)
  boat.step(dt, p, false)
  assert.equal(boat.riding, false)
  near(boat.seconds, time)

  const x = p.pos.x
  world.dynamic = [{ ...box(-10000, v(x - 1, roof, z - 1), v(x - .33, roof + 2, z + 1)), radius: 0 }]
  walk()
  near(boat.speed, 0)
  near(p.pos.x, x)
  assert.ok(boat.riding)
  world.dynamic = []
  walk()
  assert.ok(p.pos.x < x)
})

test('a caixa da rota permite raios de fora e deixa de valer ao substituir a frota', () => {
  const { world, boat } = simulate()
  const hit = world.raycast(v(station + 6, 2, z + 22), north, 30)
  assert.ok(hit && boat.owns(hit.solidId))
  near(hit.point.z, z + halfWidth)
  world.floating = [{ ...box(-99, v(0, 108, -1), v(2, 110, 1)), radius: 0 }]
  assert.equal(world.groundAt(1, 0, 111)?.solidId, -99)
  assert.equal(world.canStand(v(1, 109, 0), HERO_RADIUS, HERO_HEIGHT), false)
  near(world.groundAt(station, z, 12)!.y, water)
})
