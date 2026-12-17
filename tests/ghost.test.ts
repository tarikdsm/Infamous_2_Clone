import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { SkinnedMesh } from 'three'
import { Activities } from '../src/activities.ts'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { RaceGhost } from '../src/ghost/index.ts'
import { Pose, Recorder, Tape, type Store } from '../src/ghost/tape.ts'
import { createHero } from '../src/hero/index.ts'
import { Controls, worldMove } from '../src/input.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { readSave } from '../src/save.ts'
import { floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const hero = createHero()
const dt = 1 / 120
after(() => hero.dispose())

function store() {
  const values = new Map<string, string>()
  return {
    values,
    getItem(key: string) { return values.get(key) ?? null },
    setItem(key: string, value: string) { values.set(key, value) },
  }
}

function trial(id: string, storage: Store, previous?: number) {
  const save = readSave({ getItem: () => null })
  if (previous) save.records[id] = previous
  const a = new Activities(city, world, save)
  const route = a.routes.find(r => r.id === id)!
  const camera = new FollowCamera(world), controls = new Controls()
  const p = new MotionController(world), ghost = new RaceGhost(hero, storage)
  const move = v(), start = a.start(route)
  ghost.start(route, previous)
  p.teleport(start.pos)
  camera.snap(start.pos)
  const keys = ['W', 'W', 'D', 'D', 'W', 'W', 'A', 'A', 'S', 'S', 'S']
  let ticks = 0
  function step(sprint = true) {
    const i = ticks++
    if (!(i % 2)) camera.input(controls, 2 * dt, save.settings, false)
    const dir = id === 'circuito' ? keys[a.current] : id === 'farol' && i >= 444 && i < 900 ? 'WD' : 'W'
    for (const code of ['W', 'A', 'S', 'D']) controls.key('Key' + code, dir.includes(code))
    controls.key('Space', id === 'farol' && ((i >= 576 && i < 600) || (i >= 696 && i < 900)))
    worldMove(move, controls.moveX, controls.moveZ, camera.yaw)
    p.step({ ...idle, move, jumpPressed: controls.press('jump'), jumpHeld: controls.held('jump'), sprint }, dt)
    controls.endTick()
    a.step(dt, p.pos)
    ghost.step(a, p)
    if (i % 2) camera.frame(p, 2 * dt, false, null, 0)
  }
  function finish(sprint = true) {
    for (let i = 0; i < 7000 && a.running; i++) step(sprint)
    assert.equal(a.running, null)
    return save.records[id]
  }
  function recover() {
    const mark = a.recover()!
    p.teleport(mark.pos)
    camera.snap(mark.pos, mark.yaw)
    ghost.recover(a, p)
  }
  return { a, route, p, ghost, step, finish, recover, save }
}

for (const id of ['reta', 'circuito', 'farol']) {
  test(id + ' | grava o melhor tempo e reproduz posição, pose e arcos sem mexer na trajetória', () => {
    const storage = store()
    const first = trial(id, storage)
    assert.equal(first.ghost.hasReplay, false)
    const best = first.finish()
    assert.ok(first.ghost.has(first.route, best))
    assert.equal(first.ghost.delta, null)
    first.ghost.dispose()
    const raw = storage.getItem('linhaviva.ghost.v1.' + id)!
    assert.equal(storage.values.size, 1)
    assert.ok(raw.length < 10000)
    const t = trial(id, storage, best)
    const { ghost, p, a } = t
    assert.ok(ghost.hasReplay)
    const camera = v(8, 11, 75)
    let seen = 0, splits = 0
    for (let i = 0; i < 4000 && a.running; i++) {
      t.step()
      if (a.events.length) {
        near(ghost.delta!, 0)
        splits++
      }
      if (i % 3) continue
      const before = p.pos.clone()
      ghost.draw(a, p.pos, camera, true)
      assert.equal(ghost.root.visible, false)
      ghost.draw(a, camera, camera, true)
      if (ghost.root.visible) {
        seen++
        assert.ok(ghost.root.position.distanceTo(p.pos) < 0.7)
        ghost.root.updateMatrixWorld()
        const bone = ghost.root.getObjectByName('pescoço')!
        assert.ok(bone.matrixWorld.elements.every(Number.isFinite))
      }
      assert.ok(before.equals(p.pos))
    }
    assert.ok(seen > 300)
    assert.equal(splits, t.route.gates.length)
    assert.equal(t.save.records[id], best)
    assert.equal(a.elapsed, best)
    assert.equal(storage.getItem('linhaviva.ghost.v1.' + id), raw)
    ghost.dispose()
  })
}

test('continua válido sem replay, troca apenas ao bater o recorde e compara cada arco', () => {
  const storage = store(), t = trial('reta', storage, 50)
  assert.equal(t.ghost.hasReplay, false)
  const walk = t.finish(false)
  assert.ok(walk < 50)
  t.ghost.dispose()
  const raw = storage.getItem('linhaviva.ghost.v1.reta')
  const fast = trial('reta', storage, walk)
  const best = fast.finish()
  assert.ok(best < walk)
  near(fast.ghost.delta!, best - walk)
  assert.notEqual(storage.getItem('linhaviva.ghost.v1.reta'), raw)
  fast.ghost.dispose()
  const slow = trial('reta', storage, best)
  slow.finish(false)
  near(slow.ghost.delta!, walk - best)
  assert.equal(slow.save.records.reta, best)
  slow.ghost.dispose()
})

test('um empate exato preenche o replay antigo sem anunciar recorde nem regravar a volta existente', () => {
  const old = trial('reta', store())
  const best = old.finish()
  old.ghost.dispose()
  const storage = store()
  let writes = 0
  const counted = {
    getItem: storage.getItem,
    setItem(key: string, value: string) { writes++; storage.setItem(key, value) },
  }
  for (const loaded of [false, true]) {
    const t = trial('reta', counted, best)
    assert.equal(t.ghost.hasReplay, loaded)
    assert.equal(t.finish(), best)
    const event = t.a.events[0]
    assert.ok(event.type === 'finish' && !event.personalBest)
    assert.equal(writes, 1)
    assert.ok(t.ghost.has(t.route, best))
    t.ghost.dispose()
  }
})

test('duas largadas antigas não substituem o fantasma mais rápido por uma volta lenta ou empatada', () => {
  const storage = store()
  let writes = 0
  const shared = {
    getItem: storage.getItem,
    setItem(key: string, value: string) { writes++; storage.setItem(key, value) },
  }
  // Model the worst interleaving: all three tabs saw an empty record before
  // saving and only the replay slot is shared. The blob must defend itself.
  const fast = trial('reta', shared), slow = trial('reta', shared), tie = trial('reta', shared)
  const best = fast.finish()
  const raw = storage.getItem('linhaviva.ghost.v1.reta')!
  assert.ok(slow.finish(false) > best)
  assert.equal(tie.finish(), best)
  assert.equal(writes, 1)
  assert.equal(storage.getItem('linhaviva.ghost.v1.reta'), raw)
  assert.ok(Tape.read(fast.route, best, raw))
  for (const t of [fast, slow, tie]) t.ghost.dispose()
})

test('o fantasma anterior permanece até o novo tempo ser gravado e a próxima largada tenta de novo', () => {
  const disk = store(), slow = trial('reta', disk)
  const old = slow.finish(false)
  const key = 'linhaviva.ghost.v1.reta'
  const oldTape = disk.getItem(key)!
  disk.setItem('linhaviva.save.v1', JSON.stringify({ records: { reta: old } }))
  const fast = trial('reta', disk, old)
  const best = fast.finish()
  assert.equal(disk.getItem(key), oldTape)
  assert.ok(fast.ghost.has(fast.route, best))
  disk.setItem('linhaviva.save.v1', JSON.stringify({ records: { reta: best } }))
  fast.ghost.start(fast.route, best)
  assert.notEqual(disk.getItem(key), oldTape)
  assert.ok(Tape.read(fast.route, best, disk.getItem(key)!))
  fast.ghost.dispose()
  slow.ghost.dispose()
})

test('uma escrita simultânea mais lenta é reconciliada pelo evento entre abas', () => {
  const disk = store(), other = store(), key = 'linhaviva.ghost.v1.reta'
  const fast = trial('reta', disk), slow = trial('reta', other)
  const best = fast.finish()
  slow.finish(false)
  const original = disk.getItem(key)!, late = other.getItem(key)!
  disk.setItem('linhaviva.save.v1', JSON.stringify({ records: { reta: best } }))
  const page = Object.assign(new EventTarget(), { localStorage: disk })
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { value: page, configurable: true })
  try {
    const active = new RaceGhost(hero)
    assert.ok(active.has(fast.route, best))
    const write = disk.setItem
    const dispatch = (value = late) => {
      write(key, value)
      page.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea: disk, newValue: value }))
    }
    dispatch()
    assert.equal(disk.getItem(key), original)
    assert.ok(!active.hasPending(fast.save))
    disk.setItem = () => { throw Error('QuotaExceededError') }
    dispatch()
    assert.equal(disk.getItem(key), late)
    assert.ok(active.hasPending(fast.save))
    dispatch(original)
    assert.ok(!active.hasPending(fast.save))
    dispatch()
    assert.ok(active.hasPending(fast.save))
    disk.setItem = write
    active.retryPending(fast.save)
    assert.equal(disk.getItem(key), original)
    assert.ok(!active.hasPending(fast.save))
    active.dispose()
    dispatch()
    assert.equal(disk.getItem(key), late)
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor)
    else Reflect.deleteProperty(globalThis, 'window')
    fast.ghost.dispose()
    slow.ghost.dispose()
  }
})

