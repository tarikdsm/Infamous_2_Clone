import assert from 'node:assert/strict'
import test from 'node:test'
import { FollowCamera } from '../src/camera.ts'
import { planCity } from '../src/city/layout.ts'
import type { MotionEvent, MotionInput, Solid } from '../src/contracts.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld } from '../src/motion/collision.ts'
import { MotionController, HERO_HEIGHT, HERO_RADIUS } from '../src/motion/controller.ts'
import { Presentation } from '../src/render/pose.ts'
import { defaults } from '../src/save.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const { layout: city, buildings } = planCity()
const world = new CollisionWorld(city)
const dt = 1 / 120
const alley = v(-147.5, 0, -140)
type Vec = typeof north
const describe = (p: MotionController) => p.mode + ' ' + p.pos.toArray().map(x => x.toFixed(3)).join(', ')

/** Same keyboard and stick edges, presentation delay and view axes as free play. */
function game(start = alley, yaw = Math.PI / 2, hz = 60, shoulder = 1) {
  const p = new MotionController(world)
  p.teleport(start)
  const camera = new FollowCamera(world)
  camera.shoulder = shoulder
  camera.snap(start, yaw)
  const controls = new Controls()
  const view = new Presentation(p)
  const events: MotionEvent[] = []
  const input: MotionInput = { ...idle, look: v(), move: v(), wallRunEnabled: true }
  let closest = Infinity
  function frame() {
    camera.input(controls, 1 / hz, defaults, false)
    for (let k = 0; k < 120 / hz; k++) {
      view.beforeTick()
      worldMove(input.move, controls.moveX, controls.moveZ, camera.yaw)
      worldMove(input.look, 0, -1, camera.yaw)
      input.sprint = controls.held('sprint')
      input.jumpPressed = controls.press('jump')
      input.jumpHeld = controls.held('jump')
      input.dashPressed = controls.press('dash')
      input.drop = controls.held('drop')
      p.step(input, dt)
      controls.endTick()
      events.push(...p.events)
      assert.ok(world.canStand(p.pos, HERO_RADIUS, HERO_HEIGHT), describe(p))
    }
    camera.frame(view.sample(0), 1 / hz, false, null, 0)
    closest = Math.min(closest, camera.distance)
  }
  function keys(combo: string, frames = 1) {
    for (const code of 'WASDCQ') controls.key('Key' + code, combo.includes(code))
    controls.key('ShiftLeft', combo.includes('+'))
    controls.key('Space', combo.includes(' '))
    for (let i = 0; i < frames; i++) frame()
  }
  function until(combo: string, done: () => boolean, limit = 3 * hz) {
    for (let i = 0; i < limit; i++) {
      keys(combo)
      if (done()) return
    }
    assert.fail(describe(p))
  }
  const pad = {
    index: 0, id: 'DualSense', mapping: 'standard', connected: true, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false, touched: false })),
  }
  function stick(x: number, z: number, button = -1, frames = 1) {
    pad.axes[0] = x
    pad.axes[1] = z
    for (const [i, b] of pad.buttons.entries()) {
      b.pressed = i === button
      b.value = +b.pressed
    }
    for (let i = 0; i < frames; i++) {
      controls.poll([pad as unknown as Gamepad])
      frame()
    }
  }
  return { p, camera, controls, events, input, keys, until, stick, distance: () => closest }
}

test('parede | corrida deliberada nas duas direções, com e sem Shift, não substitui o avanço frontal', () => {
  for (const key of ['W', 'S']) for (const sprint of ['', '+']) {
    const g = game(v(-140, 0, -140))
    const { p, keys, until } = g
    until('A' + sprint, () => p.mode === 'climb' && p.pos.y >= 4.5)
    assert.ok(!p.wallRunning)
    keys(key + sprint, 3)
    assert.ok(!p.wallRunning)
    const start = p.pos.clone()
    keys(key + 'Q' + sprint, 20)
    assert.ok(p.wallRunning)
    assert.equal(p.mode, 'climb')
    near(p.support.z, 1)
    near(p.facing.x, key === 'W' ? 1 : -1)
    near(p.pos.z, start.z)
    near(Math.abs(p.pos.x - start.x), 12.5 / 3)
    near(p.progress, 1 / (.85 * 3))
    assert.ok(p.vel.y < 1 && p.vel.y > -1)
    keys('', 6)
    assert.equal(p.mode, 'climb')
    assert.ok(!p.wallRunning)
    near(p.progress, 0)
    near(p.vel.length(), 0)
    const y = p.pos.y
    keys('A', 10)
    assert.ok(p.pos.y > y + .75)
  }
})

