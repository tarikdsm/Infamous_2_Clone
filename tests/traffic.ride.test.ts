import assert from 'node:assert/strict'
import test from 'node:test'
import { InstancedMesh } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { fleet, trafficState, type Vehicle } from '../src/traffic/drivers.ts'
import { createTraffic } from '../src/traffic/index.ts'
import { box, east, idle, near, v } from './motion.fixtures.ts'

const dt = 1 / 120

function setup(overhang = false) {
  const city = createCityLayout()
  // The opening admits the van, but a standing passenger would hit the beam.
  if (overhang) city.solids.push(box(99999, v(-4, 2.6, 25), v(1, 5, 25.15)))
  const world = new CollisionWorld(city), player = new MotionController(world)
  const state = trafficState(city, world)
  world.dynamic = state.colliders
  const van = state.cars.find(c => c.kind === 2 && c.z > 10 && c.z < 20 && Math.abs(c.x) < 3)!
  function tick(input = idle, allowRide = true, storm = 0) {
    player.step(input, dt)
    state.step(dt, player, storm, allowRide)
    assert.ok(world.canStand(player.pos, HERO_RADIUS, HERO_HEIGHT), 'player must not overlap any vehicle or wall')
  }
  function above(car: Vehicle, y = car.model.roof, along = 0, side = 0) {
    player.teleport(v(car.x + along * car.dx - side * car.dz, y + 0.002, car.z + along * car.dz + side * car.dx))
    state.advance(0, player, 0)
  }
  function anchor(car: Vehicle) {
    const x = player.pos.x - car.x, z = player.pos.z - car.z
    const length = Math.hypot(car.dx, car.dz)
    return [(x * car.dx + z * car.dz) / length, (z * car.dx - x * car.dz) / length]
  }
  return { world, player, van, state, tick, above, anchor }
}

test('carona | pousar no furgão em movimento, passar por curvas e voltar ao ponto inicial', () => {
  const { player, van, state, tick, above, anchor } = setup()
  above(van, van.model.roof + 1, 0.35, 0.22)
  player.vel.y = -4
  for (let i = 0; i < 30 && !state.riding; i++) tick()
  assert.ok(state.riding)
  assert.ok(van.mileage > 0.5 && van.speed > 3)
  const velocity = state.rideVelocity!
  const from = v()
  const [along, lateral] = anchor(van)
  let turned = false, stopped = false, resumed = false
  for (let i = 0; i < 120 * 90 && van.mileage < van.track.length + 2; i++) {
    from.copy(player.pos)
    tick()
    assert.equal(player.mode, 'ground')
    assert.ok(state.riding)
    near(player.pos.y, van.model.roof)
    near(player.vel.length(), 0)
    assert.equal(state.rideVelocity, velocity)
    near(velocity.x, (player.pos.x - from.x) / dt)
    near(velocity.z, (player.pos.z - from.z) / dt)
    const [a, b] = anchor(van)
    near(a, along, 0.002)
    near(b, lateral, 0.002)
    if (van.turn > 0.5) turned = true
    if (van.waiting > 0) stopped = true
    if (stopped && van.speed > 3) resumed = true
  }
  assert.ok(turned && stopped && resumed && van.mileage > van.track.length)
})

test('carona | impulso do veículo acompanha o salto lateral uma vez, sem arrastar depois', () => {
  const { player, van, state, tick, above } = setup()
  above(van)
  for (let i = 0; i < 60; i++) tick()
  const speed = van.speed, start = player.pos.clone()
  tick({ ...idle, move: east, jumpPressed: true })
  assert.equal(player.mode, 'air')
  assert.equal(state.riding, false)
  assert.equal(state.rideVelocity, undefined)
  assert.ok(speed > 4)
  near(player.vel.z, speed, 0.2)
  tick({ ...idle, move: east })
  assert.ok(player.vel.z < speed)
  for (let i = 0; i < 75; i++) tick({ ...idle, move: east })
  assert.ok(player.pos.x > start.x + 2.7 && player.pos.y > van.model.roof)
  assert.ok(player.pos.z > start.z + 0.5)
})

