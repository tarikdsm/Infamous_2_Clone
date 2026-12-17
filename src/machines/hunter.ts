import { Forge, black, bronze, iron, ivory, lamp, nickel, orange, rubber, stone } from './forge.ts'
import { hub, leg, lens, markings, serial, sides, strut, type Rig } from './parts.ts'

export function hunter(f: Forge): Rig {
  const body = f.joint(f.root, 'quadro', [0, 82, 0])
  const head = f.joint(body, 'aríete', [0, 3, -53])
  const fins = sides.map(s => f.joint(body, 'aleta ' + s, [s * 20, 17, 15]))
  const legs = sides.flatMap(s => sides.map(end => leg(f, body, s, end)))

  f.on(body)
  f.plate(rubber, [0, -3, 0], [59, 45, 111], 11, [0.03, 0, 0], 0.87)
  f.plate(iron, [0, 5, 8], [68, 32, 88], 9)
  f.plate(stone, [0, 18, 30], [63, 19, 50], 6, [0.07, 0, 0], 0.84)
  f.plate(ivory, [0, 17, -24], [77, 28, 63], 9, [0.12, 0, 0], 0.78)
  f.plate(orange, [0, 30.1, -23], [14, 2.7, 40], 1.6, [0.12, 0, 0])
  f.plate(black, [0, 27, 29], [25, 4, 37], 2)
  for (let i = -2; i <= 2; i++) {
    f.plate(iron, [0, 30, 29 + i * 6], [21, 2, 3.3], 0, [0.25, 0, 0])
  }
  for (const s of sides) {
    for (const end of sides) {
      f.tube(iron, [s * 26, -4, end * 40], [s * 48, -4, end * 40], 14, 12)
      const front = end < 0
      f.plate(front ? ivory : stone, [s * 42, 10, end * 40],
        [31, front ? 30 : 23, 40], 6.1, [0.09 * -end, 0, -s * 0.11], 0.89)
      f.plate(orange, [s * 44, 10, end * 40 - 19], [19, 13, 3], 1.3, [0.09, 0, -s * 0.11])
      if (front) {
        if (s === 1) serial(f, [44, 10, -61], 4, 0.9)
        else for (let j = -1; j <= 1; j++) {
          f.plate(black, [-44 + j * 4.3, 10, -61], [2.1, 8.5, 2.6], 0, [0, 0, -0.32])
        }
        f.plate(iron, [s * 43, 24, -40], [14, 3, 22], 1.5)
        for (let j = -1; j <= 1; j++) f.plate(black, [s * 43, 25.5, -40 + j * 5], [11, 1.7, 2.3])
      }
      markings(f, s, [56.9, 10, end * 40 - 4], 1.12)
    }
    strut(f, [s * 35, -3, -25], [s * 35, -3, 26], 5.3)
    f.tube(bronze, [s * 31, 6, -22], [s * 31, 6, 28], 2.4)
    f.tube(black, [s * 20, 6, 44], [s * 20, 6, 62], 10, 10, 7)
    f.tube(lamp, [s * 20, 6, 48], [s * 20, 6, 60], 6)
    f.plate(orange, [s * 18, -7, 55], [14, 5, 3])
    f.tube(nickel, [s * 20, 6, 61], [s * 20, 6, 63], 10.5, 12, 9.5)
    f.plate(iron, [s * 19, -15, 53], [20, 7, 6], 2)
  }
  for (const fin of fins) {
    f.on(fin)
    f.plate(black, [0, 10, 5], [5, 20, 33], 2)
    f.plate(ivory, [0, 16, 10], [6, 19, 23], 2.6, [0.22, 0, 0], 0.79)
    f.plate(orange, [0, 24, 12], [6.2, 4.2, 17], 0.8, [0.22, 0, 0])
  }

  f.on(head)
  f.plate(iron, [0, 0, -5], [46, 39, 37], 7, [0.08, 0, 0], 1.1)
  f.plate(black, [0, 0, -19], [40, 33, 13], 5)
  f.plate(ivory, [0, 17, -12], [49, 13, 34], 4.2, [-0.13, 0, 0], 0.83)
  f.plate(orange, [0, 20, -26], [12, 6, 7], 2)
  f.plate(black, [0, 20.4, -29.5], [7, 2.8, 1])
  for (const s of sides) {
    hub(f, s, 26, 9, -4)
    f.plate(ivory, [s * 20, -7, -18], [13, 22, 28], 4, [-0.35, s * 0.15, -s * 0.26], 0.83)
    f.plate(black, [s * 18, -16, -28], [6, 8, 21], 2, [-0.28, s * 0.07, 0])
    f.plate(nickel, [s * 17, -18.5, -37], [5, 6, 10], 1.4, [-0.28, s * 0.07, 0], 0.58)
    f.plate(lamp, [s * 17, 10, -26.4], [9, 2.4, 2], 0, [0, 0, s * 0.35])
  }
  const sensor = lens(f, head, [0, 0, -25], 14)
  const muzzle = f.joint(sensor, 'emissor', [0, 0, -4])
  return {
    muzzle,
    pose(state) {
      const { time, stride, charge, kick, fall, hit, tremor, stun } = state
      const phase = state.phase * 2 * Math.PI
      const bob = Math.cos(phase * 2) * stride
      body.position.set(0, 0.82 - 0.05 * bob - 0.16 * charge - 0.12 * stun - 0.44 * fall,
        0.08 * charge - 0.13 * kick)
      body.rotation.set(0.045 * bob - 0.12 * charge + 0.11 * kick + 0.12 * hit - 0.06 * fall,
        tremor, 0.05 * Math.sin(phase) * stride + 0.12 * fall)
      head.position.z = -0.53 + 0.07 * charge - 0.15 * kick + 0.05 * hit
      head.rotation.set(0.06 * Math.sin(time * 1.9) * (1 - fall) + 0.13 * charge - 0.08 * kick - 0.23 * stun - 0.19 * fall,
        0.09 * Math.sin(time * 1.43) * (1 - stride) * (1 - fall), tremor)
      for (const fin of fins) fin.rotation.x = 0.27 + 0.78 * charge + 0.3 * kick + 0.81 * fall
      for (const step of legs) step(state)
    },
  }
}
