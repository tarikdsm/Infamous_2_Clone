import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { Activities, type Route } from '../src/activities.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { RaceGhost } from '../src/ghost/index.ts'
import { Recorder } from '../src/ghost/tape.ts'
import { createHero } from '../src/hero/index.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { exportProgress, importProgress, maxProgressBytes } from '../src/progress.ts'
import { hasPendingSave, readSave, syncProgress, writeSave } from '../src/save.ts'
import { idle, v } from './motion.fixtures.ts'

const city = createCityLayout(), world = new CollisionWorld(city)
const hero = createHero()
const ghosts: RaceGhost[] = []
after(() => {
  for (const ghost of ghosts) ghost.dispose()
  hero.dispose()
})

function store() {
  const data = new Map<string, string>()
  return {
    data, deny: '', full: '', writes: 0,
    getItem(k: string) {
      if (this.deny && k.includes(this.deny)) throw Error('SecurityError')
      return data.get(k) ?? null
    },
    setItem(k: string, value: string) {
      if (this.full && k.includes(this.full)) throw Error('QuotaExceededError')
      this.writes++
      data.set(k, value)
    },
  }
}

function profile(storage = store()) {
  const save = readSave(storage)
  const activities = new Activities(city, world, save)
  const ghost = new RaceGhost(hero, storage)
  ghosts.push(ghost)
  return { save, activities, ghost, storage }
}

// Feed the real codec evenly spaced samples along the gate centres. Vary the
// facing to distinguish two recordings of exactly the same duration.
function track(route: Route, seconds: number, side = 1) {
  const recorder = new Recorder(route), player = new MotionController(world)
  player.facing.set(side, 0, 0)
  let before = 0, start = route.start.pos
  for (const [i, gate] of route.gates.entries()) {
    const end = Math.round(seconds * 120 * (i + 1) / route.gates.length)
    for (let t = before + 1; t <= end; t++) {
      player.pos.lerpVectors(start, gate.pos, (t - before) / (end - before))
      assert.ok(recorder.step(t / 120, player, t === end ? i + 1 : 0))
    }
    before = end
    start = gate.pos
  }
  return recorder.finish(seconds)
}

function source(seconds = 20, side = 1) {
  const g = profile()
  g.save.cells.push('rede-4', 'porto-13')
  g.save.arenas.push('mercado')
  g.save.records.mercado = 47
  g.save.settings.palette = 'brasa'
  g.save.settings.pattern = 'faixa'
  g.save.settings.volume = .13
  for (const r of g.activities.routes) {
    g.save.records[r.id] = seconds
    g.storage.setItem('linhaviva.ghost.v1.' + r.id, track(r, seconds, side))
  }
  assert.ok(writeSave(g.save))
  return g
}

test('transfere as três voltas sem dados pessoais ou preferências e preserva a tentativa atual', () => {
  const from = source(), to = profile()
  const raw = exportProgress(from)
  const file = JSON.parse(raw)
  assert.deepEqual(Object.keys(file).sort(), ['arenas', 'cells', 'format', 'records', 'replays', 'version'])
  assert.equal(file.version, 1)
  assert.equal(file.format, 'linhaviva.progress')
  assert.equal(Object.keys(file.replays).length, 3)
  assert.ok(raw.includes('\n'))
  assert.doesNotMatch(raw, /settings|palette|brasa|faixa|volume/)
  const { save, activities: a, ghost, storage } = to
  save.settings.palette = 'mare'
  save.settings.weather = 'night'
  save.settings.volume = 0
  assert.ok(writeSave(save))
  const settings = { ...save.settings }
  const r = a.routes[0]
  a.start(r)
  ghost.start(r)
  a.step(1 / 120, r.gates[0].pos)
  const events = [...a.events]
  assert.deepEqual(importProgress(to, raw), { changed: true, saved: true, replays: 3 })
  assert.equal(a.running, r)
  assert.equal(a.current, 1)
  assert.equal(a.elapsed, 1 / 120)
  assert.deepEqual(a.events, events)
  assert.equal(ghost.hasReplay, false)
  assert.deepEqual(save.settings, settings)
  assert.equal(a.cells.filter(c => c.collected).length, 2)
  const loaded = profile(storage)
  assert.deepEqual(loaded.save.settings, settings)
  assert.deepEqual(loaded.save.records, from.save.records)
  assert.deepEqual(JSON.parse(exportProgress(loaded)), file)
  for (const route of a.routes) assert.ok(ghost.has(route, 20))
  ghost.start(r, 20)
  assert.ok(ghost.hasReplay)
  const writes = storage.writes
  assert.deepEqual(importProgress(to, raw), { changed: false, saved: true, replays: 0 })
  assert.equal(storage.writes, writes)
})

