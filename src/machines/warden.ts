import { Forge, black, bronze, hot, iron, ivory, lamp, nickel, ochre, orange, rubber, stone } from './forge.ts'
import { hub, leg, lens, markings, serial, sides, strut, type Rig } from './parts.ts'

export function warden(f: Forge): Rig {
  const body = f.joint(f.root, 'bastião', [0, 146, 0])
  const carriage = f.joint(body, 'berço', [-67, 19, 0])
  const gun = f.joint(carriage, 'culatra', [0, -10, -23])
  const shield = f.joint(body, 'escudo', [67, 18, 0])
  const legs = sides.map(s => leg(f, body, s, 0))

  f.on(body)
  f.plate(black, [0, -42, 0], [83, 35, 53], 9, [0, 0, 0], 0.82)
  f.plate(stone, [0, -44, -24], [52, 19, 15], 5)
  f.tube(iron, [0, -46, 0], [0, 22, 0], 28, 10)
  f.plate(rubber, [0, 9, 0], [88, 78, 66], 12, [0, 0, 0], 1.13)
  f.plate(iron, [0, 8, 23], [95, 76, 61], 8)
  f.plate(black, [0, 34, 39], [62, 79, 39], 10, [0.06, 0, 0])
  f.plate(ivory, [0, 45, 42], [67, 48, 36], 8, [0.06, 0, 0], 0.86)
  f.plate(stone, [0, 48, 60], [42, 21, 8], 3)
  f.plate(black, [0, 1, 54], [70, 52, 15], 6)
  f.plate(stone, [0, 1, 62], [34, 46, 6], 3)
  f.plate(orange, [0, 14, 65], [28, 13, 3], 1.2)
  f.plate(iron, [0, -7, 65], [26, 20, 3], 1.2)
  for (let j = -1; j <= 1; j++) {
    f.plate(black, [0, -7 + j * 5, 67], [20, 2.7, 2])
    f.plate(black, [j * 7, 14, 67], [3, 10, 2], 0, [0, 0, -0.36])
  }
  for (let j = 0; j < 5; j++) f.plate(black, [0, 40 + j * 4, 64], [35, 2.1, 2])
  f.plate(iron, [0, 56, -4], [54, 29, 49], 8)
  f.plate(ivory, [0, 70, -6], [56, 18, 52], 7, [-0.14, 0, 0], 0.83)
  f.plate(black, [0, 54, -28], [40, 19, 11], 3)
  for (let j = -2; j <= 2; j++) f.plate(nickel, [6.8 * j, 54, -34], [3.2, 12, 2])
  f.plate(black, [0, 8, -31], [79, 73, 25], 8)
  f.plate(orange, [0, 33, -46], [21, 17, 9], 4)
  f.plate(iron, [0, -24, -38], [38, 14, 17], 5)
  f.plate(nickel, [0, -23, -46], [26, 3, 3])
  for (const s of sides) {
    f.plate(ivory, [s * 33, 12, -34], [28, 72, 30], 6, [-0.14, 0, -s * 0.26], 1.07)
    f.plate(orange, [s * 32, 6, -49], [14, 9, 3], 1.3, [-0.14, 0, -s * 0.26])
    f.plate(ivory, [s * 24, 37, -27], [44, 23, 46], 7, [-0.18, 0, s * 0.11])
    f.plate(lamp, [s * 25, 33, -50.2], [21, 3.5, 3], 0, [0, 0, s * 0.13])
    f.tube(black, [s * 42, 19, 0], [s * 76, 19, 0], 22, 12)
    strut(f, [s * 31, -31, 18], [s * 42, 12, 32], 5.8)
    f.tube(iron, [s * 31, 11, 46], [s * 31, 80, 46], 10, 10)
    f.tube(nickel, [s * 31, 76, 46], [s * 31, 87, 46], 9, 10, 7)
    f.tube(black, [s * 31, 84, 46], [s * 31, 94, 46], 8, 10, 6)
    f.tube(nickel, [s * 31, 91, 46], [s * 31, 94, 46], 8.8, 10, 6)
    f.tube(iron, [s * 25, -20, 60], [s * 25, 23, 60], 7, 10)
    for (let i = -1; i <= 1; i++) {
      f.tube(i ? nickel : bronze, [s * 25, i * 15 - 1, 60], [s * 25, i * 15 + 3, 60], 8, 10)
    }
    for (let i = 0; i < 3; i++) {
      f.plate(orange, [s * 38, 25 + i * 10, 50], [7, 4, 15], 1)
    }
  }
  lens(f, body, [0, 0, -45], 21.5)

  f.on(carriage)
  hub(f, -1, 24, 18)
  f.plate(stone, [0, 21, 5], [48, 36, 57], 8, [0.25, 0, 0], 0.9)
  f.plate(ivory, [0, 35, 6], [46, 19, 57], 7, [0.25, 0, 0], 0.94)
  f.plate(orange, [0, 35, -4], [19, 18, 45], 3, [0.25, 0, 0])
  f.plate(black, [0, -11, 11], [47, 45, 52], 8)
  markings(f, -1, [23.8, 23, 2], 1.4)
  f.on(gun)
  f.tube(iron, [0, 0, 24], [0, 0, -68], 21, 16)
  f.tube(bronze, [0, 0, -15], [0, 0, -51], 21.6, 16)
  for (let j = 0; j < 5; j++) f.tube(black, [0, 0, -14 - j * 8], [0, 0, -18 - j * 8], 22.3, 16)
  f.tube(orange, [0, 0, -52], [0, 0, -60], 23.5, 12)
  f.tube(nickel, [0, 0, -60], [0, 0, -76], 20.5, 12)
  f.tube(iron, [0, 0, -70], [0, 0, -89], 25, 12, 16, 23)
  f.tube(black, [0, 0, -86], [0, 0, -90], 22, 12, 15)
  f.tube(lamp, [0, 0, -87], [0, 0, -89], 15, 16, 12)
  f.tube(rubber, [0, 0, -79], [0, 0, -81], 15, 16)
  f.tube(hot, [0, 0, -81], [0, 0, -82], 8, 12)
  for (const s of sides) {
    f.plate(ivory, [s * 19, 2, -12], [12, 34, 53], 4)
    f.plate(black, [s * 25.2, 5, -15], [3, 9, 35], 1.5)
    f.plate(lamp, [s * 26, 5, -16], [3, 4, 26])
    strut(f, [s * 15, -17, 7], [s * 15, -17, -70], 4.3)
  }
  const muzzle = f.joint(gun, 'emissor', [0, 0, -92])

  f.on(shield)
  hub(f, 1, 22, 17)
  f.plate(ivory, [0, 18, 2], [52, 46, 55], 10, [0, 0, -0.15], 0.85)
  f.plate(orange, [0, 19, -24], [26, 9, 6], 2)
  f.plate(iron, [0, -23, 3], [31, 58, 32], 6)
  strut(f, [16, 0, 3], [16, -49, 1], 6)
  f.plate(black, [0, -51, -17], [48, 46, 54], 8)
  f.plate(iron, [0, -36, -44], [58, 92, 14], 6, [0.11, 0, 0])
  f.plate(ivory, [0, -27, -50], [55, 67, 15], 7, [0.11, 0, 0], 1.09)
  f.plate(orange, [0, -67, -55], [49, 17, 12], 4, [0.11, 0, 0])
  serial(f, [0, -67, -61], 7, 1.3)
  f.plate(iron, [0, -7, -56.7], [36, 7.2, 2.5], 1)
  for (let j = -1; j <= 1; j++) f.plate(lamp, [j * 10, -7, -58], [7, 2.5, 1])
  for (const s of sides) {
    for (const y of [-12, -43]) {
      const z = -57 + (y + 27) * 0.11
      f.tube(black, [s * 20, y, z + 3], [s * 20, y, z - 1], 2.5, 8)
      f.tube(nickel, [s * 20, y, z], [s * 20, y, z - 1.5], 1.6, 6)
    }
    f.plate(black, [s * 8, -26, -58], [20, 6, 2], 0, [0.11, 0, -s * 0.55])
    f.plate(ochre, [s * 8, -34, -59], [20, 6, 2], 0, [0.11, 0, -s * 0.55])
  }
  markings(f, 1, [28, -38, -49], 0.78)

  return {
    muzzle,
    pose(state) {
      const { time, stride, charge, kick, fall, tremor, stun, hit } = state
      const phase = state.phase * 2 * Math.PI
      body.position.set(0, 1.46 - 0.055 * stride * Math.cos(phase * 2) - 0.12 * charge - 0.18 * stun - 0.67 * fall,
        0.13 * kick + 0.07 * hit)
      body.rotation.set(-0.05 * stride + 0.11 * kick - 0.16 * stun - 0.32 * fall,
        0.09 * stride * Math.sin(phase) + tremor + 0.17 * charge - 0.15 * kick, 0.05 * stride * Math.cos(phase) + 0.1 * fall)
      carriage.rotation.x = -0.4 * (1 - charge) + 0.25 * kick - 0.33 * stun + 0.12 * fall
      carriage.rotation.y = -0.17 * charge
      gun.position.z = -0.23 - 0.13 * charge + 0.32 * kick
      shield.rotation.x = -0.11 * Math.sin(phase) * stride + 0.36 * charge + 0.06 * Math.sin(time * 1.6) * (1 - fall) + 0.52 * fall
      shield.rotation.z = 0.14 - 0.26 * charge + 0.26 * fall
      for (const step of legs) step(state)
    },
  }
}
