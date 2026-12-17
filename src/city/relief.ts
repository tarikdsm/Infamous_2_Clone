import type { Relief } from '../contracts.ts'
import { Tile, type Batch, type Point } from './geometry.ts'
import type { Site, Style } from './layout.ts'

/** Draw one side and keep its rigid contact surfaces in the same coordinate
 * system as the character. Neither the mesh nor its collision box is expanded. */
export function facade(lot: Site<Style>, nx: number, nz: number, contacts: Relief[]) {
  const { x, z, w, d, solid: { min } } = lot
  const depth = nx ? w : d
  const plane = x * nx + z * nz + depth / 2
  function p(s: number, dy: number, offset: number): Point {
    return [x + nx * (depth / 2 + offset) + nz * s, min.y + dy, z + nz * (depth / 2 + offset) - nx * s]
  }

  // A diagonal in world space plus any cross-section around it. For boxes the
  // two points coincide and the radii are half-extents along the wall axes.
  function project(a: Point, b: Point, ru = 0, ry = 0, rn = 0) {
    const reach = Math.max(a[0]*nx + a[2]*nz, b[0]*nx + b[2]*nz) - plane + rn
    if (reach <= .13 + 1e-8) return
    const u = a[0]*nz - a[2]*nx, v = b[0]*nz - b[2]*nx
    const u0 = Math.min(u,v) - ru, u1 = Math.max(u,v) + ru
    const y0 = Math.min(a[1],b[1]) - ry, y1 = Math.max(a[1],b[1]) + ry
    // Shallow handles, pipe clips and number plates are too small for a grip.
    if (reach < .20 && (u1-u0 < .08 || (u1-u0)*(y1-y0) < .07)) return
    contacts.push({ nx, nz, u0, u1, y0, y1, depth: reach })
  }

  // Keep the outer envelope of one fixture. Adjacent fixtures on the same
  // window (e.g. planter and railing) must retain their different depths.
  function fixture(parts: () => void) {
    const start = contacts.length
    parts()
    const bounds = contacts[start]
    while (contacts.length > start + 1) {
      const part = contacts.pop()!
      bounds.u0 = Math.min(bounds.u0, part.u0)
      bounds.u1 = Math.max(bounds.u1, part.u1)
      bounds.y0 = Math.min(bounds.y0, part.y0)
      bounds.y1 = Math.max(bounds.y1, part.y1)
      bounds.depth = Math.max(bounds.depth, part.depth)
    }
  }

  function draw(rigid: boolean) {
    function wall(batch: Batch, u: number, bottom: number, offset: number,
      width: number, height: number, color: number, tile = Tile.Plain, repeat = 1, rows = 1, ao = 0.8) {
      const a = p(u - width / 2, bottom, offset), c = p(u + width / 2, bottom + height, offset)
      batch.quad(a, p(u + width / 2, bottom, offset), c,
        p(u - width / 2, bottom + height, offset), color, tile, repeat, rows, ao)
      if (rigid) project(a, c)
    }
    function bar(batch: Batch, center: number, bottom: number, offset: number,
      width: number, height: number, thick: number, color: number, contactWidth = width) {
      const q = p(center, bottom + height / 2, offset)
      batch.box(...q, nx ? thick : width, height, nx ? width : thick, color)
      if (rigid) project(q, q, contactWidth/2, height/2, thick/2)
    }
    function pipe(batch: Batch, a: Point, b: Point, r: number, color: number, sides: number) {
      batch.tube(a, b, r, color, sides)
      if (!rigid) return
      // The facade pipes run along a single axis. Only their transverse axes
      // need the radius, including on the elbow that turns into the wall.
      const dx = b[0]-a[0], dz = b[2]-a[2]
      project(a, b, dx*nz - dz*nx === 0 ? r : 0, a[1] === b[1] ? r : 0, dx*nx + dz*nz === 0 ? r : 0)
    }
    return { wall, bar, pipe }
  }

  function lamp(batch: Batch, q: Point, width: number, height: number, length: number, color: number) {
    batch.box(...q, width, height, length, color, Tile.Luminaire)
    project(q, q, (nx ? length : width)/2, height/2, (nx ? width : length)/2)
  }

  // Foliage and ledges that already have a collider use only the drawing path.
  return { p, project, lamp, fixture, ...draw(true), visual: draw(false) }
}
