import assert from 'node:assert/strict'
import test from 'node:test'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import type { MachineKind } from '../src/contracts.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { defaults } from '../src/save.ts'
import { box, floor, idle, layout, v } from './motion.fixtures.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const dt = 1 / 120

/** Gameplay-only fixture. Camera and devices update once per frame, combat once per tick. */
function encounter(id: string) {
  const controls = new Controls()
  const body = new MotionController(world)
  const camera = new FollowCamera(world)
  const battle = new Combat(world, city)
  const arena = battle.arenas.find(a => a.mark.id === id)!
  body.teleport(arena.mark.pos)
  battle.reset(body)
  camera.snap(body.pos, .52)
  const motion = { ...idle, move: v(), look: v() }
  const input: BattleInput = {
    origin: v(), direction: v(), aim: false, shoot: false, melee: false,
    pulse: false, drain: false, lock: false, assist: true, pad: false,
  }

  function step(frameDt = dt) {
    const ground = body.mode === 'ground'
    const melee = controls.press('melee')
    worldMove(motion.move, controls.moveX, controls.moveZ, camera.yaw)
    worldMove(motion.look, 0, -1, camera.yaw)
    input.aim = controls.held('aim')
    if (ground && input.aim) motion.move.multiplyScalar(.7)
    if (ground && (battle.action === 'punch' || battle.action === 'kick')) motion.move.multiplyScalar(.38)
    motion.jumpPressed = controls.press('jump')
    motion.jumpHeld = controls.held('jump')
    motion.slamPressed = melee && !ground
    body.step(motion, dt)
    camera.aimRay(body, frameDt, input.aim, input.origin, input.direction)
    input.shoot = controls.press('shoot') || controls.held('shoot')
    input.melee = melee && ground
    input.lock = controls.press('lock')
    input.switchTarget = controls.consumeTargetSwitch()
    input.pad = controls.device !== 'keys'
    input.pulse = controls.press('pulse')
    input.drain = controls.held('drain')
    battle.step(dt, body, input)
    controls.endTick()
  }
  return { controls, body, camera, battle, arena, input, step }
}

function dualSense() {
  const axes = [0, 0, 0, 0]
  const buttons = Array.from({ length: 18 }, () => ({ pressed: false, value: 0, touched: false }))
  const pad = {
    id: 'DualSense Wireless Controller', mapping: 'standard', index: 0, connected: true, axes, buttons,
  } as unknown as Gamepad
  return { axes, buttons, pad }
}

const encounters = [
  { id: 'mercado', waves: 2, kills: { hunter: 4, wasp: 2, warden: 0 } },
  { id: 'docas', waves: 2, kills: { hunter: 2, wasp: 3, warden: 1 } },
  { id: 'usina', waves: 3, kills: { hunter: 4, wasp: 3, warden: 3 } },
]

for (const expected of encounters) {
  test(expected.id + ' | a onda inicial alcança o grupo, repetir parado deixa as Vespas fora do alcance', () => {
    const { controls, battle, arena, step } = encounter(expected.id)
    const wasps = arena.units.filter(u => u.kind === 'wasp')
    let pulses = 0
    for (let tick = 0; tick < 120 * 35 && !arena.completed && battle.health > 0; tick++) {
      controls.key('KeyE', tick % 24 === 0)
      step()
      if (battle.events.some(e => e.type === 'pulse')) pulses++
      if (tick === 0) {
        assert.equal(battle.energy, 65)
        assert.ok(arena.units.every(u => u.hp < u.maxHp && u.mode === 'stun'))
      }
    }
    assert.ok(pulses >= 2)
    assert.ok(wasps.some(u => u.hp > 0))
    assert.equal(arena.wave, 0)
    assert.equal(arena.completed, false)
  })

  for (const device of ['keys', 'ps']) for (const hz of [30, 60, 120]) {
    test(`${expected.id} | todas as ondas, ${device}, câmera a ${hz} Hz`, t => {
      const { controls, body, camera, battle, arena, step } = encounter(expected.id)
      const { pad, buttons, axes } = dualSense()
      const kills: Record<MachineKind, number> = { hunter: 0, wasp: 0, warden: 0 }
      const phases: string[] = []
      let bolts = 0, blows = 0, minHealth = 100
      const ticks = 120 / hz
      for (let tick = 0; tick < 120 * 45 && !arena.completed && battle.health > 0; tick++) {
        if (tick % ticks === 0) {
          // Rotate to search. Only the currently locked target guides movement and attack choice.
          const target = battle.locked
          const distance = target?.pos.distanceTo(body.pos) ?? Infinity
          const advance = !!target && distance > 2
          const lock = !target && tick % 12 === 0
          const punch = distance < 3.3 && tick % 24 === 0
          const shoot = !!target && distance >= 3.3
          if (device === 'keys') {
            controls.key('ArrowRight', !target)
            controls.key('KeyX', lock)
            controls.key('KeyW', advance)
            controls.key('Mouse0', shoot)
            controls.key('KeyF', punch)
          } else {
            axes[1] = advance ? -1 : 0
            axes[2] = target ? 0 : .9
            buttons[11].pressed = lock
            buttons[2].pressed = punch
            buttons[7].value = shoot ? .57 : 0
            controls.poll([pad])
          }
          camera.input(controls, 1 / hz, defaults, false, !!battle.locked)
        }
        step(1 / hz)
        if ((tick + 1) % ticks === 0) camera.frame(body, 1 / hz, false, battle.locked?.center() ?? null, 0)
        minHealth = Math.min(minHealth, battle.health)
        assert.ok(world.canStand(body.pos, HERO_RADIUS, HERO_HEIGHT))
        assert.ok(battle.energy >= 0 && battle.energy <= 100)
        for (const event of battle.events) {
          if (event.type === 'kill') kills[event.unit!.kind]++
          if (event.type === 'bolt') bolts++
          if (event.type === 'melee') blows++
          if (event.type === 'begin' || event.type === 'wave' || event.type === 'clear') phases.push(event.type)
          if (event.type === 'clear') assert.equal(event.value, arena.time)
        }
      }
      t.diagnostic(`${arena.time.toFixed(2)} s, vida mínima ${minHealth.toFixed(1)}, ${bolts} tiros, ${blows} golpes`)
      assert.equal(controls.device, device)
      assert.ok(arena.completed && !battle.active && minHealth > 0)
      assert.ok(bolts > 0 && blows > 0)
      assert.deepEqual(kills, expected.kills)
      assert.deepEqual(phases, ['begin', ...Array(expected.waves - 1).fill('wave'), 'clear'])
      assert.equal(battle.health, 100)
      assert.equal(battle.energy, 100)
      assert.equal(battle.locked, null)
    })
  }
}

