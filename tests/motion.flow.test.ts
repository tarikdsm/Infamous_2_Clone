import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MotionInput } from '../src/contracts.ts'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld, MotionController, HERO_HEIGHT, HERO_RADIUS } from '../src/motion/index.ts'
import { readSave } from '../src/save.ts'
import { east, idle, near, north, v } from './motion.fixtures.ts'

const world = new CollisionWorld(createCityLayout())
const dt = 1 / 120
const run = { move: north, sprint: true }
const south = { move: v(0, 0, 1), sprint: true }

function at(x: number, y: number, z: number) {
  const m = new MotionController(world)
  m.teleport(v(x, y, z))
  function play(ticks: number, cmd: Partial<MotionInput>) {
    const input = { ...idle, ...cmd }
    const modes = new Set<string>()
    for (let i = 0; i < ticks; i++) {
      m.step(input, dt)
      modes.add(m.mode)
      assert.ok(world.canStand(m.pos, HERO_RADIUS, HERO_HEIGHT))
      input.jumpPressed = input.dashPressed = false
    }
    return modes
  }
  return { m, play }
}

test('poste da gráfica | manter o comando da aproximação fora do centro sobe sem girar', () => {
  for (const offset of [-0.32, -0.11, 0.01, 0.22, 0.34]) {
    const { m, play } = at(-5.5 + offset, 0, 47.9)
    const modes = play(250, run)
    assert.ok(modes.has('pole'))
    assert.ok(modes.has('mantle'), `offset ${offset}, ${m.pos.toArray()}`)
    assert.equal(m.mode, 'wire')
    near(m.pos.x, -5.5)
  }
})

test('poste | analógico parcial sobe, comando lateral gira e a direção oposta solta', () => {
  const { m, play } = at(-5.27, 0, 47.9)
  play(150, { move: v(0, 0, -0.62) })
  assert.equal(m.mode, 'pole')
  const y = m.pos.y
  const before = m.support.clone()
  play(20, { move: east })
  assert.equal(m.mode, 'pole')
  near(m.pos.y, y)
  assert.ok(m.support.dot(before) < 0.8)
  play(1, south)
  assert.equal(m.mode, 'air')
})

test('esquina da gráfica | raspar a quina durante corrida não prende os pés à fachada', () => {
  const { m, play } = at(-6.23, 0, 75)
  assert.ok(!play(122, run).has('climb'))
  assert.equal(m.mode, 'ground')
  near(m.pos.y, 0)
  assert.ok(m.pos.z < 66)
})

test('banco do jardim | transpor em corrida preserva o embalo, soltar ou inverter permite parar', () => {
  const forward = { move: east, sprint: true }
  for (const exit of [forward, idle, { move: v(-1, 0, 0), sprint: true }]) {
    const { m, play } = at(-92, 0, 100)
    assert.ok(play(47, forward).has('mantle'))
    for (let i = 0; i < 50 && m.mode === 'mantle'; i++) play(1, exit)
    assert.equal(m.mode, 'ground')
    near(m.pos.y, 0.85)
    if (exit === forward) assert.ok(m.vel.x > 7, String(m.vel.x))
    else near(m.vel.x, 0)
  }
})

test('carro estacionado | parar junto à lateral antes de subir desfaz o embalo anterior', () => {
  const { m, play } = at(2.95, 0, 61.92)
  play(40, run)
  assert.ok(play(72, idle).has('climb'))
  for (let i = 0; i < 60 && m.pos.y < 1.5; i++) play(1, run)
  for (let i = 0; i < 50 && m.mode === 'mantle'; i++) play(1, run)
  assert.equal(m.mode, 'ground')
  near(m.pos.y, 1.5)
  near(m.vel.length(), 0)
})

test('salto de cabo | manter corrida para a frente conserva mais velocidade que soltar', () => {
  function distance(move: Partial<MotionInput>) {
    const { m, play } = at(-8, 10, 54)
    play(162, run)
    assert.equal(m.mode, 'wire')
    const start = m.pos.z
    play(48, { ...move, jumpPressed: true, jumpHeld: true })
    return start - m.pos.z
  }
  const neutral = distance(idle)
  assert.ok(distance(run) > neutral)
  assert.ok(distance(south) < neutral * 0.8)
  const { m, play } = at(-8, 10, 54)
  play(162, run)
  play(96, { move: east, jumpPressed: true, sprint: true })
  assert.equal(m.wireId, null)
  assert.ok(m.pos.x > -2)
})

