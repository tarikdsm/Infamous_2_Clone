import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { visible } from '../src/combat/arena.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { trafficState } from '../src/traffic/drivers.ts'
import { box, floor, idle, layout, north, v } from './motion.fixtures.ts'

const city = createCityLayout(), dt = 1 / 120
const market = city.landmarks.find(p => p.id === 'mercado')!
const water = v(201, city.waterY + .1, 95)
const formal = new Set(['begin', 'wave', 'clear'])

function game(map = city) {
  const world = new CollisionWorld(map), body = new MotionController(world)
  const battle = new Combat(world, map)
  battle.selectArena(null)
  const command: BattleInput = {
    origin: v(), direction: north, aim: false, shoot: false, pulse: false, lock: false,
    melee: false, drain: false, assist: true, pad: false,
  }
  function tick(input: Partial<BattleInput> = {}) {
    command.origin.copy(body.pos).y += 1.12
    battle.step(dt, body, { ...command, ...input })
    if (battle.sparring) {
      assert.equal(battle.active, undefined)
      assert.equal(battle.sparring.time, 0)
      assert.equal(battle.sparring.away, 0)
      assert.ok(!battle.events.some(e => formal.has(e.type)))
    }
    return battle.events
  }
  return { body, battle, world, tick }
}

test('exploração | passar, mirar, atacar e voltar pelo centro das três arenas não inicia um desafio', () => {
  const { body, battle, tick } = game()
  for (const arena of battle.arenas) {
    body.teleport(arena.mark.pos)
    battle.reset(body)
    for (let i = 0; i < 720; i++) {
      const events = tick({ shoot: i < 60, melee: i === 80, pulse: i === 150, lock: i === 0 })
      assert.ok(!events.some(e => formal.has(e.type) || e.type === 'hit' || e.type === 'damage'))
      assert.equal(battle.locked, null)
      assert.equal(battle.target, null)
    }
    assert.equal(battle.encounters.length, 0)
    assert.equal(battle.encounter, undefined)
    assert.equal(battle.health, 100)
    assert.equal(arena.time, 0)
  }
})

test('treino | há lugar livre para dois adversários nos destinos, fios e na baía em quatro ângulos', t => {
  const { body, battle, world } = game()
  const points = [
    ...city.landmarks.map(p => ({ pos: p.pos, land: true, id: p.id })),
    ...city.wires.map(w => ({ pos: w.a.clone().lerp(w.b, .5).add(v(0, -w.sag, 0)), land: false, id: 'fio ' + w.id })),
    { pos: water, land: false, id: 'baía' },
  ]
  for (const { pos, land, id } of points) for (const yaw of [0, .52, 1.5, 3.9]) {
    body.teleport(pos)
    assert.ok(battle.startSparring(body, yaw))
    assert.equal(battle.arenas.length, 3)
    assert.equal(battle.encounters.length, 1)
    assert.equal(battle.encounter, battle.sparring)
    const units = battle.sparring!.units
    assert.deepEqual(units.map(u => u.kind), [land ? 'hunter' : 'wasp', 'wasp'], id)
    for (const u of units) {
      assert.ok(world.canStand(u.pos, u.spec.radius, u.spec.height), id)
      assert.ok(visible(world, battle.chest, u.center()), id)
      assert.ok(u.pos.distanceTo(body.pos) >= 2.5, id)
      assert.ok(u.cooldown > 1, id)
    }
    assert.ok(units[0].pos.distanceTo(units[1].pos) >= 3)
    battle.stopSparring()
  }
  t.diagnostic(points.length * 4 + ' colocações, incluindo ' + city.wires.length + ' fios')
})

