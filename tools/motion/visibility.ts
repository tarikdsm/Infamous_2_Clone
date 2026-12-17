// CPU only. Run with node --import tsx tools/motion/visibility.ts
import assert from 'node:assert/strict'
import { Ray, Triangle as Face, Vector3 } from 'three'
import { FollowCamera } from '../../src/camera.ts'
import { drawBridge } from '../../src/city/bridge.ts'
import { Batch } from '../../src/city/geometry.ts'
import { createCityLayout } from '../../src/city/layout.ts'
import { drawPole, drawWire } from '../../src/city/network.ts'
import { createHero } from '../../src/hero/index.ts'
import { CollisionWorld, MotionController } from '../../src/motion/index.ts'
import { CableVisibility, sight } from '../../src/motion/visibility.ts'
import { idle, north, v } from '../../tests/motion.fixtures.ts'
import { coverage } from './visibility-sample.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const player = new MotionController(world)
const camera = new FollowCamera(world)
const mask = new CableVisibility()
const hero = createHero()
const head = v(), chest = v(), up = v(), target = v(), closeEye = v()
const ray = new Ray(), intersection = v()
type Triangle = [Vector3, Vector3, Vector3]
const mesh: Triangle[] = []
const local: Triangle[] = []
const fringe: Triangle[] = []
const layers = { solid: new Batch(), nearby: new Batch(), detail: new Batch() }
const bridge = { solid: new Batch(), nearby: new Batch(), detail: new Batch() }
for (const batch of Object.values(layers)) batch.cable = true
for (const wire of city.wires) drawWire(layers, wire)
for (const pole of city.poles) drawPole(layers, pole)
drawBridge(bridge)
for (const group of [layers, bridge]) for (const batch of Object.values(group)) {
  const g = batch.finish()!
  const indices = g.index!.array
  const pos = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  const vertices = Array.from({ length: pos.count }, (_, i) => v().fromBufferAttribute(pos, i))
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2]
    assert.equal(uv.getX(a) < 0, uv.getX(b) < 0)
    assert.equal(uv.getX(a) < 0, uv.getX(c) < 0)
    if (uv.getX(a) >= 0) continue
    mesh.push([vertices[a], vertices[b], vertices[c]])
  }
  g.dispose()
}

// Limit the reference tracer to the real network triangles in this sector.
// Subjects remain within 1.5 m horizontally of each new centre.
function around(pos: Vector3) {
  local.length = 0
  for (const triangle of mesh) {
    const [a, b, c] = triangle
    if (Math.max(a.x, b.x, c.x) < pos.x - 7 || Math.min(a.x, b.x, c.x) > pos.x + 7 ||
        Math.max(a.z, b.z, c.z) < pos.z - 7 || Math.min(a.z, b.z, c.z) > pos.z + 7) continue
    local.push(triangle)
  }
}

// Return the nearest remaining front-facing triangle along the ray. Use a
// majority threshold for fractional edge coverage, not a particular pixel.
function trace(from: Vector3, to: Vector3, trim: boolean, margin = 0, faces = local) {
  const limit = from.distanceTo(to) - margin
  ray.origin.copy(from)
  ray.direction.subVectors(to, from).normalize()
  let best = Infinity
  for (const [a, b, c] of faces) {
    if (!ray.intersectTriangle(a, b, c, true, intersection)) continue
    const depth = from.distanceTo(intersection)
    if (depth < .06 || depth >= limit || depth >= best) continue
    if (trim && coverage(mask, from, intersection) >= .5) continue
    best = depth
  }
  return best
}

const face = new Face(), origin = v(), nearest = v(), arm = v()
function armLimit(eye: Vector3) {
  arm.subVectors(eye, camera.focus).normalize()
  let best = camera.distance
  fringe.length = 0
  for (const triangle of local) {
    const [a, b, c] = triangle
    face.set(a, b, c)
    if (face.closestPointToPoint(eye, nearest).distanceTo(eye) <= sight.lens) fringe.push(triangle)
    // Simulate adding this geometry to the ordinary camera collision layer.
    // Each step advances at most the current gap to the triangle surface.
    let d = 0
    for (let i = 0; i < 32 && d < best; i++) {
      origin.copy(camera.focus).addScaledVector(arm, d)
      const free = face.closestPointToPoint(origin, nearest).distanceTo(origin) - .205
      if (free <= .0001) {
        best = Math.max(0, d - .035)
        break
      }
      d += free
    }
  }
  return best
}

