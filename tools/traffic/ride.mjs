// Run from the project root. Position the player once, on the street next
// to a live van, then use the normal game controls to board and leave it.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, envDir: false, clearScreen: false, cacheDir: '.tmp/qa-ride',
  server: { host: '127.0.0.1', port: 5251, strictPort: true, hmr: false, watch: null },
  optimizeDeps: { entries: ['tools/lab.html'] },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome', headless: true, args: ['--enable-gpu', '--force-high-performance-gpu'],
  })
  const page = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('http://127.0.0.1:5251/tools/lab.html')
  await page.waitForFunction(() => window.lab?.game.ready, null, { timeout: 60000 })
  const shot = name => page.screenshot({ path: 'output/traffic/ride-' + name + '.png' })
  const start = await page.evaluate(() => {
    const { game: g } = window.lab
    g.pause()
    const mark = g.city.landmarks.find(p => p.kind === 'start')
    g.travel({ ...mark, pos: mark.pos.clone().set(0, 5, 16) })
    const section = g.world.dynamic.filter(c => c.max.y === 2.14 && c.local.dz > .99 &&
      Math.abs(c.local.x) < 2).sort((a, b) => b.local.z - a.local.z)[0]
    if (!section) throw Error('Missing van')
    const pos = mark.pos.clone().set(section.local.x + 2.2, 0, section.local.z)
    if (!g.world.canStand(pos, .32, 1.78)) throw Error('Street occupied')
    g.travel({ ...mark, pos })
    g.frame(0)
    return pos.toArray()
  })
  await shot('street')

  const run = (keys, frames, until = '') => page.evaluate(({ keys, frames, until }) => {
    const { game: g, input } = window.lab
    for (const key of ['Space', 'KeyA', 'KeyW', 'ArrowRight', 'ShiftLeft']) input.key(key, keys.includes(key))
    const p = g.player
    let contact
    for (let i = 0; i < frames; i++) {
      g.frame(.05)
      if (!g.world.canStand(p.pos, .32, 1.78)) throw Error('Overlap at ' + p.pos.toArray())
      if (until && !g.traffic.riding) throw Error('Lost contact at ' + p.pos.toArray())
      contact = g.world.supportAt(p.pos.x, p.pos.z, p.pos.y + .001, .32)?.local
      if (until === 'corner' && contact?.dx < -.52 && contact?.dz > .45) break
      if (until === 'straight' && contact?.dx < -.995) break
    }
    return {
      riding: g.traffic.riding, mode: p.mode, feet: p.pos.toArray(), checkpoint: g.checkpoint.toArray(),
      dx: contact?.dx, dz: contact?.dz, yaw: g.camera.yaw,
    }
  }, { keys, frames, until })

  await run(['Space', 'KeyA'], 4)
  const ride = await run(['KeyA'], 8)
  await shot('board')
  assert.ok(ride.riding)
  await run(['ArrowRight'], 24)
  const corner = await run([], 360, 'corner')
  await shot('corner')
  const straight = await run([], 50, 'straight')
  assert.ok(corner.dx < -.52 && corner.dz > .45 && straight.dx < -.995)
  assert.deepEqual(straight.checkpoint, start)
  await run(['Space', 'KeyW'], 2)
  const jump = await run(['KeyW'], 5)
  await shot('jump')
  assert.ok(!jump.riding && jump.mode === 'air' && jump.feet[1] > 3.5)
  const land = await run([], 20)
  await shot('land')
  assert.ok(!land.riding && land.mode === 'ground')
  console.log({ start, ride, corner, straight, jump, land })
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
