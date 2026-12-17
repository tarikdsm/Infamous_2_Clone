// Isolated Chrome profile. Three renders the real race in the game's lab.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const port = 5251
const server = await createServer({
  configFile: false, envDir: false, clearScreen: false, cacheDir: '.tmp/qa-motion',
  server: { host: '127.0.0.1', port, strictPort: true, watch: null, hmr: false },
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
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
  const ready = async () => {
    await page.waitForFunction(() => window.lab?.game.ready, null, { timeout: 90000 })
    return page.evaluate(() => {
      const { game, gfx } = window.lab
      game.pause()
      game.startChallenge(game.activities.routes[0])
      const mat = game.ghost.root.children.find(o => o.isSkinnedMesh).material
      const programs = gfx.renderer.properties.get(mat).programs
      return { ready: !!programs?.size, replay: game.ghost.hasReplay, visible: game.ghost.root.visible }
    })
  }
  await page.goto('http://127.0.0.1:' + port + '/tools/lab.html')
  const before = await ready()
  const run = await page.evaluate(() => {
    const { game, input } = window.lab
    input.key('ShiftLeft', true)
    input.key('KeyW', true)
    for (let i = 0; i < 150 && game.activities.running; i++) game.frame(.1)
    return { record: game.save.records.reta, size: localStorage.getItem('linhaviva.ghost.v1.reta')?.length }
  })
  await page.reload()
  const after = await ready()
  console.log({ before, run, after })
  assert.equal(before.replay, false)
  assert.ok(after.replay && !after.visible)
  assert.ok(run.record < 13 && run.size > 1000 && run.size < 5000)
  const advance = frames => page.evaluate(n => {
    const { game, input } = window.lab
    input.key('KeyW', true)
    for (let i = 0; i < n; i++) game.frame(1 / 60)
    const { root, delta } = game.ghost
    return { live: root.visible, delta, lead: root.position.distanceTo(game.player.pos) }
  }, frames)
  const roof = await advance(31)
  await page.screenshot({ path: 'tools/motion/output/ghost-roof.png' })
  const line = await advance(40)
  await page.screenshot({ path: 'tools/motion/output/ghost-wire.png' })
  const off = await page.evaluate(() => {
    const { game } = window.lab
    game.save.settings.ghost = false
    game.frame(1 / 60)
    return !game.ghost.root.visible
  })
  console.log({ roof, line, off, errors })
  assert.ok(roof.live && line.live && line.delta > 0 && off)
  assert.deepEqual(errors, [])
  assert.ok(before.ready && after.ready)
} finally {
  await browser?.close()
  await server.close()
}
