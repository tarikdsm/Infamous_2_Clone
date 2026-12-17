import assert from 'node:assert/strict'
import test from 'node:test'
import { Activities } from '../src/activities.ts'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { skimHeight } from '../src/city/port.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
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
    get skimming() { return this.player.mode === 'ground' && Math.abs(this.player.pos.y - city.waterY - skimHeight) < .04 },
    active: true, hideHud: false, down: 0, realTime: 0,
    notice: { expires: 0, title: '', text: '', tone: 'gold' as const },
  }
  const hints = new Hints()
  const command: BattleInput = {
    origin: v(), direction: north, aim: false, shoot: false, pulse: false, lock: false,
    melee: false, drain: false, assist: true, pad: false,
  }
  function fight(input: Partial<BattleInput> = {}) {
    command.origin.copy(g.player.pos).y += 1.12
    g.battle.step(dt, g.player, { ...command, pad: g.input.device !== 'keys', ...input })
  }
  return { g, hints, fight, read: (seconds = dt) => hints.frame(g, seconds) }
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

test('a manobra lateral aparece em uma fachada larga e some ao saltar',()=>{
  const {g,read}=scene(),p=g.player
  g.battle.selectArena(null)
  p.teleport(v(-30,0,46.7))
  for(let i=0;i<190&&p.pos.y<5;i++)p.step({...idle,move:v(0,0,1),sprint:true},dt)
  assert.equal(p.mode,'climb')
  assert.match(read(7),/Subir/)
  g.input.key('Mouse2',true)
  assert.doesNotMatch(read(),/correr pela parede/)
  g.input.key('Mouse2',false)
  assert.match(read(),/Q.*correr pela parede/)
  g.input.device='ps'
  assert.match(read(),/○.*correr pela parede/)
  p.step({...idle,move:east,dashPressed:true,wallRunEnabled:true},dt)
  assert.ok(p.wallRunning)
  assert.match(read(),/✕.*Saltar da parede/)
  p.step({...idle,move:east,jumpPressed:true,wallRunEnabled:true},dt)
  assert.doesNotMatch(read(),/parede/)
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
  assert.match(read(.3), /carona.*lateral.*segure.*Espaço/)
  for(const [device,key] of [['ps',/carona.*✕/],['pad',/carona.*>A</]] as const) {
    g.input.device=device
    assert.match(read(.1),key)
  }
  g.traffic.riding = true
  assert.match(read(6), /De carona.*Saltar.*Impulso/)
  assert.equal(read(), '')
  g.traffic.riding = false
  assert.doesNotMatch(read(1), /carona/)
})

test('duas Vespas sobre o fio pedem trava e disparo sem oferecer golpe ou mergulho', () => {
  const { g, read, fight } = scene()
  const p = g.player, b = g.battle
  for (let i = 0; i < 1.5 / dt; i++) p.step({ ...idle, move: north, sprint: true }, dt)
  assert.equal(p.mode, 'wire')
  assert.ok(b.startSparring(p, 0))
  const units = b.sparring!.units
  assert.deepEqual(units.map(u => u.kind), ['wasp', 'wasp'])
  for (const [device, keys] of [['keys', /X.*Mouse esq\./], ['ps', /R3.*R2/], ['pad', /RS.*RT/]] as const) {
    g.input.device = device
    const hint = read()
    assert.match(hint, keys)
    assert.doesNotMatch(hint, /Golpear|Mergulho/)
  }
  fight({ lock: true, shoot: true, direction: units[0].center().clone().sub(b.chest).normalize() })
  assert.equal(b.locked?.kind, 'wasp')
  assert.ok(units.some(u => u.hp < u.maxHp))
  assert.match(read(), /Trocar alvo.*Disparar/)
  assert.equal(p.mode, 'wire')
  p.step({ ...idle, drop: true }, dt)
  assert.doesNotMatch(read(), /Golpear|Mergulho/)
})

test('15 s pelo fio com destino ou treino preservam curva e Ascensão e devolvem o nome do destino', () => {
  for (const [pin, spar] of [[true, false], [false, true], [true, true]]) {
    const { g, read, fight } = scene()
    const p = g.player, b = g.battle, target = g.activities.cells[0]
    const run = { ...idle, move: north, sprint: true }
    for (let i = 0; i < 1.2 / dt; i++) p.step(run, dt)
    b.selectArena(null)
    if (pin) g.activities.waypoint = target
    if (spar) assert.ok(b.startSparring(p, 0))
    g.input.device = 'ps'
    let turn = 0, ascent = 0, destination = 0
    for (let tick = 0; tick < 15 / dt; tick++) {
      p.step(run, dt)
      fight()
      const hint = read()
      assert.doesNotMatch(hint, /Golpear|Mergulho|Volte à arena/)
      if (hint.includes('cruzamento')) turn += dt
      if (/△ \+ L1.*Ascensão/.test(hint)) ascent += dt
      if (hint.endsWith(target.name)) destination += dt
    }
    assert.ok(turn > 1, `curva com destino=${pin} e treino=${spar}`)
    assert.ok(ascent > 2)
    assert.ok(pin ? destination > 1 && destination < 11 : destination === 0)
  }
})

