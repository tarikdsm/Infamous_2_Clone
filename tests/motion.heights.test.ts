import assert from 'node:assert/strict'
import test from 'node:test'
import { onRamp, riser } from '../src/city/bridge-plan.ts'
import { gallery, hall, high, roof } from '../src/city/estacao-plan.ts'
import { createCityLayout } from '../src/city/layout.ts'
import type { MotionInput, Wire } from '../src/contracts.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { sample, Track } from '../src/motion/wires.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const west = v(-1), south = v(0, 0, 1)
const at = (p: MotionController) => p.mode + ' ' + p.pos.toArray().map(n => n.toFixed(3)).join(', ')
function play(start: typeof north, sprint = true, map = world) {
  const p = new MotionController(map)
  p.teleport(start)
  function step(move: typeof north, extras: Partial<MotionInput> = {}) {
    p.step({ ...idle, move, sprint, ...extras }, 1 / 120)
    assert.ok(map.canStand(p.pos, HERO_RADIUS, HERO_HEIGHT), at(p))
  }
  function until(move: typeof north, done: () => boolean, ticks = 300) {
    for (let i = 0; i < ticks; i++) {
      step(move)
      if (done()) return
    }
    assert.fail(at(p))
  }
  return { p, step, until }
}

const ramp = city.wires.find(w => w.a.equals(onRamp))!
const tower = city.wires.find(w => w.b.x === -125.5 && w.b.z === -114.5 && w.a.y > 25)!
const station = city.wires.find(w => w.a.equals(high[0]) && w.b.equals(high[1]))!

function runUp(w: Wire, sprint: boolean, distance: number) {
  const [a, b] = w.a.y < w.b.y ? [w.a, w.b] : [w.b, w.a]
  const move = b.clone().sub(a).setY(0).normalize()
  const rig = play(a, sprint)
  rig.until(move, () => rig.p.wireId === w.id && rig.p.pos.distanceTo(a) >= distance)
  return { ...rig, move }
}

test('subida de fio | salto para a frente abre espaço e volta ao condutor da ponte, rede alta e estação', () => {
  for (const w of [ramp, tower, station]) for (const sprint of [true, false]) {
    const track = new Track(w.id, w.a, w.b, w.sag)
    for (const distance of [5, 8, 13, 17]) {
      const { p, move, step } = runUp(w, sprint, distance)
      const start = p.pos.clone(), upward = p.vel.y
      step(move, { jumpPressed: true, jumpHeld: true })
      assert.deepEqual(p.events, ['jump'])
      assert.ok(p.vel.y <= Math.max(10.7, upward))
      let gap = 0, ticks = 1
      for (; ticks < 120 && p.mode === 'air'; ticks++) {
        gap = Math.max(gap, p.pos.y - sample(track, track.project(p.pos), v()).y)
        assert.ok(p.pos.y - start.y < 3.7)
        step(move)
      }
      assert.ok(gap > .2 && ticks > 23, 'folga de ' + gap + ' após ' + ticks + ' passos em ' + at(p))
      assert.equal(p.wireId, w.id, at(p))
      assert.ok(p.pos.clone().sub(start).dot(move) > 1.2)
    }
  }
})

test('subida de fio | soltar o direcional um quadro antes do salto preserva a saída da rampa', () => {
  for (const w of [ramp, tower, station]) for (const resume of [true, false]) {
    const { p, step, until, move } = runUp(w, true, 8)
    step(idle.move)
    step(idle.move)
    step(idle.move, { jumpPressed: true })
    assert.equal(p.mode, 'air')
    until(resume ? move : idle.move, () => p.wireId === w.id, 110)
  }
})

test('subida de fio | pouso antes do ápice exige continuidade da emenda, direção e altura', () => {
  const first = { id: 1, a: v(), b: v(0, 7, -7), sag: 0 }
  for (const offset of [v(), v(0, .18), v(.18)]) {
    const next = { id: 2, a: first.b.clone().add(offset), b: v(0, 24, -24).add(offset), sag: 0 }
    const { p, step, until } = play(first.a, true, new CollisionWorld(layout([], v(), [first, next])))
    until(north, () => p.pos.z <= -6)
    assert.equal(p.wireId, first.id)
    step(north, { jumpPressed: true })
    until(north, () => p.mode !== 'air' || p.vel.y <= 0)
    if (offset.lengthSq()) assert.equal(p.wireId, null)
    else {
      assert.equal(p.wireId, next.id)
      assert.ok(p.vel.y > 0)
    }
  }
})

