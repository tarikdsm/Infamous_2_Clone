import assert from 'node:assert/strict'
import test from 'node:test'
import { Activities } from '../src/activities.ts'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat } from '../src/combat/index.ts'
import { Controls } from '../src/input.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import type { Collider } from '../src/motion/collision.ts'
import { readSave } from '../src/save.ts'
import { trafficState } from '../src/traffic/drivers.ts'
import { Hints } from '../src/ui/hints.ts'
import { east, idle, north, v } from './motion.fixtures.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const dt = 1 / 120

function scene() {
  const save = readSave({ getItem: () => null })
  const colliders: Collider[] = []
  const g = {
    city, world, save, input: new Controls(), player: new MotionController(world),
    activities: new Activities(city, world, save), battle: new Combat(world, city),
    camera: new FollowCamera(world), traffic: { riding: false, colliders },
    active: true, hideHud: false, down: 0, realTime: 0,
    notice: { expires: 0, title: '', text: '', tone: 'gold' as const },
  }
  const hints = new Hints()
  return { g, hints, read: (seconds = dt) => hints.frame(g, seconds) }
}

test('o primeiro passo recupera a faixa após longa espera, prova e interface oculta', () => {
  const { g, read } = scene()
  assert.match(read(), /Siga a faixa até o fio/)
  assert.equal(read(30), '')
  g.activities.start()
  assert.match(read(), /Avançar.*Shift.*Segure para correr/)
  assert.equal(read(10), '')
  g.activities.started = true
  assert.match(read(), /Avançar.*Shift.*Segure para correr/)
  g.activities.cancel()
  g.player.step({ ...idle, move: north }, dt)
  g.hideHud = true
  assert.equal(read(90), '')
  g.hideHud = false
  g.save.settings.hints = false
  assert.equal(read(90), '')
  g.save.settings.hints = true
  g.down = 1
  assert.equal(read(90), '')
  g.down = 0
  g.active = false
  assert.equal(read(90), '')
  g.active = true
  assert.match(read(), /Siga a faixa/)
  assert.match(read(7), /Siga a faixa/)
  assert.equal(read(), '')
})

test('prova e recuperação têm precedência sem gastar as dicas de exploração', () => {
  const { g, read } = scene()
  g.activities.start()
  g.input.device = 'ps'
  assert.match(read(), /L3.*Alternar corrida/)
  g.input.device = 'pad'
  assert.match(read(), /LS.*Alternar corrida/)
  g.activities.current = 1
  g.player.pos.set(100, 0, 100)
  assert.match(read(90), /Voltar ao arco/)
  g.player.teleport(city.spawn)
  g.activities.cancel()
  assert.match(read(), /Siga a faixa/)
})

test('fios reais da Gráfica explicam a primeira curva com tempo para ler, uma única vez', () => {
  for (const sprint of [false, true]) {
    const { g, read } = scene()
    if (sprint) g.input.key('ShiftLeft', true)
    let firstTurn = 0, firstInstruction = '', turnSeconds = 0, mapSeconds = 0
    for (let tick = 0; tick < 15 / dt; tick++) {
      g.player.step({ ...idle, sprint, move: north }, dt)
      const hint = read()
      if (g.player.mode === 'wire' && !firstInstruction) firstInstruction = hint
      if (hint.includes('cruzamento')) {
        if (!firstTurn) firstTurn = g.player.pos.z
        assert.ok(g.player.pos.z >= 5.5, 'repetiu a explicação no próximo trecho')
        turnSeconds += dt
      }
      if (hint.includes('mapa')) mapSeconds += dt
    }
    assert.match(firstInstruction, /Shift.*Segure para correr/)
    assert.ok(firstTurn > 18 && firstTurn < 30)
    assert.ok(turnSeconds > 1.2 && turnSeconds < 3.5)
    assert.ok(mapSeconds > 2 && mapSeconds < 5.1)
  }
})

test('reativar a interface na curva recupera a instrução de corrida depois do poste', () => {
  const { g, read } = scene()
  g.hideHud = true
  const forward = { ...idle, move: north }
  for (let i = 0; i < 5 / dt; i++) {
    g.player.step(forward, dt)
    assert.equal(read(), '')
  }
  g.hideHud = false
  assert.match(read(), /cruzamento/)
  g.input.device = 'ps'
  for (let i = 0; i < 2 / dt; i++) {
    g.player.step(forward, dt)
    read()
  }
  assert.match(read(), /L3.*Alternar corrida/)
})