test('a largada, a proximidade do jogador, a câmera, a opção e o cancelamento ocultam a réplica', () => {
  const storage = store(), run = trial('reta', storage)
  const best = run.finish()
  run.ghost.dispose()
  const { a, p, ghost, step } = trial('reta', storage, best)
  const eye = v(0, 12, 60)
  ghost.draw(a, p.pos, eye, true)
  assert.equal(ghost.root.visible, false)
  for (let i = 0; i < 150; i++) step(false)
  ghost.draw(a, p.pos, eye, true)
  assert.equal(ghost.root.visible, true)
  const pos = ghost.root.position.clone()
  ghost.draw(a, pos, eye, true)
  assert.equal(ghost.root.visible, false)
  ghost.draw(a, p.pos, pos.clone().add(v(0, 1, 0)), true)
  assert.equal(ghost.root.visible, false)
  ghost.draw(a, p.pos, eye, false)
  assert.equal(ghost.root.visible, false)
  ghost.draw(a, p.pos, eye, true)
  assert.ok(ghost.root.position.equals(pos))
  ghost.cancel()
  assert.equal(ghost.root.visible, false)
  assert.equal(ghost.delta, null)
  assert.equal(storage.values.size, 1)
  ghost.dispose()
})

test('recuperar na largada reinicia a gravação e o resgate no arco deixa um corte de dois segundos', () => {
  const storage = store(), t = trial('reta', storage)
  for (let i = 0; i < 50; i++) t.step()
  t.recover()
  assert.equal(t.a.elapsed, 0)
  for (let i = 0; i < 300; i++) t.step()
  assert.equal(t.a.current, 1)
  const at = t.a.elapsed
  t.recover()
  near(t.a.elapsed, at + 2)
  const best = t.finish()
  const tape = Tape.read(t.route, best, storage.getItem('linhaviva.ghost.v1.reta')!)!
  const out = new Pose()
  assert.ok(tape.sample(at - 0.1, out))
  assert.equal(tape.sample(at + 0.1, out), false)
  assert.equal(tape.sample(at + 1.9, out), false)
  assert.ok(tape.sample(at + 2.1, out))
  assert.ok(out.pos.distanceTo(t.route.gates[0].pos) < 1)
  assert.equal(tape.sample(best, out), false)
  t.ghost.dispose()
})

