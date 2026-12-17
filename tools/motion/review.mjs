// Run from the project root. Chrome plays the real game and uses the existing
// lab to repeat short sequences with controlled frame duration and starting pose.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const port = 5251
const dir = 'tools/motion/output/'
const server = await createServer({
  configFile: false, envDir: false, clearScreen: false, cacheDir: '.tmp/qa-motion',
  server: { host: '127.0.0.1', port, strictPort: true, watch: null, hmr: false },
  optimizeDeps: { entries: ['tools/lab.html'] },
})

async function review(page) {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + port + '/tools/lab.html')
  await page.waitForFunction(() => window.lab?.game.ready, null, { timeout: 90000 })
  const shot = name => page.screenshot({ path: dir + name + '.png' })
  const keys = new Set()
  async function press(...next) {
    for (const key of keys) {
      if (next.includes(key)) continue
      await page.keyboard.up(key)
      keys.delete(key)
    }
    for (const key of next) {
      if (keys.has(key)) continue
      await page.keyboard.down(key)
      keys.add(key)
    }
  }

  // Let the normal requestAnimationFrame loop drive the opening run.
  await press('ShiftLeft', 'KeyW')
  await page.waitForFunction(() => {
    const { player } = window.lab.game
    return player.mode === 'wire' && player.pos.z < 32
  }, null, { timeout: 15000 })
  await page.evaluate(() => window.lab.game.pause())
  await press()
  await shot('01-cabo')
  const gpu = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
  console.log('GPU', gpu)

  async function start(pos) {
    await press()
    await page.evaluate(xyz => {
      const { game } = window.lab
      const mark = game.city.landmarks.find(p => p.kind === 'start')
      const pos = xyz ? mark.pos.clone().fromArray(xyz) : mark.pos
      game.travel({ ...mark, pos })
      if (!game.world.canStand(pos, 0.32, 1.78)) throw Error('Blocked start: ' + xyz)
    }, pos)
  }

  // pause() stops only the automatic loop. Each controlled step still calls
  // Game.frame, including combat, traffic, camera, animation and rendering.
  async function play(frames, pad = null) {
    return page.evaluate(({ frames, pad }) => {
      const { game: g, input } = window.lab
      const p = g.player, states = []
      const controller = pad && {
        index: 0, connected: true, mapping: 'standard', id: 'DualSense Wireless Controller',
        axes: pad, buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })),
      }
      let minEye = Infinity
      for (let i = 0; i < frames; i++) {
        if (controller) input.poll([controller])
        g.frame(1 / 60)
        if (p.mode !== states.at(-1)) states.push(p.mode)
        if (!g.world.canStand(p.pos, 0.32, 1.78)) throw Error('Overlap at ' + p.pos.toArray())
        minEye = Math.min(minEye, g.camera.distance)
      }
      const vec = value => value.toArray().map(x => +x.toFixed(3))
      return { states: states.join(' '), end: p.mode, feet: vec(p.pos), velocity: vec(p.vel), eye: +minEye.toFixed(2) }
    }, { frames, pad })
  }

  const samples = {}
  await start([-5.28, 0, 47.9])
  await press('ShiftLeft', 'KeyW')
  samples.pole = await play(51)
  await shot('02-poste')
  samples.top = await play(74)
  await shot('03-chegada')

  for (const steer of [false, true]) {
    await start()
    await press('ShiftLeft', 'KeyW')
    const before = await play(81)
    await press(...(steer ? ['ShiftLeft', 'KeyW', 'Space'] : ['Space']))
    const after = await play(24)
    samples[steer ? 'jumpForward' : 'jumpNeutral'] = { ...after, distance: +(before.feet[2] - after.feet[2]).toFixed(3) }
  }
  await shot('04-salto')
  await press('ShiftLeft', 'KeyW')
  samples.landing = await play(42)
  await shot('04-pouso')

  await start([-92, 0, 100])
  await press('ShiftLeft', 'KeyD')
  samples.bench = await play(43)
  await shot('05-banco')
  await start([-6.23, 0, 75])
  await press('ShiftLeft', 'KeyW')
  samples.corner = await play(62)
  await shot('06-quina')
  await start([-5.27, 0, 47.9])
  samples.pad = await play(190, [0, -0.85, 0, 0])
  await shot('07-analogico')
  // At t=.25 the southbound wire rises 2 m between its endpoints.
  await start([-5.5, 12.8875, 115.5])
  await press('ShiftLeft', 'KeyS')
  await play(8)
  await press('ShiftLeft', 'KeyS', 'KeyQ')
  samples.dash = await play(6)
  await shot('08-impulso')
  await press('ShiftLeft', 'KeyS')
  samples.exit = await play(19)
  await shot('09-saida')

  await start([2.95, 0, 61.92])
  await press('ShiftLeft', 'KeyW')
  samples.parked = await play(52)
  await shot('10-estacionado')
  samples.street = await play(43)
  // The fleet has continued to move since the live opening. Select a real
  // roof from the current local traffic and fall onto it with no commands.
  await start([0, 5, 48])
  const roof = await page.evaluate(() => {
    const { dynamic } = window.lab.game.world
    const c = dynamic.reduce((high, part) => part.max.y > high.max.y ? part : high)
    return [(c.min.x + c.max.x) / 2, c.max.y, (c.min.z + c.max.z) / 2]
  })
  await start([roof[0], roof[1] + 0.6, roof[2]])
  samples.traffic = await play(40)
  await shot('11-trafego')
  await press('Space', 'KeyD')
  samples.leave = await play(32)
  console.table(samples)
  assert.equal(samples.pole.end, 'pole')
  assert.equal(samples.pad.end, 'wire')
  assert.equal(samples.top.end, 'wire')
  assert.ok(samples.jumpForward.distance > samples.jumpNeutral.distance)
  assert.equal(samples.landing.end, 'wire')
  assert.ok(samples.bench.velocity[0] > 7)
  assert.equal(samples.corner.end, 'ground')
  assert.equal(samples.dash.end, 'dash')
  assert.equal(samples.exit.end, 'wire')
  assert.equal(samples.parked.feet[1], 1.5)
  assert.equal(samples.street.feet[1], 0)
  assert.equal(samples.traffic.end, 'ground')
  assert.ok(Math.abs(samples.traffic.feet[1] - roof[1]) < .001)
  assert.ok(samples.leave.feet[0] > roof[0] + 1.8 && samples.leave.feet[1] > roof[1] + 1)
  assert.deepEqual(errors, [])
}

let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--enable-gpu', '--force-high-performance-gpu'],
  })
  await review(await browser.newPage({ viewport: { width: 960, height: 540 } }))
} finally {
  await browser?.close()
  await server.close()
}
