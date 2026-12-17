import assert from 'node:assert/strict'
import test from 'node:test'
import { Activities } from '../src/activities.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { hasPendingSave, readSave, syncProgress, watchProgress, writeSave } from '../src/save.ts'

const key = 'linhaviva.save.v1'
const city = createCityLayout(), world = new CollisionWorld(city)

function storage() {
  const values = new Map<string, string>()
  return {
    values,
    getItem(k: string) { return values.get(k) ?? null },
    setItem(k: string, value: string) { values.set(k, value) },
  }
}

test('a consulta de pendências não grava nem lê o disco e distingue acesso só de leitura', () => {
  const disk = storage()
  let reads = 0
  const readOnly: Partial<Storage> & Pick<Storage, 'getItem'> = {
    getItem(k) { reads++; return disk.getItem(k) },
  }
  const save = readSave(readOnly)
  assert.equal(hasPendingSave(save), false)
  save.cells.push('porto-3')
  assert.equal(writeSave(save), false)
  const count = reads
  assert.equal(hasPendingSave(save), true)
  assert.equal(hasPendingSave(save), true)
  assert.equal(reads, count)
  const other = readSave(disk)
  other.settings.volume = 0
  other.cells.push('rede-1')
  assert.ok(writeSave(other))
  assert.equal(hasPendingSave(other), false)
  readOnly.setItem = disk.setItem
  syncProgress(save)
  assert.equal(hasPendingSave(save), false)
  assert.deepEqual(readSave(disk).cells.sort(), ['porto-3', 'rede-1'])
  assert.equal(readSave(disk).settings.volume, 0)
})

test('Farol na aba A, silenciar na B e nova coleta na A preservam conquistas e áudio', () => {
  const disk = storage()
  const a = readSave(disk), b = readSave(disk)
  a.cells.push('porto-3')
  assert.ok(writeSave(a, disk))
  b.settings.volume = 0
  assert.ok(writeSave(b, disk))
  assert.deepEqual(readSave(disk).cells, ['porto-3'])
  assert.deepEqual(b.cells, ['porto-3'])
  a.cells.push('rede-1')
  assert.ok(writeSave(a, disk))
  const fresh = readSave(disk)
  assert.equal(fresh.settings.volume, 0)
  assert.deepEqual(fresh.cells.sort(), ['porto-3', 'rede-1'])
})

test('mudanças locais por campo não restauram preferências antigas da outra aba', () => {
  const disk = storage(), a = readSave(disk), b = readSave(disk)
  b.settings.volume = 0
  b.settings.weather = 'storm'
  writeSave(b, disk)
  a.settings.music = 0.2
  a.settings.quality = 'ultra'
  writeSave(a, disk)
  b.settings.volume = 0.5
  writeSave(b, disk)
  a.settings.weather = 'night'
  writeSave(a, disk)
  const fresh = readSave(disk)
  assert.equal(fresh.settings.volume, 0.5)
  assert.equal(fresh.settings.music, 0.2)
  assert.equal(fresh.settings.quality, 'ultra')
  assert.equal(fresh.settings.weather, 'night')
  assert.equal(a.settings.volume, 0.8)
})

test('união sem duplicatas, menor tempo de prova e de arena e novas melhorias posteriores', () => {
  const disk = storage(), a = readSave(disk), b = readSave(disk)
  a.arenas.push('mercado', 'docas')
  a.cells.push('porto-3', 'rede-0')
  a.records.mercado = 27
  a.records.reta = 12
  writeSave(a, disk)
  b.arenas.push('mercado', 'usina')
  b.cells.push('rede-0', 'porto-1')
  b.records.mercado = 31
  b.records.reta = 20
  b.records.farol = 24
  writeSave(b, disk)
  const merged = readSave(disk)
  assert.deepEqual(merged.cells.sort(), ['porto-1', 'porto-3', 'rede-0'])
  assert.deepEqual(merged.arenas.sort(), ['docas', 'mercado', 'usina'])
  assert.deepEqual(merged.records, { mercado: 27, reta: 12, farol: 24 })
  assert.deepEqual(b.records, merged.records)
  a.records.farol = 22
  a.records.mercado = 25
  writeSave(a, disk)
  assert.deepEqual(readSave(disk).records, { mercado: 25, reta: 12, farol: 22 })
})

test('coleta em abas alternadas atualiza marcadores, sem crédito repetido ou célula perdida', () => {
  const disk = storage()
  const a = new Activities(city, world, readSave(disk)), b = new Activities(city, world, readSave(disk))
  for (let i = 0; i < a.cells.length; i++) {
    const first = i % 2 ? a : b, other = i % 2 ? b : a
    const pos = a.cells[i].pos.clone()
    pos.y -= 1.1
    first.step(1/120, pos)
    assert.equal(first.events[0]?.type, 'cell')
    other.step(1/120, pos)
    assert.equal(other.events.length, 0)
    assert.ok(other.cells[i].collected)
  }
  assert.equal(readSave(disk).cells.length, a.cells.length)
  assert.ok(a.cells.every(c => c.collected) && b.cells.every(c => c.collected))
})

test('duas largadas antes da chegada comparam com o melhor tempo real, inclusive no empate', () => {
  const disk = storage()
  const tabs = Array.from({ length: 3 }, () => new Activities(city, world, readSave(disk)))
  for (const a of tabs) a.start()
  const times = [2, 3, 2]
  for (const [i, a] of tabs.entries()) {
    for (const gate of a.selected.gates) a.step(times[i], gate.pos)
    const result = a.events[0]
    assert.ok(result?.type === 'finish')
    assert.equal(result.personalBest, i === 0)
    assert.equal(a.save.records.reta, 12)
  }
  assert.equal(readSave(disk).records.reta, 12)
})

