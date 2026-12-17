import { Vector3 } from 'three'
import type { Object3D } from 'three'
import {
  Forge, Joint, black, bronze, hot, iron, ivory, lamp, nickel,
  ochre, orange, rubber, stone, type P,
} from './forge.ts'

export interface Drive {
  time: number
  phase: number
  rotor: number
  stride: number
  charge: number
  kick: number
  fall: number
  stun: number
  tremor: number
  hit: number
}

export interface Rig {
  muzzle: Object3D
  pose: (state: Drive) => void
}
export const sides = [-1, 1]

/** Twin stamped digits on a recessed service plate, facing local –Z. */
export function serial(f: Forge, p: P, end: 2 | 4 | 7, scale = 1) {
  const [x, y, z] = p
  const k = scale
  f.plate(black, p, [18 * k, 9.5 * k, 1.8 * k], k)
  const bars = [[0, 3], [1.6, 1.5], [1.6, -1.5], [0, -3], [-1.6, -1.5], [-1.6, 1.5], [0, 0]]
  const patterns = { 0: '012345', 2: '01643', 4: '5612', 7: '012' }
  for (const s of sides) {
    for (const key of patterns[s === 1 ? 0 : end]) {
      const [u, v] = bars[Number(key)]
      f.plate(ivory, [x + k * (s * 2.9 - u), y + v * k, z - 1.02 * k],
        u ? [0.84 * k, 3.5 * k, 0.4 * k] : [4 * k, 0.84 * k, 0.4 * k])
    }
    f.tube(nickel, [x + s * 7.1 * k, y, z], [x + s * 7.1 * k, y, z - 1.2 * k], 0.6 * k, 6)
  }
}

/** Ceramic lens bezel, recessed red status ring, dark iris and hot central optic. */
export function lens(f: Forge, parent: Joint, p: P, r: number) {
  const sensor = f.joint(parent, 'sensor', p)
  f.on(sensor)
  const disc = (c: number, depth: number, radius: number, bore = 0, n = 20) =>
    f.tube(c, [0, 0, -r * (depth - 0.12)], [0, 0, -r * depth], r * radius, n, r * bore)
  disc(black, 0, 1.06)
  disc(nickel, 0.06, 1.03, 0.92)
  disc(iron, 0.12, 0.94, 0.78)
  disc(lamp, 0.13, 0.78, 0.63)
  disc(rubber, 0.14, 0.63)
  for (let i = 0; i < 6; i++) {
    const phi = Math.PI * i / 3
    const x = Math.sin(phi) * 0.865 * r, y = Math.cos(phi) * 0.865 * r
    f.tube(nickel, [x, y, -r * 0.11], [x, y, -r * 0.16], r * 0.05, 6)
  }
  f.on(f.joint(sensor, 'abertura', [0, 0, 0]))
  disc(bronze, 0.18, 0.48, 0.41)
  disc(lamp, 0.21, 0.41)
  disc(hot, 0.22, 0.21)
  return sensor
}

export function hub(f: Forge, sign: number, x: number, r: number, z = 0) {
  const point = (a: number): P => [sign * a, 0, z]
  f.tube(black, point(0), point(x), r, 12)
  f.tube(nickel, point(x), point(x + 0.8), r * 0.84, 12)
  f.tube(iron, point(x + 0.8), point(x + 1.35), r * 0.69, 10)
  f.tube(bronze, point(x + 1.35), point(x + 1.8), r * 0.31, 6)
}

export function strut(f: Forge, a: P, b: P, radius: number) {
  const at = (t: number): P => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]
  f.tube(nickel, a, b, radius * 0.56, 8)
  f.tube(black, a, at(0.56), radius, 8)
  f.tube(bronze, at(0.48), at(0.57), radius * 1.08, 8)
  f.tube(iron, at(0.89), b, radius * 0.94, 8)
}

/** Tiny warning stripes, abrasions and a recessed fastener on an outward-facing plate. */
export function markings(f: Forge, sign: number, [x, y, z]: P, k = 1) {
  for (let i = 0; i < 3; i++) {
    f.plate(i === 2 ? orange : black, [sign * x, y, z + i * k * 3.5], [0.34, 6 * k, 2 * k], 0, [-0.37, 0, 0])
  }
  for (let i = 0; i < 3; i++) {
    f.plate(i === 1 ? stone : iron, [sign * x, y + k * (i - 6), z - (3 + i * 1.1) * k],
      [0.3, 0.36 * k, (4 - i) * k], 0, [0.45, 0, 0])
  }
  f.tube(iron, [sign * (x - 0.5), y, z - k * 6.2], [sign * (x + 0.34), y, z - k * 6.2], k, 6)
}

