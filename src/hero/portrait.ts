import type { Pt, Sculpt } from './sculpt.ts'
import type { Rig } from './rig.ts'
import { sides } from './rig.ts'

const hair = 0x1a111c, skin = 0x9b4f32, charcoal = 0x222733, copper = 0xcd7442

function face(m: Sculpt, { head, blink, limbs }: Rig) {
  m.on(head).mat('skin').loft(skin, [
    [2.2, 1.6, 2, -5], [3.3, 4, 6, -4], [6.3, 6.1, 8, -2], [9, 7.8, 9.7, -.7],
    [12.8, 8.8, 10.4, -.9], [14.8, 8.9, 10.5, -.45], [17.7, 9.1, 10.6, -.7],
    [20.8, 9, 10.4, -.6], [24, 7.5, 9.4], [26, 5.2, 6.8], [27, 0, 0],
  ], 32, undefined, [.53, .75, .88, .97, 1, .81, 1, .96, .56, .4, .4])
  m.loft(skin, [[11.3, 1.8, 1.7, -11], [13, 1.25, 1.56, -10.9], [16.9, .51, .65, -10.7]], 14)
  m.mat('cloth').loft(hair, [
    [12, 8.8, 8.7, 1.4], [17, 9.7, 9.6, 1.1], [20, 9.7, 11.4, -.3],
    [23, 9.4, 11.89, -.2], [25.6, 7.41, 10.4], [27.1, 5.7, 7], [28.1, 0, 0],
  ], 24)
  for (const {s, braid} of limbs) {
    m.on(head).mat('skin').oval(skin, [8.7*s, 11.6, -1], [1.7, 3.1, 1.8])
    m.mat('hard').oval(copper, [9.45*s, 9.45, -2], [.87, .87, .87])
    m.mat('lit').oval(0x87fdff, [9.47*s, 9.48, -2.7], [.46, .46, .25], 8, 5)

    // Almond eyelids and pupils are attached to a common blink joint.
    m.on(blink).mat('skin')
    const iris = 3.67 * s
    const eye = (x: number, y: number, dz = 0): Pt => [x*s, y, -11.29 + x*x * .074 + dz]
    const lid = [eye(1.32, -.41), eye(2.6, .32), eye(4.15, .64), eye(5.24, .64), eye(6.34, .5)]
    m.patch(0xf9e6ce, [...lid, eye(5.53, -.41), eye(4.58, -.86), eye(3.3, -.99), eye(2.2, -.83)])
    m.oval(0x39211d, [iris, -.13, -10.43], [1.02, .89, .54])
    m.oval(0xb2561e, [iris, -.2, -10.73], [.81, .66, .38])
    m.oval(0x140c12, [iris, -.04, -10.92], [.62, .63, .33])
    m.mat('lit').oval(0xffebca, [iris + .3, .19, -11.23], [.17, .17, .1], 7, 4)
    m.mat('cloth').tube(0x1a111a, [...lid, eye(7.28, 1.28)], [.06, .21, .28, .34, .3, 0])
    m.tube(0x4c211a, [eye(2.1, -.77), eye(3.65, -1.07), eye(5.14, -.76), eye(6.38, .5)], [0, .09, .13, .23])
    m.on(head)
    const brow = (x: number, y: number): Pt => [x*s, y, -11.66 + x*x*.073]
    m.tube(hair, [brow(1.13, 16.68), brow(2.25, 16.89), brow(4.2, 17.46), brow(5.2, 17.62),
      brow(6.24, 17.36), brow(7.31, 16.44)], [.16, .44, .45, .34, .26, .04], 8)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.52
      m.tube(0x27181d, [[s*(1.45+a), 20.25-i*.3, -11.1+i*.93], [s*(2.5+a), 22.5-i*.15, -11.4+i*1.07],
        [s*(3.1+a*.89), 24.33-i*.81, -10+i*1.1], [s*(4+a*.58), 25.77-i*.46, -6.8+i*1.5]], [.55, 1.19, 1.28, .91], 9)
    }
    m.tube(hair, [[s*6.7, 22.2, -9.6], [s*7.9, 18.7, -8.72], [s*8.25, 15.2, -8.39],
      [s*8.2, 13, -8]], [1.47, 1.31, .93, .88], 10)
    m.on(braid)
    const n = s === 1 ? 8 : 6
    for (let i = 0; i < n; i++) {
      const x = (i%2 ? .24 : -.2) + .07*i*s, z = -.24*i
      m.mat('cloth').oval(i%2 ? hair : 0x291c22, [x, -1.28*i, z], [.87, 1.16, .9], 8, 5)
      if (i === 2 || i === n - 1) {
        m.mat('hard').tube(copper, [[x, .24-1.28*i, z], [x, -.64-1.28*i, z]], 1.04, 10)
      }
    }
  }
  m.on(head).mat('cloth').tube(0x36212a, [[1, 22, -12.4], [-.5, 20.7, -12.52], [-2.3, 20, -12.2],
    [-3.3, 19.23, -11.9], [-3.1, 18.39, -11.8]], [1.5, 1.08, .58, .36, .02], 10)
}

