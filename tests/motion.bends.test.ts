import assert from 'node:assert/strict'
import test from 'node:test'
import { FollowCamera } from '../src/camera.ts'
import { planCity } from '../src/city/layout.ts'
import type { MotionEvent, MotionInput } from '../src/contracts.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { Presentation } from '../src/render/pose.ts'
import { defaults } from '../src/save.ts'
import { idle, near, north, v } from './motion.fixtures.ts'

const { layout, buildings } = planCity()
const world = new CollisionWorld(layout)
const post = layout.poles.find(p => p.base.x === -5.5 && p.base.z === 45.5)!
const south = v(0, 0, 1)
const dt = 1 / 120

function rig(start: typeof north, hz = 60) {
  const player = new MotionController(world)
  player.teleport(start)
  const view = new Presentation(player)
  const camera = new FollowCamera(world)
  const controls = new Controls()
  camera.snap(start)
  const input: MotionInput = { ...idle, move: v(), look: v() }
  const events: MotionEvent[] = []
  const pad = {
    index: 0, id: 'DualSense', mapping: 'standard', connected: true, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false, touched: false })),
  } as unknown as Gamepad
  function tick() {
    view.beforeTick()
    worldMove(input.look, 0, -1, camera.yaw)
    worldMove(input.move, controls.moveX, controls.moveZ, camera.yaw)
    input.sprint = controls.held('sprint')
    input.jumpHeld = controls.held('jump')
    input.jumpPressed = controls.press('jump')
    input.drop = controls.held('drop')
    player.step(input, dt)
    controls.endTick()
    events.push(...player.events)
    assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT))
  }
  function frames(n: number) {
    for (let i = 0; i < n; i++) {
      if (controls.device !== 'keys') controls.poll([pad])
      camera.input(controls, 1 / hz, defaults, false)
      for (let j = 0; j < 120 / hz; j++) tick()
      camera.frame(view.sample(0), 1 / hz, false, null, 0)
    }
  }
  function keys(combo: string, n = 1) {
    for (const code of 'WASDC') controls.key('Key' + code, combo.includes(code))
    controls.key('ShiftLeft', true)
    controls.key('Space', combo.includes(' '))
    frames(n)
  }
  function stick(x: number, z: number, n: number, orbit = 0, jump = false) {
    Object.assign(pad.axes, [x, z, orbit, 0])
    Object.assign(pad.buttons[0], { value: +jump, pressed: jump })
    controls.poll([pad])
    frames(n)
  }
  return { player, camera, events, keys, stick }
}

test('viela | antecipar a direção em até 100 ms ainda permite saltar à parede oposta', () => {
  for (const lag of [0, 1, 2, 4, 6, 7]) {
    const { player, keys, events } = rig(v(-140, 0, -140))
    keys('W', 51)
    const height = player.pos.y
    assert.equal(player.mode, 'climb')
    near(player.support.z, 1)
    keys('S', lag)
    keys('S ')
    keys('S', 19)
    assert.equal(player.mode, 'climb')
    near(player.support.z, -1)
    assert.equal(events.filter(e => e === 'jump').length, lag > 6 ? 0 : 1)
    if (lag <= 6) assert.ok(player.pos.y > height + 2)
  }
})

test('postes | direção do analógico antes do salto preserva o impulso de todos os postes', () => {
  for (const pole of layout.poles) {
    const { player, stick, events } = rig(pole.base.clone().add(v(0, 3, .51)))
    stick(0, -1, 6)
    assert.equal(player.mode, 'pole')
    stick(0, .55, 1)
    stick(0, .91, 5, 0, true)
    assert.deepEqual(events, ['pole', 'jump'])
    assert.ok(player.vel.z > 5 && player.vel.y > 7)
  }
})