/** A two-link leg with a level foot, a folded knee and a telescoping hydraulic ram. */
export function leg(f: Forge, body: Joint, side: number, fore: number) {
  const large = fore === 0
  const upper = large ? 56 : 44, lower = large ? 50 : 42
  const hip = new Vector3(side * (large ? 29 : 41), large ? -50 : -3, fore * 40)
  const ankle = large ? 12 : 8
  const pitch = fore || 1
  const name = [side, fore].join('/')
  const thigh = f.joint(f.root, 'coxa ' + name, [0, 0, 0])
  const knee = f.joint(thigh, 'joelho ' + name, [0, -upper, 0])
  const foot = f.joint(knee, 'pé ' + name, [0, -lower, 0])
  const s = large ? 1.43 : 1
  f.on(thigh)
  hub(f, side, 9 * s, 10 * s)
  f.plate(iron, [0, -upper * 0.5, 0], [14 * s, upper - 4, 15 * s], 3)
  f.plate(large || fore < 0 ? ivory : stone, [side * 1.5 * s, -upper * 0.46, 0],
    [19 * s, upper * 0.62, 21 * s], 4.2 * s, [0, 0, 0], 1.08)
  f.plate(orange, [0, -upper * 0.78, 0], [17 * s, 4, 19 * s], 2.7)
  strut(f, [0, -6, 11 * pitch * s], [0, 4 - upper, 10 * pitch * s], 2.5 * s)
  markings(f, side, [11.4 * s, -upper * 0.46, -2 * s], 0.76 * s)
  f.on(knee)
  hub(f, side, 10 * s, 8 * s)
  f.tube(iron, [0, 0, 0], [0, -lower, 0], 6.8 * s, 8, 0, 5.2 * s)
  f.plate(black, [0, -lower * 0.6, 0], [13 * s, lower * 0.55, 12 * s], 2)
  f.plate(large ? ivory : stone, [0, -lower * 0.39, -5.5 * s], [15 * s, lower * 0.7, 9 * s],
    3 * s, [0.045, 0, 0], 1.24)
  f.plate(orange, [0, -lower * 0.26, -10.7 * s], [10 * s, 3 * s, 0.65 * s])
  strut(f, [side * 4 * s, -4, 7 * s], [side * 5 * s, -lower + 2, (fore < 0 ? 4 : 8) * s], 3.4 * s)
  f.on(foot)
  hub(f, side, 7 * s, 5.4 * s)
  f.plate(rubber, [0, 2 - ankle, 0], [18 * s, 4, 23 * s], 2)
  f.plate(iron, [0, 4 - ankle, -1.5 * s], [19 * s, 7, 24 * s], 2)
  for (const j of sides) {
    f.plate(black, [j * 5.1 * s, 3.3 * s - ankle, -14 * s],
      [9 * s, 6.6 * s, 16 * s], 2, [0, -j * 0.09, 0], 0.72)
    f.plate(ochre, [j * 5.1 * s, 6.3 * s - ankle, -15 * s], [4.4 * s, 1.3, 5 * s])
  }
  const mount = new Vector3()
  return ({ phase, stride, fall, charge, kick }: Drive) => {
    mount.copy(hip).multiplyScalar(0.01).applyQuaternion(body.quaternion).add(body.position)
    thigh.position.copy(mount)
    const cycle = (phase + (side * pitch > 0 ? 0 : 0.5)) % 1
    // Move the planted foot backwards at exactly chassis speed. The return
    // stroke is longer on the quadruped, providing a short airborne phase.
    const planted = large ? 0.5 : 1 / 3
    const swing = Math.max(0, (cycle - planted) / (1 - planted))
    const lift = Math.sin(Math.PI * swing) ** 2 * stride
    const travel = cycle < planted ? 2 * cycle / planted - 1 : Math.cos(Math.PI * swing)
    const y = mount.y * 100 - ankle - lift * (large ? 19 : 15)
    const stance = large ? -side * 10 * (1 - fall) - 12 * fall : fore * (53 - 14 * fall - 7 * charge)
    const z = stance - mount.z * 100 + travel * stride * (large ? 37 : 28) - kick * 12
    const d = Math.min(upper + lower - 0.01, Math.max(Math.hypot(y, z), Math.abs(upper - lower) + 0.01))
    const bend = pitch * Math.acos((upper ** 2 + d ** 2 - lower ** 2) / (2 * upper * d))
    const angle = -Math.atan2(z, y) + bend
    const kneeAngle = -pitch * Math.acos((d ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower))
    thigh.rotation.x = angle
    knee.rotation.x = kneeAngle
    foot.rotation.x = -angle - kneeAngle + 0.16 * lift
  }
}
