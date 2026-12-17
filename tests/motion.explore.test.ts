import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/index.ts'
import { ships, terminals } from '../src/city/port.ts'
import type { CityLayout, MotionInput } from '../src/contracts.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const map = createCityLayout()
const water = map.waterY + .1
const south = v(0, 0, 1)
const facade = box(1, v(-2, 0, -4), v(2, 8, 0))

function simulate(city: CityLayout, start = city.spawn) {
  const world = new CollisionWorld(city)
  const p = new MotionController(world)
  if (start !== city.spawn) p.teleport(start)
  function step(move = idle.move, count = 1, action: Partial<MotionInput> = {}) {
    const input = { ...idle, move, sprint: true, ...action }
    for (let i = 0; i < count; i++) {
      p.step(input, 1 / 120)
      assert.ok(world.canStand(p.pos, HERO_RADIUS, HERO_HEIGHT), 'Sobreposição em ' + p.pos.toArray())
    }
  }
  function until(move: typeof east, condition: () => boolean, limit = 480) {
    for (let i = 0; i < limit; i++) {
      step(move)
      if (condition()) return
    }
    assert.fail('Parou em ' + p.pos.toArray() + ' (' + p.mode + ')')
  }
  return { p, step, until }
}

test('escala uma volta lateral pelas quatro quinas externas e aceita nova direção', () => {
  const { p, step } = simulate(layout([floor, facade], v(0, 0, .5)))
  step(north, 48)
  const h = p.pos.y
  const faces = new Set<string>()
  for (let i = 0; i < 414; i++) {
    step(east)
    assert.equal(p.mode, 'climb')
    near(p.pos.y, h)
    for (const normal of [east, north, v(-1), south]) {
      if (p.support.dot(normal) > .9999) faces.add(normal.toArray().toString())
    }
  }
  assert.equal(faces.size, 4)
  near(p.support.x, 1)
  step()
  step(v(-1), 24)
  near(p.pos.y - h, 1.6)
})

test('quina interna transfere apoio e mantém a face durante a subida diagonal', () => {
  const next = box(2, v(.8, 0, 0), v(4, 9, 2))
  const { p, step } = simulate(layout([floor, facade, next], v(0, 0, .5)))
  step(north, 48)
  step(east, 24)
  const h = p.pos.y
  for (let i = 0; i < 40; i++) {
    step(v(1, 0, -1))
    near(p.support.x, -1)
    near(p.pos.z, HERO_RADIUS)
    near(p.pos.x, .8 - HERO_RADIUS)
  }
  near(p.pos.y - h, 8 * Math.SQRT1_2 / 3)
})

test('juntas de fachada e frisos estreitos preservam contato sem atravessar a laje', () => {
  for (const setback of [0, .5, .67]) {
    const walls = [floor, box(1, v(-2, 0, -4), v(2, 4, 0)), box(2, v(-2, 4, -4), v(2, 8, -setback))]
    const { p, until } = simulate(layout(walls, v(0, 0, .5)))
    until(north, () => p.mode === 'climb')
    until(north, () => {
      assert.notEqual(p.mode, 'air')
      if (p.pos.y < 8 - 1.12) assert.equal(p.mode, 'climb')
      return p.mode === 'ground'
    })
    near(p.pos.y, 8)
  }
  for (const lip of [.25, .55, .8]) {
    const trim = box(2, v(-2, 4, -4), v(2, 4.18, lip))
    const { p, until } = simulate(layout([floor, facade, trim], v(0, 0, .5)))
    until(north, () => p.pos.z >= lip + HERO_RADIUS - 1e-6 && p.pos.y > 2)
    until(north, () => p.mode === 'ground' && p.pos.y === 8)
  }
})

test('marquise extensa ou passagem estreita bloqueia o contorno sob a laje', () => {
  const barrier = box(3, v(-1, 1, 1.2), v(1, 4, 2))
  for (const lip of [.7, 1.1]) {
    const trim = box(2, v(-2, 4, -4), v(2, 4.18, lip))
    const solids = lip < 1 ? [floor, facade, trim, barrier] : [floor, facade, trim]
    const { p, step } = simulate(layout(solids, v(0, 0, .5)))
    step(north, 240)
    near(p.pos.y, 4 - HERO_HEIGHT)
    near(p.pos.z, HERO_RADIUS)
    assert.equal(p.mode, 'climb')
  }
})