test('subida de fio | saída lateral, soltar e salto no solo não recebem atração ascendente', () => {
  for (const release of [false, true]) {
    const { p, move, step } = runUp(ramp, true, 9)
    const side = v(-move.z, 0, move.x)
    step(release ? move : side, { jumpPressed: true })
    if (!release) near(p.vel.y, 10.7 - 26 / 120)
    for (let i = 0; i < 90; i++) {
      step(release ? move : side, { drop: release })
      assert.equal(p.wireId, null)
    }
  }
  const cable = { id: 1, a: v(0, .8, -1), b: v(0, 5, -4), sag: .1 }
  const { p, step } = play(v(), true, new CollisionWorld(layout([floor], v(), [cable])))
  step(north, { jumpPressed: true })
  for (let i = 1; i < 45; i++) {
    step(north)
    assert.equal(p.mode, 'air')
  }
})

test('juntas | transpor terraços, laterais de escada e parapeito quando um degrau toca o ombro', () => {
  for (const sprint of [true, false]) for (const [pos, dir] of [
    [v(56.5, roof, 196.5), north], [v(58, roof, 196.5), north], [v(60.5, roof, 212.5), south],
    [v(94.5, roof, 196.5), north], [v(95, roof, 212.5), south],
    [v(106.5, hall, 192.5), east], [v(114.5, hall, 192.5), west],
    [v(74.5, hall, 183.5), east], [v(-213.4, 39 * riser, -110.04), south],
  ] as const) {
    const { p, until } = play(pos, sprint)
    until(dir, () => p.mode === 'mantle', 175)
    until(dir, () => p.mode === 'ground', 60)
    assert.ok(p.pos.y > pos.y + .3, at(p))
  }
})

test('juntas | a transposição do degrau vizinho continua respeitando um teto baixo', () => {
  const left = { ...box(1, v(-3, 0, -4), v(0, 2, 0)), kind: 'bridge' as const }
  const right = { ...box(2, v(0, 0, -4), v(3, 2.195, 0)), kind: 'bridge' as const }
  const ceiling = box(3, v(-3, 3.86, -4), v(3, 4, 0))
  const { p, step } = play(v(-.16, 0, .7), true, new CollisionWorld(layout([floor, left, right, ceiling])))
  for (let i = 0; i < 200; i++) step(north)
  assert.equal(p.mode, 'climb')
  near(p.pos.z, HERO_RADIUS)
  assert.ok(p.pos.y < 2)
})

test('juntas | a ancoragem real da ponte barra a transposição direta e conserva a saída lateral', () => {
  const { p, step, until } = play(v(-213.6, 39 * riser, -113.96))
  for (let i = 0; i < 200; i++) step(north)
  assert.equal(p.mode, 'climb')
  near(p.pos.z, -114.7)
  for (let i = 0; i < 16; i++) step(east)
  until(north, () => p.mode === 'ground')
  assert.ok(p.pos.y > 8)
})

test('galeria | parar sobre a emenda conserva o fio, pedir o piso ao lado desembarca', () => {
  const wire = city.wires.find(w => w.a.x === 74.5 && w.a.z === 192 && w.b.z === 220)!
  for (const sprint of [true, false]) for (const dir of [north, south]) {
    const node = dir === north ? wire.a : wire.b
    for (const pause of [false, true]) {
      const { p, step, until } = play(sample(wire, .5, v()), sprint)
      until(dir, () => p.pos.distanceTo(node) < .5)
      if (pause) {
        for (let i = 0; i < 100; i++) step(idle.move)
        assert.equal(p.mode, 'wire')
        near(p.vel.length(), 0)
      }
      until(west, () => p.mode === 'ground', 45)
      near(p.pos.y, gallery)
      for (let i = 0; i < 23; i++) {
        step(west)
        assert.equal(p.mode, 'ground')
      }
      assert.ok(p.pos.x < node.x - .5)
    }
  }
})

test('galeria | a curva para outro fio tem prioridade e a lateral sem apoio mantém equilíbrio', () => {
  const wire = city.wires.find(w => w.a.x === 74.5 && w.a.z === 192 && w.b.z === 220)!
  const { p, step, until } = play(sample(wire, .5, v()))
  for (let i = 0; i < 80; i++) step(west)
  assert.equal(p.wireId, wire.id)
  until(south, () => p.pos.distanceTo(wire.b) < .5)
  until(east, () => p.pos.x > 76)
  assert.equal(p.mode, 'wire')
  assert.notEqual(p.wireId, wire.id)
})