test('quota e modo privado | a prova termina, o replay fica na sessão e o recorde não depende dele', () => {
  const blocked = {
    getItem() { throw new Error('SecurityError') },
    setItem() { throw new Error('QuotaExceededError') },
  }
  const t = trial('reta', blocked, 15)
  assert.equal(t.ghost.hasReplay, false)
  const best = t.finish()
  assert.ok(best < 13)
  assert.ok(t.ghost.has(t.route, best))
  t.ghost.start(t.route, best)
  assert.ok(t.ghost.hasReplay)
  t.ghost.dispose()
  const loaded = trial('reta', blocked, best)
  assert.equal(loaded.ghost.hasReplay, false)
  assert.equal(loaded.finish(false), best)
  loaded.ghost.dispose()
})

test('uma prova que ultrapassa três minutos ainda registra normalmente o melhor tempo', () => {
  const storage = store(), t = trial('reta', storage)
  for (let i = 0; i < 36; i++) t.step()
  for (let i = 0; i < 180 * 120; i++) {
    t.p.step(idle, dt)
    t.a.step(dt, t.p.pos)
    t.ghost.step(t.a, t.p)
  }
  const best = t.finish()
  assert.ok(best > 180)
  assert.equal(t.a.elapsed, best)
  assert.equal(storage.values.size, 0)
  assert.equal(t.ghost.has(t.route, best), false)
  t.ghost.dispose()
})