test('soltar e saltar durante a passagem de um friso desfazem o vínculo', () => {
  const trim = box(2, v(-2, 4, -4), v(2, 4.18, .75))
  for (const action of [{ drop: true }, { jumpPressed: true }]) {
    const { p, step, until } = simulate(layout([floor, facade, trim], v(0, 0, .5)))
    until(north, () => p.pos.z > .6)
    step(v(), 1, action)
    assert.equal(p.mode, 'air')
    step(v(), 10)
    assert.ok(p.pos.y < 4 - HERO_HEIGHT)
    if (action.jumpPressed) assert.ok(p.pos.z > 1)
  }
})

const awning = { ...box(2, v(-1.8, 2.35, 0), v(1.8, 2.88, .7)), kind: 'facade' as const }

test('toldo | uma única escalada mesmo com o ombro 15 cm além da borda lateral', () => {
  const { p, step, until } = simulate(layout([floor, facade, awning]))
  for (const x of [0, -1.95, 1.95]) for (const sprint of [true, false]) {
    p.teleport(v(x, 0, 1.25))
    const events: string[] = []
    for (let i = 0; i < 190 && p.pos.y < 6; i++) {
      step(north, 1, { sprint })
      events.push(...p.events)
    }
    assert.ok(p.pos.y >= 6)
    assert.deepEqual(events, ['climb'])
    until(north, () => p.mode === 'ground')
    near(p.pos.y, 8)
  }
})

test('toldo | andar por baixo, saltar contra o forro, parar na beirada e retomar', () => {
  const { p, step, until } = simulate(layout([floor, facade, awning], v(-1.3, 0, .45)))
  step(east, 30, { sprint: false })
  near(p.vel.x, 6.5)
  near(p.pos.z, .45)
  assert.equal(p.mode, 'ground')
  step(v(), 20)
  step(v(), 1, { jumpPressed: true })
  let peak = 0
  for (let i = 0; i < 80; i++) {
    step()
    peak = Math.max(peak, p.pos.y)
  }
  near(peak + HERO_HEIGHT, awning.min.y)
  assert.equal(p.mode, 'ground')
  step(north, 1, { jumpPressed: true })
  until(north, () => p.pos.y >= awning.max.y - 1e-6)
  step(v(), 60)
  assert.equal(p.mode, 'ground')
  near(p.pos.y, awning.max.y)
  step(east, 12)
  near(p.pos.y, awning.max.y)
  until(north, () => p.mode === 'ground' && p.pos.y === 8)
})

test('toldo | a parede continua acessível na quina entre duas vitrines', () => {
  const next = { ...box(3, v(2, 2.35, -3.8), v(2.7, 2.88, -.2)), kind: 'facade' as const }
  const { p, until } = simulate(layout([floor, facade, awning, next]))
  for (const angle of [5, 15, 30, 45, 60, 75, 85]) {
    const dir = v(-Math.sin(angle * Math.PI / 180), 0, -Math.cos(angle * Math.PI / 180))
    p.teleport(v(2).addScaledVector(dir, -.88))
    until(dir, () => p.pos.y > 5, 220)
  }
})

test('palmeira exige intenção frontal sustentada ou salto e aceita apoio no centro', () => {
  const tree = { ...box(1, v(-.23, 0, -.46), v(.23, 5, 0)), kind: 'tree' as const }
  const start = v(0, 0, HERO_RADIUS)
  const { p, step, until } = simulate(layout([floor, tree], start))
  step(v(1, 0, -1), 40)
  assert.equal(p.mode, 'ground')
  assert.ok(p.pos.x > 1.5 && p.pos.z < 0)
  p.teleport(start)
  step(north, 10)
  assert.equal(p.mode, 'ground')
  step()
  step(north, 10)
  assert.equal(p.mode, 'ground')
  step(north)
  assert.equal(p.mode, 'climb')
  until(north, () => p.mode === 'ground')
  near(p.pos.y, 5)
  near(p.pos.z, -.23)
  p.teleport(start)
  step(north, 1, { jumpHeld: true })
  assert.equal(p.mode, 'climb')
})