test('reúne conquistas, tempos menores e uma volta ausente em empate sem substituir outro empate', () => {
  const incoming = source(20, -1), current = source(20, 1)
  const old = JSON.parse(exportProgress(current))
  const { save, storage, activities: a } = current
  const [reta, circuito, farol] = a.routes
  save.arenas.push('docas')
  save.cells.push('porto-3')
  save.records.mercado = 44
  save.records.docas = 23
  save.records.reta = 17
  storage.setItem('linhaviva.ghost.v1.reta', track(reta, 17))
  storage.data.delete('linhaviva.ghost.v1.circuito')
  assert.ok(writeSave(save))
  const target = profile(storage)
  assert.deepEqual(importProgress(target, exportProgress(incoming)), { changed: true, saved: true, replays: 1 })
  const result = JSON.parse(exportProgress(target))
  assert.deepEqual(result.cells, ['rede-4', 'porto-13', 'porto-3'])
  assert.deepEqual(result.arenas, ['mercado', 'docas'])
  assert.deepEqual(result.records, { mercado: 44, docas: 23, reta: 17, circuito: 20, farol: 20 })
  assert.equal(result.replays.farol, old.replays[farol.id])
  assert.equal(result.replays.reta, track(reta, 17))
  assert.equal(result.replays.circuito, track(circuito, 20, -1))
  const better = source(15)
  assert.deepEqual(importProgress(target, exportProgress(better)), { changed: true, saved: true, replays: 3 })
  assert.deepEqual(JSON.parse(exportProgress(profile(storage))).replays, JSON.parse(exportProgress(better)).replays)
})

test('tempos antigos ou longos sem replay continuam válidos e não herdam uma gravação incompatível', () => {
  const to = source(30), from = profile()
  from.save.records.reta = 18.273
  from.save.records.farol = 435
  to.ghost.start(to.activities.routes[0], 30)
  assert.ok(to.ghost.hasReplay)
  assert.deepEqual(importProgress(to, exportProgress(from)), { changed: true, saved: true, replays: 0 })
  assert.equal(to.save.records.reta, 18.273)
  assert.equal(to.save.records.farol, 30)
  assert.equal(JSON.parse(exportProgress(to)).replays.reta, undefined)
  assert.equal(to.ghost.hasReplay, true)
  to.ghost.start(to.activities.routes[0], 18.273)
  assert.equal(to.ghost.hasReplay, false)
  const empty = profile()
  assert.deepEqual(importProgress(empty, exportProgress(from)), { changed: true, saved: true, replays: 0 })
  assert.equal(empty.save.records.farol, 435)
})