test('parede | conservar a tecla de subida na diagonal inicia a corrida, apontar para fora dá impulso comum', () => {
  for (const into of [true, false]) {
    const g = game(v(-140, 0, -140), 0)
    g.until('W', () => g.p.mode === 'climb' && g.p.pos.y > 3)
    g.keys(into ? 'WDQ' : 'SDQ', 5)
    assert.equal(g.p.wallRunning, into)
    assert.equal(g.p.mode, into ? 'climb' : 'dash')
    if (into) {
      near(g.p.facing.x, 1)
      g.keys('W')
      assert.equal(g.p.mode, 'climb')
      assert.ok(!g.p.wallRunning && g.p.vel.y > 0)
    }
  }
})

test('parede | abertura de 3,2 m nas vielas reais, quique de ida e volta com a câmera ao longo da rua', () => {
  const ground = buildings.map(b => b.solid).filter(b => b.min.y === 0)
  let pairs = 0
  for (const a of ground) for (const b of ground) for (const axis of ['x', 'z'] as const) {
    if (Math.abs(b.min[axis] - a.max[axis] - 3.2) > .01) continue
    const side = axis === 'x' ? 'z' : 'x'
    const from = Math.max(a.min[side], b.min[side])
    if (Math.min(a.max[side], b.max[side]) - from < 8) continue
    pairs++
    const start = v()
    start[axis] = a.max[axis] + 1.6
    start[side] = from + 2
    const flip = a.max.y <= 7
    const origin = flip ? b : a, target = flip ? a : b
    const left = (axis === 'z') !== flip ? 'A' : 'D'
    const right = left === 'A' ? 'D' : 'A'
    for (const lag of [0, 6]) {
      const g = game(start, axis === 'z' ? Math.PI / 2 : Math.PI)
      const { p, keys, until } = g
      until(left + '+', () => p.mode === 'climb' && p.pos.y > 4.4)
      assert.equal(p.grip?.id, origin.id)
      keys('WQ+', 20)
      assert.ok(p.wallRunning)
      const y = p.pos.y
      keys(right + '+', lag)
      keys(right + ' +')
      until(right + '+', () => p.grip?.id === target.id, 33)
      assert.ok(p.pos.y > y + 1)
      // The eight lower neighbours let Íris pull straight onto a roof.
      if (target.max.y === 7) {
        until(right + '+', () => p.mode === 'ground', 32)
        near(p.pos.y, 7)
        continue
      }
      keys(right + '+', 5)
      keys(left + ' +')
      until(left + '+', () => p.grip?.id === origin.id, 35)
      assert.ok(p.pos.y > y + 3)
      assert.equal(g.events.filter(e => e === 'jump').length, 2)
      assert.ok(g.distance() > .7)
    }
  }
  assert.ok(pairs >= 26)
})

test('parede | o L3 alternável não dispara a corrida, o botão de impulso funciona com o analógico', () => {
  for (const toggle of [true, false]) {
    const g = game()
    const { p, stick } = g
    stick(-1, 0, toggle ? 10 : -1)
    stick(-1, 0, -1, 54)
    assert.equal(g.controls.held('sprint'), toggle)
    assert.equal(p.mode, 'climb')
    stick(0, -.95, -1, 3)
    assert.ok(!p.wallRunning)
    stick(.04, -.91, 1, 12)
    assert.ok(p.wallRunning)
    assert.ok(p.vel.x > 10)
    stick(.99, -.03, 0)
    assert.equal(p.mode, 'air')
    stick(.99, -.03, -1, 25)
    assert.equal(p.mode, 'climb')
    near(p.support.z, -1)
    assert.ok(!p.wallRunning)
  }
})

test('parede | Gráfica Estrela, corrida, salto, impulso aéreo e chegada no condutor real', () => {
  const line = city.wires.find(w => w.a.z === 45.5 && w.a.x === -45.5 && w.b.x === -5.5)!
  for (const hz of [30, 60, 120]) for (const delay of [6, 7, 8]) {
    const g = game(v(-30, 0, 46.7), Math.PI / 2, hz, -1)
    g.until('D+', () => g.p.mode === 'climb' && g.p.pos.y >= 7)
    g.keys('WQ+', .3 * hz)
    assert.ok(g.p.wallRunning)
    g.keys('A +', delay * hz / 30)
    assert.ok(g.p.canDash)
    g.keys('WQ+')
    assert.equal(g.p.mode, 'dash')
    g.until('W+', () => g.p.mode === 'wire')
    assert.equal(g.p.wireId, line.id)
    assert.deepEqual(g.events, ['climb', 'jump', 'dash', 'wire'])
    assert.ok(g.distance() > 3)
  }
})

const face = box(1, v(-15, 0, -4), v(15, 20, 0))
function practice(start = v(0, 5, .325), wall: Solid = face, extra: Solid[] = []) {
  const map = new CollisionWorld(layout([floor, wall, ...extra], start))
  const p = new MotionController(map)
  const step = (move: Vec, options: Partial<MotionInput> = {}) => {
    p.step({ ...idle, wallRunEnabled: true, move, ...options }, dt)
    assert.ok(map.canStand(p.pos, HERO_RADIUS, HERO_HEIGHT), describe(p))
  }
  for (let i = 0; i < 6; i++) step(north)
  assert.equal(p.mode, 'climb')
  return { p, step }
}
const impulse = { dashPressed: true }