test('Mercado | avançar após a onda e acertar um golpe recupera carga antes da recarga passiva', () => {
  const { controls, body, camera, battle, step } = encounter('mercado')
  for (let tick = 0; tick < 120 * 2; tick++) {
    const distance = battle.locked?.pos.distanceTo(body.pos) ?? Infinity
    controls.key('KeyE', tick === 0)
    controls.key('KeyX', tick === 0)
    controls.key('KeyW', distance > 2)
    controls.key('KeyF', distance < 3.4 && tick % 24 === 0)
    camera.input(controls, dt, defaults, false, !!battle.locked)
    step()
    camera.frame(body, dt, false, battle.locked?.center() ?? null, 0)
    if (battle.action === 'punch' && battle.events.some(e => e.type === 'hit')) {
      assert.ok(battle.cooldown > 0)
      assert.equal(battle.energy, 77)
      return
    }
  }
  assert.fail('Faltou contato após avançar')
})

test('Mercado | expirar o confronto solta a mira e o novo disparo atinge uma máquina válida', () => {
  const { controls, body, camera, battle, arena, step } = encounter('mercado')
  body.teleport(v(-4, 0, 52))
  const old = arena.units[0]
  const delta = old.center().clone().sub(body.pos)
  camera.snap(body.pos, Math.atan2(delta.x, -delta.z), 0)
  controls.key('KeyX', true)
  controls.key('Mouse0', true)
  step()
  assert.equal(battle.locked, old)
  assert.ok(arena.active && old.hp < old.maxHp)
  controls.key('KeyX', false)
  controls.key('Mouse0', false)
  for (let i = 0; arena.active && i < 620; i++) {
    step()
    camera.frame(body, dt, false, battle.locked?.center() ?? null, 0)
  }
  assert.ok(!arena.active && !arena.units.includes(old))
  assert.equal(battle.locked, null)
  assert.equal(battle.target, null)
  controls.key('KeyX', true)
  controls.key('Mouse0', true)
  step()
  const hit = battle.events.find(e => e.type === 'hit')
  assert.ok(hit?.unit && arena.units.includes(hit.unit))
})