test('treino | os adversários retornam individualmente após uma pausa, sem cronômetro nem prêmio de arena', () => {
  const { body, battle, tick } = game()
  body.teleport(market.pos)
  battle.startSparring(body, 0)
  const group = battle.sparring!
  const kills = []
  let lastKill = -1, firstReturn = -1, empty = false
  for (let i = 0; i < 1100; i++) {
    const target = group.units.find(u => u.hp > 0)
    const attack = target && kills.length < 2
    const events = tick(attack ? {
      shoot: true, lock: !battle.locked,
      direction: target.center().clone().sub(battle.chest).normalize(),
    } : {})
    for (const e of events) if (e.type === 'kill') {
      kills.push(e.unit!.kind)
      lastKill = i
    }
    if (!group.units.length) empty = true
    if (empty && firstReturn === -1 && group.units.length) firstReturn = i
    assert.equal(battle.sparring, group)
    if (firstReturn !== -1 && group.units.length === 2) break
  }
  assert.deepEqual(kills, ['hunter', 'wasp'])
  assert.ok((firstReturn - lastKill) * dt >= 4)
  assert.deepEqual(group.units.map(u => u.kind).sort(), ['warden', 'wasp'])
  assert.ok(!battle.arenas.some(a => a.active || a.completed))
})

test('treino | dissipar durante um disparo limpa a ameaça e conserva posição, carga e vida', () => {
  const { body, battle, tick } = game()
  body.teleport(market.pos)
  battle.startSparring(body, 0)
  tick({ lock: true })
  for (let i = 0; i < 420 && !battle.projectiles.length; i++) tick()
  assert.ok(battle.projectiles.length && battle.locked)
  tick({ shoot: true })
  const hp = battle.health, charge = battle.energy, feet = body.pos.clone()
  assert.ok(charge < 100 && hp < 100)
  battle.stopSparring()
  assert.equal(battle.encounter, undefined)
  assert.equal(battle.projectiles.length, 0)
  assert.equal(battle.target, null)
  assert.equal(battle.locked, null)
  assert.equal(battle.health, hp)
  assert.equal(battle.energy, charge)
  assert.deepEqual(body.pos, feet)
  for (let i = 0; i < 600; i++) {
    assert.ok(!tick().some(e => e.type === 'damage'))
    assert.equal(battle.encounters.length, 0)
  }
})

test('treino | carro atravessando o caminho libera a trava e o substituto aparece fora do tráfego', () => {
  const { body, battle, tick, world } = game()
  const traffic = trafficState(city, world)
  world.dynamic = traffic.colliders
  const car = traffic.cars[0]
  body.teleport(v(car.x + 3.4, 0, car.z + 6.5))
  traffic.step(0, body, 0)
  battle.startSparring(body, 0)
  const group = battle.sparring!, first = group.units[0]
  let blocked = false
  for (let i = 0; i < 240; i++) {
    traffic.step(dt, body, 0)
    body.step(idle, dt)
    if (group.units.includes(first) && !world.canStand(first.pos, first.spec.radius, first.spec.height)) blocked = true
    tick({ lock: i === 0 })
    if (!i) assert.equal(battle.locked, first)
    if (blocked) assert.equal(battle.locked, null)
    for (const u of group.units) assert.ok(world.canStand(u.pos, u.spec.radius, u.spec.height))
  }
  assert.ok(blocked && !group.units.includes(first))
  assert.ok(group.units.some(u => u.kind === 'hunter'))
})

test('treino | carga infinita mantém cadência, recarga da onda e custo normal ao desligar', () => {
  const { body, battle, tick } = game()
  body.teleport(v(-12, 10, 52))
  assert.equal(battle.unlimitedCharge, false)
  assert.equal(battle.invulnerableTraining, false)
  battle.energy = 0
  battle.unlimitedCharge = true
  assert.ok(battle.requestLaunch(body))
  battle.launched()
  assert.equal(battle.energy, 100)
  let pulses = 0, bolts = 0
  for (let i = 0; i < 360; i++) {
    for (const e of tick({ shoot: true, pulse: true })) {
      if (e.type === 'pulse') pulses++
      if (e.type === 'bolt') bolts++
      assert.notEqual(e.type, 'empty')
    }
    assert.equal(battle.energy, 100)
  }
  assert.equal(pulses, 2)
  assert.ok(bolts >= 8 && bolts <= 11)
  battle.injure(10, body, v(-13, 10, 52))
  assert.equal(battle.health, 90)
  battle.unlimitedCharge = false
  for (let i = 0; i < 40 && battle.energy === 100; i++) tick({ shoot: true })
  assert.equal(battle.energy, 91)
})

