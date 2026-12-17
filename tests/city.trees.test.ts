import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Matrix4, Texture, Vector2, Vector3 } from 'three'
import { gustMargin } from '../src/city/fronds.ts'
import { planCity } from '../src/city/layout.ts'
import { streetTrees } from '../src/city/trees.ts'

const { fixtures, layout } = planCity()
const trees = fixtures.filter(f => f.type === 'tree' || f.type === 'palm')
const create = () => streetTrees(fixtures, new Texture(), { value: 0 }, { value: new Vector2() })

test('city | crown indices, atlas coordinates, wind and culling bounds stay valid at every detail level', () => {
  const grove = create(), point = new Vector3()
  assert.equal(grove.meshes.length, 6)
  for (const mesh of grove.meshes) {
    const g = mesh.geometry
    const { position, normal, uv, flex } = g.attributes
    assert.ok(g.index && g.index.count <= 3300 * 3 && g.index.array.every(i => i < position.count))
    assert.ok(uv.array.every(x => x > 0 && x < 1))
    assert.ok(normal.array.every(Number.isFinite))
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i)
      assert.ok(g.boundingBox!.containsPoint(point))
      const side = flex.getX(i) * .436 + flex.getY(i) * .065
      const lift = flex.getY(i) * .199
      assert.ok(Math.hypot(side, lift) < gustMargin)
      assert.ok(point.distanceTo(g.boundingSphere!.center) + gustMargin <= g.boundingSphere!.radius + 1e-6)
      if (point.y > .26) assert.ok(Math.hypot(point.x, point.z) > .63, 'clear central shaft over the trunk')
      assert.ok(uv.getX(i) + flex.getW(i) * .5 < 1)
    }
    assert.ok(mesh.frustumCulled && mesh.receiveShadow)
    assert.equal(mesh.customDepthMaterial?.alphaTest, mesh.material.alphaTest)
    assert.equal(mesh.customDepthMaterial?.side, DoubleSide)
    assert.equal(mesh.material.side, DoubleSide)
  }
  grove.dispose()
})

test('city | every street crown stays on its support through fast travel and leaves headroom in a gale', () => {
  const grove = create(), matrix = new Matrix4(), pivot = new Vector3()
  assert.equal(trees.length, layout.solids.filter(s => s.kind === 'tree').length)
  const poses = [layout.spawn, new Vector3(-100, 6, 100), new Vector3(-5, 10, 36), new Vector3(205, 57, -10)]
  for (const quality of ['low', 'medium', 'high', 'ultra'] as const) {
    for (const eye of poses) {
      grove.update(eye, quality)
      const remaining = new Set(trees)
      for (const mesh of grove.meshes) {
        assert.equal(mesh.visible, mesh.count > 0)
        const { position, flex } = mesh.geometry.attributes
        let base = 0
        for (let i = 0; i < position.count; i++) base = Math.min(base,position.getY(i) - .199*flex.getY(i))
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix)
          pivot.setFromMatrixPosition(matrix)
          const root = trees.find(f => Math.hypot(f.x - pivot.x, f.z - pivot.z) < .0001)
          assert.ok(root && remaining.delete(root), 'each physical tree appears exactly once')
          assert.ok(Math.abs(root.solid.max.y - pivot.y) < .0001)
          assert.ok(pivot.y + matrix.elements[5] * base >= 2.09)
          assert.ok(mesh.boundingSphere!.containsPoint(pivot) && mesh.boundingBox!.containsPoint(pivot))
        }
      }
      assert.equal(remaining.size, 0)
      const versions = grove.meshes.map(m => m.instanceMatrix.version)
      grove.update(eye, quality)
      assert.deepEqual(grove.meshes.map(m => m.instanceMatrix.version), versions)
    }
  }
  grove.dispose()
})

test('city | foliage shares one material pair and releases all batches and the leaf atlas', () => {
  const grove = create()
  const { material, customDepthMaterial } = grove.meshes[0]
  let released = 0
  const onDispose = () => { released++ }
  material.addEventListener('dispose', onDispose)
  material.map!.addEventListener('dispose', onDispose)
  customDepthMaterial!.addEventListener('dispose', onDispose)
  for (const mesh of grove.meshes) {
    assert.equal(mesh.material, material)
    assert.equal(mesh.customDepthMaterial, customDepthMaterial)
    mesh.addEventListener('dispose', onDispose)
    mesh.geometry.addEventListener('dispose', onDispose)
  }
  grove.dispose()
  assert.equal(released, 3 + 2 * grove.meshes.length)
})