function mask(m: Sculpt) {
  m.mat('cloth').loft(charcoal, [
    [1.9, .1, .1, -5], [2.1, 3.1, 4.7, -4.6], [4.6, 6.6, 8.3, -3.1],
    [8.5, 8.38, 10.1, -2.3], [12, 9.36, 11.8, -1.74],
  ], 28, ([x, y, z], a, i) => [x, y + (i === 4 ? 1.22*Math.cos(a*4)*Math.cos(a)**2 : 0), z],
  [.39, .47, 1, .83, .56])
  for (const s of sides) {
    m.tube(0x101828, [[0, 13.23, -13.54], [2.2*s, 12.65, -13.22], [4.05*s, 11.8, -12.4],
      [6.3*s, 11.46, -10.6], [8.5*s, 11.9, -6.65], [9.4*s, 12.3, -2.4]], .29)
    m.tube(0x48424a, [[.5*s, 5, -11.96], [4.9*s, 6.7, -10.7], [7.15*s, 8.6, -7.83]], .13)
    m.mat('hard').patch(0x353b45, [[6.5*s, 10.8, -10.62], [8.45*s, 11.2, -7.05],
      [8.26*s, 8.5, -6.21], [6*s, 7.9, -10.46]])
    for (let i = 0; i < 3; i++) {
      const x = 6.68+i*.63, z = -10.59+i*.99
      m.mat('cloth').tube(0x0c1220, [[x*s, 10.2, z], [(x-.29)*s, 8.67, z+.3]], .17)
    }
    m.mat('lit').tube(0x2effff, [[5.7*s, 9.3, -11.1], [5.4*s, 8.23, -11.13]], .17)
    m.mat('cloth')
  }
}

function hood(m: Sculpt) {
  // Each section runs around the opening. The visor projects above the brow and folds toward the collar.
  const rows = [
    [-7.4, 9.7, 12.4, 13], [-9.1, 10.35, 13.7, 13.55], [-9.76, 11.21, 14.48, 13.88],
    [-9.5, 11.88, 14.76, 13.98], [-8.8, 12.14, 14.86, 14.02], [-6.9, 12.28, 15.06, 14],
    [-6.45, 12.01, 14.96, 14.1], [-5.97, 12.37, 15.25, 14], [-3, 12.75, 15.8, 14],
    [1, 13.49, 16.28, 14.1], [5, 13.7, 16.1, 14.43], [9, 12.8, 15.71, 14.15],
    [13.6, 10.25, 13.63, 14], [16.68, 7.36, 10.4, 14.1], [17.96, 4.1, 7.32, 15.5], [18.37, .01, .01, 16.5],
  ]
  function at(i: number, a: number, d = 0): Pt {
    const [z, rx, ry, y] = rows[i], u = Math.sin(a), v = Math.cos(a)
    const brim = Math.max(0, (7 - i) / 5)
    const fold = Math.min(1, rx / 9) * (Math.sin(a*6 + i*.63) * .56 + Math.cos(a*9 - i*.42) * .37)
    const creases = (.54-.41*v)*Math.min(1,(rx/8)**2)*Math.min(1,i/8)
    const bulge = d + fold * (.78-v*.49) + creases*Math.sin(8*a-i*.86)
    const wrinkle = creases*(Math.sin(7*a+i*.4)+.43*Math.cos(12*a+i*.63))
    return [(rx+bulge)*u, y+(ry+bulge)*v, z - brim*(3 + 4.3*v) - 1.02*u*v + wrinkle]
  }
  const shades = [.32,.51,.79,1,1.07,.97,.54,.98,1,1,.96,.92,.9,.83,.76,.74]
  m.mat('cloth').rings('jacket', 48, rows.length, (i,a) => at(i,a), false,
    (i,a) => shades[i]*(1+Math.min(1,rows[i][1]/8)*(.13*Math.cos(a)+.13*Math.sin(7*a+i*.4))))
  m.rings(0x26191d, 36, 4, (i,a) => {
    const [x,y,z] = at(1,a,-.21)
    return [x*(1-i*.30), y, z+i*2.72]
  }, true)
  const circle = (i: number, r: number) => Array.from({length: 37}, (_, j) => at(i, j*Math.PI/18, r))
  m.tube('fold', circle(3,.02), .19)
  m.tube('trim', circle(5,.04), .1)
  m.tube('fold', [at(15,0),at(14,Math.PI),at(13,Math.PI),at(12,Math.PI)], [.19,.26,.23,.12])
  for (const s of sides) {
    const seam = [0,0,0,0,.7,.7,.7,.7,.7,.7,.7,.7,.65,.5,.35,0]
    m.tube('fold', rows.slice(4).map((_,i)=>at(i+4,s*seam[i+4],.05)), .16)
    m.tube('trim', rows.slice(4).map((_,i)=>at(i+4,s*(seam[i+4]-.06),.11)), .08)
    m.tube('fold', [at(4,s*2.64),at(6,s*2.31),at(8,s*2.09),at(10,s*1.94),at(11,s*1.88)],
      [.02,.35,.28,.18,.01])
  }
}

export function portrait(m: Sculpt, rig: Rig) {
  face(m, rig)
  m.on(rig.head)
  mask(m)
  hood(m)
}