test('hidroplanagem preserva o analógico e a inércia, freia e libera salto e impulso', () => {
  const { p, step } = simulate(map, v(-125, water, -188))
  step(v(.35), 32, { sprint: false })
  near(p.vel.x, .35 * 10.5)
  step(east, 36, { sprint: false })
  near(p.vel.x, 10.5)
  step(east, 12)
  near(p.vel.x, 14.3)
  step(east, 48)
  near(p.vel.x, 22)
  step(v(), 12)
  near(p.vel.x, 17.7)
  step(v(), 60)
  near(p.vel.length(), 0)
  step(east, 80)
  step(east, 1, { jumpPressed: true })
  assert.equal(p.mode, 'air')
  assert.ok(p.vel.x > 21 && p.vel.y > 10)
  step(east, 120)
  near(p.pos.y, water)
  step(east, 1, { dashPressed: true })
  assert.equal(p.mode, 'dash')
  near(p.vel.x, 25)
})

test('as quatro juntas de água mantêm o piso durante a corrida', () => {
  const { p, step } = simulate(map)
  for (const x of [-180, 180]) for (const sign of [-1, 1]) {
    p.teleport(v(x, water, 164 * sign))
    for (let i = 0; i < 80; i++) {
      step(v(0, 0, sign))
      assert.equal(p.mode, 'ground')
      near(p.pos.y, water)
    }
    assert.ok(p.pos.z * sign > 172)
  }
})

test('as quatro colunas de cada guindaste permitem subir até a passarela superior', () => {
  const { p, until } = simulate(map)
  for (const { cranes } of terminals) for (const [x, z, , height] of cranes) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      p.teleport(v(x + 6.2 * a, .77, z + 8.9 * b))
      until(v(0, 0, -b), () => p.mode === 'ground' && p.pos.y === height + .81, 1200)
    }
  }
})

test('os seis ramos do porto levam à passarela ou mantêm o equilíbrio no mastro', () => {
  const { p, step, until } = simulate(map)
  const branches = map.wires.filter(w => map.poles.some(p=>!p.base.y && p.base.x===w.a.x && p.base.z===w.a.z) &&
    (terminals.some(t=>t.cranes.some(([x,z,span,h])=>Math.abs(w.b.z-z)<5 && Math.abs(w.b.x-x)<span*.72 &&
      w.b.y>h+.81 && w.b.y<h+1.6)) || ships.some(([x,z])=>x-19===w.b.x && z===w.b.z)))
  assert.equal(branches.length, 6)
  for (const line of branches) {
    p.teleport(line.a)
    const dir = line.b.clone().sub(line.a).setY(0).normalize()
    until(dir, () => p.wireId === line.id)
    until(dir, () => p.pos.distanceTo(line.b) < .2, 720)
    if (ships.some(([x, z]) => x - 19 === line.b.x && z === line.b.z)) {
      step(dir, 100)
      assert.equal(p.wireId, line.id)
      near(p.pos.distanceTo(line.b), 0)
      near(p.vel.length(), 0)
      step(v(), 24, { drop: true })
      assert.equal(p.mode, 'ground')
      near(p.pos.y, 18)
    } else {
      until(dir, () => p.mode === 'ground')
      assert.ok(p.pos.y > 30)
    }
  }
})

test('exploração contínua da Gráfica ao guindaste, cais, água e ilha, só com direção e corrida', () => {
  const { p, until } = simulate(map)
  until(north, () => p.pos.z <= -153, 1800)
  until(east, () => p.pos.x >= 73, 900)
  until(north, () => p.mode === 'ground')
  near(p.pos.y, 32.81)
  until(north, () => p.mode === 'ground' && p.pos.y < 2)
  near(p.pos.y, .373)
  until(south, () => p.mode === 'ground' && p.pos.y < 0)
  near(p.pos.y, water)
  until(south, () => p.mode === 'ground' && p.pos.y === 0)
  assert.ok(p.pos.z > map.bounds.minZ)
})