test('carona | guarda a cabeça sob obstáculo, freia e retoma quando a passagem fica livre', () => {
  const { player, van, state, tick, above } = setup(true)
  above(van)
  for (let i = 0; i < 4 * 120; i++) tick()
  assert.ok(van.speed === 0 && van.brakes && state.riding)
  assert.ok(player.pos.z < 25 - HERO_RADIUS && player.pos.z > 24.4)
  player.teleport(v(-12, 0, 30))
  state.advance(0, player, 0)
  assert.equal(state.riding, false)
  for (let i = 0; i < 240; i++) tick()
  assert.ok(van.z > 27 && van.speed > 2)
})

test('carona | em prova o motorista aguarda e o corpo não se desloca sem ação do jogador', () => {
  const { player, van, state, tick, above } = setup()
  above(van)
  const start = player.pos.clone()
  for (let i = 0; i < 240; i++) tick(idle, false)
  near(player.pos.x, start.x)
  near(player.pos.z, start.z)
  assert.equal(van.mileage, 0)
  assert.equal(state.riding, false)
})

test('carona | quinas do capô, placa do táxi e carga da picape não atravessam a cabine nas curvas', () => {
  for (const [kind, spot] of [[0, 'front'], [1, 'roof'], [1, 'sign'], [2, 'front'], [3, 'cargo']] as const) {
    const { player, state, tick, above, anchor } = setup()
    const car = state.cars.find(c => c.kind === kind && c.track.name === 'Mercado' && !c.turn)!
    const { cabinFront, cabinRear, length, bonnet, roof } = car.model
    const [along, y] = spot === 'front' ? [length / 2 - 0.2, bonnet]
      : spot === 'cargo' ? [cabinRear - 0.484, bonnet + 0.381]
      : spot === 'sign' ? [0.24, roof + 0.186] : [(cabinFront + cabinRear) / 2, roof]
    above(car, y, along, 0.1)
    for (let i = 0; i < 30 * 120 && car.mileage < 100; i++) {
      tick(idle, true, 1)
      near(player.pos.y, y)
      const [a, b] = anchor(car)
      near(a, along, 0.002)
      near(b, 0.1, 0.002)
    }
    assert.ok(car.mileage >= 100, `model ${kind} at ${spot} stopped after ${car.mileage} m`)
  }
})

test('carona | da rua ao furgão, salto lateral para o poste e saída pela rede sem reposicionar', () => {
  const { player, van, state, tick } = setup()
  const left = { ...idle, move: v(-1, 0, 0) }
  player.teleport(v(van.x + 2.2, 0, van.z + 0.39))
  state.advance(0, player, 0)
  tick({ ...left, jumpPressed: true })
  for (let i = 1; i < 72; i++) tick(left)
  assert.ok(state.riding)
  for (let i = 0; i < 1600 && player.pos.z < 43.6; i++) tick()
  assert.ok(state.riding)
  assert.ok(van.mileage > 29)
  const events: string[] = []
  for (let i = 0; i < 330; i++) {
    tick(i === 0 ? { ...left, jumpPressed: true } : left)
    events.push(...player.events)
  }
  assert.deepEqual(events, ['jump', 'pole', 'mantle', 'wire'])
  assert.equal(player.mode, 'wire')
  assert.equal(state.rideVelocity, undefined)
})

