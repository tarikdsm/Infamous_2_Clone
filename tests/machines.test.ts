import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, MeshBasicMaterial, SkinnedMesh, Vector3, type Object3D } from 'three'
import type { Machine, MachineKind, MachinePose } from '../src/contracts.ts'
import { createMachine } from '../src/machines/index.ts'

const base: MachinePose = { time: 0, speed: 0, action: 'idle', progress: 0, health: 1, hit: 0 }
const sizes = { hunter: [1.3, 0.85], wasp: [0.85, 0.42], warden: [2.45, 1.46] }
const point = new Vector3()
function bounds(model: Machine, patch: Partial<MachinePose> = {}) {
  model.update(1 / 60, { ...base, ...patch })
  model.root.updateMatrixWorld(true)
  const box = new Box3().setFromObject(model.root, true)
  assert.ok(Number.isFinite(box.min.y) && Number.isFinite(box.max.y))
  return box
}

function batches(model: Machine) {
  const result: SkinnedMesh[] = []
  model.root.traverse(child => { if (child instanceof SkinnedMesh) result.push(child) })
  return result
}

for (const kind of Object.keys(sizes) as MachineKind[]) {
  test(`${kind} | dimensões, mira e origem do disparo`, () => {
    const model = createMachine(kind)
    const b = bounds(model)
    const [height, eyeY] = sizes[kind]
    assert.ok(Math.abs(b.max.y - height) < 0.13, `${kind}: ${b.max.y}`)
    assert.ok(b.min.y > -0.02 && b.min.y < 0.13, `${kind}: ${b.min.y}`)
    const eye = model.root.getObjectByName('sensor')
    assert.ok(eye)
    assert.ok(Math.abs(eye.getWorldPosition(point).y - eyeY) < 0.05)
    const muzzle = model.muzzle.getWorldPosition(point)
    assert.ok(muzzle.z < -0.27 && muzzle.y > 0.15)
    model.dispose()
  })

  test(`${kind} | antecipa, ataca, cai e pode voltar ao combate sem alterar a raiz`, () => {
    const model = createMachine(kind)
    const initial = bounds(model)
    const tip = model.muzzle.getWorldPosition(new Vector3())
    bounds(model, { action: 'windup', progress: 1 })
    const charged = model.muzzle.getWorldPosition(new Vector3())
    assert.ok(tip.distanceTo(charged) > 0.02)
    bounds(model, { action: 'attack', progress: 0.25 })
    assert.ok(model.muzzle.getWorldPosition(point).distanceTo(charged) > 0.04)
    for (const action of ['idle', 'windup', 'stun', 'attack', 'destroyed'] as const) {
      for (const progress of [0, 0.3, 0.6, 1]) {
        const state = bounds(model, { action, time: progress * 3, progress, speed: action === 'idle' ? 4 : 0, hit: 0.2 })
        assert.ok(state.min.y > -0.005, `${action} ${progress}: ${state.min.y}`)
        assert.ok(model.root.position.lengthSq() === 0 && model.root.quaternion.w === 1)
      }
    }
    const fallen = bounds(model, { action: 'destroyed', health: 0, progress: 1 })
    assert.ok(fallen.max.y < initial.max.y - 0.1, `${fallen.max.y} vs ${initial.max.y}`)
    bounds(model)
    assert.ok(model.muzzle.getWorldPosition(point).distanceTo(tip) < 1e-5)
    model.dispose()
  })

  test(`${kind} | poucas chamadas de desenho e descarte só após a última unidade`, () => {
    const a = createMachine(kind), b = createMachine(kind)
    const first = batches(a), second = batches(b)
    assert.ok(first.length > 0 && first.length <= 3)
    let released = 0, triangles = 0
    first.forEach(({ geometry, skeleton, material }, i) => {
      assert.equal(geometry, second[i].geometry)
      assert.notEqual(skeleton, second[i].skeleton)
      assert.notEqual(material, second[i].material)
      triangles += geometry.index!.count / 3
      geometry.addEventListener('dispose', () => { released++ })
    })
    assert.ok(triangles < 24000, String(triangles))
    a.dispose()
    assert.equal(released, 0)
    bounds(b)
    b.dispose()
    b.dispose()
    assert.equal(released, first.length)
  })

  test(`${kind} | sinaliza a carga antes de atacar, apaga ao cair e volta a acender`, () => {
    const m = createMachine(kind)
    const glow = batches(m).map(mesh => mesh.material).find(mat => mat instanceof MeshBasicMaterial)
    assert.ok(glow)
    const idle = glow.color.r
    m.update(1 / 60, { ...base, action: 'windup', progress: 1 })
    assert.ok(glow.color.r > 2 * idle)
    m.update(1 / 60, { ...base, action: 'destroyed', progress: 1, health: 0 })
    assert.equal(glow.color.r, 0)
    m.update(1 / 60, base)
    assert.equal(glow.color.r, idle)
    m.dispose()
  })
}

for (const kind of ['hunter', 'warden'] as const) {
  test(`${kind} | pés apoiados não deslizam com o avanço do chassi`, () => {
    const m = createMachine(kind)
    const feet: Object3D[] = []
    m.root.traverse(obj => { if (obj.name.startsWith('pé ')) feet.push(obj) })
    assert.equal(feet.length, kind === 'hunter' ? 4 : 2)
    const speed = kind === 'hunter' ? 5.6 : 3.5
    const heel = kind === 'hunter' ? 0.08 : 0.12
    const previous = feet.map(() => new Vector3(0, 10, 0))
    let resting = 0
    for (let i = 0; i < 300; i++) {
      m.update(1 / 120, { ...base, speed, time: i / 120 })
      m.root.position.z = -speed * i / 120
      for (let j = 0; j < feet.length; j++) {
        const p = feet[j].getWorldPosition(point)
        if (p.y < heel + 1e-5 && previous[j].y < heel + 1e-5) {
          resting++
          assert.ok(Math.abs(p.z - previous[j].z) < 0.001)
        }
        previous[j].copy(p)
      }
    }
    assert.ok(resting > 200)
    m.dispose()
  })
}
