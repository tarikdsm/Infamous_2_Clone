import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, InstancedMesh, Matrix4 } from 'three'
import { CollisionWorld } from '../src/motion/index.ts'
import { FootShadows } from '../src/render/effects.ts'
import { box, east, floor, layout, near, north, v } from './motion.fixtures.ts'

const world = new CollisionWorld(layout([floor, box(1, v(-1,0,-1), v(1,4,1))]))

function batch() {
  const group = new Group()
  const shadows = new FootShadows(group)
  const child = group.children[0]
  assert.ok(child instanceof InstancedMesh)
  const mesh = child
  const matrix = new Matrix4()
  function stamp(index: number) {
    mesh.getMatrixAt(index,matrix)
    const axis = v().setFromMatrixColumn(matrix,1)
    const alpha = axis.length()
    return { normal: axis.normalize(), alpha, center: v().setFromMatrixPosition(matrix) }
  }
  return { shadows, mesh, stamp }
}

test('piso e quatro faces usam o mesmo lote com a normal apontando para fora', () => {
  const { shadows, mesh, stamp } = batch()
  shadows.stamp(v(2,0,2),0,.38,.56)
  near(stamp(0).normal.y,1)
  near(stamp(0).alpha,.56)
  for (const n of [east,north,v(-1),v(0,0,1)]) {
    const hand = n.clone().multiplyScalar(1.04).setY(2)
    const saved = hand.clone()
    shadows.wall(world,hand,n,'hand')
    const mark = stamp(mesh.count - 1)
    near(mark.normal.dot(n),1)
    near(mark.center.y,hand.y)
    assert.ok(mark.center.dot(n)>1)
    assert.deepEqual(hand,saved)
  }
  assert.equal(mesh.count,5)
  shadows.dispose()
})

test('a sombra perde força com a distância e considera a ponta da bota', () => {
  const { shadows, mesh, stamp } = batch()
  shadows.wall(world,v(1.03,2),east,'hand')
  shadows.wall(world,v(1.15,1),east,'boot')
  shadows.wall(world,v(1.15,2),east,'hand')
  assert.equal(mesh.count,3)
  near(stamp(0).alpha,stamp(1).alpha)
  assert.ok(stamp(2).alpha>0 && stamp(2).alpha<stamp(0).alpha)
  shadows.begin()
  assert.equal(mesh.count,0)
  shadows.dispose()
})

test('sem marcas no vazio, acima da borda, dentro do sólido ou na parede transversal', () => {
  const { shadows, mesh } = batch()
  shadows.wall(world,v(1.6,1),east,'hand')
  shadows.wall(world,v(1.03,4.01),east,'hand')
  shadows.wall(world,v(1.03,2,1.2),east,'boot')
  shadows.wall(world,v(.5,2),east,'hand')
  shadows.wall(world,v(1.03,2),v(1,0,1).normalize(),'hand')
  assert.equal(mesh.count,0)
  shadows.dispose()
})