test('surfe e tiro contra Vespas têm espaço mesmo com destino marcado na baía', () => {
  const { g, read } = scene()
  g.player.teleport(v(201, city.waterY + skimHeight, 95))
  assert.ok(g.skimming)
  g.activities.waypoint = g.activities.cells[1]
  assert.ok(g.battle.startSparring(g.player, 0))
  assert.ok(g.battle.sparring!.units.every(u => u.kind === 'wasp'))
  g.input.device = 'pad'
  assert.match(read(6), /LS.*água.*Saltar/)
  const hint = read(6)
  assert.match(hint, /RS.*RT/)
  assert.doesNotMatch(hint, /Golpear|Mergulho/)
  assert.ok(read().endsWith(g.activities.waypoint.name))
})

test('o treino só ensina o golpe no solo contra um adversário terrestre e não gasta as dicas da arena', () => {
  const { g, read } = scene()
  const b = g.battle
  const arena = b.arenas.find(a => a.mark.id === 'mercado')!
  g.player.teleport(arena.mark.pos)
  assert.ok(b.startSparring(g.player, 0))
  g.input.device = 'ps'
  assert.match(read(), /□.*Golpear/)
  b.sparring!.units.find(u => u.kind === 'hunter')!.hp = 0
  assert.doesNotMatch(read(6), /Golpear/)
  b.selectArena(arena.mark.id)
  arena.active = true
  g.input.device = 'pad'
  assert.match(read(), /RS.*RT.*X.*Golpear/)
  g.player.mode = 'wire'
  assert.doesNotMatch(read(), /Golpear|Ascensão/)
})

test('a marca na Gráfica cede lugar à escalada, Ascensão no poste e planeio mesmo com máquinas', () => {
  const { g, read, fight } = scene()
  const p = g.player
  g.activities.waypoint = g.activities.cells.find(c => c.name === 'Torre do Relógio')!
  assert.match(read(), /Torre do Relógio/)
  p.teleport(v(-5.5, 0, 47.9))
  for (let i = 0; i < 120; i++) p.step({ ...idle, move: north }, dt)
  assert.equal(p.mode, 'pole')
  assert.ok(g.battle.startSparring(p, 0))
  assert.match(read(), /WASD.*Subir.*Soltar/)
  fight({ drain: true })
  assert.match(read(), /R \+ Espaço.*Ascensão/)
  p.step({ ...idle, drop: true }, dt)
  for (let i = 0; i < 33; i++) p.step(idle, dt)
  fight()
  assert.equal(p.mode, 'air')
  assert.match(read(), /Espaço.*planar/)
})

test('carona mantém as instruções de saída e disparo, sem golpe, antes de devolver a marca', () => {
  const { g, read } = scene()
  const traffic = trafficState(city, world)
  const car = traffic.cars[0]
  world.dynamic = traffic.colliders
  try {
    g.player.pos.set(car.x, car.model.roof, car.z)
    traffic.step(0, g.player, 0)
    g.player.teleport(g.player.pos)
    traffic.step(dt, g.player, 0)
    assert.ok(traffic.riding)
    g.traffic.riding = traffic.riding
    g.activities.waypoint = g.activities.cells[0]
    assert.ok(g.battle.startSparring(g.player, 0))
    assert.match(read(5), /De carona.*Saltar.*Impulso/)
    const target = read(4)
    assert.match(target, /Fixar alvo.*Disparar/)
    assert.doesNotMatch(target, /Golpear|Mergulho/)
    assert.ok(read().endsWith(g.activities.waypoint.name))
  } finally {
    world.dynamic = []
  }
})

test('a instrução da beirada acompanha o dispositivo e muda para descida após o giro',()=>{
  const {g,read}=scene(),p=g.player
  g.battle.selectArena(null)
  p.teleport(v(-18,10,48.15))
  p.step({...idle,careful:true,move:north},dt)
  assert.ok(p.lowering)
  assert.match(read(), /Z.*descendo/)
  g.input.device='ps'
  assert.match(read(), /L2 \+ L1.*descendo/)
  g.input.device='pad'
  assert.match(read(), /LT \+ LB.*descendo/)
  for(let i=0;i<110;i++)p.step({...idle,careful:true},dt)
  assert.equal(p.mode,'climb')
  assert.match(read(), /LT \+ LB.*Descer/)
  g.save.settings.hints=false
  assert.equal(read(),'')
})