test('treino | invulnerabilidade registra direção, impacto e intervalo de proteção sem derrota', () => {
  const { body, battle, tick } = game()
  body.teleport(market.pos)
  battle.startSparring(body, 0)
  battle.health = 3
  battle.invulnerableTraining = true
  const source = body.pos.clone().add(v(1, 0, 0))
  battle.injure(150, body, source)
  assert.deepEqual(battle.events.map(e => e.type), ['damage'])
  assert.deepEqual(battle.events[0].pos, source)
  assert.equal(battle.events[0].value, 150)
  assert.equal(battle.action, 'hit')
  assert.ok(body.vel.x < 0 && battle.flash > 0 && battle.invulnerable > 0)
  battle.injure(20, body, source)
  assert.equal(battle.events.length, 1)
  tick({ shoot: true })
  assert.equal(battle.energy, 91)
  let hits = 0
  for (let i = 0; i < 1200; i++) {
    for (const e of tick()) if (e.type === 'damage') hits++
    assert.equal(battle.health, 100)
  }
  assert.ok(hits > 2)
  assert.ok(battle.sparring)
})

test('treino | provas e arenas suspendem as opções e a volta à exploração as restaura', () => {
  const { body, battle, tick } = game()
  body.teleport(market.pos)
  battle.unlimitedCharge = battle.invulnerableTraining = true
  battle.disabled = true
  battle.energy = 22
  battle.health = 38
  assert.equal(battle.energy, 22)
  assert.equal(battle.health, 38)
  battle.disabled = false
  assert.equal(battle.energy, 100)
  assert.equal(battle.health, 100)
  battle.reset(body)
  battle.selectArena(market.id)
  battle.energy = 42
  assert.equal(battle.energy, 42)
  tick({ pulse: true })
  assert.ok(Math.abs(battle.energy - (7 + dt * 12)) < 1e-9)
  for (let i = 0; i < 600 && battle.health === 100; i++) tick()
  assert.ok(battle.health < 100)
  battle.selectArena(null)
  assert.equal(battle.energy, 100)
  assert.equal(battle.health, 100)
  battle.startSparring(body, .52)
  for (let i = 0; i < 480; i++) {
    tick({ shoot: true })
    assert.equal(battle.energy, 100)
    assert.equal(battle.health, 100)
  }
})

test('treino | Ascensão, absorção e troca de alvo continuam disponíveis junto ao quadro da Gráfica', () => {
  const { body, battle, tick } = game()
  body.teleport(v(-12, 10, 52))
  battle.startSparring(body, 0)
  tick({ lock: true, shoot: true })
  assert.ok(battle.locked)
  const initial = battle.locked
  const other = battle.sparring!.units.find(u => u!==initial)!
  // Facing north, compare screen bearings instead of relying on the
  // positions assigned to the two machines by the placement search.
  const angle=(p:typeof body.pos)=>Math.atan2(p.x-body.pos.x,body.pos.z-p.z)
  const side=angle(other.pos)<angle(initial.pos) ? -1 : 1
  tick({ switchTarget: side })
  assert.equal(battle.locked,other)
  tick({ switchTarget: side===1 ? -1 : 1 })
  assert.equal(battle.locked,initial)
  for (let i = 0; i < 30; i++) tick({ drain: true })
  assert.equal(battle.action, 'drain')
  assert.ok(battle.requestLaunch(body))
  const charge = battle.energy
  body.step({ ...idle, launchPressed: true }, dt)
  assert.ok(body.events.includes('launch'))
  battle.launched()
  assert.equal(battle.energy, charge - 25)
  assert.ok(battle.sparring)
})