for (const hz of [30, 60, 120, 144, 240]) {
  test(`Mercado | troca lateral única e retorno ao giro livre a ${hz} Hz`, () => {
    for (const device of ['keys', 'wheel', 'ps']) for (const side of [-1, 1]) {
      const { controls, battle, arena, camera, body, step } = encounter('mercado')
      const { buttons, axes, pad } = dualSense()
      const desired = side > 0 ? 0 : 2
      let ticks = 0
      const trace: number[] = []
      function frame() {
        if (device === 'ps') controls.poll([pad])
        camera.input(controls, 1 / hz, defaults, controls.held('aim'), !!battle.locked)
        ticks += 120
        while (ticks >= hz) {
          ticks -= hz
          step(1 / hz)
          const selected = battle.locked?.index
          if (selected !== undefined && trace.at(-1) !== selected) trace.push(selected)
        }
        camera.frame(body, 1 / hz, controls.held('aim'), battle.locked?.center() ?? null, 0)
      }
      const lock = (down: boolean) => {
        if (device === 'ps') buttons[11].pressed = down
        else controls.key('KeyX', down)
      }
      if (device === 'ps') buttons[6].value = .45
      lock(true)
      frame()
      lock(false)
      for (let i = 0; i < hz / 4; i++) frame()
      assert.equal(battle.locked?.index, 1)
      if (device === 'keys') controls.key(side > 0 ? 'ArrowRight' : 'ArrowLeft', true)
      if (device === 'wheel') controls.wheel(side * 100)
      if (device === 'ps') axes[2] = side * .92
      for (let i = 0; i < hz / 2; i++) frame()
      assert.deepEqual(trace, [1, desired], device)
      const uv = arena.units[desired].center().clone().project(camera.camera)
      assert.ok(Math.abs(uv.x) < .1, `${device}, lado ${side}, erro horizontal ${uv.x}`)
      lock(true)
      frame()
      lock(false)
      for (let i = 0; i < 3; i++) frame()
      assert.equal(battle.locked, null)
      const yaw = camera.yaw
      for (let i = 0; i < hz / 8; i++) frame()
      if (device !== 'wheel') assert.ok((camera.yaw - yaw) * side > .15)
    }
  })
}

test('mira travada continua no centro quando uma parede encurta o braço da câmera', () => {
  const body = { pos: v(), vel: v(), mode: 'ground' as const }
  const target = v(0, .85, -4)
  for (const z of [.321, .7, 1.4]) {
    const wall = box(1, v(-4, 0, z), v(4, 8, z + .25))
    const rig = new FollowCamera(new CollisionWorld(layout([floor, wall])))
    rig.snap(body.pos)
    for (const shoulder of [1, -1]) {
      rig.shoulder = shoulder
      for (let i = 0; i < 120; i++) rig.frame(body, dt, true, target, 0)
      const uv = target.clone().project(rig.camera)
      const pixels = Math.hypot(960 * uv.x, 540 * uv.y)
      assert.ok(rig.camera.position.z < z && rig.distance < 2)
      assert.ok(pixels < 2, `ombro ${shoulder}, parede a ${z} m, desvio de ${pixels} px`)
    }
  }
})

test('mira livre | girar e disparar no mesmo quadro acerta a máquina sob a mira', () => {
  for (const assist of [false, true]) for (const shoulder of [1, -1]) {
    const { controls, body, camera, battle, arena, input, step } = encounter('mercado')
    const target = arena.units[1]
    input.assist = assist
    camera.shoulder = shoulder
    // Calibrate where the target projects to screen centre. No target lock during the shot.
    for (let n = 0; n < 120; n++) camera.frame(body, dt, true, target.center(), 0)
    const turn = shoulder * (assist ? .5 : .3)
    camera.snap(body.pos, camera.yaw - turn, camera.pitch + .1)
    for (let n = 0; n < 120; n++) camera.frame(body, dt, true, null, 0)
    controls.key('Mouse2', true)
    controls.key('Mouse0', true)
    controls.mouseX = turn / (.00235 * .65)
    controls.mouseY = .1 / (.00235 * .65)
    camera.input(controls, 1 / 60, defaults, true)
    step(1 / 60)
    camera.frame(body, 1 / 60, true, null, 0)
    const uv = target.center().clone().project(camera.camera)
    assert.ok(Math.hypot(960 * uv.x, 540 * uv.y) < 2)
    assert.equal(battle.locked, null)
    assert.ok(target.hp < target.maxHp, `assistência ${assist}, ombro ${shoulder}`)
  }
})

test('mira livre | quatro passos físicos preveem a mesma câmera sem acumular zoom ou furar a parede', () => {
  const wall = box(1, v(-4, 0, 1.2), v(4, 8, 1.5))
  const rig = new FollowCamera(new CollisionWorld(layout([floor, wall])))
  const body = { pos: v(), vel: v(), mode: 'ground' as const }
  rig.snap(body.pos, Math.PI / 2)
  const previousEye = rig.camera.position.clone()
  const previousDistance = rig.distance
  const controls = new Controls()
  controls.mouseX = -Math.PI / (2 * .00235 * .65)
  rig.input(controls, 1 / 30, defaults, true)
  const eye = v(), direction = v()
  for (let i = 0; i < 4; i++) {
    rig.aimRay(body, 1 / 30, true, eye, direction)
    assert.equal(rig.zoom, 0)
    assert.equal(rig.distance, previousDistance)
    assert.ok(rig.camera.position.equals(previousEye))
    assert.ok(eye.z > 0 && eye.z < 1.2)
  }
  rig.frame(body, 1 / 30, true, null, 0)
  assert.ok(eye.distanceTo(rig.camera.position) < 1e-6)
  assert.ok(direction.distanceTo(rig.front) < 1e-6)
})

