import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { TAU } from './geometry.ts'
import { randomStream } from './layout.ts'

export const strips = 10
export const gustMargin = .62
export type CrownLevel = 0 | 1 | 2
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const blade = (i: number) => i * 2.3999632297

/** Coordinates are relative to the top of the physical trunk. The last
 * attribute stores bend, tip flutter, phase and eligibility for blossoms. */
class Branches {
  private points: number[] = []
  private dye: number[] = []
  private flex: number[] = []
  private uv: number[] = []
  private triangles: number[] = []

  vertex(p: Vector3, tile: number, u: number, v: number, shade: number,
    bend: number, tip: number, phase: number, bloom = 0) {
    const at = this.points.length / 3
    this.points.push(p.x, p.y, p.z)
    this.dye.push(shade, shade, shade)
    this.flex.push(bend, tip, phase, bloom)
    this.uv.push((tile % 2 + .012 + u * .976) * .5, (Math.floor(tile / 2) + .012 + v * .976) * .5)
    return at
  }

  quad(a: number, b: number, c: number, d: number) {
    this.triangles.push(a, b, d, b, c, d)
  }

  twig(a: Vector3, b: Vector3, r: number, end: number, width: number, tip: number, sides: number) {
    const axis = b.clone().sub(a).normalize()
    const u = new Vector3(1,0,0).cross(axis).normalize()
    const v = axis.clone().cross(u)
    const start = this.points.length / 3
    for (let i = 0; i < sides; i++) {
      const angle = i * TAU / sides
      const dir = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
      // The first cell reserves a patch of bark in its gutter.
      const j = this.vertex(a.clone().addScaledVector(dir, r), 0, .008, .008, .77, width, 0, 0)
      this.vertex(b.clone().addScaledVector(dir, end), 0, .008, .008, 1, tip, 0, 0)
      const k = i + 1 === sides ? start : j + 2
      this.quad(j, k, k + 1, j + 1)
    }
  }

  finish() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.dye, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setAttribute('flex', new Float32BufferAttribute(this.flex, 4))
    g.setIndex(this.triangles)
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    g.boundingBox!.expandByScalar(gustMargin)
    g.boundingSphere!.radius += gustMargin
    return g
  }
}

/** One curved rachis supports two rows of hanging leaflets. At close range
 * each strip bends independently, exposing light and shadow between pinnae. */
export function palmCrown(level: CrownLevel) {
  const branches = new Branches()
  const rng = randomStream(61647)
  const close = level === 0
  const steps = close ? strips : level === 1 ? 5 : 3
  for (let i = 0; i < 18; i++) {
    const a = blade(i) + rng() * .31, x = Math.cos(a), z = Math.sin(a)
    const age = i / 17
    const reach = 2.71 + rng() * .64 - Math.max(0, age - .61) * 2.76
    const rise = -2.04 + age * 3.66 + rng() * .56
    const arch = .84 + rng() * .44 - age * age * .39
    const curve = .51 + rng() * .33, yaw = (rng() - .5) * .76
    const roll = (rng() - .5) * .59
    const spread = .48 + rng() * .26
    const hue = i < 4 || i % 4 === 2 ? 1 : 0
    const light = .67 + age * .32 + rng() * .12
    const phase = i * 1.37
    function point(t: number, side: number, u: number, sweep: number, sag: number, width: number) {
      const arc = t * (1 - t)
      const radius = .069 + reach * (t + curve * arc)
      const leaf = spread * Math.pow(Math.max(0, Math.sin(t * Math.PI)), .71) + .135
      const lateral = side * (leaf * width * (u + .25*u*(1-u)) + (1 - u) * .018 * (1.1 - t))
      const forward = radius + u * leaf * (sweep + .19 * u)
      const drift = lateral + yaw * t * t
      const crown = -.24 + (rise * t + arch * arc * 4) * clamp((radius - .28) / .7)
      const y = crown + roll * (t - .29) * lateral - u * (.38 + .62*u) * sag * leaf +
        (.069 + .029 * Math.cos(phase + 8.1*t)) * Math.sin(u * Math.PI)
      const p = new Vector3(x * forward - z * drift, y, z * forward + x * drift)
      const base = .49 + .51 * clamp(radius / 1.75)
      const shade = light * base * (1 + u * .14 + side * u * .09)
      return branches.vertex(p, hue, .5 + side * (.009 + .49 * u), t, shade,
        t * (.48 + .52 * t), u * clamp(t * 6), phase)
    }
    for (let j = 0; j < steps; j++) {
      const start = j / steps, end = (j + 1) / steps
      const joint = (t: number, side: number) => point(t, side, 0, 0, 0, 1)
      const la = joint(start, close ? -1 : 0), lb = joint(end, close ? -1 : 0)
      const ra = close ? joint(start, 1) : la, rb = close ? joint(end, 1) : lb
      if (close) branches.quad(la, ra, rb, lb)
      for (const sign of [-1, 1]) {
        const spreadPhase = j * 3.977 + i * 13.37 + sign * 11.8
        const twist = close ? .12 * Math.cos(spreadPhase) : 0
        const sweep = .44 + .29 * start + twist
        const sag = .47 + .16 * Math.sin(phase) + (close ? .2 * Math.sin(spreadPhase) : 0)
        const width = 1 + (close ? .154 * Math.sin(spreadPhase * .73) : 0)
        let l = sign < 0 ? la : ra, r = sign < 0 ? lb : rb
        const divisions = close ? 4 : level === 1 ? 2 : 1
        for (let k = 1; k <= divisions; k++) {
          const u = k / divisions
          const m = point(start, sign, u, sweep, sag + twist, width)
          const n = point(end, sign, u, sweep, sag - twist, width)
          if (sign < 0) branches.quad(l, r, n, m)
          else branches.quad(l, m, n, r)
          l = m
          r = n
        }
      }
    }
  }
  return branches.finish()
}

