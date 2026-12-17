import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { TrafficField } from '../src/audio/traffic.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { createTraffic } from '../src/traffic/index.ts'
import { idle } from './motion.fixtures.ts'

const right = new Vector3(1, 0, 0)
const listener = () => ({ pos: new Vector3(), vel: new Vector3() })
const source = (x: number, z = 0, speed = 8) =>
  ({ x, z, dx: 1, dz: 0, turn: 0, speed, brakes: false, kind: 0, mileage: 20 })

test('audio | position follows the camera, pitch follows relative radial speed', () => {
  const field = new TrafficField()
  const ear = listener(), car = source(-6, 2)
  const flow = { cars: [car] }
  field.sample(1, flow, ear, right, 0)
  const voice = field.voices[0]
  const start = voice.pitch
  assert.ok(voice.pan < -.6)
  car.x = 6
  field.sample(1, flow, ear, right, 0)
  assert.ok(voice.pan > .6)
  const end = voice.pitch
  assert.ok(start > end * 1.03 && start < end * 1.06)
  ear.vel.x = car.speed
  field.sample(1, flow, ear, right.clone().negate(), 0)
  assert.ok(voice.pan < -.6 && start > voice.pitch && voice.pitch > end)
})

test('audio | a stopped car keeps quiet idle, spray requires motion and rain', () => {
  const field = new TrafficField()
  const ear = listener(), car = source(-3, 0, 0), flow = { cars: [car] }
  field.sample(0, flow, ear, right, 1)
  const v = field.voices[0], idle = v.engine
  assert.ok(idle > 0)
  assert.equal(v.tyre, 0)
  assert.equal(v.spray, 0)
  car.speed = 8
  field.sample(1, flow, ear, right, 0)
  assert.ok(v.engine > idle && v.tyre > 0)
  assert.equal(v.spray, 0)
  field.sample(2, flow, ear, right, .4)
  const light = v.spray
  field.sample(2, flow, ear, right, 1)
  assert.ok(light > 0 && v.spray > light)
  const near = v.engine
  ear.pos.y = 12
  field.sample(3, flow, ear, right, 1)
  assert.ok(v.engine > 0 && v.engine < near * .25)
  ear.pos.y = 62
  field.sample(4, flow, ear, right, 1)
  assert.ok(field.voices.every(ch => ch.id === -1 && !(ch.engine || ch.tyre || ch.spray)))
})

test('audio | engine load follows acceleration, Doppler stays bounded during a downward slam', () => {
  const field = new TrafficField()
  const ear = listener(), car = source(1, 2, 3)
  const flow = { cars: [car] }
  field.sample(0, flow, ear, right, 0)
  car.speed += .125
  field.sample(.05, flow, ear, right, 0)
  const voice = field.voices[0], loaded = voice.engine
  car.brakes = true
  field.sample(.10, flow, ear, right, 0)
  assert.ok(loaded > 1.5 * voice.engine)
  ear.pos.y = 6
  field.sample(1, flow, ear, right, 0)
  const still = voice.pitch
  ear.vel.y = -52
  field.sample(1, flow, ear, right, 0)
  assert.ok(voice.pitch > still && voice.pitch < still * 1.07)
  ear.vel.y = 52
  field.sample(1, flow, ear, right, 0)
  assert.ok(voice.pitch < still && voice.pitch > still * .93)
})

test('audio | three stable slots, hysteresis and a fast travel reset', () => {
  const field = new TrafficField(), ear = listener()
  const flow = { cars: [source(4), source(6), source(8), source(8.1), source(122)] }
  field.sample(0, flow, ear, right, 0)
  const slots = field.voices.slice()
  assert.deepEqual(slots.map(v => v.id), [0, 1, 2])
  flow.cars[3].x = 7.9
  field.sample(.1, flow, ear, right, 0)
  assert.deepEqual(slots.map(v => v.id), [0, 1, 2])
  flow.cars[3].x = 1
  field.sample(.2, flow, ear, right, 0)
  assert.deepEqual(slots.map(v => v.id), [0, 1, 3])
  ear.pos.x = 123
  field.sample(.3, flow, ear, right, 0)
  assert.ok(slots.every((v, i) => v === field.voices[i]))
  assert.deepEqual(slots.filter(v => v.id !== -1).map(v => v.id), [4])
})

test('audio | the real van stays centred under the passenger through a turn and a stop', () => {
  const city = createCityLayout(), world = new CollisionWorld(city)
  const traffic = createTraffic(city, world), player = new MotionController(world)
  const field = new TrafficField()
  world.dynamic = traffic.colliders
  const cars = traffic.cars
  const id = cars.findIndex(c => c.kind === 2 && c.z > 10 && c.z < 20 && Math.abs(c.x) < 3)
  const van = cars[id]
  player.teleport(new Vector3(van.x + .26, van.model.roof + .002, van.z))
  traffic.update(0, 0, player.pos, player, 'high', 0, 0)
  let turned = false, stopped = false
  for (let i = 0; i < 60 * 40; i++) {
    player.step(idle, 1 / 60)
    traffic.step(1 / 60, player, 0)
    if (i < 5 || i % 3) continue
    assert.equal(traffic.cars, cars)
    assert.ok(traffic.riding)
    field.sample(i / 60, traffic, player, right, 0)
    const active = field.voices.find(v => v.id === id)
    assert.ok(active && active.engine > 0)
    assert.equal(active.pan, 0)
    if (van.turn > .5) turned = true
    if (van.speed === 0) {
      assert.equal(active.tyre, 0)
      stopped = true
    }
    if (turned && stopped) break
  }
  assert.ok(turned && stopped)
  traffic.dispose()
})
