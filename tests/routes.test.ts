import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { Activities } from '../src/activities.ts'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import type { MotionEvent, MotionInput } from '../src/contracts.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { readSave } from '../src/save.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const dt = 1 / 120

/** Real gameplay path from device state to gate validation. No position edits after the start. */
function start(id: string, hz: 30 | 60 | 120 = 60) {
  const save = readSave({ getItem: () => null })
  save.settings.assist = false
  const activity = new Activities(city, world, save)
  const route = activity.routes.find(r => r.id === id)!
  const camera = new FollowCamera(world)
  const controls = new Controls()
  const motion = new MotionController(world)
  const initial = activity.start(route)
  motion.teleport(initial.pos)
  camera.snap(initial.pos, initial.yaw)
  const input: MotionInput = {
    move: new Vector3(), look: new Vector3(), sprint: false, drop: false,
    jumpPressed: false, jumpHeld: false, dashPressed: false, slamPressed: false,
  }
  const events: MotionEvent[] = []
  const gates: number[] = []
  const frameSteps = 120 / hz
  let tick = 0
  let finished = false

  function step() {
    if (tick % frameSteps === 0) camera.input(controls, 1 / hz, save.settings, false)
    camera.direction(input.look)
    worldMove(input.move, controls.moveX, controls.moveZ, camera.yaw)
    input.sprint = controls.held('sprint')
    input.jumpPressed = controls.press('jump')
    input.jumpHeld = controls.held('jump')
    input.drop = controls.held('drop')
    motion.step(input, dt)
    controls.endTick()
    activity.step(dt, motion.pos)
    if (++tick % frameSteps === 0) camera.frame(motion, 1 / hz, false, null, 0)
    events.push(...motion.events)
    assert.ok(world.canStand(motion.pos, HERO_RADIUS, HERO_HEIGHT))
    assert.ok(motion.pos.y > city.waterY)
    for (const event of activity.events) {
      if (event.type === 'gate') gates.push(event.index)
      if (event.type === 'finish') {
        assert.equal(event.route.id, id)
        assert.equal(event.elapsed, save.records[id])
        assert.ok(event.personalBest)
        finished = true
      }
    }
  }

  function press(directions: string, sprint = true, jump = false) {
    for (const code of ['W', 'A', 'S', 'D']) controls.key('Key' + code, directions.includes(code))
    controls.key('ShiftLeft', sprint)
    controls.key('Space', jump)
    step()
  }

  function verify(gold = true) {
    const failure = `${route.name} after gate ${activity.current}, ${motion.mode} at ${motion.pos.toArray()}`
    assert.ok(finished, failure)
    assert.equal(activity.current, route.gates.length)
    assert.equal(activity.running, null)
    assert.deepEqual(gates, route.gates.slice(1).map((_, i) => i + 1))
    if (gold) assert.ok(save.records[id] <= route.gold, failure)
  }

  return { controls, motion, activity, events, press, step, verify }
}

test('Reta da Maré | W e Shift até o arco do cais, com a câmera seguindo a curva', () => {
  const t = start('reta')
  for (let i = 0; i < 1800 && t.activity.running; i++) t.press('W')
  t.verify()
  assert.equal(t.events[0], 'wire')
  assert.equal(t.motion.mode, 'wire')
})

for (const [sprint, delay] of [[true, 0], [true, 29], [false, 0]] as const) {
  test(`Circuito do Porto | ${sprint ? 'corrida' : 'marcha'}, reação de ${Math.round(delay * dt * 1000)} ms`, () => {
    const t = start('circuito')
    const direction = ['W', 'W', 'D', 'D', 'W', 'W', 'A', 'A', 'S', 'S', 'S']
    let key = 'W', lastGate = 0
    for (let i = 0; i < 7200 && t.activity.running; i++) {
      if (t.activity.events.some(e => e.type === 'gate')) lastGate = i
      if (i - lastGate >= delay) key = direction[t.activity.current]
      t.press(key, sprint)
      assert.ok(t.motion.mode === 'ground' || t.motion.mode === 'wire')
    }
    t.verify(sprint)
    assert.equal(t.events.filter(event => event === 'wire').length, 1)
  })
}

// Shift and W held from the start, add D at 3.7 s, tap jump at 4.8 s.
// Hold jump from 5.8 s to 7.5 s and release D together with jump.
function lighthouseKeys(t: ReturnType<typeof start>, i: number, jump = 576) {
  const diagonal = i >= 444 && i < 900
  const space = (i >= jump && i < jump + 24) || (i >= 696 && i < 900)
  t.press(diagonal ? 'WD' : 'W', true, space)
}

