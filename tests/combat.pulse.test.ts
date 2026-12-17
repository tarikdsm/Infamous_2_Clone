import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { Game } from '../src/game.ts'
import { Controls } from '../src/input.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { north, v } from './motion.fixtures.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)

function setup() {
  const battle = new Combat(world, city)
  const body = new MotionController(world)
  const input: BattleInput = {
    origin: body.pos.clone().add(v(0, 1, 0)), direction: north,
    aim: false, shoot: false, pulse: false, melee: false, drain: false, lock: false, pad: false, assist: true,
  }
  function step(command: Partial<BattleInput> = {}, count = 1) {
    const events = []
    for (let i = 0; i < count; i++) {
      battle.step(1 / 120, body, { ...input, ...command })
      events.push(...battle.events.map(e => e.type))
    }
    return events
  }
  return { battle, body, step }
}

for (const device of ['keys', 'ps']) {
  test(device + ' | um toque de 100 ms em qualquer fase do tiro lança uma onda e retoma o disparo', () => {
    for (let offset = 1; offset <= 25; offset++) {
      const { step, battle } = setup()
      const controls = new Controls()
      const buttons = Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 }))
      const pad = {
        id: 'DualSense Wireless Controller', index: 0, connected: true, mapping: 'standard',
        buttons, axes: [0, 0, 0, 0],
      } as unknown as Gamepad
      const timeline = []
      for (let tick = 0; tick < 100; tick++) {
        const down = tick >= offset && tick < offset + 12
        if (device === 'ps') {
          buttons[7].value = .87
          buttons[5].pressed = down
          controls.poll([pad])
        } else {
          controls.key('Mouse0', true)
          controls.key('KeyE', down)
        }
        const events = step({
          pad: controls.device === 'ps', shoot: controls.press('shoot') || controls.held('shoot'),
          pulse: controls.press('pulse'),
        })
        for (const type of events) timeline.push([tick, type])
        controls.endTick()
        if (tick < 25) assert.equal(battle.energy, 91)
        if (tick === 25) assert.equal(battle.energy, 56, 'toque no passo ' + offset)
      }
      assert.equal(controls.device, device)
      assert.deepEqual(timeline, [[0, 'bolt'], [25, 'pulse'], [88, 'bolt']])
    }
  })
}

test('toques repetidos antes do fim do tiro não acumulam ondas nem exigem manter o gatilho', () => {
  const { step } = setup()
  step({ shoot: true })
  step({ pulse: true })
  step({}, 6)
  step({ pulse: true })
  assert.deepEqual(step({}, 300), ['pulse'])
})

test('um golpe próximo tem prioridade sobre a onda pedida no mesmo tiro', () => {
  for (const offset of [-1, 0, 1]) {
    const { step } = setup()
    step({ shoot: true })
    for (let i = -1; i <= 1; i++) step({ melee: i === offset, pulse: i === 0 })
    assert.deepEqual(step({}, 300), ['melee'])
  }
})

test('a onda precede a absorção mantida perto da caixa e a carga volta depois da animação', () => {
  const { step, body, battle } = setup()
  body.teleport(v(-12, 10, 52))
  step({ shoot: true })
  step({ pulse: true, drain: true })
  assert.deepEqual(step({ drain: true }, 24), ['pulse'])
  assert.equal(battle.energy, 56)
  assert.deepEqual(step({ drain: true }, 62), [])
  assert.deepEqual(step({ drain: true }), ['drain'])
  assert.ok(battle.energy > 56)
})

test('sem carga ou em recarga o toque é descartado mesmo se a onda ficar disponível durante o tiro', () => {
  const low = setup()
  low.battle.energy = 43
  low.step({ shoot: true })
  assert.deepEqual(low.step({ pulse: true }), ['empty'])
  low.body.mode = 'wire'
  assert.deepEqual(low.step({}, 30), [])
  assert.ok(low.battle.energy > 35)
  const cooling = setup()
  cooling.battle.cooldown = .12
  cooling.step({ shoot: true })
  cooling.step({ pulse: true })
  assert.deepEqual(cooling.step({}, 30), [])
  assert.equal(cooling.battle.cooldown, 0)
})

test('dano leve mantém o disparo e a onda pendente, derrota cancela ambos na volta', () => {
  for (const damage of [13, 100]) {
    const { battle, body, step } = setup()
    step({ shoot: true })
    step({ pulse: true })
    battle.injure(damage, body, v(1, 1, 0))
    if (damage === 100) {
      assert.equal(battle.health, 0)
      battle.reset(body)
      assert.deepEqual(step({}, 100), [])
    } else {
      assert.equal(battle.health, 87)
      assert.deepEqual(step({}, 100), ['pulse'])
    }
  }
})

test('pausa, viagem, prova e mudança de movimento cancelam a onda sem consumir carga', () => {
  for (const reason of ['pause', 'reset', 'trial', 'dash', 'slam', 'mantle'] as const) {
    const { battle, body, step } = setup()
    step({ shoot: true })
    step({ pulse: true })
    if (reason === 'pause') {
      // Invoke the actual menu pause path without creating a renderer.
      const game: Game = Object.assign(Object.create(Game.prototype), {
        battle, input: new Controls(), audio: { setPaused() {} }, retrySave() {},
      })
      game.pause()
    } else if (reason === 'reset') battle.reset(body)
    else if (reason === 'trial') {
      battle.disabled = true
      step()
      battle.disabled = false
    } else {
      body.mode = reason
      step()
      body.mode = 'ground'
    }
    assert.deepEqual(step({}, 60), [], reason)
    assert.equal(battle.energy, reason === 'reset' ? 100 : 91)
    assert.deepEqual(step({ pulse: true }), ['pulse'])
  }
})