test('recusa o arquivo inteiro antes de tocar na sessão ou no armazenamento', () => {
  const to = profile(), sourceFile = exportProgress(source())
  const file = JSON.parse(sourceFile)
  const previous = structuredClone(to.save)
  const bad = [
    '', 'null', '{}', '[]', '{', sourceFile.slice(1), ' '.repeat(maxProgressBytes) + sourceFile,
    sourceFile.replace('"version": 1', '"version": 2, "version": 1'),
    sourceFile.replace('"reta": 20', '"reta": 1e999'),
    ...[
      { version: 2 }, { format: 'outro.app' }, { settings: { volume: 0 } }, { replays: null },
      { cells: [1] }, { cells: ['porto-14'] }, { cells: ['rede-0', 'rede-0'] }, { arenas: ['reta'] },
      { arenas: ['docas', 'docas'] }, { records: [] }, { records: { grafica: 12 } },
      { records: { ['__proto__']: 1 } }, { records: { constructor: 10 } },
      { records: { reta: 2 }, replays: {} }, { records: { reta: 20 }, replays: { usina: file.replays.reta } },
      { records: { ...file.records, farol: 22 } }, { records: { ...file.records, farol: undefined } },
      { replays: { ...file.replays, farol: file.replays.reta } },
      { replays: { ...file.replays, farol: file.replays.farol.slice(0, -4) + '!!!!' } },
      { replays: { ...file.replays, farol: 24 } }, { replays: { ...file.replays, farol: 'A'.repeat(85000) } },
      ...[-1, 0, 1e-100, 86400, '12', null, false].map(mercado => ({ records: { ...file.records, mercado } })),
    ].map(patch => JSON.stringify({ ...file, ...patch })),
  ]
  for (const raw of bad) {
    assert.throws(() => importProgress(to, raw), Error)
    assert.deepEqual(to.save, previous)
    assert.equal(to.storage.writes, 0)
    assert.equal(to.storage.data.size, 0)
    assert.ok(!to.activities.cells.some(c => c.collected))
    assert.ok(!to.ghost.has(to.activities.routes[0], 20))
  }
})

test('todas as células, arenas e gravações de 180 segundos cabem no limite do arquivo', () => {
  const from = source(180)
  from.save.cells = from.activities.cells.map(c => c.id)
  from.save.arenas.push('docas', 'usina')
  from.save.records.docas = 30
  from.save.records.usina = 90
  const raw = exportProgress(from)
  const size = new TextEncoder().encode(raw).length
  assert.ok(size > 172000 && size < maxProgressBytes)
  const to = profile()
  const padded = raw.padEnd(maxProgressBytes)
  assert.throws(() => importProgress(to, padded + ' '))
  assert.deepEqual(importProgress(to, padded), { changed: true, saved: true, replays: 3 })
  const next = profile(to.storage)
  assert.ok(next.activities.cells.every(c => c.collected))
  assert.deepEqual(next.save.arenas, from.save.arenas)
  assert.deepEqual(next.save.records, from.save.records)
  assert.deepEqual(JSON.parse(exportProgress(next)), JSON.parse(raw))
})

test('perfis abertos em abas diferentes não perdem melhorias nem preferências de outra aba', () => {
  const stale = profile()
  const fresh = profile(stale.storage)
  fresh.save.settings.volume = 0
  fresh.save.settings.pattern = 'faixa'
  fresh.save.cells.push('porto-6')
  fresh.save.records.reta = 12
  const course = fresh.activities.routes[0]
  const original = track(course, 12)
  fresh.storage.setItem('linhaviva.ghost.v1.reta', original)
  fresh.storage.setItem('outro.aplicativo', 'ignorar')
  assert.ok(writeSave(fresh.save))
  stale.save.settings.weather = 'storm' // in-memory edit unrelated to the import
  const local = structuredClone(stale.save)
  const snapshot = JSON.parse(exportProgress(stale))
  assert.deepEqual(stale.save, local)
  assert.deepEqual(snapshot.cells, ['porto-6'])
  assert.equal(snapshot.replays.reta, original)
  assert.deepEqual(importProgress(stale, exportProgress(source())), { changed: true, saved: true, replays: 2 })
  assert.deepEqual(stale.save.settings, local.settings)
  assert.deepEqual(readSave(stale.storage).settings, fresh.save.settings)
  assert.equal(stale.save.records.reta, 12)
  assert.deepEqual(stale.save.cells, ['porto-6', 'rede-4', 'porto-13'])
  assert.equal(stale.storage.getItem('linhaviva.ghost.v1.reta'), original)
  assert.equal(stale.storage.getItem('outro.aplicativo'), 'ignorar')
  assert.ok(writeSave(stale.save))
  assert.equal(readSave(stale.storage).settings.weather, 'storm')
  assert.equal(readSave(stale.storage).settings.volume, 0)
})

