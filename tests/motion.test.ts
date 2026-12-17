import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MotionEvent, MotionInput } from '../src/contracts.ts'
import { createCityLayout } from '../src/city/index.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const dt = 1 / 120
const walk = { move: north }
const run = { move: north, sprint: true }
const jumper = { jumpPressed: true, jumpHeld: true }

function simulate(map = layout()) {
  const world = new CollisionWorld(map)
  const m = new MotionController(world)
  const events: MotionEvent[] = []
  const count = (event: MotionEvent) => events.filter(e => e === event).length
  function play(seconds: number, controls: Partial<MotionInput> = {}) {
    const input = { ...idle, ...controls }
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      m.step(input, dt)
      events.push(...m.events)
      input.jumpPressed = input.slamPressed = input.dashPressed = false
      assert.ok(Number.isFinite(m.pos.lengthSq()) && Number.isFinite(m.vel.lengthSq()))
      assert.ok(world.canStand(m.pos, HERO_RADIUS, HERO_HEIGHT), `overlap at ${m.pos.toArray()} in ${m.mode}`)
      near(m.facing.length(), 1)
    }
  }
  return { m, count, play }
}

test('entrada analógica proporcional, diagonal limitada, corrida e parada', () => {
  const { m, play } = simulate()
  play(0.6, { move: v(0, 0, -0.5) })
  const half = m.vel.length()
  play(0.6, walk)
  const full = m.vel.length()
  near(half * 2, full)
  assert.ok(full > 5)
  play(0.6, { move: v(1, 0, -1) })
  near(m.vel.length(), full)
  play(0.5, run)
  assert.ok(m.vel.length() > full * 1.4)
  play(0.25)
  near(m.vel.length(), 0)
  assert.equal(m.mode, 'ground')
})

test('salta mesmo após sair da borda, sem aceitar um segundo salto no ar', () => {
  const rim = box(3, v(-4, 0, 0), v(4, 6, 8))
  const { m, play, count } = simulate(layout([floor, rim], v(0, 6, 1)))
  while (m.mode === 'ground' && m.pos.z > -2) play(dt, walk)
  assert.equal(m.mode, 'air')
  play(0.067, walk)
  play(dt, { ...walk, ...jumper })
  assert.ok(m.vel.y > 8)
  play(0.1, jumper)
  assert.equal(count('jump'), 1)
  play(1.5)
  assert.equal(count('land'), 1)
  near(m.pos.y, 0)
})

test('comando de salto pouco antes do pouso e expiração após queda longa', () => {
  const { m, count, play } = simulate(layout([floor], v(0, 0.1)))
  play(0.17, jumper)
  assert.equal(count('jump'), 1)
  assert.ok(m.vel.y > 0)
  m.teleport(v(0, 3))
  play(1, { jumpPressed: true })
  assert.equal(count('jump'), 1)
  near(m.pos.y, 0)
})

test('planar na queda, liberar, disparar ataque aéreo e emitir dano uma só vez no piso', () => {
  const { m, count, play } = simulate(layout([floor], v(0, 12)))
  play(0.7, { ...walk, jumpHeld: true })
  assert.equal(m.mode, 'glide')
  assert.equal(count('glide'), 1)
  assert.ok(m.vel.y > -4)
  play(0.1)
  assert.equal(m.mode, 'air')
  play(dt, { slamPressed: true })
  assert.equal(m.mode, 'slam')
  assert.equal(count('slam'), 0)
  play(0.9)
  assert.equal(count('slam'), 1)
  assert.equal(m.mode, 'ground')
  near(m.pos.y, 0)
})

test('esquiva no sentido da câmera, limite no ar e bloqueio por obstáculo fino', () => {
  const { m, count, play } = simulate(layout([floor], v(0, 30)))
  play(0.2, { look: east, dashPressed: true })
  assert.ok(m.pos.x > 3)
  play(0.45)
  play(dt, { dashPressed: true })
  assert.equal(count('dash'), 1)
  const wall = box(1, v(-4, 0, -1.51), v(4, 8, -1.5), false)
  const stopped = simulate(layout([floor, wall]))
  stopped.play(0.4, { dashPressed: true })
  near(stopped.m.pos.z, -1.5 + HERO_RADIUS)
  assert.equal(stopped.m.mode, 'ground')
})

test('passo automático em calçada baixa não vira escalada nem salto', () => {
  const curb = box(1, v(-3, 0, -8), v(3, 0.2, -1))
  const { m, play, count } = simulate(layout([floor, curb]))
  play(0.6, walk)
  near(m.pos.y, 0.2)
  assert.equal(m.mode, 'ground')
  assert.equal(count('climb'), 0)
})

