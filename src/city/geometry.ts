import { BufferGeometry, Color, Float32BufferAttribute, Int8BufferAttribute, Uint8BufferAttribute } from 'three'

export type Point = [number, number, number]
export const TAU = Math.PI * 2
const colors = new Map<number, Color>()
const shade = (c: number) => {
  let rgb = colors.get(c)
  if (!rgb) {
    rgb = new Color(c)
    colors.set(c, rgb)
  }
  return rgb
}

function dir(x: number, y: number, z: number): Point {
  const inv = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
  return [x * inv, y * inv, z * inv]
}
function axis(a: Point, b: Point): Point {
  return dir(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
}

export enum Tile {
  Plain, Stucco, Asphalt, Slab, Terrace, Grate, Cobble, Ceramic,
  Sash, Arch, Shutters, Modern, Curtain, Iron, Hotel, Arcade,
  Brick, Louvre, Windows, Gate, Glass, Clock, Tiles, Fence,
  Print, Market, Pier, Bakery, Cafe, Pharmacy, Garage, HotelSign,
  Warning, Route, Way, Stop, Number, Stripe, Container, Bus,
  Palm, Canopy, Shop, Pipe, Grass, Flag, Shingle, Corrugated,
  Plaza, Wood, DarkRoof, Luminaire, Ladder, Walk, Marble, Graffiti,
  Grid, Letter, Breaker, Blueprint, Studio, Street, Taxi, Cable,
  Coffee, Fish, Fruit, Bread, PharmacyWindow, Florist, Bookshop, Lobby,
  Stationers, FishSign, FloristSign, BookSign, CoastSign, GardenSign, TowerSign, MarinaSign,
  Bougainvillea, Ipe, Bromeliad, Bark, Leaves, Pennants, Wreath, Notices,
  Compass, Oil, FlightDeck, Service, Poster, Mural, Rust, Rosette
}

/** A sector has three streams. Geometry is authored directly in world space. */
export class Batch {
  /** Negative U tags the utility network. Its magnitude retains the
   * original atlas tile and local coordinates, even on tiny fittings. */
  cable=false
  private positions: number[] = []
  private normals: number[] = []
  private rgb: number[] = []
  private uv: number[] = []
  private index: number[] = []

  private vertex(pos: Point, n: Point, col: Color, u: number, v: number, ao: number) {
    this.positions.push(pos[0], pos[1], pos[2])
    this.normals.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127))
    this.rgb.push(Math.round(col.r * 255 * ao), Math.round(col.g * 255 * ao), Math.round(col.b * 255 * ao))
    this.uv.push(this.cable ? -u : u, v)
  }

  /** Counterclockwise from lower left. The high part of U selects an atlas cell. */
  quad(a: Point, b: Point, c: Point, d: Point, color: number, tile = Tile.Plain,
    u = 1, v = 1, base = 1, v0 = 0) {
    const n = axis([b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [d[0] - a[0], d[1] - a[1], d[2] - a[2]])
    const i = this.positions.length / 3, col = shade(color), start = tile * 128 + 1
    this.vertex(a, n, col, start, v0, base)
    this.vertex(b, n, col, start + u, v0, base)
    this.vertex(c, n, col, start + u, v0 + v, 1)
    this.vertex(d, n, col, start, v0 + v, 1)
    this.index.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }

  /** Indexed curved patch. Adjacent cells share vertices and a normal, so even
   * a narrow highlight can move smoothly across a hood or rim. Each patch
   * still terminates in a hard crease at a gasket or stamped panel edge. */
  surface(cols: number, rows: number, sample: (i: number, j: number) => Point,
    color: number, v0 = 0, base = 1, loop = false, tile = Tile.Plain,
    vCoords?: readonly number[]) {
    const points: Point[] = [], stride = cols + 1, col = shade(color)
    const start = this.positions.length / 3, u0 = tile * 128 + 1
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)points.push(sample(i,j))
    function delta(a: number, b: number): Point {
      const l=points[a], r=points[b]
      return [r[0]-l[0],r[1]-l[1],r[2]-l[2]]
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=i+j*stride, a=k+start
      const across=delta(i?k-1:loop?k+cols-1:k,i<cols?k+1:loop?k-cols+1:k)
      const up=delta(j?k-stride:k,j<rows?k+stride:k)
      const v=vCoords?.[j]??j/rows
      this.vertex(points[k],axis(across,up),col,u0+i/cols,v0+v,base+(1-base)*v)
      if(i<cols && j<rows)this.index.push(a,a+1,a+stride+1,a+stride+1,a+stride,a)
    }
  }

  floor(x: number, y: number, z: number, w: number, d: number, color: number,
    tile = Tile.Plain, u = 1, v = 1, angle = 0) {
    const sx = Math.sin(angle), cx = Math.cos(angle)
    const p = (a: number, b: number): Point => [x + (a * w * cx + b * d * sx) * 0.5,
      y, z + (b * d * cx - a * w * sx) * 0.5]
    this.quad(p(-1, 1), p(1, 1), p(1, -1), p(-1, -1), color, tile, u, v)
  }

  /** Box centre. Most small ledges need neither a bottom nor a back face. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number,
    tile = Tile.Plain, u = 1, v = 1, bottom = false, ao = 0.72) {
    const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2
    const f = z + d / 2, k = z - d / 2
    this.quad([l,b,f], [r,b,f], [r,t,f], [l,t,f], color, tile, u, v, ao)
    this.quad([r,b,k], [l,b,k], [l,t,k], [r,t,k], color, tile, u, v, ao)
    this.quad([r,b,f], [r,b,k], [r,t,k], [r,t,f], color, tile, u, v, ao)
    this.quad([l,b,k], [l,b,f], [l,t,f], [l,t,k], color, tile, u, v, ao)
    const cap = tile===Tile.Luminaire ? tile : Tile.Plain
    this.quad([l,t,f], [r,t,f], [r,t,k], [l,t,k], color,cap)
    if (bottom) this.quad([l,b,k], [r,b,k], [r,b,f], [l,b,f], color,cap)
  }

  tube(a: Point, b: Point, radius: number, color: number,
    sides = 6, r2 = radius, caps = false, tile = Tile.Plain) {
    const n = dir(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const u = axis(n, Math.abs(n[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0])
    const v = axis(n, u)
    const start = this.positions.length / 3, col = shade(color)
    const count = tile === Tile.Plain ? sides : sides + 1
    for (let i = 0; i < count; i++) {
      const theta = i / sides * TAU, ca = Math.cos(theta), sa = Math.sin(theta)
      const x = u[0] * ca + v[0] * sa, y = u[1] * ca + v[1] * sa, z = u[2] * ca + v[2] * sa
      const radial: Point = [x, y, z]
      const s = tile * 128 + 1 + i / sides
      this.vertex([a[0] + x * radius, a[1] + y * radius, a[2] + z * radius], radial, col, s, 0, 0.8)
      this.vertex([b[0] + x * r2, b[1] + y * r2, b[2] + z * r2], radial, col, s, 1, 1)
      if (i < sides) {
        const j = start + i * 2, k = start + ((i + 1) % count) * 2
        this.index.push(j, k, k + 1, k + 1, j + 1, j)
      }
    }
    if (!caps) return
    for (let i = 1; i < sides - 1; i++) {
      const j = start + i * 2
      this.index.push(start, j + 2, j, start + 1, j + 1, j + 3)
    }
  }

  finish() {
    if (!this.index.length) return null
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new Int8BufferAttribute(this.normals, 3, true))
    g.setAttribute('color', new Uint8BufferAttribute(this.rgb, 3, true))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}

export interface Layers {
  solid: Batch
  nearby: Batch
  detail: Batch
}
