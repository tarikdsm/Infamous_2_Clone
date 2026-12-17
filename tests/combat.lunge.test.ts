import assert from 'node:assert/strict'
import test from 'node:test'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { defaults } from '../src/save.ts'
import { box, floor, idle, layout, near, v } from './motion.fixtures.ts'

const dt = 1 / 120
function scene(city = createCityLayout(), yaw = .52) {
  const world = new CollisionWorld(city)
  const body = new MotionController(world), battle = new Combat(world, city)
  const controls = new Controls(), camera = new FollowCamera(world)
  const arena = battle.arenas.find(a => a.mark.id === 'mercado')!
  body.teleport(arena.mark.pos)
  battle.reset(body)
  camera.snap(body.pos, yaw)
  const motion = { ...idle, move: v(), look: v() }
  const input: BattleInput = {
    origin: v(), direction: v(), shoot: false, pulse: false, melee: false, drain: false,
    lock: false, assist: true, aim: false, pad: false,
  }
  function step() {
    const old = body.pos.clone()
    const ground = body.mode === 'ground', melee = controls.press('melee')
    camera.input(controls, dt, defaults, false, !!battle.locked)
    worldMove(motion.move, controls.moveX, controls.moveZ, camera.yaw)
    worldMove(motion.look, 0, -1, camera.yaw)
    motion.sprint = controls.held('sprint')
    motion.jumpPressed = controls.press('jump')
    motion.dashPressed = controls.press('dash')
    motion.slamPressed = melee && !ground
    if (ground && (battle.action === 'punch' || battle.action === 'kick')) motion.move.multiplyScalar(.38)
    body.step(motion, dt)
    const moved = body.pos.clone()
    camera.aimRay(body, dt, false, input.origin, input.direction)
    input.melee = melee && ground
    input.lock = controls.press('lock')
    battle.step(dt, body, input)
    controls.endTick()
    camera.frame(body, dt, false, battle.locked?.center() ?? null, 0)
    assert.ok(world.canStand(body.pos, HERO_RADIUS, HERO_HEIGHT))
    return { travel: old.distanceTo(body.pos), assist: moved.distanceTo(body.pos) }
  }
  return { body, controls, battle, arena, step }
}

for (const first of [60, 30]) {
  test('Mercado | corrida e combo a 120 Hz, primeiro golpe no passo ' + first, t => {
    const { body, controls, battle, arena, step } = scene()
    const hunter = arena.units[1]
    const ahead = worldMove(v(), 0, -1, .52)
    let nearest = Infinity, longest = 0, assisted = 0
    const hits = []
    for (let i = 0; i < 185; i++) {
      const sprint = first === 60 ? i * dt < .52 : i <= first
      controls.key('KeyW', sprint)
      controls.key('ShiftLeft', sprint)
      controls.key('KeyF', i === first || i === 105 || i === 153)
      const { travel, assist } = step()
      longest = Math.max(longest, travel)
      assisted = Math.max(assisted, assist)
      nearest = Math.min(nearest, hunter.pos.clone().sub(body.pos).dot(ahead))
      for (const e of battle.events) if (e.type === 'hit') hits.push([i, e.unit?.index, e.value])
    }
    t.diagnostic('distância frontal mínima ' + nearest.toFixed(3) + ' m, passo máximo ' +
      longest.toFixed(3) + ' m, correção máxima ' + assisted.toFixed(3) + ' m')
    assert.deepEqual(hits, [[first + 18, 1, 29], [123, 1, 29], [178, 1, 8]])
    assert.ok(nearest > .9)
    assert.ok(longest <= .13 && assisted <= .1)
  })
}

function practice(distance = 3.5, solids = [floor]) {
  const map = layout(solids)
  map.landmarks.push({ id: 'mercado', name: 'Treino', kind: 'arena', pos: v(), radius: 13 })
  const game = scene(map, 0)
  const target = game.arena.units[1]
  target.pos.set(0, 0, -distance)
  target.start('stun', 30)
  game.controls.key('KeyF', true)
  return { ...game, target }
}