test('parede | duração limitada e sem ganho de altura na corrida completa', () => {
  const { p, step } = practice()
  const y = p.pos.y
  step(east, impulse)
  for (let i = 1; i < 102; i++) {
    step(east)
    assert.ok(p.wallRunning)
    assert.equal(p.grip?.id, face.id)
    near(p.pos.z, HERO_RADIUS)
  }
  near(p.pos.x, 10.625)
  assert.ok(p.pos.y < y)
  step(east)
  assert.ok(!p.wallRunning)
  assert.equal(p.mode, 'climb')
  assert.ok(p.vel.x < 5)
})

test('parede | saída da quina externa dá tolerância de salto e conserva o impulso aéreo', () => {
  for (const wait of [0, 10, 15]) {
    const { p, step } = practice(v(14, 4, .325))
    step(east, impulse)
    for (let i = 0; i < 15 && p.wallRunning; i++) step(east)
    assert.equal(p.mode, 'air')
    assert.ok(p.pos.x >= 15 && p.vel.x > 12)
    assert.equal(p.grip, null)
    for (let i = 0; i < wait; i++) step(east)
    step(east, { jumpPressed: true })
    assert.equal(p.events.includes('jump'), wait <= 10)
    if (wait <= 10) assert.ok(p.vel.x > 7 && p.vel.y > 9 && p.vel.z > 6)
    step(east, impulse)
    assert.ok(p.events.includes('dash'))
  }
})

test('parede | transfere para a face interna e não atravessa marquise, laje ou piso', () => {
  const corner = box(2, v(2, 0, 0), v(5, 15, 3))
  const ceiling = box(3, v(-2, 7.12, 0), v(2, 8, 1.3))
  const { p, step } = practice(undefined, face, [corner, ceiling])
  step(east, impulse)
  for (let i = 0; i < 20 && p.wallRunning; i++) {
    step(east)
    assert.ok(p.pos.y + HERO_HEIGHT <= ceiling.min.y + 1e-7)
  }
  assert.equal(p.grip?.id, corner.id)
  near(p.support.x, -1)
  near(p.pos.x, 2 - HERO_RADIUS)
  assert.ok(!p.wallRunning)
  const low = practice(v(0, .01, .325))
  low.step(east, impulse)
  for (let i = 0; i < 110 && low.p.wallRunning; i++) low.step(east)
  assert.equal(low.p.mode, 'ground')
  assert.ok(!low.p.wallRunning)
  near(low.p.pos.y, 0)
})

test('parede | mantém a ação normal sem habilitação, em vegetação, superfícies curtas e entrada imprecisa', () => {
  for (const wall of [
    { ...face, kind: 'tree' as const }, { ...face, kind: 'facade' as const },
    { ...face, kind: 'vehicle' as const }, box(2, v(-1, 0, -4), v(1, 12, 0)),
  ]) {
    const map = new CollisionWorld(layout([floor, wall], v(0, 4, .33)))
    const p = new MotionController(map)
    for (let i = 0; i < 20; i++) p.step({ ...idle, move: north, wallRunEnabled: true }, dt)
    assert.equal(p.mode, 'climb')
    p.step({ ...idle, move: east, ...impulse, wallRunEnabled: true }, dt)
    assert.ok(!p.wallRunning)
    assert.ok(p.events.includes('dash'))
  }
  for (const arm of [undefined, false, true]) {
    const { p, step } = practice()
    step(arm ? v(.31, 0, -.91) : east, { ...impulse, wallRunEnabled: arm })
    assert.ok(!p.wallRunning)
    assert.ok(p.events.includes('dash'))
  }
})

test('parede | soltar, perder a habilitação, impacto, reposição ou ataque ao chão interrompem a corrida', () => {
  for (const action of ['drop', 'disable', 'hit', 'warp', 'slam', 'turn']) {
    const { p, step } = practice()
    step(east, impulse)
    assert.ok(p.wallRunning)
    switch (action) {
      case 'drop': step(east, { drop: true }); break
      case 'disable': step(east, { wallRunEnabled: false }); break
      case 'hit': p.knockback(v(0, 1, 2)); break
      case 'warp': p.teleport(v(5, 0, 5)); break
      case 'slam': step(east, { slamPressed: true }); break
      case 'turn': step(north)
    }
    assert.ok(!p.wallRunning, action)
    near(p.progress, 0)
    if (action === 'slam') assert.equal(p.mode, 'slam')
    else if (action === 'disable' || action === 'turn') assert.equal(p.mode, 'climb')
    else assert.equal(p.grip, null)
  }
})
