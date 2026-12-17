import test from 'node:test'
import assert from 'node:assert/strict'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { box, floor, layout, north, v } from './motion.fixtures.ts'

function fixture(blocked = false) {
  const map = layout(blocked ? [floor, box(1, v(-5, 0, -3.2), v(5, 5, -3))] : [floor])
  map.landmarks.push({ id: 'mercado', kind: 'arena', name: 'Largo', pos: v(0, 0, -9), radius: 13 })
  const world = new CollisionWorld(map)
  const body = new MotionController(world)
  const battle = new Combat(world, map)
  const enemies = battle.arenas[0].units
  enemies[0].pos.set(0, 0, -6)
  const input: BattleInput = {
    origin: v(0, 1, 1), direction: north, aim: true, shoot: false, melee: false,
    pulse: false, drain: false, lock: false, assist: true, pad: false,
  }
  function tick(values: Partial<BattleInput> = {}, frames = 1) {
    const events = []
    for (let i = 0; i < frames; i++) {
      battle.step(1 / 120, body, { ...input, ...values })
      events.push(...battle.events)
    }
    return events
  }
  return { battle, body, tick, enemies }
}

test('ranged attacks have a cadence, consume energy and respect cover', () => {
  const { battle, tick, enemies } = fixture()
  const before = enemies[0].hp
  const hits = tick({ shoot: true }, 12)
  assert.equal(hits.filter(e => e.type === 'bolt').length, 1)
  assert(enemies[0].hp < before)
  assert(battle.energy < 100 && battle.energy > 75)
  const b = fixture(true)
  const covered = b.enemies[0].hp
  b.tick({ shoot: true }, 60)
  assert.equal(b.enemies[0].hp, covered)
})

test('pulse, invincibility during dash and shield break on slam', () => {
  const { battle, body, tick, enemies } = fixture()
  enemies[0].pos.set(0, 0, -3)
  assert(tick({ pulse: true }).some(e => e.type === 'pulse'))
  assert(enemies[0].hp < enemies[0].maxHp)
  assert(!tick({ pulse: true }).some(e => e.type === 'pulse'))
  body.mode = 'dash'
  battle.injure(20, body, v(0, 1, -1))
  assert.equal(battle.health, 100)
  body.mode = 'ground'
  battle.injure(20, body, v(0, 1, -1))
  assert.equal(battle.health, 80)
  body.events.push('slam')
  assert(tick().some(e => e.type === 'slam'))
})

test('close range combo lands at the contact phase and restores energy', () => {
  const { battle, tick, enemies } = fixture()
  battle.energy = 20
  const enemy = enemies[0]
  enemy.pos.set(0, 0, -1.6)
  tick({ melee: true })
  assert.equal(enemy.hp, enemy.maxHp)
  const events = tick({}, 27)
  assert(events.some(e => e.type === 'hit'))
  assert(battle.energy > 20)
  tick({ melee: true })
  tick({}, 56)
  assert(enemy.hp <= 0 || enemy.hp < enemy.maxHp * .45)
})

test('enemy AI damages an idle player, reset clears projectiles and restores state', () => {
  const { battle, body, tick } = fixture()
  tick({}, 750)
  assert(battle.health < 100)
  battle.reset(body)
  assert.equal(battle.health, 100)
  assert.equal(battle.energy, 100)
  assert.equal(battle.projectiles.length, 0)
  assert.equal(battle.action, undefined)
})

test('enemy lock rejects occluded machines', () => {
  const a = fixture()
  a.tick({ lock: true })
  assert(a.battle.locked)
  const b = fixture(true)
  b.tick({ lock: true })
  assert.equal(b.battle.locked, null)
})
