import {
  Bone, BufferGeometry, Color, Euler, Float32BufferAttribute, Group, MeshBasicMaterial,
  MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3,
} from 'three'
import type { MachineKind } from '../contracts.ts'
import { paintFinish } from './patina.ts'

// Authored dimensions are centimetres. All bones and render transforms use metres.
export type P = [number, number, number]
export const ivory = 0xeee4ca, stone = 0xabb4ad, orange = 0xde4928, ochre = 0xf8a733
export const iron = 0x506272, nickel = 0xb8c7cd, black = 0x243644, rubber = 0x101921
export const bronze = 0xc78d54, lamp = 0xff2410, hot = 0xffb36b
const metals = new Set([iron, nickel, black, bronze])
const Y = new Vector3(0, 1, 0)
const origin: P = [0, 0, 0]
const palette = [ivory, stone, orange, ochre, iron, nickel, black, rubber, bronze, lamp, hot]
const colors = new Map(palette.map(c => [c, new Color(c)]))

export class Joint extends Bone {
  readonly bind: Vector3
  constructor(parent: Joint | Group, name: string, p: P, readonly index: number) {
    super()
    this.name = name
    this.bind = new Vector3(...p)
    this.position.copy(this.bind).multiplyScalar(0.01)
    if (parent instanceof Joint) this.bind.add(parent.bind)
    parent.add(this)
  }
}

class Batch {
  private readonly positions: number[] = []
  private readonly colors: number[] = []
  private readonly indices: number[] = []
  private readonly bones: number[] = []
  private readonly weights: number[] = []
  private readonly uv: number[] = []
  private readonly tangent = new Vector3()
  private readonly normal = new Vector3()

  face(points: Vector3[], joint: Joint, dye: number, light: number) {
    const offset = this.positions.length / 3
    const c = colors.get(dye)!
    this.tangent.subVectors(points[1], points[0])
    this.normal.subVectors(points[2], points[0]).cross(this.tangent)
    const x = Math.abs(this.normal.x), y = Math.abs(this.normal.y), z = Math.abs(this.normal.z)
    for (let i = 0; i < points.length; i++) {
      const v = points[i]
      this.positions.push(v.x / 100, v.y / 100, v.z / 100)
      this.uv.push((x > y && x > z ? v.z : v.x) / 55, (y > x && y > z ? v.z : v.y) / 55)
      this.colors.push(c.r * light, c.g * light, c.b * light)
      this.bones.push(joint.index, 0, 0, 0)
      this.weights.push(1, 0, 0, 0)
      if (i > 1) this.indices.push(offset, offset + i - 1, offset + i)
    }
  }

  bake() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.bones, 4))
    g.setAttribute('skinWeight', new Float32BufferAttribute(this.weights, 4))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

interface Mould {
  geometries: BufferGeometry[]
  users: number
}
const moulds = new Map<MachineKind, Mould>()
let finish: ReturnType<typeof paintFinish> | undefined

/** Shared rigid geometry, independent joints and independent charge lights per unit. */
export class Forge {
  readonly root = new Group()
  private readonly bones: Joint[] = []
  private readonly batches = [new Batch(), new Batch(), new Batch()]
  private readonly cached: Mould | undefined
  private pivot!: Joint
  private readonly center = new Vector3()
  private readonly q = new Quaternion()
  private readonly axis = new Vector3()

  constructor(private readonly kind: MachineKind) {
    this.cached = moulds.get(kind)
  }

  joint(parent: Joint | Group, name: string, p: P) {
    const joint = new Joint(parent, name, p, this.bones.length)
    this.bones.push(joint)
    return joint
  }

  on(joint: Joint) {
    this.pivot = joint
  }

  private at(x: number, y: number, z: number) {
    return new Vector3(x, y, z).applyQuaternion(this.q).add(this.center)
  }

  private batch(dye: number) {
    return this.batches[dye === lamp || dye === hot ? 2 : metals.has(dye) ? 1 : 0]
  }

  private wall(lower: Vector3[], upper: Vector3[], dye: number, shade = 1) {
    const b = this.batch(dye)
    for (let i = 0; i < lower.length; i++) {
      const n = (i + 1) % lower.length
      b.face([lower[i], upper[i], upper[n], lower[n]], this.pivot, dye, shade)
    }
  }