for (const hz of [30, 60, 120] as const) {
  test(`Voo do Farol | laje, salto no ramal, planeio e subida com câmera a ${hz} Hz`, () => {
    const t = start('farol', hz)
    for (let i = 0; i < 3300 && t.activity.running; i++) lighthouseKeys(t, i)
    t.verify()
    assert.deepEqual(t.events.slice(0, 6), ['land', 'jump', 'wire', 'wireSwitch', 'jump', 'glide'])
    assert.equal(t.events.filter(event => event === 'mantle').length, 2)
    // The finish radius includes the last few centimetres of the ledge motion.
    for (let i = 0; i < 12; i++) t.press('W')
    assert.equal(t.motion.mode, 'ground')
    assert.equal(t.motion.pos.y, 21)
  })
}

test('Voo do Farol | margem de pelo menos 400 ms para pouso direto no fio', () => {
  for (let jump = 540; jump <= 588; jump += 6) {
    const t = start('farol')
    for (let i = 0; i < 696; i++) lighthouseKeys(t, i, jump)
    assert.deepEqual(t.events.slice(0, 3), ['land', 'jump', 'wire'], `jump at tick ${jump}`)
    assert.equal(t.motion.mode, 'wire')
  }
})

test('Voo do Farol | sem correr, W alcança a primeira laje pela rua e a diagonal leva ao cabo', () => {
  const t = start('farol')
  for (let i = 0; i < 972; i++) t.press('W', false)
  assert.equal(t.activity.current, 1)
  assert.equal(t.motion.pos.y, 10.5)
  assert.deepEqual(t.events, ['land', 'climb', 'mantle'])
  for (let i = 972; i < 3300 && t.activity.running; i++) {
    t.press(i < 1680 ? 'WD' : 'W', false, i >= 1296 && i < 1716)
  }
  t.verify(false)
  assert.ok(t.events.includes('wire') && t.events.includes('glide'))
  assert.equal(t.events.filter(event => event === 'mantle').length, 3)
})

function virtualPad(t: ReturnType<typeof start>) {
  const axes = [0, 0, 0, 0]
  const pad = {
    connected: true, id: 'DualSense Wireless Controller', index: 0, mapping: 'standard', axes,
    buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false, touched: false })),
  } as unknown as Gamepad
  return function hold(x: number, z: number, steps: number, jump = false, l3 = false) {
    axes[0] = x
    axes[1] = z
    Object.assign(pad.buttons[0], { pressed: jump, value: +jump })
    Object.assign(pad.buttons[10], { pressed: l3, value: +l3 })
    for (let i = 0; i < steps; i++) {
      t.controls.poll([pad])
      t.step()
    }
  }
}

test('Voo do Farol | controle virtual, direto ao fio transversal e um único salto', () => {
  const t = start('farol')
  const hold = virtualPad(t)
  hold(0, -1, 1, false, true)
  for (let i = 0; i < 720 && t.motion.mode !== 'wire'; i++) hold(0, -1, 1)
  assert.equal(t.motion.mode, 'wire')
  // Simulate a quarter-second reaction to the landing, then to the second gate.
  hold(0, -1, 30)
  for (let i = 0; i < 360 && t.activity.current < 2; i++) hold(1, 0, 1)
  assert.equal(t.activity.current, 2)
  hold(1, 0, 30)
  hold(Math.SQRT1_2, -Math.SQRT1_2, 260, true)
  for (let i = 0; i < 900 && t.activity.running; i++) hold(0, -1, 1)
  t.verify()
  assert.equal(t.events.filter(event => event === 'jump').length, 1)
  assert.ok(t.events.includes('glide') && t.events.includes('climb'))
})

test('controle virtual | marcha lenta, ruído dentro da zona morta e parada no fio', () => {
  const t = start('reta')
  const hold = virtualPad(t)
  hold(0, -0.22, 240)
  assert.equal(t.controls.device, 'ps')
  assert.ok(t.motion.vel.length() > 0.5 && t.motion.vel.length() < 0.56)
  assert.ok(t.motion.pos.z > 52.9 && t.motion.pos.z < 53)
  hold(0, 0, 30)
  const atRest = t.motion.pos.clone()
  hold(0.11, -0.08, 360)
  assert.ok(t.motion.pos.equals(atRest))
  hold(0, -1, 360)
  assert.equal(t.motion.mode, 'wire')
  hold(0, -0.22, 120)
  assert.ok(t.motion.vel.length() > 0.65 && t.motion.vel.length() < 0.67)
  hold(0, 0, 36)
  atRest.copy(t.motion.pos)
  hold(-0.12, 0.04, 360)
  assert.ok(t.motion.pos.equals(atRest))
})
