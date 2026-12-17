// CPU audit of the authored city. Run with node --import tsx tools/motion/climb.ts
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import type { Solid } from '../../src/contracts.ts'
import { architecture } from '../../src/city/buildings.ts'
import { Batch } from '../../src/city/geometry.ts'
import { planCity } from '../../src/city/layout.ts'
import { ships, terminals } from '../../src/city/port.ts'
import { CollisionWorld, HERO_HEIGHT as height, HERO_RADIUS as radius, MotionController } from '../../src/motion/index.ts'
import { idle, v } from '../../tests/motion.fixtures.ts'

const { layout, buildings, fixtures } = planCity()
const world = new CollisionWorld(layout), p = new MotionController(world)
const water = layout.waterY + .1
const stats: Record<string, { passed: number; failed: number; noStart: number }> = {}
const failures: string[] = []
const directions = [v(1), v(-1), v(0, 0, 1), v(0, 0, -1)]
const signs = [-1, 1]
const input = { ...idle, move: v(), sprint: true }
function step(move: Vector3, ticks = 1) {
  input.move.copy(move)
  for (let i = 0; i < ticks; i++) {
    p.step(input, 1 / 120)
    assert.ok(world.canStand(p.pos, radius, height), 'Sobreposição em ' + p.pos.toArray())
    assert.ok(Number.isFinite(p.vel.lengthSq()))
  }
}

function tryCase(test: string, start: Vector3, check: () => boolean, ground = true) {
  const row = stats[test] ??= { passed: 0, failed: 0, noStart: 0 }
  if (!world.canStand(start, radius, height)) { row.noStart++; return }
  p.teleport(start)
  if (ground && p.mode !== 'ground') { row.noStart++; return }
  if (check()) row.passed++
  else {
    row.failed++
    failures.push(test + ' de ' + start.toArray() + ' até ' + p.pos.toArray() + ' (' + p.mode + ')')
  }
}

function rise(test: string, start: Vector3, move: Vector3, top: number, target?: Solid) {
  tryCase(test, start, () => {
    // One pier approach also crosses the raised crane foundation first.
    const limit = (target ? 135 : 540) + (top - start.y) * 18
    for (let i = 0; i < limit; i++) {
      step(move)
      if (p.mode === 'ground' && Math.abs(p.pos.y - top) < .02 &&
          (!target || world.groundAt(p.pos.x, p.pos.z, p.pos.y + .01)?.solidId === target.id)) return true
      // A higher, adjoining floor can leave no standing room on this ledge.
      if (target && p.mode === 'climb' && p.pos.y > top + .01 &&
          p.pos.x >= target.min.x && p.pos.x <= target.max.x &&
          p.pos.z >= target.min.z && p.pos.z <= target.max.z) return true
    }
    return false
  })
}

function reachFive(move: Vector3) {
  for (let i = 0; i < 240; i++) {
    step(move)
    if (p.pos.y > 5) return true
  }
  return false
}