test('a tolerância de saída da parede não sobrevive a soltar, impacto, impulso ou reposição', () => {
  for (const cancel of ['drop', 'slam', 'dash', 'warp', 'knockback']) {
    const p = new MotionController(world)
    p.teleport(post.base.clone().add(v(0, 3, .51)))
    for (let i = 0; i < 12; i++) p.step({ ...idle, move: north }, dt)
    assert.equal(p.mode, 'pole')
    p.step({ ...idle, move: south }, dt)
    if (cancel === 'warp') p.teleport(v(0, 20, 0))
    else if (cancel === 'knockback') p.knockback(v(.4, -.5))
    else p.step({ ...idle, drop: cancel === 'drop', slamPressed: cancel === 'slam', dashPressed: cancel === 'dash' }, dt)
    p.step({ ...idle, jumpPressed: true }, dt)
    assert.ok(!p.events.includes('jump'), cancel)
  }
})

test('transposição | guarda um toque novo até chegar ao telhado ou entrar no fio', () => {
  const starts = [v(-140, 14.5, -141.27), post.base.clone().add(v(0, post.height - 1.35, .5))]
  for (const [i, start] of starts.entries()) for (const delay of [0, 5, 10, 15, 17]) {
    const { player, keys, events } = rig(start)
    for (let j = 0; j < 15 && player.mode !== 'mantle'; j++) keys('W')
    assert.equal(player.mode, 'mantle')
    keys('W', delay)
    keys('W ')
    keys('W', 27)
    assert.deepEqual(events, i ? ['pole', 'mantle', 'wire', 'jump'] : ['climb', 'mantle', 'jump'])
    assert.ok(player.pos.y > (i ? post.height : 16))
  }
})

test('transposição | manter o salto anterior ou cancelar o toque ao soltar não repete o salto', () => {
  const first = rig(v(-140, 0, -140))
  first.keys('W ', 165)
  assert.ok(first.events.includes('mantle'))
  assert.equal(first.events.filter(e => e === 'jump').length, 1)
  const second = rig(v(-140, 14.5, -141.27))
  second.keys('W', 8)
  assert.equal(second.player.mode, 'mantle')
  second.keys('W ')
  second.keys('C', 30)
  assert.ok(!second.events.includes('jump'))
  assert.equal(second.player.mode, 'air')
})

test('câmera | seguir duas quinas externas dos dois lados nas fachadas de rua', () => {
  for (const { solid: s } of buildings) {
    if (s.min.y !== 0) continue
    for (const key of ['D', 'A']) {
      const from = v(key === 'D' ? s.max.x - 1.5 : s.min.x + 1.5, s.max.y - 3.5, s.max.z + .33)
      const { player, keys, camera } = rig(from)
      keys('W', 3)
      const y = player.pos.y
      const frames = Math.ceil((s.max.z - s.min.z + 3.5) * 60 / 6.24)
      for (let i = 0; i < frames; i++) {
        keys(key)
        assert.equal(player.mode, 'climb')
        near(player.pos.y, y)
        assert.ok(camera.distance > .5, 'Câmera junto ao corpo no prédio ' + s.id)
      }
      assert.ok(player.support.z < -.99 && camera.front.z > .9)
      // Let the smooth follow finish while moving further down this face.
      keys(key, 24)
      assert.ok(player.support.z < -.99 && camera.front.z > .95)
      assert.ok(camera.distance > 1.3)
    }
  }
})

test('analógico | girar a câmera durante a curva respeita o comando manual sem soltar o apoio', () => {
  const { solid: s } = buildings.find(b => b.type === 'office')!
  for (const sign of [-1, 1]) for (const hz of [30, 60, 120]) {
    const from = v(sign > 0 ? s.max.x - 1.5 : s.min.x + 1.5, s.max.y - 3.5, s.max.z + .33)
    const { player, stick, camera } = rig(from, hz)
    stick(0, -1, hz / 10)
    const y = player.pos.y
    stick(sign * .9, 0, hz * .7)
    near(player.support.x, sign)
    const yaw = camera.yaw
    stick(sign * .9, 0, hz * .5, -.76 * sign)
    assert.ok((yaw - camera.yaw) * sign > .65)
    near(player.pos.y, y)
    assert.equal(player.mode, 'climb')
    near(player.support.x, sign)
    const manual = camera.yaw
    stick(0, 0, hz / 2)
    near(camera.yaw, manual)
  }
})
