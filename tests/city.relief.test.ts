import test from 'node:test'
import assert from 'node:assert/strict'
import { architecture } from '../src/city/buildings.ts'
import { sides } from '../src/city/facade.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { planCity } from '../src/city/layout.ts'
import { shopPlan } from '../src/city/shops.ts'

const { buildings, layout } = planCity()
const shops = shopPlan(buildings)
const layers = () => ({solid: new Batch(), nearby: new Batch(), detail: new Batch()})
const eps = .00001 // vertices are packed as Float32

test('city | rigid facade contacts enclose the rendered surfaces on all four sides', () => {
  const solids = layout.solids.length
  const seen = new Set<Tile>()
  let checked = 0
  for (const b of buildings) {
    const group = layers()
    architecture(group, b, shops.get(b))
    const { min, max, relief, id } = b.solid
    assert.ok(relief)
    for (const [nx,nz] of sides) assert.ok(relief.some(r => r.nx === nx && r.nz === nz))
    for (const r of relief) {
      assert.ok(r.u0 < r.u1 && r.y0 < r.y1 && r.y0 >= min.y-eps && r.y1 <= max.y+eps)
      assert.ok(r.depth > .13 && r.depth <= .5, 'awning or canopy included on ' + id)
      assert.ok(![.319,.371,.378,.414,.415].some(d => Math.abs(d-r.depth) < eps),
        'foliage or hanging decorations included on ' + id)
      assert.ok(!relief.some(q => q !== r && q.nx === r.nx && q.nz === r.nz && q.depth >= r.depth &&
        q.u0 <= r.u0 && q.u1 >= r.u1 && q.y0 <= r.y0 && q.y1 >= r.y1), 'redundant contact on ' + id)
    }
    for (const batch of Object.values(group)) {
      const g = batch.finish()
      if (!g) continue
      const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv')
      const index = g.index!.array
      for (let i=0; i<index.length; i+=3) {
        const a = index[i], c = index[i+1], d = index[i+2]
        const nx = n.getX(a), nz = n.getZ(a)
        // Flat outward triangles only. Tubes and hanging wires have smooth normals.
        if (Math.abs(nx)+Math.abs(nz) !== 1 || n.getY(a) !== 0 ||
          n.getX(c) !== nx || n.getZ(c) !== nz || n.getX(d) !== nx || n.getZ(d) !== nz) continue
        const depth = nx > 0 ? p.getX(a)-max.x : nx < 0 ? min.x-p.getX(a)
          : nz > 0 ? p.getZ(a)-max.z : min.z-p.getZ(a)
        if (depth <= .13+eps || depth > .5) continue
        const tile = Math.floor(uv.getX(a)/128)
        if (tile === Tile.Pennants || tile === Tile.Bougainvillea || tile === Tile.Bromeliad ||
          (tile === Tile.Luminaire && depth > .41 && depth < .42)) continue
        if (depth < .2 && tile !== Tile.Luminaire) {
          const edge = nx ? [p.getZ(a),p.getZ(c),p.getZ(d)] : [p.getX(a),p.getX(c),p.getX(d)]
          const width = Math.max(...edge)-Math.min(...edge)
          const height = Math.max(p.getY(a),p.getY(c),p.getY(d))-Math.min(p.getY(a),p.getY(c),p.getY(d))
          if (width < .08 || width*height < .07) continue
        }
        const inside: boolean = relief.some(r => r.nx === nx && r.nz === nz && r.depth+eps >= depth &&
          [a,c,d].every(j => {
            const u = p.getX(j)*nz - p.getZ(j)*nx, y = p.getY(j)
            return u >= r.u0-eps && u <= r.u1+eps && y >= r.y0-eps && y <= r.y1+eps
          }))
        assert.ok(inside, 'missing contact on building ' + id + ' for ' + Tile[tile] + ' at ' + depth)
        seen.add(tile)
        checked++
      }
      g.dispose()
    }
  }
  assert.ok(checked > 5000 && seen.has(Tile.Grate) && seen.has(Tile.Fence) && seen.has(Tile.Luminaire))
  assert.equal(layout.solids.length, solids)
})

test('city | composite fittings keep their outer dimensions and distinct overlapping depths', () => {
  const print = buildings.find(b => b.type === 'print')!
  architecture(layers(), print)
  const contacts = print.solid.relief!.slice()
  const north = contacts.filter(r => r.nz === -1)
  // On the north wall global u equals -x. Check the planter, AC and railing.
  for (const [u0,u1,y0,y1,depth] of [
    [17.9565,19.5435,4.4795,4.7355,.394],
    [16.76,17.52,4.8315,5.3015,.28],
    [7.125,9.375,7.2565,8.0465,.245],
  ]) {
    assert.ok(north.some(r => Math.abs(u0-r.u0) < eps && Math.abs(u1-r.u1) < eps &&
      Math.abs(y0-r.y0) < eps && Math.abs(y1-r.y1) < eps && Math.abs(depth-r.depth) < eps))
  }
  const overlap = contacts.filter(r => r.nz === 1 && r.u0 < -15.25 && r.u1 > -15.25 &&
    r.y0 < 4.7 && r.y1 > 4.7)
  assert.deepEqual(overlap.map(r => Math.round(r.depth*1000)).sort(), [245,394])
  architecture(layers(), print)
  assert.deepEqual(print.solid.relief, contacts)
})
