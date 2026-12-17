import assert from 'node:assert/strict'
import test from 'node:test'
import type { HeroPose } from '../src/contracts.ts'
import { createHero } from '../src/hero/index.ts'
import { CableVisibility, sight } from '../src/motion/visibility.ts'
import { coverage } from '../tools/motion/visibility-sample.ts'
import { near, v } from './motion.fixtures.ts'

test('rede | o recorte acompanha cabeça e peito da pose de Íris em cada direção', () => {
  const hero = createHero()
  const mask = new CableVisibility()
  const samples: HeroPose['mode'][] = ['ground', 'climb', 'pole', 'wire', 'air', 'glide', 'dash', 'slam']
  try {
    hero.root.position.set(-220, 61, 11.68)
    hero.root.rotation.y = .71
    for (const mode of samples) {
      const pose = { mode, velocity: v(0, mode === 'climb' ? 8 : 0, -12), support: v(0, 0, 1), progress: .6, charge: 1 }
      for (let i = 0; i < 40; i++) hero.update(1 / 60, pose)
      const head = hero.sockets.head.getWorldPosition(v())
      const chest = hero.sockets.chest.getWorldPosition(v())
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        const eye = hero.root.position.clone().add(v(Math.sin(a) * 3.8, 1.8, Math.cos(a) * 3.8))
        mask.update(eye, hero.root.position, head, chest)
        for (const socket of [head, chest]) {
          const wire = eye.clone().lerp(socket, .6)
          near(coverage(mask, eye, wire), 1)
          near(coverage(mask, eye, eye.clone().lerp(socket, 1.5)), 0)
        }
      }
    }
  } finally {
    hero.dispose()
  }
})

test('rede | a linha de apoio e a parte distante do cenário continuam visíveis', () => {
  const mask = new CableVisibility()
  const feet = v(-5.5, 10, 45.5)
  const eye = feet.clone().add(v(.49, 1.85, 3.78))
  mask.update(eye, feet)
  for (const side of [-1, 1]) {
    for (const offset of [0, .25, .5, .75]) {
      near(coverage(mask, eye, feet.clone().add(v(offset * side, -.08))), 0)
      near(coverage(mask, eye, feet.clone().add(v(0, -.08, offset * side))), 0)
    }
  }
  near(coverage(mask, eye, feet.clone().add(v(0, 1.59, -1))), 0)
  near(coverage(mask, eye, feet.clone().add(v(1.5, 1.59, 1.9))), 0)
})

test('rede | a proteção da lente e a da silhueta têm transição gradual', () => {
  const mask = new CableVisibility(), eye = v(0, 1.59), feet = v(0, 0, -4)
  mask.update(eye, feet)
  const sample = (d: number) => coverage(mask, eye, v(d, 1.59))
  near(sample(sight.lens), 1)
  near(sample(sight.lensEdge), 0)
  assert.ok(sample(.55) > sample(.7) && sample(.7) > 0)
  const mid = coverage(mask, eye, v((sight.head + sight.edge * .5) * .5, 1.59, -2))
  assert.ok(mid > .25 && mid < .75)
  near(coverage(mask, eye, v(0, 1.59, -1.95)), 1)
  near(coverage(mask, eye, v(0, 1.59, -4)), 0)
})

test('rede | reflexo, ausência da heroína e outras câmeras não herdam o recorte', () => {
  const mask = new CableVisibility(), eye = v(218, 1.8, -136)
  const feet = eye.clone().add(v(0, -1.59, -4)), wire = eye.clone().add(v(0, 0, -2))
  const buffer = mask.points.value
  near(coverage(mask, eye, wire), 0)
  mask.update(eye, feet)
  near(coverage(mask, eye, wire), 1)
  near(coverage(mask, eye.clone().setY(-7), wire), 0)
  near(coverage(mask, eye.clone().add(v(.015)), wire), 0)
  mask.hide()
  near(coverage(mask, eye, wire), 0)
  mask.update(eye, feet)
  assert.equal(buffer, mask.points.value)
})

test('rede | câmera vertical e pose compacta não provocam divisões por zero', () => {
  const mask = new CableVisibility(), feet = v(), eye = v(0, 4)
  for (const chest of [v(0, 1.2), v(0, 1.6), v(.0000001, 1.59)]) {
    mask.update(eye, feet, v(0, 1.6), chest)
    near(coverage(mask, eye, v(0, 3)), 1)
    near(coverage(mask, eye, eye), 1)
    near(coverage(mask, eye, v(0, -1)), 0)
  }
})