test('troca de dispositivo e pausa não repetem o golpe nem disparam com gatilhos soltos', () => {
  const { controls, battle, step } = encounter('mercado')
  const { pad, buttons } = dualSense()
  controls.setPlaying(true)
  controls.key('KeyF', true)
  controls.key('Mouse1', true)
  controls.key('KeyF', false)
  assert.ok(controls.held('melee'))
  step()
  assert.equal(battle.action, 'punch')
  controls.key('Mouse1', false)
  buttons[2].pressed = true
  buttons[6].value = buttons[7].value = .55
  controls.poll([pad])
  assert.equal(controls.device, 'ps')
  assert.ok(controls.held('aim') && controls.held('shoot'))
  controls.setPlaying(false)
  buttons[2].pressed = false
  buttons[6].value = buttons[7].value = 0
  controls.poll([pad])
  controls.setPlaying(true)
  for (let i = 0; i < 90; i++) {
    step()
    assert.ok(!battle.events.some(e => e.type === 'melee' || e.type === 'bolt'))
  }
  controls.key('Mouse0', true)
  controls.poll([pad])
  step()
  assert.equal(controls.device, 'keys')
  assert.ok(battle.events.some(e => e.type === 'bolt'))
})

test('salto do chão e impacto aéreo produzem um único pulso de dano no pouso', () => {
  const { controls, body, battle, step } = encounter('usina')
  controls.key('Space', true)
  step()
  controls.key('Space', false)
  for (let i = 0; i < 40; i++) step()
  assert.ok(body.pos.y > 1.8)
  controls.key('KeyF', true)
  let impacts = 0
  for (let i = 0; i < 60; i++) {
    step()
    if (battle.events.some(e => e.type === 'slam')) {
      assert.equal(body.mode, 'ground')
      assert.ok(battle.events.some(e => e.type === 'hit'))
      impacts++
    }
  }
  assert.equal(impacts, 1)
})

test('impacto | o mergulho curto perde força e o ataque no fim do planeio conserva a queda', () => {
  function strike(height: number, glide = false) {
    const { body, arena, battle, controls, step } = encounter('usina')
    body.teleport(arena.mark.pos.clone().setY(height))
    // Keep one target close enough to compare even the smallest impact.
    const hunter = arena.units[0]
    hunter.pos.copy(arena.mark.pos).add(v(0, 0, -1.6))
    if (glide) {
      controls.key('Space', true)
      for (let i = 0; body.pos.y > 1 && i < 600; i++) step()
      assert.equal(body.mode, 'glide')
      assert.ok(body.pos.y < 1)
    }
    controls.key('KeyF', true)
    for (let i = 0; i < 100; i++) {
      step()
      const pulse = battle.events.find(e => e.type === 'slam')
      if (pulse) return { radius: pulse.value!, damage: hunter.maxHp - hunter.hp, kills: arena.units.filter(u => u.hp <= 0).length }
    }
    assert.fail('faltou o impacto')
  }
  const low = strike(.087)
  const jump = strike(2.15)
  const roof = strike(9)
  assert.ok(low.radius < jump.radius && jump.radius < roof.radius)
  assert.ok(low.damage > 0 && low.damage < jump.damage && jump.damage < roof.damage)
  assert.equal(low.kills, 0)
  assert.ok(roof.kills > 0)
  assert.equal(roof.radius, strike(9, true).radius)
})

test('parede atrás de Íris | o ombro deixa o alvo livre sem zoom e respeita a quina', () => {
  const back = box(1, v(-4, 0, 1.8), v(4, 8, 2))
  const side = box(2, v(.54, 0, -2), v(.75, 8, 2))
  const body = { pos: v(), vel: v(), mode: 'ground' as const }
  for (const corner of [false, true]) {
    const scene = new CollisionWorld(layout(corner ? [floor, back, side] : [floor, back]))
    const rig = new FollowCamera(scene)
    rig.snap(body.pos)
    const target = v(0, .85, -20)
    for (const shoulder of [1, -1]) {
      rig.shoulder = shoulder
      for (let i = 0; i < 120; i++) rig.frame(body, dt, false, target, 0)
      const arm = rig.camera.position.clone().sub(rig.focus)
      const lateral = arm.dot(rig.right) * shoulder
      const uv = target.clone().project(rig.camera)
      assert.ok(Math.hypot(960 * uv.x, 540 * uv.y) < 2)
      assert.equal(scene.raycast(rig.focus, arm, arm.length(), .205), null)
      if (!corner || shoulder < 0) assert.ok(lateral >= .46, `afastamento lateral ${lateral}`)
    }
  }
})
