import test from 'node:test'
import assert from 'node:assert/strict'
import { architecture } from '../src/city/buildings.ts'
import { dress } from '../src/city/fixtures.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { blockGrid, planCity, sectorCenter } from '../src/city/layout.ts'
import { drawPole, drawWire } from '../src/city/network.ts'

const plan = planCity()

test('city | every collider has a render sector, including outer quays', () => {
  for (const {x,z} of [...plan.buildings,...plan.fixtures]) {
    assert.ok(blockGrid.includes(sectorCenter(x)))
    assert.ok(blockGrid.includes(sectorCenter(z)))
  }
  assert.equal(sectorCenter(-168),-140)
  assert.equal(sectorCenter(168),140)
})
function layers() {
  return {solid: new Batch(), nearby: new Batch(), detail: new Batch()}
}

test('city | all solid buildings and fixtures have matching permanent geometry', () => {
  for (const b of plan.buildings) {
    const group = layers()
    architecture(group, b)
    const body = group.solid.finish()
    assert.ok(body)
    body.computeBoundingBox()
    const {min,max} = body.boundingBox!
    assert.ok(min.x <= b.solid.min.x + 0.01 && max.x >= b.solid.max.x - 0.01)
    assert.ok(min.z <= b.solid.min.z + 0.01 && max.z >= b.solid.max.z - 0.01)
    assert.ok(Math.abs(max.y - b.solid.max.y) < 0.3)
  }
  for (const f of plan.fixtures) {
    const group = layers()
    dress(group, f)
    const body = group.solid.finish()
    assert.ok(body, f.type)
    body.computeBoundingBox()
    assert.ok(body.boundingBox!.max.y >= f.solid.max.y - 0.2, f.type)
  }
})

test('city | wire meshes, pole connections and atlas indices remain finite', () => {
  const group = layers()
  group.solid.cable=group.nearby.cable=group.detail.cable=true
  for(const p of plan.layout.poles) drawPole(group,p)
  for(const wire of plan.layout.wires) drawWire(group,wire)
  for(const batch of Object.values(group)) {
    const g = batch.finish()
    assert.ok(g)
    const pos = g.getAttribute('position')
    const uv = g.getAttribute('uv')
    assert.equal(pos.count,uv.count)
    assert.ok(pos.array.every(Number.isFinite))
    assert.ok(uv.array.every(Number.isFinite))
    assert.ok(g.index!.array.every(i => i < pos.count))
    for(let i=0;i<uv.count;i++)
      assert.ok(uv.getX(i)<0 && Math.floor(Math.abs(uv.getX(i))/128) <= Tile.Cable)
  }
})

test('city | clear line from Mirante Aurora to Voo do Farol', () => {
  const gate = plan.buildings.find(b => b.x===-100 && b.z===-100)
  assert.ok(gate)
  assert.equal(gate.solid.max.y,10.5)
  for(const {min,max} of plan.layout.solids){
    if(min.y < 0 || min.z >= -72 || max.z <= -88) continue
    assert.ok(max.x < -101.5 || min.x > -98.5, 'direct approach from lookout')
  }
})
