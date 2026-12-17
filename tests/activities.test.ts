import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Activities, splitString } from '../src/activities.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { readSave } from '../src/save.ts'
import { idle, north } from './motion.fixtures.ts'

const city = createCityLayout(), world = new CollisionWorld(city)
const load = () => new Activities(city,world,readSave({ getItem: () => null }))
test('personal best split includes direction and ties to a hundredth',()=>{
  assert.equal(splitString(-.294),'0,29 s à frente')
  assert.equal(splitString(.651),'0,65 s atrás')
  assert.equal(splitString(-1e-11),'No mesmo tempo')
})
test('cell view orders remaining rewards first without changing the order of the world',()=>{
  const a=load()
  const before=a.cells.map(c=>c.id)
  assert.equal(new Set(a.cells.map(c=>c.name)).size,20)
  const first=a.nearby(city.spawn)[0]
  assert.equal(first.id,'porto-0')
  assert.notEqual(first,a.cells[0])
  a.waypoint=first
  const foot=first.pos.clone().setY(first.pos.y-1.1)
  a.step(1/120,foot.clone().add(new Vector3(2,0,0)))
  assert.equal(a.waypoint,first)
  a.step(1/120,foot)
  assert.equal(a.waypoint,null)
  assert.equal(a.nearby(foot).at(-1),first)
  assert.deepEqual(a.cells.map(c=>c.id),before)
  a.waypoint=a.cells[0]
  a.save.cells.push(a.waypoint.id)
  a.step(1/120,foot)
  assert.equal(a.waypoint,null)
  a.waypoint=a.cells[1]
  a.start()
  assert.equal(a.waypoint,null)
})
test('every cell is reachable at a clear height, pickups and collected state do not repeat', () => {
  const a = load()
  assert(a.cells.length >= 18)
  for(const cell of a.cells){
    const p = cell.pos.clone().add(new Vector3(0,-1.1,0))
    assert(world.canStand(p,.3,1.75),cell.id)
    a.step(1/120,p)
    assert(a.events.some(e => e.type==='cell'))
    a.step(1/120,p)
    assert(!a.events.length)
  }
  assert.equal(a.save.cells.length,a.cells.length)
  assert(!new Activities(city,world,a.save).cells.some(c => !c.collected))
})
test('continuous real movement can clear the introductory circuit and save a best time', () => {
  const a = load(), m = new MotionController(world)
  const route = a.routes[0]
  m.teleport(a.start(route).pos)
  a.step(2,m.pos)
  assert.equal(a.elapsed,0)
  for(let n=0;n<2300 && a.running;n++){
    m.step({...idle,move:north,sprint:true},1/120)
    a.step(1/120,m.pos)
  }
  assert(!a.running)
  assert(a.save.records[route.id] > 6 && a.save.records[route.id] < 18)
  assert(a.events.some(e=>e.type==='finish'))
})
test('recovery uses the previous gate with a time penalty, cancellation releases race state', () => {
  const a=load(), route=a.routes[1]
  a.start(route)
  a.step(.1,route.gates[0].pos)
  const before=a.elapsed
  const respawn=a.recover()!
  assert(respawn.pos.distanceTo(route.gates[0].pos)<.2)
  assert(a.elapsed>=before+2)
  a.cancel()
  assert(!a.running)
  assert(!a.recover())
})