test('treino | trocar de bairro e altitude não arrasta as máquinas, nem mantém um alvo descartado', () => {
  const { body, battle, tick } = game()
  body.teleport(market.pos)
  battle.startSparring(body, 0)
  tick({ lock: true, shoot: true })
  const hunter = battle.locked!
  assert.equal(hunter.kind, 'hunter')
  const old = hunter.pos.clone()
  body.teleport(water)
  for (let i = 0; i < 160; i++) tick()
  assert.equal(battle.locked, null)
  assert.deepEqual(hunter.pos, old)
  const group = battle.sparring!
  assert.deepEqual(group.units.map(u => u.kind), ['wasp', 'wasp'])
  const substitute = group.units.find(u => u.index === hunter.index)!
  assert.ok(Math.abs(substitute.hp / substitute.maxHp - hunter.hp / hunter.maxHp) <= 1 / substitute.maxHp)
  body.teleport(city.landmarks.find(l => l.id === 'mirante')!.pos)
  for (let i = 0; i < 200; i++) tick()
  assert.ok(group.units.some(u => u.kind === 'hunter'))
  assert.ok(group.units.every(u => u.pos.y >= 62 && u.pos.distanceTo(body.pos) < 14))
})

test('treino | avançar pelos cabos não limita a travessia nem teleporta adversários vivos', () => {
  const { body, battle, tick, world } = game()
  const run = { ...idle, move: north, sprint: true }
  for (let i = 0; i < 175; i++) body.step(run, dt)
  assert.equal(body.mode, 'wire')
  const start = body.pos.clone()
  battle.startSparring(body, 0)
  const group = battle.sparring!
  const positions = new Map(group.units.map(u => [u, u.pos.clone()]))
  for (let i = 0; i < 800; i++) {
    body.step(run, dt)
    tick()
    for (const u of group.units) {
      const previous = positions.get(u)
      if (previous) assert.ok(previous.distanceTo(u.pos) < .2)
      assert.ok(world.canStand(u.pos, u.spec.radius, u.spec.height))
      positions.set(u, u.pos.clone())
    }
  }
  assert.ok(start.distanceTo(body.pos) > 100)
  assert.ok(positions.size > 2)
  assert.equal(battle.sparring, group)
  for (let i = 0; i < 180; i++) {
    body.step(idle, dt)
    tick()
  }
  assert.ok(group.units.some(u => u.kind === 'wasp' && u.pos.distanceTo(body.pos) < 25))
})

test('treino | parede bloqueia a perseguição e os disparos até a chegada de novas máquinas', () => {
  const map = layout([floor, box(1, v(-12, 0, -1.2), v(12, 14, -1))])
  const { body, battle, tick } = game(map)
  battle.startSparring(body, 0)
  const first = [...battle.sparring!.units]
  assert.equal(first.length, 2)
  assert.ok(first.every(u => u.pos.z > -1))
  body.teleport(v(0, 0, -5))
  for (let i = 0; i < 320; i++) {
    tick()
    assert.ok(first.every(u => u.pos.z >= -1 + u.spec.radius - 1e-6))
    assert.equal(battle.health, 100)
  }
  assert.equal(battle.sparring!.units.length, 2)
  assert.ok(battle.sparring!.units.every(u => !first.includes(u) && u.pos.z < -1.2 && u.cooldown > 0))
})

test('treino | a onda elétrica não empurra o Rastreador para fora de uma cobertura', () => {
  const map = layout([floor, box(1, v(-4, 0, -4), v(4, 10, 4))], v(0, 10, 0))
  const { battle, body, tick, world } = game(map)
  battle.startSparring(body, 0)
  const hunter = battle.sparring!.units.find(u => u.kind === 'hunter')!
  assert.ok(tick({ pulse: true }).some(e => e.type === 'hit' && e.unit === hunter))
  for (let i = 0; i < 160; i++) {
    tick()
    assert.equal(hunter.pos.y, 10)
    assert.equal(world.groundAt(hunter.pos.x, hunter.pos.z, 10)?.y, 10)
    assert.ok(Math.max(Math.abs(hunter.pos.x), Math.abs(hunter.pos.z)) + hunter.spec.radius <= 4)
  }
})

test('treino | começar uma prova, viajar ou se recuperar após derrota não deixa adversários ocultos', () => {
  for (const reason of ['race', 'travel', 'defeat']) {
    const { battle, body, tick } = game()
    body.teleport(market.pos)
    battle.startSparring(body, 0)
    tick({ lock: true })
    if (reason === 'race') {
      battle.disabled = true
      tick()
      assert.ok(!battle.startSparring(body, 0))
      battle.disabled = false
    } else {
      if (reason === 'defeat') {
        let defeat = false
        for (let i = 0; i < 120 * 45 && !defeat; i++) defeat = tick().some(e => e.type === 'defeat')
        assert.ok(defeat)
        assert.ok(!battle.startSparring(body, 0))
      }
      battle.reset(body)
    }
    tick()
    assert.equal(battle.sparring, null)
    assert.equal(battle.locked, null)
    assert.equal(battle.encounters.length, 0)
    assert.equal(battle.projectiles.length, 0)
  }
})