test('sem acesso, sem cota ou com uma gravação pendente, a sessão é exportável e admite nova tentativa', () => {
  const raw = exportProgress(source(17))
  for (const block of ['read', 'save', 'one replay']) {
    const to = source(23)
    const { storage } = to
    const before = new Map(storage.data)
    if (block === 'read') storage.deny = 'linhaviva'
    if (block === 'save') storage.full = '.save.'
    if (block === 'one replay') storage.full = '.ghost.v1.reta'
    assert.deepEqual(importProgress(to, raw), { changed: true, saved: false, replays: 3 }, block)
    assert.equal(hasPendingSave(to.save), block !== 'one replay')
    assert.ok(to.ghost.hasPending(to.save))
    assert.equal(to.save.records.reta, 17)
    assert.ok(to.activities.routes.every(r => to.ghost.has(r, 17)))
    assert.deepEqual(JSON.parse(exportProgress(to)), JSON.parse(raw))
    if (block === 'one replay') {
      assert.equal(readSave(storage).records.reta, 17)
      assert.equal(storage.getItem('linhaviva.ghost.v1.reta'), before.get('linhaviva.ghost.v1.reta'))
      assert.notEqual(storage.getItem('linhaviva.ghost.v1.farol'), before.get('linhaviva.ghost.v1.farol'))
    } else assert.deepEqual(storage.data, before)
    storage.full = storage.deny = ''
    assert.deepEqual(importProgress(to, raw), { changed: false, saved: true, replays: 0 })
    assert.ok(!hasPendingSave(to.save))
    assert.ok(!to.ghost.hasPending(to.save))
    const loaded = profile(storage)
    assert.deepEqual(JSON.parse(exportProgress(loaded)), JSON.parse(raw))
  }
})

test('o exportador ignora conteúdo local desconhecido, gravações corrompidas e tempos impossíveis', () => {
  const from = source()
  from.save.cells.push('inexistente')
  from.save.arenas.push('arena')
  from.save.records.farol = .01
  from.save.records.extra = 12
  from.storage.setItem('linhaviva.ghost.v1.reta', 'incompleto')
  from.storage.setItem('linhaviva.ghost.v1.velocidade', 'ignorar')
  const file = JSON.parse(exportProgress(from))
  assert.deepEqual(file.cells, ['rede-4', 'porto-13'])
  assert.deepEqual(file.arenas, ['mercado'])
  assert.deepEqual(file.records, { reta: 20, circuito: 20, mercado: 47 })
  assert.deepEqual(Object.keys(file.replays), ['circuito'])
  assert.deepEqual(importProgress(profile(), JSON.stringify(file)), { changed: true, saved: true, replays: 1 })
})

test('uma volta da Reta feita no primeiro perfil reproduz todas as parciais após a transferência', () => {
  function race({ activities, ghost, save }: ReturnType<typeof profile>, replay: boolean) {
    const player = new MotionController(world)
    const route = activities.routes.find(r => r.id === 'reta')!
    player.teleport(activities.start(route).pos)
    ghost.start(route, save.records.reta)
    assert.equal(ghost.hasReplay, replay)
    const forward = { ...idle, move: v(0, 0, -1), sprint: true }
    let passed = 0
    for (let i = 0; i < 2500 && activities.running; i++) {
      player.step(forward, 1 / 120)
      activities.step(1 / 120, player.pos)
      ghost.step(activities, player)
      if (activities.events.length) {
        passed++
        assert.equal(ghost.delta, replay ? 0 : null)
      }
    }
    assert.equal(passed, route.gates.length)
    assert.ok(save.records.reta > 0 && save.records.reta < 13)
  }
  const from = profile(), to = profile()
  race(from, false)
  const raw = exportProgress(from)
  assert.deepEqual(importProgress(to, raw), { changed: true, saved: true, replays: 1 })
  const reopened = profile(to.storage)
  race(reopened, true)
  assert.equal(exportProgress(reopened), raw)

  // A first race can fill the profile key even when the replay key is writable.
  const waiting = profile()
  waiting.storage.full = '.save.'
  race(waiting, false)
  assert.ok(hasPendingSave(waiting.save))
  assert.ok(waiting.ghost.hasPending(waiting.save))
  assert.equal(waiting.storage.data.size, 0)
  assert.equal(exportProgress(waiting), raw)
  waiting.storage.full = ''
  syncProgress(waiting.save)
  waiting.ghost.retryPending(waiting.save)
  assert.ok(!hasPendingSave(waiting.save) && !waiting.ghost.hasPending(waiting.save))
  assert.equal(exportProgress(profile(waiting.storage)), raw)
})

