import assert from 'node:assert/strict'
import test from 'node:test'
import { Batch, Tile } from '../src/city/geometry.ts'
import { blockGrid } from '../src/city/layout.ts'
import { blockSurface, junction } from '../src/city/network.ts'
import { seawall } from '../src/city/quay.ts'

function layers() {
  return { solid: new Batch(), nearby: new Batch(), detail: new Batch() }
}

test('city | quay stays on the edge, fits the surf clearance and only extends existing batches', () => {
  let bytes = 0, triangles = 0, reflected = 0
  for (const x of blockGrid) for (const z of blockGrid) {
    const wall = layers(), scene = layers()
    seawall(wall,x,z)
    const edge = Math.max(Math.abs(x),Math.abs(z)) === 140
    if (edge) {
      blockSurface(scene,x,z)
      junction(scene,x-20,z-20)
    }
    for (const key of ['solid','nearby','detail'] as const) {
      const g = wall[key].finish()
      assert.equal(Boolean(g),edge)
      if (!g) continue
      const existing = scene[key].finish()
      assert.ok(existing,'would add a batch at '+[x,z,key])
      existing.dispose()
      const position = g.getAttribute('position')
      for (let i=0; i<position.count; i++) {
        const a = position.getX(i), h = position.getY(i), b = position.getZ(i)
        const radius = Math.max(Math.abs(a),Math.abs(b))
        assert.ok(radius>=167.5 && radius<168.17)
        assert.ok(h>=-2.661 && h<.01)
        assert.ok(Math.abs(a-x)<28.17 && Math.abs(b-z)<28.17)
      }
      const index = g.index!
      for (const a of Object.values(g.attributes)) bytes += a.array.byteLength
      bytes += index.array.byteLength
      triangles += index.count/3
      if (key==='solid') reflected += index.count/3
      g.dispose()
    }
  }
  assert.ok(bytes<1.7*1024*1024 && reflected<6000 && triangles<32_000)
})

test('city | coping closes the 8 cm gap and reflected harbour lamps cover all four faces', () => {
  const wall = layers()
  for (const x of blockGrid) for (const z of blockGrid) seawall(wall,x,z)
  const g = wall.solid.finish()!
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv')
  for (const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const lip: number[][] = [], lamps: number[] = []
    // The permanent stream uses four vertices per quad, including box faces.
    for (let i=0; i<p.count; i+=4) {
      if (n.getX(i)!==nx || n.getZ(i)!==nz || nx*p.getX(i)+nz*p.getZ(i)<168) continue
      const s = (j: number) => nz*p.getX(j)-nx*p.getZ(j)
      if (p.getY(i)<-.08 && p.getY(i+2)>-.04) lip.push([s(i),s(i+1)])
      if (Math.floor(uv.getX(i)/128)===Tile.Luminaire && s(i+1)-s(i)>.7)
        lamps.push((s(i)+s(i+1))*.5)
    }
    lip.sort((a,b)=>a[0]-b[0])
    assert.equal(lip.length,blockGrid.length)
    assert.ok(lip[0][0]<=-168 && lip.at(-1)![1]>=168)
    for (let i=1;i<lip.length;i++) assert.equal(lip[i-1][1],lip[i][0])
    lamps.sort((a,b)=>a-b)
    assert.equal(lamps.length,14)
    for (let i=1;i<lamps.length;i++) assert.ok(Math.abs(lamps[i]-lamps[i-1]-24)<.001)
  }
  g.dispose()
})