test('Farol de Âmbar mostra planar na queda e Soltar enquanto Íris sobe a parede', () => {
  const { g, read } = scene()
  const p = g.player
  p.teleport(city.landmarks.find(m => m.name === 'Farol de Âmbar')!.pos)
  g.realTime = 300
  g.notice.expires = 303
  for (let i = 0; i < 240 && p.mode === 'ground'; i++) p.step({ ...idle, move: east }, dt)
  p.step(idle, dt)
  assert.match(read(), /Espaço.*planar/)
  p.step({ ...idle, slamPressed: true }, dt)
  for (let i = 0; i < 180 && p.mode !== 'climb'; i++) p.step({ ...idle, move: v(-1) }, dt)
  assert.match(read(), /WASD.*Subir.*Soltar/)
  g.input.device = 'ps'
  assert.match(read(7), /L1.*Soltar/)
  assert.equal(read(), '')
})

test('aprender a planar encerra a dica até reiniciar as dicas na mesma partida', () => {
  const { g, read } = scene()
  g.player.mode = 'air'
  g.player.vel.y = -4
  g.input.key('KeyC', true)
  assert.equal(read(30), '')
  g.input.key('KeyC', false)
  assert.match(read(), /planar/)
  g.player.mode = 'glide'
  assert.equal(read(), '')
  g.player.mode = 'air'
  assert.equal(read(), '')
  assert.match(new Hints().frame(g, dt), /planar/)
})

test('Mercado apresenta comandos Xbox, mergulho na queda e prioridade de saída e carga', () => {
  const { g, read } = scene()
  const arena = g.battle.arenas.find(a => a.mark.id === 'mercado')!
  arena.active = true
  arena.time = 75
  g.activities.waypoint = g.activities.cells[0]
  g.input.device = 'pad'
  assert.match(read(), /RS.*RT.*X/)
  g.battle.locked = arena.units[0]
  assert.match(read(), /Trocar alvo.*RT.*Esquivar/)
  g.player.mode = 'air'
  g.player.vel.y = -3
  assert.match(read(), /X.*Mergulho/)
  g.input.device = 'ps'
  assert.match(read(), /□.*Mergulho/)
  g.battle.canDrain = true
  g.battle.energy = 10
  arena.away = 2
  assert.match(read(8), /Volte à arena em 3 s/)
  arena.away = 0
  assert.match(read(), /absorver carga/)
  g.battle.energy = 100
  g.input.device = 'keys'
  assert.match(read(), /F.*Mergulho/)
  g.player.mode = 'slam'
  assert.equal(read(), '')
  g.player.mode = 'air'
  assert.doesNotMatch(read(), /Mergulho/)
})

test('destinos pelo nome e avisos de coleta preservam a oportunidade de convidar ao mapa', () => {
  const { g, hints, read } = scene()
  g.player.teleport(city.landmarks.find(m => m.name === 'Farol de Âmbar')!.pos)
  for (const target of [city.landmarks[0], g.activities.cells[0]]) {
    g.activities.waypoint = target
    assert.ok(read(60).endsWith(target.name))
  }
  g.activities.waypoint = null
  g.notice.expires = 4
  assert.equal(read(12), '')
  g.realTime = 5
  assert.equal(read(1), '')
  assert.match(read(), /M.*mapa/)
  hints.mapOpened()
  assert.equal(read(), '')
  assert.match(new Hints().frame(g, 1.1), /mapa/)
})

test('o convite para carona só aparece diante de um veículo próximo na rua', () => {
  const { g, read } = scene()
  const traffic = trafficState(city, world)
  const car = traffic.cars[0]
  g.player.pos.set(car.x, 0, car.z + 5)
  g.player.mode = 'ground'
  traffic.step(0, g.player, 0)
  g.traffic.colliders = traffic.colliders
  g.camera.front.set(0, 0, 1)
  assert.doesNotMatch(read(1), /carona/)
  g.camera.front.copy(north)
  assert.match(read(.3), /Espaço.*teto.*carona/)
  g.traffic.riding = true
  assert.match(read(6), /De carona.*Saltar.*Impulso/)
  assert.equal(read(), '')
  g.traffic.riding = false
  assert.doesNotMatch(read(1), /carona/)
})