test('colisão em curva | raio, normal, bloqueio e separação seguem a lateral verdadeira do veículo', () => {
  const { state, van, world, player } = setup()
  for (let i = 0; i < 24000 && Math.abs(van.dx * van.dz) < 0.49; i++) state.step(dt, player, 0)
  assert.ok(Math.abs(van.dx * van.dz) > 0.48)
  player.teleport(v(van.x, 5, van.z))
  state.advance(0, player, 0)
  const outward = v(-van.dz, 0, van.dx).normalize()
  const centre = v(van.x, 1.5, van.z)
  const p = centre.clone().addScaledVector(outward, 2.8)
  const hit = world.raycast(p, outward.clone().negate(), 4)!
  assert.ok(hit.solidId < 0)
  near(hit.distance, 2.8 - van.model.width * 0.442)
  near(hit.normal.dot(outward), 1)
  world.moveBody(p, outward.clone().multiplyScalar(-5), HERO_RADIUS, HERO_HEIGHT)
  near(p.distanceTo(centre), van.model.width * 0.442 + HERO_RADIUS)
  p.addScaledVector(outward, -0.1)
  assert.ok(!world.canStand(p, HERO_RADIUS, HERO_HEIGHT))
  world.moveBody(p, v(), HERO_RADIUS, HERO_HEIGHT)
  near(p.distanceTo(centre), van.model.width * 0.442 + HERO_RADIUS)
  assert.ok(world.canStand(p, HERO_RADIUS, HERO_HEIGHT))
})

test('apresentação | a fração da câmera move a malha, sem alterar colisões ou avançar a personagem', () => {
  const city = createCityLayout(), world = new CollisionWorld(city)
  const van = fleet(city, world).find(c => c.kind === 2 && c.z > 10 && c.z < 20 && Math.abs(c.x) < 3)!
  const traffic = createTraffic(city, world), player = new MotionController(world)
  world.dynamic = traffic.colliders
  player.teleport(v(van.x, van.model.roof, van.z))
  traffic.update(0, 0, player.pos, player, 'high', 0, 0)
  player.step(idle, dt)
  traffic.step(dt, player, 0)
  assert.ok(traffic.riding)
  const current = player.pos.clone()
  const floor = world.groundAt(current.x, current.z, current.y)
  assert.ok(floor && floor.solidId < 0)
  for (const alpha of [0, 0.25, 0.5, 1]) {
    traffic.present(dt, current, 'high', 0, 0, alpha)
    const z = van.z + (current.z - van.z) * alpha
    let found = false
    for (const mesh of traffic.root.children) {
      if (!(mesh instanceof InstancedMesh)) continue
      for (let i = 0; i < mesh.count; i++) {
        const e = mesh.instanceMatrix.array
        if (Math.abs(e[16*i+12] - van.x) < 1e-5 && Math.abs(e[16*i+14] - z) < 1e-5) found = true
      }
    }
    assert.ok(found)
    assert.ok(current.equals(player.pos))
    assert.deepEqual(world.groundAt(current.x, current.z, current.y), floor)
  }
  traffic.update(0, dt, current, player, 'high', 0, 0)
  assert.equal(traffic.rideVelocity, undefined)
  traffic.dispose()
})

test('travessias com carona ativa | correr, saltar, mergulhar e impulsionar junto aos quatro modelos', () => {
  const { player, world, state, tick } = setup()
  let seed = 43977, tested = 0
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const kinds = new Set<number>()
  for (let i = 0; i < 100; i++) {
    const car = state.cars[Math.floor(random() * state.cars.length)]
    const across = (1.5 + random() * 2) * (random() > 0.5 ? 1 : -1)
    const along = random() * 6 - 2
    const pos = v(car.x + car.dx * along - car.dz * across, 0, car.z + car.dz * along + car.dx * across)
    if (!world.canStand(pos, HERO_RADIUS, HERO_HEIGHT)) continue
    player.teleport(pos)
    state.advance(0, player, 0)
    if (!world.canStand(pos, HERO_RADIUS, HERO_HEIGHT)) continue
    const move = v(car.dz * Math.sign(across), 0, -car.dx * Math.sign(across))
    const steps = 25 + Math.floor(random() * 100), method = i % 5
    kinds.add(car.kind)
    tested++
    for (let n = 0; n < 190; n++) {
      tick({ ...idle, move: n < steps ? move : idle.move, sprint: i % 2 === 1, jumpPressed: !n && method < 3,
        dashPressed: !n && method === 3, slamPressed: n === 47 && method === 2 }, true, i % 2)
    }
  }
  assert.equal(kinds.size, 4)
  assert.ok(tested >= 90)
})