  /** Tapered octagonal pressings with a rolled lower edge and a light-catching top bevel. */
  plate(dye: number, p: P, size: P, bevel = 0, rotation: P = origin, taper = 1) {
    if (this.cached) return
    this.center.set(...p).add(this.pivot.bind)
    this.q.setFromEuler(new Euler(...rotation))
    const sx = size[0] / 2, sy = size[1] / 2, sz = size[2] / 2
    const cut = Math.min(bevel, Math.min(sx, sz) * Math.min(1, taper) * 0.8)
    const rim = Math.min(cut * 0.46, sy * 0.55)
    const ring = (y: number, edge: number, scale: number) => {
      const w = sx * scale - edge, d = sz * scale - edge, k = cut - edge * 0.5
      if (!cut) return [this.at(-w, y, -d), this.at(w, y, -d), this.at(w, y, d), this.at(-w, y, d)]
      return [this.at(-w + k, y, -d), this.at(w - k, y, -d),
        this.at(w, y, -d + k), this.at(w, y, d - k),
        this.at(w - k, y, d), this.at(-w + k, y, d),
        this.at(-w, y, d - k), this.at(-w, y, -d + k)]
    }
    const lower = ring(-sy, rim, 1), upper = ring(sy, rim, taper)
    if (rim) {
      const a = ring(-sy + rim, 0, 1), b = ring(sy - rim, 0, taper)
      this.wall(lower, a, dye, 0.7)
      this.wall(a, b, dye)
      this.wall(b, upper, dye, 1.14)
    } else this.wall(lower, upper, dye)
    const batch = this.batch(dye)
    batch.face(lower, this.pivot, dye, 0.72)
    batch.face(upper.reverse(), this.pivot, dye, 1.04)
  }

  /** Turned part along the segment a–b. A positive bore leaves a through-hole. */
  tube(dye: number, a: P, b: P, r: number, sides = 10, bore = 0, end = r) {
    if (this.cached) return
    this.center.set(...a).add(this.pivot.bind)
    this.axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const h = this.axis.length()
    this.q.setFromUnitVectors(Y, this.axis.normalize())
    const ring = (y: number, radius: number) => {
      const result = []
      for (let i = 0; i < sides; i++) {
        const angle = 2 * Math.PI * i / sides
        result.push(this.at(Math.cos(angle) * radius, y, Math.sin(angle) * radius))
      }
      return result
    }
    const lower = ring(0, r), upper = ring(h, end)
    this.wall(lower, upper, dye)
    if (bore) {
      const inner = ring(0, bore), outer = ring(h, bore)
      this.wall(outer, inner, dye, 0.51)
      this.wall(inner, lower, dye, 0.82)
      this.wall(upper, outer, dye, 1.1)
    } else {
      const batch = this.batch(dye)
      batch.face(lower, this.pivot, dye, 0.76)
      batch.face(upper.reverse(), this.pivot, dye, 1.06)
    }
  }

  finish() {
    const mould = this.cached ?? { geometries: this.batches.map(b => b.bake()), users: 0 }
    this.batches.length = 0
    if (!this.cached) moulds.set(this.kind, mould)
    mould.users++
    const map = finish ??= paintFinish()
    const shell = new MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.51, map, roughnessMap: map })
    const frame = new MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.36, map, roughnessMap: map })
    const lights = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    const materials = [shell, frame, lights]
    this.root.updateMatrixWorld(true)
    const skeleton = new Skeleton(this.bones)
    const meshes = mould.geometries.map((g, i) => {
      const mesh = new SkinnedMesh(g, materials[i])
      mesh.name = ['cerâmica', 'mecanismos', 'sinalização'][i]
      mesh.castShadow = i < 2
      mesh.receiveShadow = i < 2
      mesh.boundingSphere = new Sphere(new Vector3(0, this.kind === 'warden' ? 1.25 : 0.62, 0), 2.2)
      this.root.add(mesh)
      mesh.bind(skeleton)
      return mesh
    })
    let disposed = false
    return {
      shell, frame, lights,
      dispose: () => {
        if (disposed) return
        disposed = true
        for (const mesh of meshes) mesh.removeFromParent()
        for (const material of materials) material.dispose()
        skeleton.dispose()
        if (--mould.users === 0) {
          for (const g of mould.geometries) g.dispose()
          moulds.delete(this.kind)
          if (!moulds.size) {
            finish?.dispose()
            finish = undefined
          }
        }
        this.root.clear()
      },
    }
  }
}