function storefront(s: Solid, center: Vector3, size: Vector3) {
  const origin = center.clone().setY(1)
  const axis = size.x < size.z ? v(1) : v(0, 0, 1)
  const toward = world.raycast(origin, axis, .4) ? axis : axis.negate()
  const behind = world.raycast(origin, toward, .4)
  assert.ok(buildings.some(b => b.solid.id === behind?.solidId))
  const tangent = v(toward.z, 0, -toward.x)
  const start = origin.clone().setY(0).addScaledVector(toward, -1.1)
  tryCase('Toldo ou marquise', start, () => reachFive(toward))
  for (const sign of signs) {
    const from = start.clone().addScaledVector(tangent, sign * (Math.max(size.x, size.z) / 2 + .15))
    tryCase('Ombro na extremidade', from, () => reachFive(toward))
    const under = origin.clone().setY(0).addScaledVector(toward, -.1)
    const walk = { ...idle, move: tangent.clone().multiplyScalar(sign) }
    tryCase('Calçada sob cobertura', under, () => {
      for (let i = 0; i < 50; i++) {
        p.step(walk, 1 / 120)
        if (p.mode !== 'ground' || Math.abs(p.pos.y) > 1e-6) return false
      }
      return p.pos.clone().sub(under).dot(walk.move) > 2.3
    })
  }
  tryCase('Salto sob cobertura', origin.clone().setY(0), () => {
    p.step({ ...idle, jumpPressed: true }, 1 / 120)
    let peak = p.pos.y
    for (let i = 0; i < 70; i++) {
      step(idle.move)
      peak = Math.max(peak, p.pos.y)
    }
    return p.mode === 'ground' && Math.abs(peak + height - s.min.y) < 1e-6
  })
  tryCase('Parar na cobertura', start, () => {
    for (let i = 0; i < 120 && p.pos.y < s.max.y - 1e-6; i++) step(toward)
    step(idle.move, 30)
    return p.mode === 'ground' && Math.abs(p.pos.y - s.max.y) < 1e-6
  })
}

for (const s of layout.solids) {
  if (s.kind === 'water') continue
  const size = s.max.clone().sub(s.min)
  const center = s.min.clone().lerp(s.max, .5).setY(s.min.y)
  if (s.kind === 'facade') storefront(s, center, size)
  if (s.kind === 'building' && s.min.y === 0) {
    for (const x of signs) for (const z of signs) {
      const corner = v(x < 0 ? s.min.x : s.max.x, 0, z < 0 ? s.min.z : s.max.z)
      for (const degrees of [5, 15, 30, 45, 60, 75, 85]) {
        const a = degrees * Math.PI / 180
        const toward = v(-x * Math.sin(a), 0, -z * Math.cos(a))
        tryCase('Quina desde a rua', corner.clone().addScaledVector(toward, -.88), () => reachFive(toward))
      }
    }
  }
  for (const normal of directions) {
    const span = normal.x ? size.z : size.x
    const depth = normal.x ? size.x : size.z
    const side = center.clone().addScaledVector(normal, depth / 2)
    const start = side.clone().addScaledVector(normal, .76)
    const toward = normal.clone().negate()
    if (s.kind !== 'ground') {
      const from = start.clone().setY(s.min.y + Math.min(.1, size.y / 2))
      tryCase('Varredura frontal', from, () => {
        // One displacement long enough to go through the entire object.
        world.moveBody(p.pos, toward.clone().multiplyScalar(depth + 2), radius, height)
        return p.pos.dot(normal) - side.dot(normal) >= radius - 1e-6
      }, false)
    }
    if (s.kind === 'ground' || s.kind === 'bridge' || s.kind === 'facade') continue
    rise('Subida ' + s.kind, start, toward, s.max.y, s)
    if (s.kind !== 'building') continue
    for (const sign of signs) {
      const tangent = v(normal.z, 0, -normal.x).multiplyScalar(sign)
      const from = side.clone().addScaledVector(tangent, span / 2 - 1.5)
        .addScaledVector(normal, radius + .01).setY(side.y + (side.y === 0 ? 3.25 : 1))
      tryCase('Esquina de fachada', from, () => {
        step(toward, 5)
        if (p.mode !== 'climb') return false
        const y = p.pos.y
        for (let i = 0; i < 66; i++) {
          step(tangent)
          if (p.mode !== 'climb' || Math.abs(p.pos.y - y) > .01) return false
        }
        return p.support.dot(tangent) > .95
      }, false)
    }
  }
}