test('uma falha de leitura não autoriza gravação às cegas e uma falha de cota permite nova tentativa', () => {
  const disk = storage(), a = readSave(disk)
  a.cells.push('porto-2')
  a.settings.volume = 0
  writeSave(a, disk)
  let reads = false, writes = true
  const flaky = {
    getItem(k: string) {
      if (!reads) throw Error('SecurityError')
      return disk.getItem(k)
    },
    setItem(k: string, v: string) {
      if (!writes) throw Error('QuotaExceededError')
      disk.setItem(k, v)
    },
  }
  const b = readSave(flaky)
  b.settings.weather = 'night'
  b.cells.push('rede-4')
  assert.equal(writeSave(b, flaky), false)
  assert.ok(hasPendingSave(b))
  assert.deepEqual(readSave(disk).cells, ['porto-2'])
  reads = true
  writes = false
  assert.equal(writeSave(b, flaky), false)
  assert.ok(hasPendingSave(b))
  assert.deepEqual(b.cells.sort(), ['porto-2', 'rede-4'])
  assert.deepEqual(readSave(disk).cells, ['porto-2'])
  writes = true
  assert.ok(writeSave(b, flaky))
  assert.ok(!hasPendingSave(b))
  const latest = readSave(disk)
  assert.deepEqual(latest.cells.sort(), ['porto-2', 'rede-4'])
  assert.equal(latest.settings.volume, 0)
  assert.equal(latest.settings.weather, 'night')
})

test('um recorde pendente por cota é reenviado antes da próxima largada quando há espaço', () => {
  const disk = storage(), persist = disk.setItem
  const a = new Activities(city, world, readSave(disk))
  disk.setItem = () => { throw Error('QuotaExceededError') }
  a.start()
  for (const gate of a.selected.gates) a.step(2, gate.pos)
  assert.equal(a.save.records.reta, 12)
  assert.equal(disk.getItem(key), null)
  assert.ok(hasPendingSave(a.save))
  disk.setItem = persist
  a.start()
  assert.ok(!hasPendingSave(a.save))
  assert.equal(readSave(disk).records.reta, 12)
})

test('dados fora do catálogo não contaminam contadores, preferências ou recordes válidos', () => {
  const disk = storage()
  disk.setItem('outro.aplicativo', 'manter')
  disk.setItem(key, '{"cells":["rede-0","rede-0","porto-13","porto-14","rede-7",null,42,"__proto__"],' +
    '"arenas":["usina","usina","ponte","grafica"],"records":{"__proto__":7,"constructor":1,"mercado":0,' +
    '"circuito":-8,"reta":14,"farol":1e999,"docas":"12"},"settings":{"camera":99,"weather":"deserto"}}')
  const a = readSave(disk)
  assert.deepEqual(a.cells, ['rede-0', 'porto-13'])
  assert.deepEqual(a.arenas, ['usina'])
  assert.deepEqual(a.records, { reta: 14 })
  assert.equal(a.settings.camera, 3)
  assert.equal(a.settings.weather, 'sunset')
  a.cells.push('rede-4')
  disk.setItem(key, 'JSON interrompido')
  assert.ok(writeSave(a, disk))
  assert.deepEqual(readSave(disk).cells, ['rede-0', 'porto-13', 'rede-4'])
  assert.equal(readSave(disk).records.reta, 14)
  assert.equal(disk.getItem('outro.aplicativo'), 'manter')
})

test('eventos concorrentes reúnem progresso na aba ociosa sem ciclo de gravações', () => {
  const disk = storage(), page = Object.assign(new EventTarget(), { localStorage: disk })
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { value: page, configurable: true })
  try {
    const save = readSave(), stop = watchProgress(save)
    const activities = new Activities(city, world, save)
    save.cells.push('rede-0')
    save.records.reta = 11
    const incoming = JSON.stringify({ cells: ['porto-3'], records: { reta: 15 }, settings: { volume: 0 } })
    const dispatch = (newValue: string) => {
      page.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea: disk, newValue }))
    }
    disk.setItem(key, incoming)
    let count = 0
    const persist = disk.setItem
    disk.setItem = (k, value) => { count++; persist(k, value) }
    dispatch(incoming)
    assert.equal(count, 1)
    assert.equal(hasPendingSave(save), false)
    assert.deepEqual(readSave(disk).cells.sort(), ['porto-3', 'rede-0'])
    assert.equal(readSave(disk).records.reta, 11)
    assert.equal(readSave(disk).settings.volume, 0)
    assert.equal(save.settings.volume, 0.8)
    assert.equal(activities.cells.filter(c => c.collected).length, 2)
    dispatch(disk.getItem(key)!)
    dispatch(incoming)
    assert.equal(count, 1)
    disk.setItem = () => { throw Error('QuotaExceededError') }
    const partial = JSON.stringify({ cells: ['porto-3'] })
    persist(key, partial)
    dispatch(partial)
    assert.equal(hasPendingSave(save), true)
    const repaired = JSON.stringify({ cells: ['porto-3', 'rede-0'], records: { reta: 11 } })
    persist(key, repaired)
    dispatch(repaired)
    assert.equal(hasPendingSave(save), false)
    stop()
    dispatch(JSON.stringify({ cells: ['rede-1'] }))
    assert.equal(activities.cells.filter(c => c.collected).length, 2)
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})