test('validação | rejeita mudança de percurso ou tempo e dados corrompidos, truncados ou excessivos', () => {
  const storage = store(), t = trial('reta', storage)
  const time = t.finish()
  const raw = storage.getItem('linhaviva.ghost.v1.reta')!
  const { route } = t
  assert.ok(Tape.read(route, time, raw))
  for (const changed of [raw.slice(1), raw + 'A', raw.slice(0, -4) + 'AAAA',
    '!!' + raw.slice(2), 'A'.repeat(200000)]) {
    assert.equal(Tape.read(route, time, changed), null)
  }
  for (const other of [0, -1, NaN, Infinity, time + dt, time + 0.001, 181]) {
    assert.equal(Tape.read(route, other, raw), null)
  }
  assert.equal(Tape.read({ ...route, id: 'farol' }, time, raw), null)
  const gates = route.gates.map(g => ({ ...g, radius: g.radius + 1 }))
  assert.equal(Tape.read({ ...route, gates }, time, raw), null)

  // A valid checksum alone cannot make an impossible pose or split acceptable.
  const pose = 12 + route.gates.length * 2 + 12
  const changes: ((bytes: Buffer) => void)[] = [
    data => data[2]++,                            // unsupported version
    data => data.writeUInt16BE(0, 12),           // no first gate
    data => data.writeUInt16BE(1, 14),           // gates out of order
    data => data.writeUInt16BE(1, 12),           // gate crossed near spawn
    data => data.writeInt16BE(32000, pose),      // outside the recording bounds
    data => data.writeInt16BE(10000, pose),      // impossible travel in 50 ms
    data => data[pose + 7] = 20,                 // invalid motion mode
    data => data[pose + 7] = 255,                // spurious teleport
    data => data.fill(127, pose + 9, pose + 12), // impossible velocity
  ]
  for (const change of changes) {
    const bytes = Buffer.from(raw, 'base64')
    change(bytes)
    let digest = 2166136261
    for (const b of bytes.subarray(0, -4)) digest = Math.imul(digest ^ b, 16777619)
    bytes.writeUInt32BE(digest >>> 0, bytes.length - 4)
    assert.equal(Tape.read(route, time, bytes.toString('base64')), null)
  }
  storage.setItem('linhaviva.ghost.v1.reta', raw.slice(0, -8))
  const loaded = trial('reta', storage, time)
  assert.equal(loaded.ghost.hasReplay, false)
  assert.equal(loaded.finish(false), time)
  loaded.ghost.dispose()
  t.ghost.dispose()
})