const wall = box(1, v(-8, 0, -10), v(8, 7, -2))
test('sobe fachada, percorre lateralmente e conclui a borda com os pés no piso', () => {
  const { m, play, count } = simulate(layout([floor, wall]))
  play(0.65, walk)
  assert.equal(m.mode, 'climb')
  near(m.support.z, 1)
  near(m.facing.z, -1)
  const h = m.pos.y
  play(0.38, { move: east })
  near(m.pos.y, h)
  assert.ok(m.pos.x > 1)
  play(1.45, walk)
  assert.equal(m.mode, 'ground')
  near(m.pos.y, 7)
  assert.equal(count('climb'), 1)
  assert.equal(count('mantle'), 1)
})

test('marquise bloqueia transposição e salto na parede afasta o corpo', () => {
  const awning = box(2, v(-4, 8.15, -3), v(4, 8.4, -0.5), false)
  const { m, play, count } = simulate(layout([floor, wall, awning]))
  play(2, run)
  assert.equal(m.mode, 'climb')
  assert.equal(count('mantle'), 0)
  assert.ok(m.pos.y <= awning.min.y - HERO_HEIGHT + 1e-5)
  play(0.15, jumper)
  assert.equal(m.mode, 'air')
  assert.ok(m.pos.z > -1.15)
})

test('soltar e evitar apoio em parede, recuperar após empurrão e teleporte', () => {
  const { m, play } = simulate(layout([floor, wall]))
  play(0.8, run)
  const height = m.pos.y
  play(0.15, { ...walk, drop: true })
  assert.ok(m.pos.y < height)
  assert.equal(m.mode, 'air')
  play(0.9, { ...walk, drop: true })
  assert.equal(m.mode, 'ground')
  play(0.5, walk)
  m.knockback(v(6, 2, 7))
  play(0.1)
  assert.ok(m.pos.x > 0.2)
  m.teleport(v(1))
  near(m.vel.length(), 0)
  near(m.support.length(), 0)
  assert.equal(m.events.length, 0)
  assert.equal(m.mode, 'ground')
})

const cable = { id: 32, a: v(0, 9, 15), b: v(0, 9, -15), sag: 1.1 }
test('impacto usa o pico do voo, inclusive após esquiva, apenas no passo de contato', () => {
  const { m, play } = simulate()
  play(dt, { jumpPressed: true })
  let peak = m.pos.y
  for (let i = 0; i < 75; i++) {
    play(dt)
    peak = Math.max(peak, m.pos.y)
  }
  assert.ok(m.pos.y < peak - .5)
  play(dt, { dashPressed: true })
  assert.equal(m.mode, 'dash')
  play(dt, { slamPressed: true })
  for (let i = 0; i < 20 && !m.events.includes('slam'); i++) play(dt)
  assert.ok(m.events.includes('slam'))
  near(m.slamDrop, peak)
  play(dt)
  near(m.slamDrop, 0)
})

test('apoio em cabo, teleporte e pouso cancelam a altura acumulada para o impacto', () => {
  const { m, play } = simulate(layout([floor], v(0, 14), [cable]))
  const impact = () => {
    play(dt, { slamPressed: true })
    for (let i = 0; i < 60 && !m.events.includes('slam'); i++) play(dt)
    assert.ok(m.events.includes('slam'))
    return m.slamDrop
  }
  play(1)
  assert.equal(m.mode, 'wire')
  near(impact(), 7.9)
  m.teleport(v(0, 17))
  near(m.slamDrop, 0)
  play(.15)
  m.teleport(v(0, .46))
  near(impact(), .46)
  play(dt, { jumpPressed: true })
  const height = m.pos.y
  near(impact(), height)
  assert.ok(height < .1)
})

test('pousa na curva, para, inverte, salta com embalo, volta ao fio e solta', () => {
  const { m, play, count } = simulate(layout([floor], v(0, 8.8), [cable]))
  play(0.5)
  assert.equal(m.mode, 'wire')
  near(m.pos.y, 7.9)
  play(0.35, run)
  assert.ok(m.vel.length() > 14)
  assert.ok(m.support.y > 0)
  const t = (15 - m.pos.z) / 30
  near(m.pos.y, 9 - 4 * 1.1 * t * (1 - t))
  play(0.35)
  near(m.vel.length(), 0)
  play(0.35, { move: v(0, 0, 1) })
  assert.ok(m.vel.z > 6)
  play(dt, jumper)
  assert.equal(m.mode, 'air')
  assert.ok(m.vel.z > 5 && m.vel.y > 8)
  play(1.1)
  assert.equal(count('wire'), 2)
  play(0.35, { drop: true })
  assert.equal(m.mode, 'air')
  assert.equal(m.wireId, null)
  assert.ok(m.pos.y < 7)
})

test('cruzamento de linhas em alturas diferentes não cria troca', () => {
  const high = { id: 33, a: v(-15, 14), b: v(15, 14), sag: 1.1 }
  const { m, play, count } = simulate(layout([floor], v(0, 8, 1.8), [cable, high]))
  play(0.2, walk)
  play(0.5, { move: east })
  assert.equal(m.wireId, cable.id)
  assert.equal(count('wireSwitch'), 0)
})

