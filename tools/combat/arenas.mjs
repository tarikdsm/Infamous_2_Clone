// Run from the project root. No user profile, save file or existing Vite instance is used.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const live = process.argv.includes('--live')
const noAssist = process.argv.includes('--no-assist')
const focus = process.argv.includes('--pulse')
const pulses = ['pulso', 'avanço', 'onda+misto']
const matrix = process.argv.includes('--edge') ? ['recuo'] : live ? [focus ? 'onda+misto' : 'misto'] : focus ? pulses : [
  'misto', 'DualSense', 'lento', 'tiro', 'lateral', 'soco', ...pulses, 'salto', 'parado', 'livre',
]

async function play({ live, matrix, noAssist }) {
  const { game, menu, gfx, audio, input } = window.lab
  const b = game.battle
  const pad = {
    id: 'DualSense Wireless Controller', mapping: 'standard', connected: true,
    index: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0, touched: false })),
  }
  const controls = {
    lock: ['KeyX', 11], strike: ['KeyF', 2], jump: ['Space', 0], pulse: ['KeyE', 5],
    aim: ['Mouse2', 6], shoot: ['Mouse0', 7], run: ['KeyW'], sidestep: ['KeyD'], turn: ['ArrowRight'],
    retreat: ['KeyA'], sprint: ['ShiftLeft'],
  }
  function send(cmd, usePad) {
    for (const [key, [code, index]] of Object.entries(controls)) {
      const down = Boolean(cmd[key])
      if (!usePad) input.key(code, down)
      if (index !== undefined) {
        const button = pad.buttons[index]
        button.pressed = button.touched = usePad && down
        button.value = button.pressed ? 1 : 0
      }
    }
    pad.axes[0] = usePad && cmd.sidestep ? 1 : 0
    pad.axes[1] = usePad && cmd.run ? -1 : 0
    pad.axes[2] = usePad && cmd.turn ? 1 : 0
    if (!live) input.poll([pad])
  }

  // Use the HUD, lock status and an estimate of distance to the locked opponent.
  // No unit search, direct aim vectors, reading attack timers or perfect dodges.
  function choose(plan, turn) {
    if (plan === 'parado') return {}
    if (plan === 'pulso') return { pulse: true }
    if (plan === 'recuo' && turn < 15) return { sprint: true, retreat: true }
    if (plan === 'salto') return { jump: turn % 5 === 0, strike: turn % 5 === 2 }
    if (plan === 'livre') {
      const target = turn > 0 && has('#reticle.target')
      return { turn: !target, shoot: target }
    }
    if (turn === 0 && (plan === 'avanço' || plan === 'onda+misto')) return { pulse: true }
    if (!b.locked) return { lock: true, turn: true }
    if (plan === 'tiro' || plan === 'lateral' || plan === 'recuo') return { shoot: true, aim: true, sidestep: plan === 'lateral' }
    const metres = Math.round(b.locked.pos.distanceTo(game.player.pos))
    if (plan === 'soco') return { run: metres > 2, strike: true }
    if (plan === 'avanço') return { run: metres > 3, pulse: true }
    if (plan === 'onda+misto' && metres <= 6 && !has('#wave.idle')) return { run: metres > 2, pulse: true }
    return { run: metres > 2, strike: metres <= 3, shoot: metres > 3, aim: metres > 3 }
  }

  const stats = []
  const render = gfx.render, combat = audio.combat
  let record, lastSignal = -Infinity, hasHit = false
  // Tap the same events as the audio engine, including the first of multiple ticks per frame.
  audio.combat = function (e) {
    if (e.type === 'damage' || e.type === 'defeat') {
      record.hits++
      if (game.time - lastSignal <= .4) record.warned++
      hasHit = e.type === 'damage'
    }
    if (e.type === 'kill') record.kills++
    if (e.type === 'bolt') record.shots++
    if (e.type === 'melee') record.blows++
    if (e.type === 'pulse') record.pulses++
    if (e.type === 'hit' && (b.action === 'punch' || b.action === 'kick')) record.contacts++
    if (e.type === 'empty') record.empty++
    if (e.type === 'clear') record.result = 'vitória'
    if (e.type === 'defeat') record.result = 'derrota'
    return combat.call(this, e)
  }
  // The fixed run retains Game.frame, animation, traffic, effects, HUD and normal hit stop.
  // Only final GPU submissions are skipped. The live run uses the app's own RAF unmodified.
  if (!live) gfx.render = () => {}
  const has = selector => !!document.querySelector(selector + ':not([hidden])')
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))
  if (noAssist) {
    menu.show('options', 3, 1)
    menu.adjust(1)
    menu.back()
  }
  menu.show('play')
  try {
    for (const plan of matrix) for (const id of ['mercado', 'docas', 'usina']) {
      const arena = b.arenas.find(a => a.mark.id === id)
      const usePad = plan === 'DualSense'
      send({}, usePad)
      game.travel(arena.mark)
      record = {
        plan, id, result: 'limite', wave: 0, kills: 0, seconds: 0, minHp: 100, hits: 0, warned: 0, red: 0,
        shots: 0, blows: 0, contacts: 0, pulses: 0, empty: 0, locked: 0, bearings: 0, radius: 0,
      }
      lastSignal = -Infinity
      const start = game.realTime, period = plan === 'lento' ? .4 : .2
      let turn = 0, cmd = {}, lastLock = null
      while (game.realTime - start < 50 && record.result === 'limite') {
        if (!game.active) throw Error('Unexpected pause in ' + id)
        if (game.realTime - start + 1e-6 >= turn * period) cmd = choose(plan, turn++)
        else cmd.lock = cmd.strike = cmd.jump = cmd.pulse = false
        send(cmd, usePad)
        if (live) await nextFrame()
        else {
          menu.frame(1 / 60)
          game.frame(1 / 60)
          menu.hud.frame(1 / 60)
        }
        if (game.ghost.root.visible || game.ghost.delta !== null || has('#split')) throw Error('Ghost in ' + id)
        if (arena.active && document.querySelector('#time').textContent !== 'Onda ' + (arena.wave + 1) + ' / ' + arena.pattern.length) {
          throw Error('Wrong wave on the HUD in ' + id)
        }
        if (b.locked && !lastLock) record.locked++
        lastLock = b.locked
        if (hasHit && has('.bearing.injury')) record.red++
        hasHit = false
        const warning = has('.bearing:not(.injury)')
        if (warning) record.bearings++
        if (warning || has('.unit.attack')) lastSignal = game.time
        record.wave = Math.max(record.wave, 1 + arena.wave)
        record.radius = Math.max(record.radius, arena.distance)
        record.minHp = Math.min(record.minHp, b.health)
        if (!arena.active && !arena.completed && arena.time === 0 && game.realTime - start > .1) {
          record.result = 'saída'
        }
      }
      record.seconds = +arena.time.toFixed(2)
      record.minHp = +record.minHp.toFixed(1)
      record.radius = +record.radius.toFixed(1)
      record.bearings = !live ? +(record.bearings / 60).toFixed(2) : undefined
      if (usePad && input.device !== 'ps') throw Error('DualSense not detected')
      if (arena.completed && (record.kills !== arena.pattern.flat().length || !game.save.arenas.includes(id))) {
        throw Error('Incomplete victory in ' + id)
      }
      stats.push(record)
    }
  } finally {
    send({}, false)
    menu.show('pause')
    audio.combat = combat
    gfx.render = render
  }
  return { stats, assist: game.save.settings.assist, ghost: game.save.settings.ghost }
}

