import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Box3, BufferAttribute, Group, Mesh, SkinnedMesh, Vector3 } from 'three'
import type { Hero, HeroPose, Socket } from '../src/contracts.ts'
import { createHero } from '../src/hero/index.ts'

function pose(hero: Hero, changes: Partial<HeroPose> = {}, frames = 60, dt = 1 / 60) {
  const p: HeroPose = { mode: 'ground', velocity: new Vector3(), progress: 0, charge: 1, ...changes }
  for (let i = 0; i < frames; i++) hero.update(dt, p)
  hero.root.updateMatrixWorld()
}

function socket(hero: Hero, name: Socket) {
  return hero.root.worldToLocal(hero.sockets[name].getWorldPosition(new Vector3()))
}

test('animated skin fits the collision height at rest and every vertex is weighted', () => {
  const hero = createHero()
  pose(hero)
  const bounds = new Box3().setFromObject(hero.root,true)
  assert.ok(Math.abs(bounds.min.y)<.001)
  assert.ok(bounds.max.y>1.72 && bounds.max.y<1.78)
  hero.root.traverse(o => {
    if (!(o instanceof SkinnedMesh)) return
    const attrs = o.geometry.attributes
    for (const name of Object.keys(attrs)) assert.ok(attrs[name].array.every(Number.isFinite))
    for (let i=0; i<attrs.position.count; i++) {
      const w = attrs.skinWeight
      assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5)
    }
  })
  hero.dispose()
})

test('feet stay grounded at rest, root remains owned by the game', () => {
  const hero = createHero()
  hero.root.position.set(30, 8, -17)
  hero.root.rotation.y = Math.PI / 2
  pose(hero)
  assert.deepEqual(hero.root.position.toArray(), [30, 8, -17])
  assert.equal(hero.root.rotation.y, Math.PI / 2)
  for (const side of ['left', 'right'] as const) {
    assert.ok(Math.abs(socket(hero, side + 'Foot' as Socket).y) < .009)
    assert.ok(socket(hero, side + 'Hand' as Socket).x * (side === 'right' ? 1 : -1) > .15)
  }
  assert.ok(Math.abs(socket(hero, 'head').y - 1.62) < .07)
  assert.ok(Math.abs(socket(hero, 'chest').y - 1.3) < .07)
  hero.dispose()
})

test('instant fire uses the right arm, local forward follows world aim', () => {
  const hero = createHero()
  hero.root.rotation.y = Math.PI / 2
  const aim = new Vector3(-1, .25, 0).normalize()
  pose(hero, { action: 'shoot', aim }, 1)
  assert.ok(socket(hero, 'rightHand').z < -.54)
  assert.ok(socket(hero, 'rightHand').y > 1.45)
  assert.ok(socket(hero, 'leftHand').z > -.5)
  hero.dispose()
})

test('combo reaches full extension at contact', () => {
  const hero = createHero()
  for (const side of ['left', 'right'] as const) {
    pose(hero, { action: 'punch', progress: .42, side }, 1)
    assert.ok(socket(hero, side + 'Hand' as Socket).z < -.63)
  }
  pose(hero, { action: 'kick', progress: .42 }, 1)
  assert.ok(socket(hero, 'rightFoot').z < -.7)
  assert.ok(socket(hero, 'rightFoot').y > .8)
  hero.dispose()
})

test('balanced on a sloping wire with both soles on its tangent', () => {
  const hero = createHero()
  const support = new Vector3(0, .25, -1).normalize()
  pose(hero, { mode: 'wire', support })
  for (const foot of ['leftFoot', 'rightFoot'] as const) {
    const p = socket(hero, foot)
    assert.ok(Math.abs(p.x) < .03)
    assert.ok(Math.abs(p.y + p.z * .25) < .02)
  }
  assert.ok(socket(hero, 'rightHand').distanceTo(socket(hero, 'leftHand')) > 1.2)
  hero.dispose()
})

