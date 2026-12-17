// Run from the project root. Only the browser's Gamepad API is simulated.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

import { buttons, ids, installPad } from './qa-pad.mjs'

async function play(page, url, output, test) {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.addInitScript(installPad, { ids, buttons })
  page.setDefaultTimeout(10000)
  const at = selector => page.locator(selector)
  const visible = selector => at(selector).waitFor({ state: 'visible' })
  const screen = name => visible('body[data-screen="' + name + '"]')
  const text = async selector => (await at(selector).textContent()).trim().replace(/\s+/g, ' ')
  const check = async (selector, pattern) => {
    await visible(selector)
    assert.match(await text(selector), pattern, selector)
  }
  const shot = async name => {
    assert.deepEqual(errors, [])
    await page.screenshot({ path: output + name + '.png', animations: 'disabled' })
  }
  const ready = async () => {
    await at('body[data-screen="home"], #loader .reload').first().waitFor({ timeout: 60000 })
    assert.deepEqual(errors,[])
    if(await at('#loader .reload').isVisible()) assert.fail(await text('#loader'))
    await page.evaluate(() => document.fonts.ready)
  }
  const frames = n => page.evaluate(async count => {
    while (count-- > 0) await new Promise(requestAnimationFrame)
  }, n)
  const key = async (...keys) => {
    for (const k of keys) {
      await page.keyboard.press(k)
      await frames(2)
    }
  }
  const connect = async device => {
    await page.evaluate(type => window.qaPad.connect(type), device)
    await frames(2)
  }
  const hold = async (buttons, axes) => {
    await page.evaluate(([b, a]) => window.qaPad.input(b, a), [buttons, axes])
    await frames(2)
  }
  const tap = async (...names) => {
    for (const name of names) {
      assert.ok(name in buttons, name)
      await hold({ [name]: 1 })
      await hold()
    }
  }
  const click = action => at('#content [data-action="' + action + '"]').click()
  const mapRow = name => at('.place').filter({ hasText: name })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await ready()
  await test({ page, errors, at, visible, screen, text, check, shot, ready, frames, key, connect, hold, tap, click, mapRow })
  assert.deepEqual(errors, [])
}

export async function scenario(name, port, test) {
  const output = 'output/'+name+'/'
  let server, browser, page
  try {
    const supplied = process.argv[2]
    if (!supplied) {
      server = await createServer({
        configFile: false, envDir: false, clearScreen: false,
        cacheDir: '.tmp/'+name+'-cache', optimizeDeps: { entries: ['index.html'] },
        server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
      })
      await server.listen()
    }
    browser = await chromium.launch({
      channel: 'chrome', headless: true, args: ['--enable-gpu', '--force-high-performance-gpu'],
    })
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    if (supplied?.startsWith('file:')) await context.setOffline(true)
    page = await context.newPage()
    await play(page, supplied || server.resolvedUrls.local[0], output, test)
  } catch (error) {
    if (page) await page.screenshot({ path: output + 'falha.png', timeout: 5000 }).catch(() => {})
    throw error
  } finally {
    try { await browser?.close() } finally { await server?.close() }
  }
}
