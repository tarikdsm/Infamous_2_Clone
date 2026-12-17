import { Forge, black, bronze, hot, iron, ivory, lamp, nickel, ochre, orange, rubber, stone } from './forge.ts'
import { lens, markings, serial, sides, strut, type Rig } from './parts.ts'

export function wasp(f: Forge): Rig {
  const body = f.joint(f.root, 'nacela', [0, 42, 0])
  const gun = f.joint(body, 'agulha', [0, -16, -29])
  const skids = f.joint(body, 'patins', [0, 0, 0])
  const fans = sides.map(s => {
    const guard = f.joint(body, 'duto ' + s, [s * 62, 7, 1])
    const rotor = f.joint(guard, 'hélice ' + s, [0, 0, 0])
    f.on(guard)
    f.tube(black, [0, -10, 0], [0, 9, 0], 34, 28, 28, 36)
    f.tube(stone, [0, -9, 0], [0, -4, 0], 35, 28, 30, 37)
    f.tube(ivory, [0, -3.8, 0], [0, 7, 0], 37.4, 28, 29.6, 38)
    f.tube(orange, [0, 7, 0], [0, 9.5, 0], 38, 28, 32, 37.2)
    f.tube(iron, [0, 8.9, 0], [0, 10, 0], 31.5, 28, 28)
    f.tube(black, [0, -12, 0], [0, 11, 0], 7, 14)
    f.tube(nickel, [0, 10, 0], [0, 13, 0], 7, 14, 0, 5)
    f.tube(bronze, [0, 13, 0], [0, 15, 0], 3.6, 8)
    for (let j = 0; j < 4; j++) {
      const a = Math.PI * (j + 0.5) / 2
      f.plate(iron, [Math.sin(a) * 18, 8.5, Math.cos(a) * 18], [3.3, 2.2, 33], 0, [0, a, 0])
      f.plate(black, [Math.sin(a) * 35, 1, Math.cos(a) * 35], [9, 19.5, 6.5], 1.5, [0, a, 0])
      f.plate(lamp, [Math.sin(a) * 38.4, 2, Math.cos(a) * 38.4], [5, 5.4, 1.6], 0, [0, a, 0])
    }
    f.plate(iron, [0, 0, -36], [20, 12, 6], 2)
    f.plate(lamp, [0, 0, -39], [15, 2.8, 2])
    f.plate(ochre, [s * 36, 0, 0], [6, 12, 17], 1.6)
    f.plate(iron, [0, 0, 36], [23, 13, 6], 2)
    f.plate(lamp, [0, 0, 39], [17, 3, 2])
    f.on(rotor)
    for (let j = 0; j < 9; j++) {
      const a = j * Math.PI * 2 / 9
      f.plate(j === 0 ? ochre : iron, [Math.sin(a) * 16, 0, Math.cos(a) * 16],
        [9, 1.6, 22], 0, [0, a, 0.36 * s])
    }
    return { guard, rotor, s }
  })

  f.on(body)
  f.plate(iron, [0, 2, 1], [49, 45, 89], 9, [0.07, 0, 0], 0.78)
  f.plate(black, [0, 6, 0], [84, 12, 26], 5)
  f.plate(ivory, [0, 14, -4], [51, 25, 74], 10, [0.03, 0, 0], 0.72)
  f.plate(orange, [0, 21, -11], [11, 13, 63], 3, [0.06, 0, 0])
  f.plate(black, [0, 26, 11], [19, 4, 25], 3)
  for (let i = 0; i < 5; i++) f.plate(nickel, [0, 28, 2 + 4.3 * i], [15, 1.7, 1.5])
  f.plate(rubber, [0, 0, -40], [42, 28, 11], 3)
  f.plate(orange, [0, 17, -41], [18, 11, 5], 2)
  serial(f, [0, 17, -44], 2, 0.85)
  f.plate(iron, [0, -15, 26], [38, 16, 35], 5)
  f.tube(iron, [0, 2, 34], [0, 2, 50], 17, 14, 12, 14)
  f.tube(lamp, [0, 2, 43], [0, 2, 48], 11, 12, 7)
  f.tube(nickel, [0, 2, 48], [0, 2, 50.5], 14.6, 14, 12)
  for (const s of sides) {
    f.plate(ivory, [s * 19, -1, -27], [13, 27, 35], 5, [-0.3, 0, -s * 0.15])
    f.plate(orange, [s * 17, -5, -42], [10, 6, 7], 2)
    f.plate(lamp, [s * 16, 6, -45], [9, 2.5, 3], 0, [0, 0, s * 0.26])
    f.plate(stone, [s * 22, 20, 41], [6, 43, 22], 2.5, [0.48, 0, -s * 0.25], 0.65)
    f.plate(orange, [s * 26, 34, 49], [6, 9, 18], 2, [0.48, 0, -s * 0.25])
    markings(f, s, [25.7, -1, -27], 0.81)
    f.on(skids)
    f.plate(black, [s * 17, -31, 5], [6, 7, 49], 2, [0.08, 0, 0])
    strut(f, [s * 15, -14, -22], [s * 17, -31, -12], 2.8)
    strut(f, [s * 15, -14, 17], [s * 17, -31, 19], 2.8)
    f.on(body)
  }
  lens(f, body, [0, 0, -46], 12.2)

  f.on(gun)
  f.tube(black, [0, 0, 14], [0, 0, -17], 9, 10)
  f.tube(nickel, [0, 0, -12], [0, 0, -24], 7.5, 10)
  f.tube(iron, [0, 0, -22], [0, 0, -26], 8.5, 10, 5.4)
  f.tube(hot, [0, 0, -24], [0, 0, -25], 5.2)
  const muzzle = f.joint(gun, 'emissor', [0, 0, -27])
  return {
    muzzle,
    pose({ time, rotor: spin, stride, charge, kick, fall, hit, tremor, stun }) {
      body.position.y = 0.42 + 0.02 * Math.sin(time * 3.6) * (1 - fall) - 0.11 * fall
      body.rotation.set(-0.12 * stride + 0.09 * charge + 0.14 * kick + 0.08 * hit + 0.06 * fall,
        tremor, 0.045 * Math.sin(time * 2.1) * (1 - fall) + 0.18 * stun - 0.054 * fall)
      skids.position.y = 0.084 * fall + 0.023 * kick
      gun.position.z = -0.29 - 0.08 * charge + 0.11 * kick
      for (const { guard, rotor, s } of fans) {
        guard.rotation.set(-0.15 - 0.28 * stride - 0.22 * charge + 0.25 * kick,
          0, s * (0.09 + 0.11 * charge - 0.21 * fall))
        rotor.rotation.y = s * spin
      }
    },
  }
}
