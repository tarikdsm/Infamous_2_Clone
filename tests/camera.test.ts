import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { FollowCamera } from '../src/camera.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { box, layout, v } from './motion.fixtures.ts'
import { Controls } from '../src/input.ts'
import { defaults } from '../src/save.ts'

test('a vista da Tração volta ao horizonte suavemente e cede a movimentos da câmera', () => {
  for (const pitch of [1.03, -.95]) for (const hz of [30, 60, 120, 144]) {
    for (const input of ['mouse', 'analógico', 'mira', 'livre']) {
      const ctl = new Controls(), rig = new FollowCamera(world)
      rig.snap(v(0, 4, -20), .46, pitch)
      rig.followLink()
      for (let n=0; n<hz; n++) {
        if (n === 2) {
          if (input === 'mouse') ctl.mouseY = 9
          if (input === 'analógico') { ctl.device = 'ps'; ctl.padLookX = .1 }
        }
        const aiming = input === 'mira'
        rig.input(ctl, 1/hz, defaults, aiming)
        const before = rig.pitch
        rig.frame({ ...body, mode:n<hz*.5?'dash':'wire' },1/hz,aiming,null,0)
        assert.ok(Math.abs(rig.pitch-before)<=3.401/hz)
      }
      if (input === 'livre') {
        assert.equal(rig.yaw,.46)
        assert.ok(Math.abs(rig.pitch+.156)<.022)
      } else assert.ok(Math.abs(rig.pitch-pitch)<.04)
    }
  }
})

const wall = box(1, v(-2, 0, 1.4), v(2, 8, 1.55))
const world = new CollisionWorld(layout([wall]))
const body = { pos: v(), vel: v(), mode: 'ground' as const }

test('spring arm pulls in immediately, then eases out after clearing the wall', () => {
  const rig = new FollowCamera(world)
  rig.snap(v(0, 0, -10))
  rig.frame(body, 1/60, false, null, 1)
  assert(rig.camera.position.z < 1.22)
  const nearby = rig.distance
  rig.frame({ ...body, pos: v(4) }, 1/120, false, null, 1)
  assert(rig.distance > nearby && rig.distance < 3)
  for (let i=0;i<90;i++) rig.frame({ ...body, pos: v(4) }, 1/60, false, null, 1)
  assert(rig.distance > 3.2)
})

test('moving the shoulder along an oblique wall keeps the camera clear without a lateral jump', () => {
  const obstacle = box(1, v(-12, 0, 1.2), v(12, 8, 1.5))
  const scene = new CollisionWorld(layout([obstacle]))
  const rig = new FollowCamera(scene)
  rig.snap(body.pos)
  const previous = rig.camera.position.clone()
  for (let n = 0; n < 80; n++) {
    rig.yaw = n * .01
    rig.frame(body, 1 / 60, false, null, 0)
    const arm = rig.camera.position.clone().sub(rig.focus)
    assert.equal(scene.raycast(rig.focus, arm, arm.length(), .205), null)
    assert.ok(previous.distanceTo(rig.camera.position) < .1)
    previous.copy(rig.camera.position)
  }
})
test('lock targets in world space, including after a shoulder change', () => {
  const rig = new FollowCamera(new CollisionWorld(layout()))
  const target = v(-5, 4, -7)
  rig.snap(body.pos)
  for (const direction of [-1, 1]) {
    rig.shoulder = direction
    for (let i = 0; i < 90; i++) rig.frame(body, 1/60, true, target, 0)
    const uv = target.clone().project(rig.camera)
    assert(Math.hypot(uv.x, uv.y) < .02)
  }
})
test('yaw follows mouse pixels once and analog look is time based', () => {
  const ctl = new Controls()
  const yaw = (hz: number) => {
    const rig = new FollowCamera(world)
    ctl.device = 'keys'
    ctl.mouseX = 200
    for(let i=0;i<hz;i++) rig.input(ctl, 1/hz, defaults, false)
    assert(rig.yaw > 0 && ctl.mouseX === 0)
    ctl.device = 'ps'
    ctl.padLookX = .8
    for(let i=0;i<hz;i++) rig.input(ctl, 1/hz, defaults, false)
    return rig.direction(new Vector3())
  }
  assert(yaw(30).distanceTo(yaw(144)) < .0001)
})