test('a investida acelera, desacelera e completa no máximo 1,09 m no contato', () => {
  const { target, step, body, battle } = practice()
  const steps = []
  for (let i = 0; i <= 18; i++) {
    steps.push(step().assist)
    if (i < 18) assert.equal(target.hp, target.maxHp)
  }
  near(steps[0], 0)
  assert.ok(steps[1] < steps[8] && steps[8] > steps[17])
  assert.ok(Math.max(...steps) < .1)
  near(body.pos.z, -1.09)
  near(battle.chest.z, body.pos.z)
  assert.equal(target.hp, target.maxHp - 29)
  for (let i = 0; i < 20; i++) near(step().assist, 0)
})

test('se o alvo se aproximar, o passo encurta sem inverter a direção do golpe', () => {
  const { target, body, step } = practice()
  for (let i = 0; i < 4; i++) step()
  target.pos.z = -1.6
  for (let i = 4; i < 18; i++) step()
  near(body.pos.distanceTo(target.pos), 1.33)
  near(step().assist, 0)
  assert.equal(target.hp, target.maxHp - 29)
})

test('deslocamento lateral e recuo continuam livres junto ao Rastreador', () => {
  for (const key of ['KeyD', 'KeyS']) {
    const { body, controls, step, battle } = practice(.94)
    controls.key(key, true)
    for (let i = 0; i < 16; i++) near(step().assist, 0)
    assert.ok((key === 'KeyD' ? body.pos.x : body.pos.z) > .25)
    assert.ok(body.vel.length() > 2.4)
    assert.equal(battle.action, 'punch')
  }
})

test('o golpe segue seu eixo inicial e preserva o passo lateral do jogador', () => {
  const { body, controls, step, battle, target } = practice(3)
  step()
  target.pos.x = -2.5
  controls.key('KeyD', true)
  for (let i = 1; i <= 18; i++) step()
  assert.ok(body.pos.x > .28)
  near(body.pos.z, -1.09)
  near(battle.attackDir.x, 0)
  assert.equal(target.hp, target.maxHp)
})

test('a investida respeita barreira baixa, teto e beira de laje, mesmo com a mira livre', () => {
  const surfaces = [
    [floor, box(1, v(-2, 0, -.85), v(2, .5, -.75))],
    [floor, box(1, v(-2, 1.65, -.85), v(2, 3, -.75))],
    [box(0, v(-2, -2, -.45), v(2, 0, 2)), box(1, v(-2, -2, -5), v(2, 0, -2.7))],
  ]
  for (const solids of surfaces) {
    const { body, step, target } = practice(3.5, solids)
    for (let i = 0; i <= 25; i++) {
      step()
      assert.equal(body.mode, 'ground')
      assert.ok(body.pos.z >= -.45)
    }
    assert.ok(body.pos.z < -.25)
    assert.equal(target.hp, target.maxHp)
  }
})

test('salto, esquiva, recuo por dano, reinício e início de prova interrompem o avanço', () => {
  for (const reason of ['jump', 'dash', 'knockback', 'reset', 'trial']) {
    const { battle, controls, body, step } = practice()
    step()
    assert.ok(step().assist > 0)
    if (reason === 'jump') controls.key('Space', true)
    if (reason === 'dash') controls.key('KeyQ', true)
    if (reason === 'knockback') body.knockback(v(0, 4, 1))
    if (reason === 'reset') battle.reset(body)
    if (reason === 'trial') battle.disabled = true
    for (let i = 2; i <= 18; i++) {
      near(step().assist, 0)
      battle.disabled = false
    }
  }
})

test('a fila do combo conserva os dois socos e o chute no instante de contato', () => {
  const { battle, controls, step } = practice(2.8)
  const strikes = []
  for (let i = 0; i <= 109; i++) {
    controls.key('KeyF', i === 0 || i === 30 || i === 72)
    const { assist } = step()
    assert.ok(assist < .1)
    if (battle.events.some(e => e.type === 'hit')) strikes.push([i, battle.action, battle.side])
  }
  assert.deepEqual(strikes, [[18, 'punch', 'right'], [60, 'punch', 'left'], [109, 'kick', 'right']])
})