test('salto de cabo | tocar Espaço após o poste, com W ainda pressionado, pousa no mesmo fio', () => {
  const { settings } = readSave({ getItem: () => null })
  for (const jump of [132, 145, 161, 180]) {
    const m = new MotionController(world), camera = new FollowCamera(world)
    const controls = new Controls(), move = v()
    controls.key('KeyW', true)
    controls.key('ShiftLeft', true)
    camera.snap(m.pos)
    let line = null
    for (let i = 0; i < jump + 135; i++) {
      if (i === jump) line = m.wireId
      controls.key('Space', i >= jump && i < jump + 16)
      if (i % 2 === 0) camera.input(controls, 1 / 60, settings, false)
      worldMove(move, controls.moveX, controls.moveZ, camera.yaw)
      m.step({ ...idle, move, sprint: controls.held('sprint'),
        jumpPressed: controls.press('jump'), jumpHeld: controls.held('jump') }, dt)
      if (i === jump) assert.ok(m.events.includes('jump'))
      controls.endTick()
      if (i % 2) camera.frame(m, 1 / 60, false, null, 0)
    }
    assert.ok(line !== null)
    assert.equal(m.wireId, line, `jump at ${jump}, ${m.pos.toArray()}`)
  }
})

test('impulso alinhado | segue o fio na subida e na descida, cruza nó e respeita o intervalo', () => {
  const line = world.layout.wires.find(w => w.a.x === -5.5 && w.a.z === 125.5 && w.b.z === 85.5)!
  for (const t of [0.25, 0.65, 0.92]) {
    const p = line.a.clone().lerp(line.b, t)
    const { m, play } = at(p.x, p.y - 4 * line.sag * t * (1 - t) + 0.1, p.z)
    const input = t === 0.25 ? south : run
    play(12, input)
    assert.equal(m.mode, 'wire')
    const z = m.pos.z
    const modes = play(20, { ...input, dashPressed: true })
    assert.ok(modes.has('dash'))
    assert.equal(m.mode, 'wire')
    assert.ok(!modes.has('air'))
    near(Math.abs(m.pos.z - z), 4, 0.07)
    near(m.vel.length(), 17.5)
    assert.equal(m.canDash, false)
    if (t === 0.92) assert.notEqual(m.wireId, line.id)
    play(36, input)
    assert.ok(m.canDash)
  }
})

test('impulso na rede | percorrer a flecha nos dois sentidos dos cabos com espaço para 4 m', () => {
  for (const line of world.layout.wires) {
    // Starting halfway leaves at least a metre free beyond the boost.
    if (line.a.distanceToSquared(line.b) < 100) continue
    const p = line.a.clone().lerp(line.b, 0.5)
    for (const sign of [-1, 1]) {
      const { m, play } = at(p.x, p.y - line.sag + 0.1, p.z)
      const move = line.b.clone().sub(line.a).setY(0).normalize().multiplyScalar(sign)
      play(3, { ...run, move })
      assert.equal(m.wireId, line.id)
      const states = play(21, { ...run, move, dashPressed: true })
      assert.deepEqual([...states], ['dash', 'wire'])
      assert.equal(m.wireId, line.id)
    }
  }
})

test('impulso lateral | abandona o fio sem puxar de volta', () => {
  const { m, play } = at(-8, 10, 54)
  play(162, run)
  play(1, { move: east, dashPressed: true })
  assert.equal(m.mode, 'dash')
  assert.equal(m.wireId, null)
  play(34, { move: east })
  assert.equal(m.mode, 'air')
  assert.ok(m.pos.x > -1.5)
})

test('impulso no cabo | soltar durante o impulso cancela a aceleração e evita recaptura', () => {
  const { m, play } = at(-8, 10, 54)
  play(186, run)
  play(3, { ...run, dashPressed: true })
  assert.equal(m.mode, 'dash')
  near(m.vel.length(), 25)
  play(5, { ...run, drop: true })
  assert.equal(m.wireId, null)
  assert.ok(Math.hypot(m.vel.x, m.vel.z) <= 17.5)
  assert.equal(m.canDash, false)
  play(48, run)
  assert.equal(m.mode, 'air')
  assert.ok(m.pos.y < 6)
})
