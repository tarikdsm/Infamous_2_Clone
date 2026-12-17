import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import type { CityLayout, MotionInput, Pole, Solid, Wire } from '../src/contracts.ts'

export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const north = v(0, 0, -1)
export const east = v(1)
export const idle: MotionInput = {
  move: v(), look: north, sprint: false, jumpPressed: false, jumpHeld: false,
  dashPressed: false, slamPressed: false, drop: false,
}

export function box(id: number, min: Vector3, max: Vector3, climbable = true): Solid {
  return { id, min, max, climbable, kind: climbable ? 'building' : 'prop' }
}

export const floor = box(0, v(-60, -2, -60), v(60, 0, 60), false)
export function layout(
  solids: Solid[] = [floor], spawn = v(), wires: Wire[] = [], poles: Pole[] = [],
): CityLayout {
  return {
    solids, spawn, wires, poles, waterY: -3, landmarks: [],
    bounds: { minX: -60, minZ: -60, maxX: 60, maxZ: 60 },
  }
}

export function near(value: number, expected: number, tolerance = 1e-5) {
  assert.ok(Math.abs(value - expected) <= tolerance, `${value} should be within ${tolerance} of ${expected}`)
}
