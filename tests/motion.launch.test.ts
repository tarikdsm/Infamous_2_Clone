import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import type { CityLayout, MotionEvent, MotionInput } from '../src/contracts.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { trafficState } from '../src/traffic/drivers.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const dt = 1 / 120
const launch = { launchPressed: true, jumpPressed: true }
const run = { move: north, sprint: true }

function setup(city: CityLayout = layout()) {
  const world = new CollisionWorld(city), player = new MotionController(world)
  const events: MotionEvent[] = []
  function step(input: Partial<MotionInput> = {}, ticks = 1) {
    const controls = { ...idle, ...input }
    for (let i = 0; i < ticks; i++) {
      player.step(controls, dt)
      events.push(...player.events)
      assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT), player.pos.toArray().join(', '))
      assert.ok(Number.isFinite(player.vel.lengthSq()))
    }
  }
  return { player, world, step, events }
}

test('Ascensão | um toque rende 16 m, sem disparar o salto comum nem guardar reativação', () => {
  const { player, step, events } = setup()
  step(launch)
  assert.deepEqual(player.events, ['launch'])
  assert.equal(player.mode, 'air')
  let peak = 0, peakTick = 0
  for (let i = 2; i < 360; i++) {
    step(launch) // even a stale request held past landing cannot repeat
    if (player.pos.y > peak) { peak = player.pos.y; peakTick = i }
  }
  near(peak, 16.05, .02)
  near(peakTick * dt, 1.11, .01)
  assert.deepEqual(events, ['launch', 'land'])
  assert.equal(player.mode, 'ground')
  step()
  step({ launchPressed: true })
  assert.deepEqual(player.events, ['launch'])
  player.teleport(v())
  step({ jumpPressed: true })
  assert.deepEqual(player.events, ['jump'])
  step({}, 48)
  assert.ok(player.pos.y > 2 && player.pos.y < 2.25)
})

test('Ascensão | não parte de queda, tolerância da borda, parede ou comando antecipado', () => {
  const edge = box(1, v(-5, 0, 0), v(5, 4, 5))
  const { player, step, events } = setup(layout([floor, edge], v(0, 4, .2)))
  step(run, 19)
  assert.equal(player.mode, 'air')
  step({ launchPressed: true })
  assert.ok(player.vel.y <= 0)
  player.teleport(v(0, .06, -2))
  step(launch)
  step({}, 24)
  assert.equal(player.mode, 'ground')
  step({ move: v(0, 0, 1) }, 48)
  assert.equal(player.mode, 'climb')
  step({ launchPressed: true })
  assert.equal(player.mode, 'climb')
  assert.ok(!events.includes('launch') && !events.includes('jump'))
})

test('Ascensão | direção analógica, planeio no ápice, impulso e impacto conservam o pico', () => {
  const { player, step, events } = setup()
  step({ ...launch, jumpHeld: true })
  step({ move: v(.5), jumpHeld: true }, 75)
  near(player.vel.x, 3.25)
  assert.equal(player.mode, 'air')
  step({ ...run, jumpHeld: true }, 114)
  assert.equal(player.mode, 'glide')
  near(player.vel.z, -14)
  assert.deepEqual(events, ['launch', 'glide'])
  step({ ...run, dashPressed: true })
  step({}, 21)
  assert.equal(player.mode, 'air')
  step({ slamPressed: true })
  for (let i = 0; i < 100 && !player.events.includes('slam'); i++) step()
  near(player.slamDrop, 16.05, .02)
  assert.deepEqual(events, ['launch', 'glide', 'dash', 'slam'])
})

test('Ascensão | o cilindro inteiro recusa um teto baixo e o salto comum continua disponível', () => {
  const beam = box(1, v(HERO_RADIUS - .01, HERO_HEIGHT + .35, -1), v(1, HERO_HEIGHT + .36, 1))
  const { player, step, events } = setup(layout([floor, beam]))
  step(launch)
  step({}, 32)
  near(player.pos.y, 0)
  assert.deepEqual(events, [])
  step({ jumpPressed: true })
  assert.deepEqual(player.events, ['jump'])
  step({}, 60)
  assert.equal(player.mode, 'ground')
  assert.deepEqual(events, ['jump', 'land'])
})