function tally() {
  return { views: 0, rays: 0, blocked: 0, moved: 0, lost: 0, pullIn: 0, masked: 0, lens: 0, lensMasked: 0 }
}
const stats = { bridge: tally(), post: tally(), tower: tally(), crossing: tally(), ride: tally() }

function measure(row: ReturnType<typeof tally>) {
  if (camera.distance <= .7) return
  const eye = camera.camera.position
  hero.sockets.head.getWorldPosition(head)
  hero.sockets.chest.getWorldPosition(chest)
  mask.update(eye, player.pos, head, chest)
  up.setFromMatrixColumn(camera.camera.matrixWorld, 1)
  const distance = armLimit(eye)
  if (fringe.length) {
    for (let i = -8; i <= 8; i++) for (let j = -4; j <= 4; j++) {
      target.set(i / 8.5, j / 4.5, 0).unproject(camera.camera)
      target.sub(eye).setLength(sight.lens).add(eye)
      if (trace(eye, target, false, 0, fringe) < Infinity) row.lens++
      if (trace(eye, target, true, 0, fringe) < Infinity) row.lensMasked++
    }
  }
  if (distance < camera.distance) row.moved++
  closeEye.lerpVectors(camera.focus, eye, distance / camera.distance)
  if (distance <= .7) row.lost++
  row.views++
  for (const body of [head, chest]) {
    const span = body === head ? .066 : .11
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
      target.copy(body).addScaledVector(camera.right, x * span).addScaledVector(up, y * span)
      row.rays++
      if (trace(eye, target, false, .08) < Infinity) {
        row.blocked++
        if (trace(eye, target, true, .08) < Infinity) row.masked++
      }
      if (distance <= .7 || trace(closeEye, target, false, .08) < Infinity) row.pullIn++
    }
  }
}

function pose() {
  hero.root.position.copy(player.pos)
  hero.root.rotation.y = Math.atan2(-player.facing.x, -player.facing.z)
  hero.update(1 / 60, { mode: player.mode, support: player.support, velocity: player.vel,
    progress: player.progress, charge: 1 })
}

const mark = city.landmarks.find(m => m.id === 'ponte')!
player.teleport(mark.pos)
around(player.pos)
for (let i = 0; i < 45; i++) pose()
for (const pitch of [-.44, -.35, -.16, .025]) for (let i = 0; i < 72; i++) {
  camera.snap(player.pos, i * Math.PI / 36, pitch)
  measure(stats.bridge)
}

const climb = { ...idle, move: north, sprint: true }
for (const pole of city.poles.filter((p, i) => p.base.y > 0 || !(i % 8))) {
  around(pole.base)
  player.teleport(pole.base.clone().add(v(0, 0, .9)))
  camera.snap(player.pos)
  for (let i = 0; i < 180 && player.mode !== 'wire'; i++) {
    player.step(climb, 1 / 120)
    player.step(climb, 1 / 120)
    camera.frame(player, 1 / 60, false, null, 0)
    pose()
    if (i % 4 === 0) measure(pole.base.y > 0 ? stats.tower : stats.post)
  }
}

for (const wire of city.wires.filter((_, i) => !(i % 8))) {
  const middle = wire.a.clone().lerp(wire.b, .5)
  middle.y -= wire.sag
  around(middle)
  const yaw = Math.atan2(wire.b.x - wire.a.x, wire.a.z - wire.b.z)
  // Inspect a glide crossing under the strand, then balance on that strand.
  for (const flying of [true, false]) {
    const from = middle.clone().add(v(0, flying ? -1.5 : .01, 0))
    if (!world.canStand(from, .32, 1.78)) continue
    player.teleport(from)
    player.step({ ...idle, jumpHeld: flying }, 1 / 120)
    if (player.mode !== (flying ? 'glide' : 'wire')) continue
    for (let i = 0; i < 30; i++) pose()
    for (let i = 0; i < 16; i++) {
      camera.snap(player.pos, yaw + i * Math.PI / 8, -.156)
      measure(flying ? stats.crossing : stats.ride)
    }
  }
}
hero.dispose()
console.log('Triângulos da rede', mesh.length, '· raio junto à lente', sight.lens)
console.table(stats)
assert.ok(stats.bridge.blocked && stats.crossing.blocked)
for (const row of Object.values(stats)) {
  assert.ok(row.views > 0)
  assert.ok(row.masked <= row.blocked * .05)
  assert.equal(row.lensMasked, 0)
}
