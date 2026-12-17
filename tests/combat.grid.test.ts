import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { box, east, floor, layout, near, north, v } from './motion.fixtures.ts'

const dt = 1 / 120
const source = { ...box(5, v(-1, 0, -6), v(1, 2, -5)), energized: true }
const pole = { id: 6, base: v(6, 0, 0), height: 10, radius: .18 }
const yard = layout([floor, source], v(), [], [pole])

function setup(map = yard, aimAt = north) {
  const world = new CollisionWorld(map), body = new MotionController(world)
  const battle = new Combat(world, map)
  battle.selectArena(null)
  const held: BattleInput = {
    origin: body.pos.clone().add(v(0, 1.12)), direction: aimAt, aim: true, shoot: true, shootPressed: false,
    lock: false, assist: true, pad: false, melee: false, pulse: false, drain: false,
  }
  function tick(input: Partial<BattleInput> = {}) {
    battle.step(dt, body, { ...held, ...input })
    return battle.events.map(e => e.type)
  }
  return { battle, body, tick }
}

test('Sobrecarga | segurar na caixa da Gráfica repete a descarga somente após 2,4 s', () => {
  const city = createCityLayout()
  const aim = v(-14.2, 10.9, 50.6).sub(city.spawn).sub(v(0, 1.12)).normalize()
  for (const pad of [false, true]) {
    const { battle, tick } = setup(city, aim)
    const shots = []
    for (let i = 0; i < 600; i++) {
      const events = tick({ pad, shootPressed: i === 0 })
      if (events.length) {
        assert.deepEqual(events, ['bolt', 'overload'])
        shots.push(i)
      }
      assert.ok(battle.energy >= 91)
    }
    assert.equal(shots.length, 3)
    assert.equal(shots[0], 0)
    for (let i = 1; i < shots.length; i++) assert.ok(Math.abs((shots[i] - shots[i - 1]) * dt - 2.4) <= dt + 1e-9)
  }
})

test('Sobrecarga | novo toque dispara um raio simples sem encurtar a recuperação', () => {
  const { tick, battle } = setup()
  assert.deepEqual(tick({ shootPressed: true }), ['bolt', 'overload'])
  for (let i = 0; i < 29; i++) assert.deepEqual(tick(), [])
  // Press and release between physics steps. The held state alone did not change.
  assert.deepEqual(tick({ shootPressed: true }), ['bolt'])
  near(battle.energy, 82)
  near(battle.grid.remaining, 2.15)
  for (let i = 0; i < 40; i++) assert.deepEqual(tick(), [])
})

test('Sobrecarga | a espera não dispara aviso de carga vazia, mas o toque deliberado avisa', () => {
  const { tick, battle } = setup()
  battle.energy = 9
  assert.deepEqual(tick({ shootPressed: true }), ['bolt', 'overload'])
  for (let i = 0; i < 40; i++) assert.deepEqual(tick(), [])
  near(battle.energy, 12 * dt)
  assert.deepEqual(tick({ shootPressed: true }), ['empty'])
})

test('Sobrecarga | com apenas o estado do gatilho, soltar e pressionar de novo dispara outro raio', () => {
  const { tick } = setup()
  const legacy = { shootPressed: undefined }
  assert.deepEqual(tick(legacy), ['bolt', 'overload'])
  for (let i = 0; i < 36; i++) assert.deepEqual(tick(legacy), [])
  tick({ ...legacy, shoot: false })
  assert.deepEqual(tick(legacy), ['bolt'])
})

test('Sobrecarga | uma nova pressão durante o tiro vale até o fim do gesto na mesma fonte', () => {
  for (const reason of ['held', 'release', 'pause', 'turn']) {
    const { battle, tick } = setup()
    tick({ shootPressed: true })
    tick({ shoot: false })
    tick({ shootPressed: true })
    // A trigger held across pause produces no new press on resume.
    if (reason === 'pause') battle.clearQueuedAttacks()
    const events = []
    for (let i = 0; i < 55; i++) events.push(...tick({
      shoot: reason !== 'release', direction: reason === 'turn' && i === 0 ? east : north,
    }))
    assert.deepEqual(events, reason === 'held' ? ['bolt'] : [], reason)
  }
})

test('Sobrecarga | manter o gatilho permite mudar de fonte, mirar no vazio e atirar sem mirar', () => {
  const { tick } = setup()
  assert.deepEqual(tick({ shootPressed: true }), ['bolt', 'overload'])
  for (let i = 0; i < 30; i++) assert.deepEqual(tick(), [])
  assert.deepEqual(tick({ direction: east }), ['bolt', 'overload'])
  for (let i = 0; i < 30; i++) assert.deepEqual(tick(), [])
  const shots = []
  for (let i = 0; i < 75; i++) shots.push(...tick({ direction: v(0, 1) }))
  assert.deepEqual(shots, ['bolt', 'bolt', 'bolt'])
  assert.deepEqual(tick({ aim: false }), ['bolt'])
})

test('Sobrecarga | a espera permite absorver, usar a onda e atingir uma máquina', () => {
  const { battle, body, tick } = setup()
  tick({ shootPressed: true })
  for (let i = 0; i < 30; i++) tick({ drain: true })
  assert.equal(battle.action, 'drain')
  assert.ok(battle.energy > 91)
  assert.deepEqual(tick({ pulse: true }), ['pulse'])
  for (let i = 0; i < 66; i++) tick()
  battle.startSparring(body, Math.PI)
  const hunter = battle.sparring!.units[0]
  assert.ok(tick({ direction: v(0, 0, 1), lock: true }).includes('hit'))
  assert.equal(hunter.hp, hunter.maxHp - 24)
})

test('Sobrecarga | uma arena selecionada conserva o tiro contínuo mesmo sobre a mesma caixa', () => {
  const field = layout([floor, source])
  field.landmarks.push({ id: 'mercado', kind: 'arena', name: 'Mercado', pos: v(25, 0, 25), radius: 4 })
  const { battle, tick } = setup(field)
  tick({ shootPressed: true })
  assert.ok(battle.grid.remaining > 0)
  battle.selectArena('mercado')
  const shots = []
  for (let i = 0; i < 80; i++) shots.push(...tick())
  assert.deepEqual(shots, ['bolt', 'bolt', 'bolt'])
  assert.equal(battle.grid.id, null)
})
