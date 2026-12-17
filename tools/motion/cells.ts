// Run with node --import tsx tools/motion/cells.ts [seconds before departure]
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Activities } from '../../src/activities.ts'
import { FollowCamera } from '../../src/camera.ts'
import { createCityLayout } from '../../src/city/layout.ts'
import { Combat, type BattleInput } from '../../src/combat/index.ts'
import { Controls, worldMove } from '../../src/input.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../../src/motion/index.ts'
import { Presentation } from '../../src/render/pose.ts'
import { readSave } from '../../src/save.ts'
import { trafficState } from '../../src/traffic/drivers.ts'
import { patternProgress } from '../../src/wardrobe.ts'

// Only Activities writes progress. Give each run an empty, private store.
const data = new Map<string, string>()
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => { data.set(key, value) },
}
const save = readSave(storage)
const city = createCityLayout()
const world = new CollisionWorld(city)
const player = new MotionController(world)
const camera = new FollowCamera(world)
const view = new Presentation(player)
const battle = new Combat(world, city)
const traffic = trafficState(city, world)
const activities = new Activities(city, world, save)
const input = new Controls()
const move = new Vector3(), look = new Vector3()
const actions: BattleInput = {
  origin: new Vector3(), direction: new Vector3(), aim: false, shoot: false, melee: false,
  pulse: false, drain: false, lock: false, assist: save.settings.assist, pad: false,
}
const collected = new Set<string>()
const dt = 1 / 120
let ticks = 0
world.dynamic = traffic.colliders
camera.snap(player.pos)
assert.equal(activities.cells.length, 20)
assert.equal(save.cells.length, 0)
assert.ok(!patternProgress('mosaico', { save, activities, battle }).open)

// Same destinations, camera angles and traffic reset as Game.travel.
function travel(id: 'grafica' | 'relogio' | 'jardim' | 'mirante' | 'farol' | 'estaleiro') {
  const mark = city.landmarks.find(m => m.id === id)
  assert.ok(mark && mark.kind !== 'arena', id)
  activities.cancel()
  player.teleport(mark.pos)
  view.reset()
  traffic.advance(0, player, 0)
  camera.snap(mark.pos, id === 'mirante' ? 2.05 : 0)
  battle.reset(player)
  input.clear()
  console.log('→', mark.name)
}

function tick() {
  worldMove(move, input.moveX, input.moveZ, camera.yaw)
  worldMove(look, 0, -1, camera.yaw)
  view.beforeTick()
  player.step({
    move, look, sprint: input.held('sprint'), jumpPressed: input.press('jump'),
    jumpHeld: input.held('jump'), drop: input.held('drop'), dashPressed: input.press('dash'),
    slamPressed: false,
  }, dt)
  traffic.step(dt, player, 0, !activities.running)
  ticks++
  assert.ok(player.pos.y >= city.waterY + .06 && Number.isFinite(player.pos.lengthSq()), 'Queda')
  assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT), 'Sobreposição')
  camera.aimRay(view.sample(0), 2 * dt, false, actions.origin, actions.direction)
  battle.step(dt, player, actions)
  assert.ok(!battle.active, 'Desvio para uma arena')
  activities.step(dt, player.pos)
  for (const event of activities.events) {
    assert.equal(event.type, 'cell')
    const id = event.cell.id
    assert.ok(!collected.has(id), id)
    if (id.startsWith('rede-')) assert.equal(player.mode, 'wire', id)
    collected.add(id)
    assert.equal(save.cells.length, collected.size)
    console.log((ticks * dt).toFixed(2) + 's', id, player.mode)
  }
  input.endTick()
}

// Key holds in frames at 60 Hz. No position targets or automatic steering.
function hold(direction: 'W' | 'A' | 'S' | 'D' | '', frames: number, jump = false) {
  for (const k of 'WASD') input.key('Key' + k, direction === k)
  input.key('ShiftLeft', !!direction)
  input.key('Space', jump)
  for (let i = 0; i < frames; i++) {
    camera.input(input, 2 * dt, save.settings, false)
    tick()
    tick()
    camera.frame(view.sample(0), 2 * dt, false, null, save.settings.shake)
  }
}

// Each exit crosses a lane. A driver may yield right in front of the player.
// After 0.2s running in place, jump over the obstacle, then stop on pickup.
function fromShipyard(direction: 'W' | 'A' | 'S', id: string) {
  travel('estaleiro')
  const last = new Vector3()
  let blocked = 0, jump = 0
  for (let i = 0; i < 30 * 60 && !collected.has(id); i++) {
    last.copy(player.pos)
    hold(direction, 1, jump > 0)
    if (jump > 0) jump--
    blocked = player.mode === 'ground' && player.pos.distanceTo(last) < .03 ? blocked + 1 : 0
    if (blocked === 12) {
      jump = 36
      blocked = 0
      console.log('  Salto sobre obstáculo', (ticks * dt).toFixed(2) + 's')
    }
  }
  assert.ok(collected.has(id), id)
  hold('', 30)
  assert.equal(player.mode, 'ground')
}

const delay = Number(process.argv[2] ?? 0)
assert.ok(Number.isFinite(delay) && delay >= 0 && delay <= 120, 'Espera de 0 a 120 segundos')
hold('', Math.round(delay * 60))

// Start at the original spawn. Follow the wires through six junctions.
hold('W', 596)
hold('D', 413)
hold('S', 412)
hold('A', 687)
hold('W', 137)
hold('S', 561)
hold('D', 138)
assert.equal(collected.size, 6)

travel('grafica')
hold('A', 126)
travel('relogio')
hold('D', 532)
hold('S', 667)
hold('A', 321)
hold('S', 698)
hold('D', 730)
travel('jardim')
hold('', 2)
travel('mirante')
hold('D', 361, true)
hold('D', 47)
travel('farol')
hold('', 2)
fromShipyard('A', 'porto-9')
fromShipyard('W', 'porto-11')
fromShipyard('S', 'porto-6')

const expected = new Set(activities.cells.map(cell => cell.id))
const restored = readSave(storage)
assert.equal(expected.size, 20)
assert.deepEqual(collected, expected)
assert.deepEqual(new Set(restored.cells), expected)
assert.ok(activities.cells.every(cell => cell.collected))
assert.ok(patternProgress('mosaico', { save: restored, activities, battle }).open)
console.log('20/20 · Mosaico ·', (ticks * dt).toFixed(2) + 's')