test('cruzamento da mesma altura no meio do vão permite entrada lateral', () => {
  const side = { id: 33, a: v(-15, 9), b: v(15, 9), sag: 1.1 }
  const { m, play, count } = simulate(layout([floor], v(0, 8, 1.8), [cable, side]))
  play(0.2, walk)
  play(0.56, { move: east })
  assert.equal(m.wireId, side.id)
  assert.equal(count('wireSwitch'), 1)
  assert.ok(m.pos.x > 2)
})

test('poste termina na rede e continuar para a frente seleciona o vão correto', () => {
  const pole = { id: 10, base: v(), height: 9, radius: 0.17 }
  const line = { id: 9, a: v(0, 9), b: v(0, 9, -28), sag: 0.8 }
  const { m, play, count } = simulate(layout([floor], v(0, 0, 2), [line], [pole]))
  play(2.2, run)
  assert.equal(count('pole'), 1)
  assert.equal(count('wire'), 1)
  assert.equal(m.wireId, line.id)
  assert.ok(m.pos.z < -5)
})

for (const sprint of [false, true]) {
  test(`Porto Âmbar, somente W${sprint ? ' com corrida' : ''}, da gráfica ao norte do mercado`, () => {
    const { m, play, count } = simulate(createCityLayout())
    play(0.4)
    assert.equal(m.mode, 'ground')
    const input = { ...walk, sprint }
    for (let i = 0; i < 1200 && m.pos.z > 0; i++) {
      play(dt, input)
      assert.ok(m.mode === 'ground' || m.mode === 'wire', `${m.pos.toArray()} ${m.mode}`)
    }
    assert.equal(m.mode, 'wire')
    assert.ok(m.pos.z <= 0)
    near(m.pos.x, -5.5)
    assert.equal(count('wire'), 1)
    assert.equal(count('wireSwitch'), 2)
  })
}

test('Porto Âmbar, retorno pelo ramal à cobertura sem recaptura', () => {
  const { m, play, count } = simulate(createCityLayout())
  m.teleport(v(-5.5, 10.02, 43.3))
  play(0.22, { move: v(0, 0, 1) })
  play(0.9, { move: v(-1, 0, 1) })
  assert.equal(count('wire'), 1)
  assert.equal(count('wireSwitch'), 1)
  assert.equal(m.mode, 'ground')
  near(m.pos.y, 10)
  assert.ok(m.pos.z > 48)
})

test('Porto Âmbar, pequena deriva lateral do analógico na saída da gráfica', () => {
  for (const sign of [-1, 1]) {
    const { m, play, count } = simulate(createCityLayout())
    play(3.5, { move: v(sign * 0.08, 0, -1), sprint: true })
    assert.equal(m.mode, 'wire')
    near(m.pos.x, -5.5)
    assert.equal(count('wireSwitch'), 2)
  }
})

test('Porto Âmbar, todos os vãos nos dois sentidos e subida de cada poste pelas quatro faces', () => {
  const map = createCityLayout()
  const world = new CollisionWorld(map)
  const m = new MotionController(world)
  const input = { ...idle, move: v(), sprint: true }
  function approach(target: ReturnType<typeof v>, wire: number | null) {
    let attached = false
    for (let i = 0; i < 420; i++) {
      m.step(input, dt)
      if (wire != null ? m.wireId === wire : m.mode === 'pole') attached = true
      if (attached && m.mode === 'wire' && m.pos.distanceToSquared(target) < 0.18 ** 2) return
    }
    assert.fail(`missed ${wire ?? 'post'} at ${target.toArray()} facing ${input.move.toArray()}`)
  }
  for (const line of map.wires) for (const a of [line.a, line.b]) {
    const b = a === line.a ? line.b : line.a
    input.move.subVectors(b, a).setY(0).normalize()
    m.teleport(a.clone().addScaledVector(input.move, 0.65).setY(a.y + 0.15))
    approach(b, line.id)
  }
  for (const { base, height } of map.poles) for (const dir of [north, east, v(-1), v(0, 0, 1)]) {
    const start = base.clone().addScaledVector(dir, -0.9)
    if (!world.canStand(start, HERO_RADIUS, HERO_HEIGHT)) continue
    input.move.copy(dir)
    m.teleport(start)
    approach(base.clone().setY(base.y + height), null)
  }
})

test('repetição em 30, 60 e 144 Hz preserva a trajetória ao avançar em 120 Hz', () => {
  const map = createCityLayout()
  function trace(hz: number) {
    const { m, count, play } = simulate(map)
    let step = 0
    for (let frame = 1; frame <= 5 * hz; frame++) {
      while (step < Math.floor(frame * 120 / hz)) {
        play(dt, { ...run, jumpPressed: step === 250, jumpHeld: step >= 250 && step < 310 })
        step++
      }
    }
    return [m.pos.toArray(), m.vel.toArray(), m.mode, count('jump'), count('wire')]
  }
  const reference = trace(60)
  assert.equal(reference[3], 1)
  assert.deepEqual(trace(30), reference)
  assert.deepEqual(trace(144), reference)
})