for (const post of layout.poles) for (const move of directions) {
  tryCase('Poste até o fio', post.base.clone().addScaledVector(move, -.9), () => {
    let climbing = false
    for (let i = 0; i < 420; i++) {
      step(move)
      if (p.mode === 'pole') climbing = true
      if (climbing && p.mode === 'wire') return true
    }
    return false
  })
}
// Start in the street, not on intermediate ledges. On the south side of
// Mirante Aurora, keep a metre to the right to pass the tree at the centre.
for (const [x, z, top] of [[-24, -20, 29], [-100, -60, 62], [-60, -140, 21], [20, -20, 31]]) {
  for (const sign of signs) {
    const offset = x === -100 && sign > 0 ? 1 : 0
    const distance = x === -24 && sign > 0 ? 18 : 14
    rise('Torres desde a rua', v(x + offset, 0, z + 14 * sign), v(0, 0, -sign), top)
    rise('Torres desde a rua', v(x + distance * sign, 0, z), v(-sign), top)
  }
}
for (const sign of signs) for (let x = -164; x <= 164; x += 8) {
  rise('Água até a ilha', v(x, water, sign * 170), v(0, 0, -sign), 0)
  rise('Água até a ilha', v(sign * 170, water, x), v(-sign), 0)
}
for (const [x, z] of ships) for (const sign of signs) {
  rise('Casco', v(x - 3, water, z + 7.5 * sign), v(0, 0, -sign), 1.61)
  rise('Cabine', v(x - 21, water, z + 7.5 * sign), v(0, 0, -sign), 11.215)
}
for (const { dock: [x, z, w, d], silos, cargo, cranes } of terminals) {
  for (const sign of signs) {
    rise('Píer', v(x, water, z + (d / 2 + 1.4) * sign), v(0, 0, -sign), .373)
    rise('Píer', v(x + (w / 2 + 1.4) * sign, water, z), v(-sign), .373)
    for (const [a, b, h] of silos) {
      rise('Silo', v(a, .373, b + 5.7 * sign), v(0, 0, -sign), h + 3)
      rise('Silo', v(a + 5.8 * sign, .373, b), v(-sign), h + 3)
    }
    for (const [a, b, count] of cargo) {
      rise('Contêineres', v(a + 3.74 * sign, .373, b + 2.53), v(-sign), .35 + 2.61 * count)
    }
    for (const [a, b, , h] of cranes) for (const t of signs) {
      rise('Guindaste', v(a + 6.2 * sign, .77, b + 8.9 * t), v(0, 0, -t), h + .81)
      rise('Água até a passarela', v(a + 6.2 * sign, water, b + 11.5 * t), v(0, 0, -t), h + .81)
      if (t > 0) rise('Mastro de guindaste', v(a + 2 * sign, h + .81, b), v(-sign), h + 15.89)
      else rise('Mastro de guindaste', v(a, h + .81, b + 2.95 * sign), v(0, 0, -sign), h + 15.89)
      for (const turn of signs) {
        tryCase('Quina de guindaste', v(a + 6.2 * sign, 3.125, b + 6.55 * t), () => {
          step(v(0, 0, -t), 60)
          if (p.mode !== 'climb') return false
          const y = p.pos.y
          step(v(turn), 35)
          return p.mode === 'climb' && p.support.x * turn > .95 && Math.abs(p.pos.y - y) < .01
        })
      }
    }
  }
}

// Measure authored visual projections separately. Discrete façade decorations
// are not separate members of the physics layout.
const trim = { solid: 0, nearby: 0, detail: 0 }
for (const building of buildings) {
  const layers = { solid: new Batch(), nearby: new Batch(), detail: new Batch() }
  architecture(layers, building)
  const { min, max } = building.solid
  for (const key of ['solid', 'nearby', 'detail'] as const) {
    const geometry = layers[key].finish()
    if (!geometry) continue
    const points = geometry.getAttribute('position')
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), z = points.getZ(i)
      trim[key] = Math.max(trim[key], min.x - x, x - max.x, min.z - z, z - max.z)
    }
    geometry.dispose()
  }
}
console.log('Planta', { volumes: layout.solids.length, buildings: buildings.length, fixtures: fixtures.length,
  poles: layout.poles.length, wires: layout.wires.length })
console.log('Projeção lateral visual máxima (m)', trim)
console.table(stats)
assert.equal(failures.length, 0, failures.slice(0, 12).join('\n'))