test('reimportar restaura uma chave apagada mesmo se a volta ainda estiver em memória', () => {
  const original = source(), raw = exportProgress(original)
  const { activities, ghost, storage } = original
  assert.ok(ghost.has(activities.routes[0], 20))
  storage.data.delete('linhaviva.ghost.v1.reta')
  assert.ok(importProgress(original, raw).saved)
  assert.equal(exportProgress(profile(storage)), raw)
})

test('uma importação bem-sucedida não descarta uma preferência pendente nem desfaz a de outra aba', () => {
  const from = source(), to = profile(), other = profile(to.storage)
  other.save.settings.volume = 0
  assert.ok(writeSave(other.save))
  to.storage.full = '.save.'
  to.save.settings.weather = 'storm'
  assert.equal(writeSave(to.save), false)
  to.storage.full = ''
  assert.ok(importProgress(to, exportProgress(from)).saved)
  assert.ok(hasPendingSave(to.save))
  assert.equal(readSave(to.storage).settings.weather, 'sunset')
  assert.ok(!to.ghost.hasPending(to.save))
  syncProgress(to.save)
  assert.ok(!hasPendingSave(to.save))
  assert.equal(readSave(to.storage).settings.weather, 'storm')
  assert.equal(readSave(to.storage).settings.volume, 0)
})

test('reenvia só fitas pendentes do tempo atual e mantém um empate que outra aba já gravou', () => {
  const to = profile(), raw = exportProgress(source()), { storage, save, ghost, activities } = to
  const [reta, circuito] = activities.routes
  assert.ok(!ghost.has(reta, 20))
  assert.ok(!ghost.hasPending({ records: { reta: 20 } }))
  ghost.retryPending({ records: { reta: 20 } })
  assert.equal(storage.writes, 0)
  storage.full = '.ghost.'
  assert.equal(importProgress(to, raw).saved, false)
  assert.equal(hasPendingSave(save), false)
  assert.ok(ghost.hasPending(save))
  assert.ok(!ghost.hasPending({ records: { reta: 20 + 1e-9 } }))
  storage.full = ''
  const other = readSave(storage)
  other.records.reta = 16
  assert.ok(writeSave(other))
  const fast = track(reta, 16), tie = track(circuito, 20, -1)
  storage.setItem('linhaviva.ghost.v1.reta', fast)
  storage.setItem('linhaviva.ghost.v1.circuito', tie)
  syncProgress(save)
  const before = storage.writes
  ghost.retryPending(save)
  assert.ok(!ghost.hasPending(save))
  assert.equal(storage.writes, before + 1)
  assert.equal(storage.getItem('linhaviva.ghost.v1.reta'), fast)
  assert.equal(storage.getItem('linhaviva.ghost.v1.circuito'), tie)
  assert.equal(storage.getItem('linhaviva.ghost.v1.farol'), JSON.parse(raw).replays.farol)
  ghost.retryPending(save)
  assert.equal(storage.writes, before + 1)
})

test('em perfil vazio, reenvio não deixa uma gravação órfã se o tempo ainda não coube no disco', () => {
  const to = profile(), raw = exportProgress(source())
  const { storage, save, ghost } = to
  storage.full = '.save.'
  assert.ok(!importProgress(to, raw).saved)
  assert.ok(hasPendingSave(save) && ghost.hasPending(save))
  syncProgress(save)
  ghost.retryPending(save)
  assert.equal(storage.data.size, 0)
  assert.ok(hasPendingSave(save) && ghost.hasPending(save))
  storage.full = ''
  syncProgress(save)
  ghost.retryPending(save)
  assert.ok(!hasPendingSave(save) && !ghost.hasPending(save))
  assert.equal(exportProgress(profile(storage)), raw)
})
