// Run from the repository root with node tools/machines/studio.mjs
import { chromium } from 'playwright'
import { createServer } from 'vite'

const studio = await createServer({
  configFile: false, envDir: false, clearScreen: false,
  server: { host: '127.0.0.1', port: 5193, strictPort: true },
  cacheDir: 'node_modules/.vite-machines', optimizeDeps: { entries: ['tools/machines/studio.html'] },
})
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] })
try {
  await studio.listen()
  const page = await browser.newPage({ viewport: { width: 1536, height: 1024 } })
  page.on('pageerror', err => console.error(err))
  await page.goto('http://127.0.0.1:5193/tools/machines/studio.html')
  await page.waitForFunction(() => typeof window.inspectUnits === 'function', null, { timeout: 10000 })
  for (const view of ['idle', 'windup', 'destroyed', 'distance']) {
    const stats = await page.evaluate(name => window.inspectUnits(name), view)
    if (view === 'idle') console.table(stats)
    await page.screenshot({ path: 'tools/machines/output/' + view + '.png' })
  }
} finally {
  await browser.close()
  await studio.close()
}
