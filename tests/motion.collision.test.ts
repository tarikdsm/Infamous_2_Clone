import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CollisionWorld } from '../src/motion/index.ts'
import { box, east, floor, layout, near, north, v } from './motion.fixtures.ts'

const fence = box(1, v(-1, 0, -2.02), v(1, 4, -2))
const roof = box(2, v(-1, 3, -1), v(1, 3.1, 1))
const city = layout([floor, fence, roof], v(), [], [{ id: 3, base: v(4), height: 7, radius: 0.13 }])
const world = new CollisionWorld(city)

test('raio normalizado, alcance em metros, alvo ignorado, origem interna e margem da câmera', () => {
  const from = v(0, 1.5)
  const hit = world.raycast(from, v(0, 0, -8), 3)
  assert.ok(hit)
  assert.equal(hit.solidId, 1)
  near(hit.distance, 2)
  near(hit.normal.z, 1)
  near(hit.point.z, -2)
  assert.equal(world.raycast(from, north, 1.999), null)
  assert.equal(world.raycast(from, north, 3, 0, 1), null)
  assert.equal(world.raycast(from, v(), 2), null)
  near(world.raycast(from, north, 2, 0.25)!.distance, 1.75)
  near(world.raycast(v(0, 1, -2.01), east, 2)!.distance, 0)
  assert.equal(world.raycast(v(1.2, 1), north, 5), null)
  near(world.raycast(v(1.2, 1), north, 5, 0.25)!.distance, 1.85)
  near(world.raycast(v(0, 1.5), v(0, 1), 20, 0.23)!.distance, 1.27)
  near(hit.point.z, -2) // retained hit is independent of subsequent queries
})

test('piso de rua, cobertura, canto arredondado, folga para a cabeça e mar sem chão', () => {
  assert.deepEqual(world.groundAt(0, 0, 2), { y: 0, solidId: 0 })
  assert.deepEqual(world.groundAt(0, 0, Infinity), { y: 3.1, solidId: 2 })
  near(world.groundAt(1.2, 1.2, 10, 0.3)!.y, 3.1)
  near(world.groundAt(1.22, 1.22, 10, 0.3)!.y, 0)
  assert.equal(world.groundAt(61, 0, 10, 0.3), null)
  assert.ok(world.canStand(v(), 0.3, 3))
  assert.ok(!world.canStand(v(), 0.3, 3.01))
  assert.ok(!world.canStand(v(0, 0, -1.71), 0.3, 1.78))
})

test('varredura contra muro de dois centímetros, teto e piso, mesmo com deslocamento grande', () => {
  const p = v()
  const delta = v(0, 0, -25)
  assert.ok(world.moveBody(p, delta, 0.3, 1.8))
  near(p.z, -1.7)
  near(delta.z, -25)
  assert.ok(world.canStand(p, 0.3, 1.8))
  p.set(0, 0, 0)
  assert.ok(world.moveBody(p, v(0, 60), 0.3, 1.8))
  near(p.y, 1.2)
  assert.ok(world.moveBody(p, v(0, -60), 0.3, 1.8))
  near(p.y, 0)
  p.set(0, 40, 0)
  assert.ok(world.moveBody(p, v(0, -160), 0.3, 1.8))
  near(p.y, 3.1)
})

test('desliza nas faces, sai de sobreposição inicial e para em quina côncava', () => {
  const walls = new CollisionWorld(layout([floor, fence, box(9, v(0.9, 0, -3), v(1, 5, 1))]))
  const p = v()
  assert.ok(walls.moveBody(p, v(0.5, 0, -3), 0.3, 1.8))
  near(p.z, -1.7)
  near(p.x, 0.5)
  assert.ok(walls.moveBody(p, v(1, 0, -1), 0.3, 1.8))
  near(p.x, 0.6)
  near(p.z, -1.7)
  assert.ok(!walls.moveBody(p, v(-1, 0, 0), 0.3, 1.8))
  p.set(0, 0, -1.84)
  assert.ok(walls.moveBody(p, v(), 0.3, 1.8))
  assert.ok(walls.canStand(p, 0.3, 1.8))
  near(p.z, -1.7)
})

test('poste cilíndrico bloqueia o corpo e a linha de visão no mesmo ponto', () => {
  const p = v()
  assert.ok(world.moveBody(p, v(20), 0.32, 1.78))
  near(p.x, 4 - 0.32 - 0.13)
  near(world.raycast(v(0, 1), east, 10, 0.32)!.distance, p.x)
  assert.equal(world.raycast(v(0, 1, 0.14), east, 10), null)
  near(world.groundAt(4, 0, 10)!.y, 6.85)
})