test('arena opcional | sair, cancelar ou vencer encerra o desafio mesmo voltando ao centro', () => {
  for (const reason of ['leave', 'stop', 'win']) {
    const { body, battle, tick } = game()
    body.teleport(market.pos)
    battle.selectArena('mercado')
    assert.equal(battle.encounters.length, 1)
    assert.ok(tick().some(e => e.type === 'begin'))
    const arena = battle.active!
    if (reason === 'leave') {
      body.teleport(city.spawn)
      for (let i = 0; i < 620; i++) tick()
    } else if (reason === 'stop') battle.selectArena(null)
    else {
      let clears = 0
      for (let i = 0; i < 120 * 30 && !arena.completed; i++) {
        const target = arena.units.find(u => u.hp > 0)
        for (const e of tick(target ? {
          direction: target.center().clone().sub(battle.chest).normalize(),
          lock: !battle.locked, shoot: true,
        } : {})) if (e.type === 'clear') clears++
      }
      assert.equal(clears, 1)
      assert.ok(arena.completed && arena.time > 0)
    }
    body.teleport(market.pos)
    for (let i = 0; i < 180; i++) {
      assert.ok(!tick({ lock: true, shoot: true }).some(e => formal.has(e.type)))
    }
    assert.equal(battle.encounter, undefined)
    assert.equal(battle.encounters.length, 0)
    assert.equal(battle.locked, null)
    battle.selectArena('mercado')
    assert.ok(tick().some(e => e.type === 'begin'))
  }
})

test('treino | escolha de parceiro em uma praça livre e substituição segura no mar',()=>{
  const {body,battle,tick,world}=game()
  for(const [group,expected] of [
    ['mixed',['hunter','wasp']],['melee',['hunter']],['heavy',['warden']],
    ['flight',['wasp','wasp']],['trio',['hunter','wasp','warden']],
  ] as const){
    body.teleport(market.pos)
    battle.practiceGroup=group
    assert.ok(battle.startSparring(body,0))
    tick()
    const squad=battle.sparring!
    assert.deepEqual(squad.units.map(u=>u.kind),expected)
    for(const u of squad.units)assert.ok(world.canStand(u.pos,u.spec.radius,u.spec.height))
    battle.stopSparring()
    body.teleport(water)
    battle.startSparring(body,0)
    tick()
    const air=battle.sparring!.units
    assert.equal(air.length,expected.length)
    assert.ok(air.every(u=>u.kind==='wasp'))
    battle.stopSparring()
  }
})

test('treino | alvos se movem, aceitam dano e reaparecem sem atacar. A arena conserva seus ataques',()=>{
  const {body,battle,tick}=game()
  body.teleport(market.pos)
  battle.practiceGroup='heavy'
  battle.practiceAttacks=false
  battle.unlimitedCharge=true
  battle.startSparring(body,0)
  const target=battle.sparring!.units[0], start=target.pos.clone()
  for(let i=0;i<1250;i++){
    tick()
    assert.equal(target.mode,'idle')
    assert.equal(battle.projectiles.length,0)
  }
  assert.ok(target.pos.distanceTo(start)>1.75)
  assert.equal(battle.health,100)
  for(let i=0;i<640 && target.hp>0;i++)tick({shoot:true,lock:!battle.locked})
  assert.equal(target.hp,0)
  for(let i=0;i<800;i++)tick()
  assert.deepEqual(battle.sparring!.units.map(u=>u.kind),['warden'])
  assert.equal(battle.health,100)
  battle.selectArena(market.id)
  for(let i=0;i<600 && battle.health===100;i++)tick()
  assert.ok(battle.health<100)
  assert.ok(battle.active)
})
