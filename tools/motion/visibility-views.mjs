// Compare the same frozen frame with and without the colour-pass mask.
// Run with node tools/motion/visibility-views.mjs [name ...]
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const names = process.argv.slice(2)
const folder = '.local/visibility'
mkdirSync(folder, { recursive: true })
const server = await createServer({
  envDir: false, cacheDir: '.local/visibility-cache', logLevel: 'error',
  server: { host: '127.0.0.1', port: 5262, strictPort: true, hmr: false, watch: null },
})
const cases = [
  ['rosto', Math.PI, -.44],
  ['lente', 1.92, -.35],
  ['travessa', Math.PI * 1.5, -.4],
  ['ponte', .29, -.352],
  ['poste', 0, -.156, 'pole'],
  ['rede', 0, -.156, 'wire'],
  ['mergulho', 0, -.156, 'glide'],
  ['torre', .15, -.156, 'tower'],
]
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--enable-gpu', '--force-high-performance-gpu', '--mute-audio'],
  })
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 1100))
  })
  await page.addInitScript(() => {
    localStorage.setItem('linhaviva.save.v1', JSON.stringify({
      settings: { quality: 'ultra', dynamic: false, volume: 0, music: 0, shake: 0 },
    }))
  })
  await page.goto(server.resolvedUrls.local[0] + '?qa')
  await page.waitForFunction(() => window.lab?.game.ready, null, { timeout: 45000 })
  const info = await page.evaluate(() => {
    const { game: g, gfx, menu } = window.lab
    if (!g.city.sight || !g.clearSight) throw Error('O material da cidade ainda não está integrado')
    menu.show('play')
    g.active = false
    g.hideHud = true
    g.audio.setPaused(true)
    return { adapter: gfx.adapter, quality: gfx.quality, render: [gfx.width, gfx.height] }
  })
  console.log(info)
  assert.deepEqual(errors, [])
  for (const item of cases) {
    const [name] = item
    if (names.length && !names.includes(name)) continue
    await page.evaluate(([, yaw, pitch, scenario]) => {
      const { game: g, menu, gfx } = window.lab
      const bridge = g.city.landmarks.find(m => m.id === 'ponte')
      g.travel(bridge)
      g.save.settings.weather = 'sunset'
      gfx.atmosphere.weather('sunset', 15, g.time)
      const p = g.player, spot = bridge.pos.clone()
      const onPost = scenario === 'pole' || scenario === 'tower'
      if (onPost) {
        const pole = g.city.poles.find(a => scenario === 'tower'
          ? a.base.y > 0 : a.base.x === -5.5 && a.base.z === 45.5)
        spot.copy(pole.base)
        spot.z += .51
        spot.y += pole.height - 1.78
      } else if (scenario) {
        const wire = g.city.wires.find(a => a.a.x === -5.5 && a.a.z === 85.5 && a.b.z === 45.5)
        spot.lerpVectors(wire.a, wire.b, .5)
        spot.y += (scenario === 'glide' ? -1.5 : .01) - wire.sag
      }
      p.teleport(spot)
      p.facing.set(Math.sin(yaw), 0, -Math.cos(yaw))
      g.spin = -yaw
      if (scenario) {
        const forward = spot.clone().set(0, 0, -1)
        const input = { move: onPost ? forward : forward.clone().multiplyScalar(0), look: forward,
          jumpHeld: scenario === 'glide', sprint: false, drop: false,
          jumpPressed: false, dashPressed: false, slamPressed: false }
        for (let i = 0; i < (onPost ? 6 : 1); i++) p.step(input, 1 / 120)
      }
      g.view.reset()
      g.camera.snap(p.pos, yaw, pitch)
      g.notice.expires = 0
      for (let i = 0; i < 4; i++) g.draw(1 / 30)
      menu.hud.frame(1 / 60)
    }, item)
    let previous = null
    for (const filtered of [false, true]) {
      const state = await page.evaluate(enabled => {
        const { game: g, gfx } = window.lab
        const clear = g.clearSight
        if (!enabled) g.clearSight = () => g.city.sight.hide()
        try {
          g.draw(0)
          const { calls, triangles } = gfx.renderer.info.render
          return { eye: g.camera.camera.position.toArray(), yaw: g.camera.yaw, pitch: g.camera.pitch,
            pos: g.player.pos.toArray(), mode: g.player.mode, calls, triangles,
            range: g.city.sight.points.value[3] }
        } finally {
          g.clearSight = clear
        }
      }, filtered)
      assert.equal(state.range > 0, filtered)
      const { range, ...frame } = state
      if (previous) assert.deepEqual(frame, previous)
      else previous = frame
      await page.screenshot({ path: folder + '/' + name + (filtered ? '-depois' : '-antes') + '.jpg', quality: 95 })
      assert.deepEqual(errors, [])
    }
    console.log(name, previous.mode, previous.eye, previous.calls, previous.triangles)
  }
} finally {
  await browser?.close()
  await server.close()
}