test('wire stride alternates onto each foot, fast sliding holds a stable stance', () => {
  const hero = createHero()
  const support = new Vector3(0,.12,-1).normalize()
  const wire = { mode: 'wire' as const, support, velocity: support.clone().multiplyScalar(8) }
  const planted = new Set<Socket>()
  let lifted = 0
  for (let i=0; i<120; i++) {
    pose(hero,wire,1,1/120)
    for (const foot of ['leftFoot','rightFoot'] as const) {
      const p = socket(hero,foot), y = p.y+.12*p.z
      if (Math.abs(y)<.005) planted.add(foot)
      lifted = Math.max(lifted,y)
    }
  }
  assert.equal(planted.size,2)
  assert.ok(lifted>.15)
  wire.velocity.multiplyScalar(2.1)
  pose(hero,wire)
  for (const foot of ['leftFoot','rightFoot'] as const) {
    const p = socket(hero,foot)
    assert.ok(Math.abs(p.y+.12*p.z)<.015)
  }
  hero.dispose()
})

test('same movement at 30, 60 and 120 Hz yields the same socket positions', () => {
  const results = [30,60,120].map(hz => {
    const h = createHero()
    pose(h,{velocity:new Vector3(0,0,-6.5)},hz,1/hz)
    const result = Object.values(h.sockets).map(o => o.getWorldPosition(new Vector3()))
    h.dispose()
    return result
  })
  for (const sample of results.slice(1)) {
    for (let i=0; i<sample.length; i++) assert.ok(sample[i].distanceTo(results[0][i])<1e-6)
  }
})

test('pulse and drain engage both hands from the first frame', () => {
  const h = createHero()
  pose(h,{action:'pulse'},1)
  assert.ok(socket(h,'leftHand').distanceTo(socket(h,'rightHand'))>1.16)
  pose(h,{action:'drain'},1)
  for (const name of ['leftHand','rightHand'] as const) assert.ok(socket(h,name).z<-.44)
  h.dispose()
})

test('invalid intervals and motion transitions keep every joint finite', () => {
  const hero = createHero()
  const modes: HeroPose['mode'][] = ['ground', 'air', 'dash', 'glide', 'climb', 'pole', 'mantle', 'wire', 'slam', 'down']
  for (const mode of modes) {
    for (const dt of [0, 1 / 120, 1 / 30, 60, NaN]) {
      pose(hero, { mode, velocity: new Vector3(6, -2, 0), progress: .5 }, 1, dt)
      hero.root.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
  }
  hero.dispose()
})

test('switching palette preserves the skeleton and every shared resource is disposed once', () => {
  const hero = createHero()
  const geometry = new Set(), materials = new Set(), skeletons = new Set(), textures = new Set()
  const colors: BufferAttribute[] = []
  let n = 0, vertices = 0
  hero.root.traverse(o => {
    if (!(o instanceof Mesh)) return
    if (!geometry.has(o.geometry)) {
      geometry.add(o.geometry)
      vertices += o.geometry.attributes.position.count
      o.geometry.addEventListener('dispose', () => n++)
      if (o.geometry.attributes.color) colors.push(o.geometry.attributes.color)
    }
    if (!materials.has(o.material)) {
      materials.add(o.material)
      o.material.addEventListener('dispose', () => n++)
    }
    if (o.material.map && !textures.has(o.material.map)) {
      textures.add(o.material.map)
      o.material.map.addEventListener('dispose', () => n++)
    }
    if (o instanceof SkinnedMesh && !skeletons.has(o.skeleton)) {
      skeletons.add(o.skeleton)
      const dispose = o.skeleton.dispose.bind(o.skeleton)
      o.skeleton.dispose = () => { n++; dispose() }
    }
  })
  assert.ok(vertices > 0 && hero.root instanceof Group)
  const previous = colors.map(c => c.array.slice())
  for (const id of ['mare', 'brasa', 'nevoa'] as const) {
    hero.setPalette(id)
    assert.ok(colors.some((c, i) => c.array.some((x, j) => x !== previous[i][j])))
  }
  hero.setPalette('ambar')
  assert.deepEqual(colors.map(c => c.array), previous)
  hero.dispose()
  assert.equal(n, geometry.size + materials.size + skeletons.size + textures.size)
})