/** Compound sprays grow out of forked branches rather than facing the camera.
 * The flower mask leaves green tufts between the yellow clusters. */
export function streetCrown(level: CrownLevel) {
  const branches = new Branches()
  const rng = randomStream(8137)
  const close = level === 0
  for (let i = 0; i < 12; i++) {
    const angle = blade(i) + rng() * .17
    const x = Math.cos(angle), z = Math.sin(angle), height = i / 11
    const r = 1.57 + rng() * .21 - height * .54
    const seed = new Vector3(0, -1.68 + height * 1.12, 0)
    const elbow = new Vector3(x * .74, -.78 + height * 1.34, z * .74)
    const root = new Vector3(x * r, -.41 + height * 1.93 + rng() * .23, z * r)
    if (level !== 2) {
      branches.twig(seed, elbow, .119, .077, 0, .047, close ? 6 : 4)
      branches.twig(elbow, root, .083, .034, .047, .18, close ? 5 : 3)
    }
    for (let k = 0; k < 6; k++) {
      const a = angle + (k - 2.5) * .646 + rng() * .33
      const cx = Math.cos(a), cz = Math.sin(a)
      const lift = .41 + rng() * .87 - (k === 2 || k === 3 ? 1.29 : 0)
      const reach = 1.32 + rng() * .54
      const width = 1.02 + rng() * .49
      const tilt = rng() * 1.12 - .56
      const shade = .74 + height * .25 + rng() * .21
      if ((level === 2 && k % 2 === 1) || (level === 1 && k === 1)) continue
      function point(t: number, side: number) {
        const w = side * width * (.39 + t * .61)
        const y = t * lift + t * (1 - t) * 1.43 + w * tilt - .39 * w*w
        const p = root.clone().add(new Vector3(cx * reach * t - cz * w, y, cz * reach * t + cx * w))
        const outset = Math.max(0, .89 - p.x*x - p.z*z)
        p.x += outset*x
        p.z += outset*z
        return branches.vertex(p, 2, .5 + .5 * side, t, shade * (.36 + .74 * t), .18 + .61 * t,
          t * (.61 + .39 * Math.abs(side)), i * 3.47 + k, (i + k) % 3 ? 1 : 0)
      }
      const rows = close ? 3 : 1
      for (let j = 0; j < rows; j++) {
        const t = j / rows, u = (j + 1) / rows
        const l = point(t, -1), r = point(t, 1), m = point(u, -1), n = point(u, 1)
        if (level === 2) branches.quad(l, r, n, m)
        else if (!close) {
          const a = point(t, 0), b = point(u, 0)
          branches.quad(l, a, b, m)
          branches.quad(a, r, n, b)
        } else {
          const a = point(t, -.4), b = point(u, -.4), c = point(t, .4), d = point(u, .4)
          branches.quad(l, a, b, m)
          branches.quad(a, c, d, b)
          branches.quad(c, r, n, d)
        }
      }
      if (close && k%2 === 0) {
        // A smaller down-facing cluster gives volume to the outer edge.
        const under = (t:number,side:number) => {
          const w = side * (.36 + .58*t)
          const p = root.clone().add(new Vector3(cx*t-cz*w,-1.26*t+.13*w,cz*t+cx*w))
          return branches.vertex(p,2,.5+.5*side,t,.78,.18+.49*t,t,i+k,k%4?1:0)
        }
        const m = under(0,0), n = under(1,0)
        branches.quad(under(0,-1),m,n,under(1,-1))
        branches.quad(m,under(0,1),under(1,1),n)
      }
    }
  }
  return branches.finish()
}