test('Ascensão | o teto de 1 mm interrompe a subida na altura correta e libera planeio', () => {
  const h = 8.154
  const beam = box(1, v(-6, HERO_HEIGHT + h, -6), v(6, HERO_HEIGHT + h + .001, 6))
  const { player, step, events } = setup(layout([floor, beam]))
  step(launch)
  for (let i = 0; i < 120 && player.vel.y > 0; i++) step()
  near(player.pos.y, h)
  near(player.vel.y, 0)
  step({ jumpHeld: true })
  assert.deepEqual(events, ['launch', 'glide'])
  step({}, 120)
  assert.equal(player.mode, 'ground')
})

test('Ascensão | sobe rente à fachada sem atravessar a lateral nem virar escalada antes do ápice', () => {
  const terrace = box(1, v(3, 0, -5), v(40, 13, 5))
  const { player, step, events } = setup(layout([floor, terrace]))
  step({ ...launch, move: east, sprint: true })
  step({ move: east, sprint: true }, 62)
  near(player.pos.x, 3 - HERO_RADIUS)
  assert.ok(player.pos.y < 13)
  step({ move: east, sprint: true }, 150)
  assert.deepEqual(events, ['launch', 'land'])
  near(player.pos.y, 13)
  assert.ok(player.pos.x > 10)
})

test('Ascensão | parte do cabo em corrida, conserva a velocidade alinhada e deixa o fio para trás', () => {
  const { player, step, events } = setup(createCityLayout())
  step(run, 175)
  assert.equal(player.mode, 'wire')
  assert.ok(player.vel.length() > 17)
  const origin = player.pos.clone()
  step({ ...launch, ...run })
  assert.equal(player.wireId, null)
  assert.ok(player.support.lengthSq() === 0)
  assert.ok(player.vel.z < -17)
  step({ ...run, jumpHeld: true }, 160)
  assert.equal(player.mode, 'glide')
  assert.ok(origin.z - player.pos.z > 18)
  assert.ok(player.pos.y - origin.y > 15)
  assert.deepEqual(events.slice(events.indexOf('launch')), ['launch', 'glide'])

  // Halving a stick deflection also halves initial carry before air steering.
  const half = setup(createCityLayout())
  half.step(run, 175)
  const speed = -half.player.vel.z
  half.step({ ...launch, sprint: true, move: v(0, 0, -.5) })
  near(-half.player.vel.z, speed * .5 - 27 * dt)
})

test('Ascensão | soltar a direção em movimento devolve Íris ao próprio cabo só na descida', () => {
  const { player, step } = setup(createCityLayout())
  step(run, 175)
  const origin = player.pos.clone(), wire = player.wireId
  assert.notEqual(wire, null)
  step(launch)
  for (let i = 0; i < 260; i++) {
    step()
    assert.equal(player.wireId, null)
  }
  step({}, 24)
  assert.equal(player.wireId, wire)
  near(player.pos.distanceTo(origin), 0)
  step(launch)
  step({ drop: true }, 282)
  assert.ok(player.pos.y < origin.y)
  assert.equal(player.wireId, null)
})

test('Ascensão | da rua passa pelo cabo na subida e captura na descida', () => {
  const line = { id: 15, a: v(0, 9, -30), b: v(0, 9, 30), sag: 1 }
  const { player, step, events } = setup(layout([floor], v(), [line]))
  step(launch)
  step({}, 132)
  assert.equal(player.mode, 'air')
  assert.deepEqual(events, ['launch'])
  step({}, 120)
  assert.equal(player.wireId, line.id)
  near(player.pos.y, 8)
  assert.deepEqual(events, ['launch', 'wire'])
})