const cacheDir = await mkdtemp(join(tmpdir(), 'linha-viva-arenas-'))
let server, browser
try {
  server = await createServer({
    configFile: false, envDir: false, cacheDir, logLevel: 'error', clearScreen: false,
    optimizeDeps: { entries: ['index.html'] },
    server: { host: '127.0.0.1', port: 5257, strictPort: true, hmr: false, watch: null },
  })
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome', headless: true, args: ['--enable-gpu', '--force-high-performance-gpu'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.goto(server.resolvedUrls.local[0] + '?qa')
  await page.waitForFunction(() => window.lab?.game.ready && document.body.dataset.screen === 'home', null, { timeout: 60000 })
  const { stats, assist, ghost } = await page.evaluate(play, { live, matrix, noAssist })
  console.log({ live, assist, ghost })
  console.table(stats)
  assert.deepEqual(errors, [])
  assert.equal(assist, !noAssist)
  assert.ok(ghost)
  assert.ok(stats.every(r => r.hits === r.red + +(r.result === 'derrota')), 'Missing damage direction')
  for (const r of stats) {
    if (['misto', 'DualSense', 'onda+misto'].includes(r.plan)) assert.equal(r.result, 'vitória', r.plan + ' in ' + r.id)
    if (r.plan === 'pulso') assert.equal(r.wave, 1, 'Stationary pulse cleared the first wave in ' + r.id)
  }
} finally {
  await browser?.close()
  await server?.close()
  await rm(cacheDir, { recursive: true, force: true })
}
