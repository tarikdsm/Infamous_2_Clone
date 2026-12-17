import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { ShelterField } from '../src/audio/shelter.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { arrival, gallery, hall, sea } from '../src/city/estacao-plan.ts'
import { CollisionWorld } from '../src/motion/collision.ts'
import { rainField, rainShelters } from '../src/render/rainField.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const right = new Vector3(1,0,0)

test('áudio | o vão da ponte protege e o tabuleiro fica exposto', () => {
  const ear = new ShelterField()
  const pos = new Vector3(-220, -2.5, -47)
  ear.sample(world, pos, right, 1)
  assert.ok(ear.cover > .8 && ear.cover < 1)
  assert.ok(Math.abs(ear.height - 7.4) < .001)
  assert.equal(ear.pan, 0)
  ear.sample(world, pos.setY(7.8), right, 1)
  assert.equal(ear.cover, 0)
  ear.sample(world, pos.set(102,.77,-204), right, 1)
  assert.ok(ear.cover < .01, 'uma viga muito alta não deve soar como um teto baixo')
})

test('áudio | vento, projeção de chuva e abertura em estéreo', () => {
  const ear = new ShelterField()
  const pos = new Vector3(-223.6, -2.5, -47)
  ear.sample(world, pos, right, 0)
  assert.ok(ear.cover > .7)
  const map = rainShelters(city)
  const {extent,resolution,windX,windZ} = rainField
  for (const x of [-226,-223.6,-222,-220,-217,-214]) {
    pos.x = x
    const y = pos.y + 1.44
    const col = Math.floor((.5 + (x + windX*y) / extent) * resolution)
    const row = Math.floor((.5 + (pos.z + windZ*y) / extent) * resolution)
    ear.sample(world, pos, right, 1)
    const covered = map.image.data![col+row*resolution] > 0
    assert.equal(ear.cover > .5, covered)
  }
  map.dispose()
  ear.sample(world, pos.setX(-222), right, 1)
  assert.ok(ear.pan < -.3)
  const {pan,cover} = ear
  ear.sample(world, pos, right.clone().negate(), 1)
  assert.equal(ear.pan, -pan)
  assert.equal(ear.cover, cover)
  ear.sample(world, pos.setX(-217), right, 1)
  assert.ok(ear.pan > .3)
})

test('áudio | canal, bilheteria, mezanino e teto da Estação das Marés', () => {
  const ear = new ShelterField()
  const pos = new Vector3(80,sea,204)
  ear.sample(world, pos, right, 1)
  assert.equal(ear.cover, 0)
  ear.sample(world, arrival, right, 1)
  assert.ok(ear.cover > .45)
  ear.sample(world, pos.set(64,sea,219), right, 1)
  assert.ok(ear.cover > .8 && ear.transmission < .35)
  ear.sample(world, pos.set(64,hall,190), right, 1)
  assert.ok(ear.cover > .8 && ear.transmission < .6)
  ear.sample(world, pos.set(64,gallery,222), right, 1)
  assert.ok(ear.cover > .8 && ear.transmission > .6)
  const roof = world.groundAt(pos.x,pos.z,40)!
  ear.sample(world, pos.setY(roof.y), right, 1)
  assert.equal(ear.cover, 0)
})

test('áudio | toldos e marquises, rua e contato lateral com uma parede', () => {
  const ear = new ShelterField()
  const covers = city.solids.filter(s => s.kind === 'facade')
  assert.ok(covers.length > 400)
  for (const {min,max,id} of covers) {
    const pos = min.clone().lerp(max,.5).setY(0)
    for (const storm of [0,1]) {
      ear.sample(world, pos, right, storm)
      assert.ok(ear.cover >= .6, 'abrigo '+id)
      assert.ok(Math.abs(ear.height - (min.y - 1.44)) < .001)
      ear.sample(world, pos.clone().setY(max.y), right, storm)
      assert.ok(ear.cover < .25, 'sobre a cobertura '+id)
    }
  }
  for (const pos of [new Vector3(0,0,0), new Vector3(-22.6,3,-7.56)]) {
    ear.sample(world, pos, right, 1)
    assert.equal(ear.cover, 0)
  }
  // The wall is on the north side of this awning. The street is south.
  const pos = new Vector3(14.3,0,-7.58)
  ear.sample(world, pos, new Vector3(0,0,1), 1)
  assert.ok(ear.pan > .3)
  ear.sample(world, pos, new Vector3(0,0,-1), 1)
  assert.ok(ear.pan < -.3)
})
