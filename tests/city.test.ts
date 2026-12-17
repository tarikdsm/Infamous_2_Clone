import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { bayRadius } from '../src/city/port.ts'
import { createCityLayout } from '../src/city/index.ts'

const city = createCityLayout()
const inside = (p: Vector3, r: number, h: number) => city.solids.find(s =>
  s.min.x < p.x + r && s.max.x > p.x - r &&
  s.min.z < p.z + r && s.max.z > p.z - r &&
  s.min.y < p.y + h && s.max.y > p.y + 0.001)
const key = (p: Vector3) => p.toArray().join(',')

test('city | stable layout, valid volumes, IDs and dry land ending at the sea', () => {
  assert.deepEqual(city, createCityLayout())
  const all = [...city.solids, ...city.poles]
  assert.equal(new Set(all.map(s => s.id)).size, all.length)
  assert.equal(new Set(city.wires.map(s => s.id)).size, city.wires.length)
  assert.equal(new Set(city.landmarks.map(s => s.id)).size, city.landmarks.length)
  const { minX, maxX, minZ, maxZ } = city.bounds
  assert.ok(city.waterY < 0)
  assert.ok(maxX - minX >= 300 && maxZ - minZ >= 300)
  assert.ok(city.solids.filter(s => s.kind === 'building').length >= 75)
  for (const { min, max, id, kind } of city.solids) {
    assert.ok(min.x < max.x && min.y < max.y && min.z < max.z, 'volume ' + id)
    if (kind==='water') {
      assert.ok(min.y < city.waterY && max.y < 0 && max.y > city.waterY)
      continue
    }
    if (kind==='bridge') {
      const reach=Math.hypot(Math.max(Math.abs(min.x),Math.abs(max.x)),Math.max(Math.abs(min.z),Math.abs(max.z)))
      assert.ok(reach<=bayRadius, 'harbor reach '+id)
      continue
    }
    assert.ok(minX <= min.x && minZ <= min.z && max.x <= maxX && max.z <= maxZ)
  }
  for (const a of city.solids) for (const b of city.solids) {
    if (a.id >= b.id) continue
    const overlap = (['x','y','z'] as const).every(k =>
      a.min[k] + 0.001 < b.max[k] && a.max[k] > b.min[k] + 0.001)
    assert.ok(!overlap, 'overlap ' + a.id + '/' + b.id)
  }
})

test('city | safe fast travel, arena centres and approach from the starting roof', () => {
  assert.ok(city.landmarks.filter(p => p.kind === 'arena').length >= 3)
  assert.deepEqual(city.spawn.toArray(), [-8, 10, 54])
  const locations = [city.spawn, ...city.landmarks.map(p => p.pos)]
  for (let z = 48; z <= 60; z += 0.25) locations.push(new Vector3(-8, 10, z))
  for (const p of locations) {
    assert.ok(!inside(p, 0.6, 3), key(p))
    assert.ok(inside(p.clone().setY(p.y - 0.15), 0.001, 0.2), 'floor at ' + key(p))
  }
  for (const { kind, pos } of city.landmarks) {
    if (kind === 'arena') assert.ok(!inside(pos, 9.5, 4), 'arena ' + key(pos))
  }
})

test('city | wire network is continuous in 3D and matches every pole top', () => {
  const neighbors = new Map<string, string[]>()
  for (const { a, b } of city.wires) {
    for (const [p, q] of [[a, b], [b, a]]) {
      const links = neighbors.get(key(p)) ?? []
      assert.ok(!links.includes(key(q)) && !p.equals(q))
      neighbors.set(key(p), [...links, key(q)])
    }
  }
  const connected = new Set(['-8,10.08,48'])
  for (const node of connected) for (const other of neighbors.get(node) ?? []) connected.add(other)
  assert.equal(connected.size, neighbors.size)
  assert.ok(neighbors.get('-5.5,10,45.5')?.includes('-5.5,10,5.5'))
  assert.ok(neighbors.get('-8,10.08,48')?.includes('-5.5,10,45.5'))
  for (const { base, height, radius } of city.poles) {
    assert.ok(!inside(base, radius, height), key(base))
    assert.ok(connected.has(key(base.clone().setY(base.y + height))))
  }
})

test('city | full headroom and foot clearance along each sagging curve', () => {
  const p = new Vector3()
  for (const { a, b, sag, id } of city.wires) {
    const steps = Math.ceil(a.distanceTo(b) / 0.2)
    assert.ok(sag > 0 && sag < a.distanceTo(b) / 8)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      p.lerpVectors(a, b, t)
      p.y -= 4 * sag * t * (1 - t)
      const obstruction = inside(p, 0.39, 2.2)
      assert.ok(!obstruction, 'wire ' + id + ' at ' + key(p) + ', solid ' + obstruction?.id)
    }
  }
})