test('Ascensão | retorna ao próprio apoio em todos os cabos e caixas da planta, inclusive nos telhados', () => {
  const city = createCityLayout()
  const { player, step } = setup(city)
  const sources = city.solids.filter(s => s.energized)
  assert.ok(city.wires.length >= 202 && sources.length >= 32)
  let open=0,covered=0
  for (const wire of city.wires) {
    const middle = wire.a.clone().lerp(wire.b, .5)
    middle.y -= wire.sag
    player.teleport(middle.clone().add(v(0, .12)))
    step()
    assert.equal(player.wireId, wire.id)
    const ceiling=Math.min(...city.solids.filter(s=>
      s.min.y>middle.y && Math.hypot(Math.max(0,s.min.x-middle.x,middle.x-s.max.x),
      Math.max(0,s.min.z-middle.z,middle.z-s.max.z))<HERO_RADIUS
    ).map(s=>s.min.y))
    const clearance=ceiling-HERO_HEIGHT-middle.y
    step(launch)
    assert.equal(player.events.includes('launch'),clearance>=1.2,'partida no fio '+wire.id)
    let peak=player.pos.y
    for(let i=0;i<132;i++){
      step()
      peak=Math.max(peak,player.pos.y)
    }
    near(peak-middle.y,clearance<1.2?0:Math.min(clearance,16.05),.02)
    if(clearance<16.05)covered++
    else open++
    step({}, 150)
    assert.equal(player.wireId, wire.id)
    near(player.pos.distanceTo(middle), 0)
  }
  assert.ok(open>=193 && covered>=2)
  for (const box of sources) {
    const top = box.min.clone().lerp(box.max, .5).setY(box.max.y)
    player.teleport(top)
    step(launch)
    step({}, 132)
    near(player.pos.y - top.y, 16.05, .02)
    step({}, 150)
    assert.equal(player.mode, 'ground')
    near(player.pos.distanceTo(top), 0)
  }
})

test('Ascensão | respeita a soltura, a prioridade de impulso ou impacto e a perda de um chão móvel', () => {
  const { player, world, step, events } = setup()
  step({ ...launch, drop: true })
  assert.equal(player.mode, 'ground')
  step()
  step({ ...launch, dashPressed: true })
  assert.deepEqual(events, ['dash'])
  player.teleport(v(0, 4))
  step({ ...launch, slamPressed: true })
  assert.equal(player.mode, 'slam')
  step({}, 40)
  assert.deepEqual(events, ['dash', 'slam'])
  world.dynamic = [{ ...box(-1, v(-2, 0, -2), v(2, 2, 2), false), radius: 0 }]
  player.teleport(v(0, 2))
  assert.equal(player.mode, 'ground')
  world.dynamic = []
  step(launch)
  assert.equal(player.mode, 'air')
  assert.ok(player.vel.y <= 0)
  assert.ok(!events.includes('launch'))
})

test('Ascensão | outro toque sem apoio é ignorado e a colisão com uma parede retoma após o ápice', () => {
  const wall = box(1, v(.45, 0, -2), v(.46, 23, 2))
  const { player, step, events } = setup(layout([floor, wall]))
  step({ ...launch, move: east })
  step({ move: east }, 63)
  step({ ...launch, move: east })
  step({ move: east }, 68)
  near(player.pos.y, 16.05, .02)
  near(player.pos.x, .45 - HERO_RADIUS)
  assert.equal(player.mode, 'air')
  step({ move: east }, 12)
  assert.equal(player.mode, 'climb')
  assert.deepEqual(events, ['launch', 'climb'])
})

test('Ascensão | sai da lateral de todos os postes reais, mesmo com a direção pressionada contra o poste', () => {
  const city = createCityLayout()
  const { player, step } = setup(city)
  for (const post of city.poles) {
    player.teleport(post.base.clone().add(v(0, 0, 1)))
    step(run, 28)
    assert.equal(player.mode, 'pole', String(post.id))
    const height = player.pos.y
    step({ ...run, ...launch })
    assert.deepEqual(player.events, ['launch'])
    step(run, 132)
    assert.equal(player.mode, 'air')
    near(player.pos.y - height, 16.05, .02)
  }
})

test('Ascensão | solta um furgão em movimento sem arrasto nem sobreposição com trânsito ativo', () => {
  const city = createCityLayout()
  const { player, world } = setup(city)
  const traffic = trafficState(city, world)
  world.dynamic = traffic.colliders
  const van = traffic.cars.find(c => c.kind === 2 && c.z > 10 && c.z < 20 && Math.abs(c.x) < 3)!
  player.teleport(v(van.x, van.model.roof + .002, van.z))
  traffic.advance(0, player, 0)
  function tick(input: Partial<MotionInput> = {}) {
    player.step({ ...idle, ...input }, dt)
    traffic.step(dt, player, 0)
    assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT))
  }
  for (let i = 0; i < 56; i++) tick()
  assert.ok(traffic.riding && van.speed > 4)
  const start = player.pos.clone()
  tick(launch)
  assert.ok(!traffic.riding)
  for (let i = 0; i < 132; i++) tick()
  near(player.pos.y - start.y, 16.05, .02)
  near(player.pos.x, start.x)
  near(player.pos.z, start.z)
  assert.ok(van.z - start.z > 4)
})