test('codec | só a arrancada em contato com o fio é gravada como deslize',()=>{
  const {route:base,ghost}=trial('reta',store())
  const origin=v(0,15,0)
  const cable={id:0,a:origin,b:v(0,29,-48),sag:0}
  const p=new MotionController(new CollisionWorld(layout([floor],v(),[cable])))
  for(const id of [undefined,0]) {
    const velocity=v(0,id===undefined?0:7,id===undefined?-25:-24)
    const goal=origin.clone().addScaledVector(velocity,12*dt)
    const route={...base,start:{...base.start,pos:origin},gates:[{...base.gates[0],pos:goal}]}
    const recorder=new Recorder(route)
    p.teleport(origin,id)
    for(let tick=1;tick<=12;tick++){
      p.step({...idle,move:north,dashPressed:tick===1},dt)
      assert.equal(p.mode,'dash')
      assert.ok(recorder.step(tick*dt,p,tick===12?1:0))
    }
    const tape=Tape.read(route,12*dt,recorder.finish(12*dt))
    const pose=new Pose()
    assert.ok(tape?.sample(9*dt,pose))
    assert.equal(pose.mode,id===undefined?'dash':'wire')
    if(id===undefined)assert.ok(pose.progress>0)
    else {
      near(pose.progress,0)
      near(pose.support.dot(velocity.normalize()),1)
    }
  }
  ghost.dispose()
})

test('codec | 180 s de dados limitados, orientação pelo arco menor e chegada entre amostras', () => {
  const t = trial('reta', store())
  const origin = t.route.start.pos
  const route = { ...t.route, gates: [{ ...t.route.gates[0], pos: origin.clone().add(v(1, 0, 0)) }] }
  const { p } = t
  for (const last of [179 * 120 + 5, 180 * 120]) {
    const recorder = new Recorder(route)
    p.teleport(origin)
    for (let tick = 1; tick <= last; tick++) {
      p.facing.set(tick <= 6 ? 0.05 : -0.05, 0, -1).normalize()
      p.pos.x = origin.x + Math.min(tick, 12) / 12
      assert.ok(recorder.step(tick * dt, p, tick === last ? 1 : 0))
    }
    const raw = recorder.finish(last * dt)
    assert.ok(raw.length < 58000)
    const tape = Tape.read(route, last * dt, raw)!
    const pose = new Pose()
    assert.ok(tape.sample(9 * dt, pose))
    near(pose.pos.x, origin.x + 0.75)
    near(Math.cos(pose.yaw), 1)
    assert.ok(tape.sample((last - 0.5) * dt, pose))
    assert.equal(tape.sample(last * dt, pose), false)
    assert.equal(recorder.step(180 + dt, p, 0), false)
  }
  t.ghost.dispose()
})

test('renderização | compartilha a geometria, sem sombras ou recursos da heroína descartados', () => {
  const ghost = new RaceGhost(hero, store())
  const source = hero.root.children.filter(o => o instanceof SkinnedMesh)
  const copy = ghost.root.children.filter(o => o instanceof SkinnedMesh)
  assert.equal(copy.length, source.length)
  assert.equal(new Set(copy.map(mesh => mesh.material)).size, 1)
  let disposed = 0
  for (const [i, mesh] of copy.entries()) {
    assert.equal(mesh.geometry, source[i].geometry)
    assert.notEqual(mesh.skeleton, source[i].skeleton)
    assert.deepEqual(mesh.skeleton.bones.map(j=>j.name),source[i].skeleton.bones.map(j=>j.name))
    for(const [index,head] of (['lenco','visor','trancas','capuz'] as const).entries()) {
      hero.setHeadStyle(head)
      hero.setFaceStyle((['livre','filtro','livre','mascara'] as const)[index])
      const a=mesh.geometry.attributes.skinIndex
      for(let k=0;k<a.count;k++){
        assert.ok(a.getX(k)<mesh.skeleton.bones.length)
        assert.ok(a.getY(k)<mesh.skeleton.bones.length)
      }
    }
    assert.notEqual(mesh.material, source[i].material)
    assert.ok(!mesh.castShadow && !mesh.receiveShadow)
    assert.ok(!Array.isArray(mesh.material) && mesh.material.transparent && !mesh.material.depthWrite)
    mesh.geometry.addEventListener('dispose', () => disposed++)
  }
  ghost.dispose()
  assert.equal(disposed, 0)
  assert.equal(ghost.root.children.length, 0)
})
