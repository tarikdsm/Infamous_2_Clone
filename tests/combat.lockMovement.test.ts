import assert from 'node:assert/strict'
import test from 'node:test'
import { angleDelta, FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { lockFocus, lockMovement } from '../src/combat/lockMovement.ts'
import { worldMove } from '../src/input.ts'
import { CollisionWorld, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { Presentation } from '../src/render/pose.ts'
import { idle, near, v } from './motion.fixtures.ts'

const city = createCityLayout(), dt = 1 / 120
const market = city.landmarks.find(l => l.id === 'mercado')!
const world = new CollisionWorld(city)

function practice(flight = false) {
  const p = new MotionController(world), b = new Combat(world, city), camera = new FollowCamera(world)
  p.teleport(market.pos)
  camera.snap(p.pos, .52)
  if (flight) b.practiceGroup = 'flight'
  b.startSparring(p, camera.yaw)
  return { p, b, camera, unit: b.sparring!.units[0] }
}

// Integrate both rates. Lock and movement start on the same input sample.
function walk(hz: number, sprint: boolean, aim: boolean, shoulder: number, dodge = false) {
  const { p, b, camera, unit } = practice()
  camera.shoulder = shoulder
  camera.snap(p.pos, .52)
  const view = new Presentation(p)
  const input = { ...idle, move: v(), look: v(), sprint }
  const command: BattleInput = {
    origin: v(), direction: v(), aim, shoot: false, lock: true, melee: false, drain: false,
    pulse: false, assist: true, pad: false,
  }
  let accumulator = 0, turn = 0, minimum = Infinity, steps = 0
  for (let i = 0; i < 4 * hz; i++) {
    accumulator += 1 / hz
    while (accumulator >= dt) {
      worldMove(input.move, 0, -1, camera.yaw)
      worldMove(input.look, 0, -1, camera.yaw)
      lockMovement(input.move, p, b.locked, 0, -1)
      if (aim) input.move.multiplyScalar(.7)
      input.dashPressed = dodge && steps++ === 36
      view.beforeTick()
      p.step(input, dt)
      camera.aimRay(view.sample(accumulator / dt), 1 / hz, aim, command.origin, command.direction)
      b.step(dt, p, command)
      command.lock = false
      assert.equal(b.locked, unit)
      const gap = Math.hypot(unit.pos.x - p.pos.x, unit.pos.z - p.pos.z)
      if (!dodge || i > hz) minimum = Math.min(minimum, gap)
      accumulator -= dt
    }
    const before = camera.yaw, shown = view.sample(accumulator / dt)
    camera.frame(shown, 1 / hz, aim, lockFocus(shown, b.locked, camera), 0)
    const delta = Math.abs(angleDelta(before, camera.yaw))
    assert.ok(delta * hz < 4.57)
    turn += delta
  }
  assert.ok(minimum >= HERO_RADIUS + unit.spec.radius - .025)
  assert.ok(unit.pos.distanceTo(p.pos) < 1.7)
  assert.ok(turn < (dodge ? 4 : 1.1), 'giro acumulado de ' + (turn * 180 / Math.PI) + ' graus')
  return { p, b, camera, unit, command }
}

for (const hz of [30, 60, 120, 144]) {
  test('trava | avançar em linha reta no Mercado não gira ao redor do alvo a ' + hz + ' Hz', () => {
    for (const sprint of [false, true]) for (const aim of [false, true]) {
      walk(hz, sprint, aim, aim ? -1 : 1)
    }
  })
}

test('trava | após esquivar através do Rastreador, a câmera o reencontra e o tiro o acerta', () => {
  const { p, b, camera, unit, command } = walk(60, true, false, 1, true)
  camera.aimRay(p, dt, false, command.origin, command.direction)
  b.step(dt, p, { ...command, shoot: true })
  assert.ok(b.events.some(e => e.type === 'hit' && e.unit === unit))
})

test('trava | uma Vespa oscilando na vertical não impõe azimute nem desloca a mira real', () => {
  const { p, unit, camera } = practice(true)
  for (const shoulder of [-1, 1]) {
    camera.shoulder = shoulder
    camera.snap(p.pos, .71)
    for (let i = 0; i < 180; i++) {
      unit.pos.copy(p.pos).add(v(.17 * Math.cos(i), 2, .17 * Math.sin(i)))
      const actual = unit.center().clone()
      camera.frame(p, 1 / 60, i >= 90, lockFocus(p, unit, camera), 0)
      near(camera.yaw, .71)
      assert.deepEqual(unit.target, actual)
    }
  }
})

test('trava | inimigo cruzando o corpo de Íris parada produz uma única meia-volta gradual', () => {
  for (const hz of [30, 60, 120, 144]) for (const shoulder of [-1, 1]) {
    const { p, unit, camera } = practice()
    camera.shoulder = shoulder
    camera.snap(p.pos)
    let total = 0
    for (let i = -hz; i < 2 * hz; i++) {
      unit.pos.copy(p.pos).z += Math.max(-3, Math.min(3, i * 14 / hz))
      const yaw = camera.yaw
      camera.frame(p, 1 / hz, false, lockFocus(p, unit, camera), 0)
      const delta = Math.abs(angleDelta(yaw, camera.yaw))
      assert.ok(delta * hz < 4.57)
      total += delta
    }
    assert.ok(total > 3 && total < 4.5)
    near(unit.center().clone().project(camera.camera).x, 0, .0001)
  }
})

test('trava | preserva alavanca parcial, recuo, deslocamento lateral e travessia', () => {
  const { p, unit } = practice()
  unit.pos.copy(p.pos).x += 5
  const dir = v()
  lockMovement(dir, p, unit, 0, -.43)
  near(dir.x, .43)
  near(dir.z, 0)
  unit.pos.copy(p.pos).x += 1.25
  lockMovement(dir, p, unit, 0, 1)
  near(dir.x, -1)
  lockMovement(dir, p, unit, 1, 0)
  near(dir.z, 1)
  for (const mode of ['wire', 'pole', 'climb', 'air', 'glide', 'dash', 'slam', 'mantle'] as const) {
    const move = worldMove(v(), -.52, -.23, 2.9)
    const original = move.clone()
    lockMovement(move, { pos: p.pos, vel: p.vel, mode }, unit, -.52, -.23)
    assert.deepEqual(move, original)
  }
})
