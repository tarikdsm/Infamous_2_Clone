// Run from the project root. Only the browser's Gamepad API is simulated.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const output = 'output/qa-controls/'
const ids = {
  ps: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
  xbox: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
}
const buttons = {
  accept: 0, back: 1, square: 2, previous: 4, next: 5, aim: 6, fire: 7, map: 8,
  pause: 9, sprint: 10, lock: 11, up: 12, down: 13, left: 14, right: 15,
}

function installPad({ ids, buttons }) {
  const port = 1
  const slots = [null, null, null, null]
  navigator.getGamepads = () => slots.slice()
  window.qaPad = {
    effects: [],
    connect(type) {
      if (slots[port]) slots[port].connected = false
      slots[port] = type ? {
        id: ids[type], index: port, connected: true, mapping: 'standard',
        axes: [0, 0, 0, 0], timestamp: performance.now(),
        buttons: Array.from({ length: type === 'ps' ? 18 : 17 },
          () => ({ value: 0, pressed: false, touched: false })),
        vibrationActuator: {
          playEffect: async (kind, params) => {
            this.effects.push({ kind, ...params })
            return 'complete'
          },
        },
      } : null
    },
    input(pressed = {}, axes = [0, 0, 0, 0]) {
      const pad = slots[port]
      pad.axes = axes
      pad.timestamp = performance.now()
      for (const [name, i] of Object.entries(buttons)) {
        const b = pad.buttons[i]
        b.value = pressed[name] ?? 0
        b.pressed = b.value >= .5
        b.touched = b.value > 0
      }
    },
  }
}

// React to visible lock indicators, enemy names and charge, once per rendered frame.
async function fight() {
  const get = selector => document.querySelector(selector)
  const waves = new Set()
  const start = performance.now()
  let frame = 0, fired = false, punched = false
  while (!get('#mission').hidden && performance.now() - start < 45000) {
    if (!get('#loss').hidden) throw Error('Íris caiu durante o combate')
    waves.add(get('#time').textContent)
    const lock = get('.unit.locked:not([hidden])')
    const charge = new DOMMatrix(get('#charge').style.transform).a
    const shoot = lock && (lock.textContent.includes('Vespa') || charge > .65)
    const approach = lock && !shoot
    const punch = approach && frame % 5 === 0
    window.qaPad.input({
      lock: !lock && frame % 4 === 0 ? 1 : 0,
      fire: shoot ? .47 : 0,
      square: punch ? 1 : 0,
    }, [0, approach ? -1 : 0, lock ? 0 : .9, 0])
    if (shoot) fired = true
    if (punch) punched = true
    frame++
    await new Promise(requestAnimationFrame)
  }
  window.qaPad.input()
  return { waves: [...waves], fired, punched }
}

async function run(page, url) {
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
    await at('body[data-screen="home"]').waitFor({ timeout: 60000 })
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
  const selectOption = async name => {
    const count = await at('.option').count()
    for (let i = 0; i < count; i++) {
      if ((await text('.option.current')).startsWith(name)) return
      await tap('down')
    }
    assert.fail('Opção não encontrada pelo direcional: ' + name)
  }

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await ready()
  await check('.current', /^Jogar$/)
  await shot('01-inicio')
  await connect('ps')
  await hold({}, [0, .85, 0, 0])
  await hold()
  await check('.device', /^PlayStation$/)
  await check('.current', /^Personagem$/)
  await check('#unlock', /U/)
  await tap('accept', 'down', 'square')
  await screen('gear')
  await hold({}, [0, 0, .8, 0])
  await hold()
  await check('.current', /^Maré$/)
  await shot('02-personagem')
  await tap('accept', 'down', 'accept')
  await screen('guide')
  await check('.chosen', /^Movimento$/)
  await tap('next')
  await check('.chosen', /^Combate$/)
  await check('.bindings', /L2.*R2.*R3.*□.*△/)
  await shot('03-dualsense')
  await key('u')
  await at('#unlock').waitFor({ state: 'hidden' })
  await check('.device', /^PlayStation$/)
  await connect(null)
  await connect('xbox')
  await tap('right')
  await check('.device', /^Controle$/)
  await check('.chosen', /^Exploração$/)
  await check('.bindings', /View.*Menu/)
  await tap('previous')
  await check('.bindings', /LT.*RT.*RS.*X.*Y/)
  await shot('04-xbox')
  await tap('previous')
  await key('Tab', 'Tab', 'Tab')
  await check('button:focus-visible', /^Exploração$/)
  await key('Enter')
  await check('.chosen', /^Exploração$/)
  await check('.device', /^Teclado e mouse$/)
  await key('Escape')
  console.log('OK • traje, manual, foco e troca de dispositivo')

  await at('[aria-label="Silenciar"]').click()
  await at('[aria-label="Ativar som"]').click()
  for (const enabled of [true, false]) {
    await at('[data-action="fullscreen"]').click()
    await page.waitForFunction(value => !!document.fullscreenElement === value, enabled)
  }
  await click('options')
  await check('.chosen', /^Imagem$/)
  await key('ArrowRight')
  await check('.current', /Baixa/)
  await key('f')
  await check('.current', /Automática/)
  await connect('ps')
  await tap('next')
  await selectOption('Vibração')
  await tap('right')
  await check('.current', /Vibração.*Não/)
  await tap('left')
  await check('.current', /Vibração.*Sim/)
  assert.ok(await page.evaluate(() => window.qaPad.effects.some(e => e.kind === 'dual-rumble' && e.duration > 0)))
  await selectOption('Fantasma nas provas')
  await check('.current', /Fantasma nas provas.*Sim/)
  await tap('left')
  await check('.current', /Fantasma nas provas.*Não/)
  await tap('right')
  await check('.current', /Fantasma nas provas.*Sim/)
  await selectOption('Sensibilidade do controle')
  await tap('right')
  await check('.current', /Sensibilidade do controle.*110%/)
  await shot('05-opcoes')
  await selectOption('Calibrar controle')
  await tap('accept')
  await screen('pad')
  await check('#device-name',/PlayStation conectado/)
  await check('#zone-current',/^15%$/)
  await hold({ aim:.22, fire:.79 },[.15,0,0,.90])
  await check('.pad-dial:first-child',/0%.*Em repouso.*L2.*22%/)
  await check('.pad-dial:last-child',/89%.*Em uso.*R2.*79%/)
  await shot('05-calibrar')
  await tap('square')
  assert.ok(await page.evaluate(() => window.qaPad.effects.some(e=>e.duration===300)))
  await tap('right','right','accept')
  await screen('options')
  await check('.current',/Calibrar controle/)
  await key('Enter','ArrowLeft','ArrowLeft')
  await check('#zone-current',/^15%$/)
  await key('Escape','Enter')
  await check('#zone-current',/^17%$/)
  await tap('back')
  await tap('next', 'left')
  await check('.current', /Volume geral.*75%/)
  await tap('square')
  await check('.current', /Volume geral.*80%/)
  await tap('left')
  await check('.current', /Volume geral.*75%/)
  await tap('back')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  await click('gear')
  await check('.current', /^Maré$/)
  await key('Escape')
  await click('options')
  await key('e')
  await check('.options-list', /Sensibilidade do controle.*110%/)
  await click('pad')
  await check('#zone-current',/^17%$/)
  await check('#device-name',/Aguardando controle/)
  await click('defaultZone')
  await click('applyZone')
  await check('.chosen',/^Controles$/)
  await key('e')
  await check('.current', /Volume geral.*75%/)
  await key('Escape')
  console.log('OK • som, tela cheia, vibração solicitada e preferências após recarregar')

  await click('play')
  await screen('play')
  await page.waitForFunction(() => document.pointerLockElement?.id === 'view')
  await key('F3')
  await at('#rate').filter({hasText:/FPS/}).waitFor()
  assert.equal((await text('#adapter')),(await text('#gpu')))
  await check('#cost',/1280 × 720.*P95.*ms.*envios/)
  await shot('05-painel')
  await key('F3')
  await at('#stats').waitFor({state:'hidden'})
  await page.mouse.down({ button: 'right' })
  await visible('#reticle.focus')
  await page.mouse.click(640, 360)
  await page.waitForFunction(() => new DOMMatrix(document.querySelector('#charge').style.transform).a < 1)
  // Playwright otherwise keeps document.hasFocus() true even on a background tab.
  const focus=await page.context().newCDPSession(page)
  await focus.send('Emulation.setFocusEmulationEnabled',{enabled:false})
  const other = await page.context().newPage()
  try {
    await other.bringToFront()
    await screen('pause')
    assert.ok(await page.evaluate(() => !document.pointerLockElement))
    assert.equal(await page.evaluate(()=>document.hasFocus()),false)
    await page.evaluate(()=>{
      window.qaPad.connect('ps')
      window.qaPad.input({accept:1})
    })
  } finally {
    await page.bringToFront()
    await other.close()
    await focus.detach()
  }
  assert.equal(await page.evaluate(()=>document.hasFocus()),true)
  await frames(8)
  await screen('pause')
  await hold()
  await tap('accept')
  await screen('play')
  await connect(null)
  await screen('pause')
  await page.mouse.up({ button: 'right' })
  await key('Enter')
  await screen('play')
  await at('#reticle.focus').waitFor({ state: 'hidden' })
  await connect('ps')
  await hold({ aim: .42 })
  await check('#mapkey', /Create/)
  await visible('#reticle.focus')
  await connect(null)
  await screen('pause')
  await check('.device', /^Teclado e mouse$/)
  await shot('06-pausa')
  await key('Enter', 'h')
  await at('#hud').waitFor({ state: 'hidden' })
  await key('h', 'k')
  await screen('guide')
  await key('f')
  await check('[data-action="repeatHints"]',/Dicas reativadas/)
  await key('k', 'm')
  await screen('map')
  await key('q')
  await check('.chosen', /^Células$/)
  assert.equal(await at('.collectible').count(),20)
  await check('.collectible.current', /Antena da Gráfica/)
  await check('.travel-info', /10 m de altura/)
  await shot('06-celulas')
  const chart=at('.cartography canvas')
  const box=await chart.boundingBox()
  await chart.click({position:{x:box.width*(.5-24/374),y:box.height*(.5-20/374)}})
  await check('.collectible.current',/Torre do Relógio/)
  await key('Enter')
  await check('#hint',/Torre do Relógio/)
  await visible('#marker')
  await key('m')
  await mapRow('Torre do Relógio').hover()
  await check('.travel-info',/Célula disponível/)
  await mapRow('Torre do Relógio').click()
  await check('#notice',/Célula coletada/)
  await check('#count',/^01$/)
  await at('#marker').waitFor({state:'hidden'})
  await key('m','q','ArrowUp')
  await check('.collectible.current',/Torre do Relógio.*Coletada/)
  await key('Enter')
  await screen('map')
  await key('e')
  await check('.chosen', /^Destinos$/)
  await shot('06-mapa')
  console.log('OK • células, marca na carta, coleta e atualização da lista')
  console.log('OK • ponteiro, mira, tiro, troca de aba, desconexão e retorno')

  // Leave the top of the lighthouse, dive onto the lower roof, then climb back up.
  await mapRow('Farol de Âmbar').click()
  await check('#location', /Farol de Âmbar/)
  await page.keyboard.down('d')
  await at('#hint').filter({ hasText: /planar/i }).waitFor()
  await page.keyboard.up('d')
  await key('f')
  await page.keyboard.down('a')
  const climbing = at('#hint').filter({ hasText: /Soltar/i })
  await climbing.waitFor()
  await shot('07-escalada')
  await climbing.waitFor({ state: 'hidden' })
  await page.keyboard.up('a')
  await page.waitForTimeout(500) // Allow the ledge animation to finish before opening the map.
  await key('m', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp')
  await check('.place.current', /Farol de Âmbar/)
  await check('.travel-info', /^[0-4] m /)
  await key('ArrowDown', 'f')
  await visible('#marker')
  await key('m', 'Enter')
  await check('#location', /Gráfica Estrela/)
  console.log('OK • escalada do farol, marcação e viagem rápida')

  await connect('ps')
  await tap('up')
  await hold({}, [0, -1, 0, 0])
  await at('#goal').filter({ hasText: /01 · 06/ }).waitFor()
  // A held run direction must not choose a pause option or advance the race clock.
  await hold({ pause: 1 }, [0, -1, 0, 0])
  await screen('pause')
  const pausedTime = await text('#time')
  await hold({}, [0, -1, 0, 0])
  await frames(30)
  await hold()
  await check('.current', /^Continuar$/)
  assert.equal(await text('#time'), pausedTime)
  await tap('accept')
  await screen('play')
  await tap('down')
  await check('#notice', /De volta ao arco/)
  await tap('pause')
  await click('retry')
  await check('#time', /00:00,00/)
  await key('p')
  await click('cancel')
  await check('#notice', /Exploração livre/)
  await tap('map', 'next')
  await check('.route.current', /Reta da Maré/)
  assert.doesNotMatch(await text('.travel-info'), /Fantasma/)
  await shot('08-provas')
  await tap('accept')
  await check('#time', /00:00,00/)
  await hold({ sprint: 1 }, [0, -1, 0, 0])
  await hold({}, [0, -1, 0, 0])
  for (let gate = 1; gate <= 5; gate++) {
    await at('#goal').filter({ hasText: '0' + gate + ' · 06' }).waitFor({ timeout: 20000 })
    if (gate === 2) await shot('09-reta')
  }
  await at('#notice').filter({ hasText: 'Tempo de ouro' }).waitFor({ timeout: 20000 })
  await hold()
  const race = (await text('#detail')).split(' ')[0]
  await check('#detail', /Recorde pessoal/)
  await shot('10-ouro')
  console.log('OK • seis arcos da Reta da Maré em', race)

  await connect(null)
  await screen('pause')
  await connect('xbox')
  await tap('map', 'down')
  await check('.place.current', /Largo do Mercado/)
  await tap('accept')
  await visible('#mission.battle')
  await check('#hint', /RS.*RT.*X/)
  await shot('11-combate')
  await tap('pause')
  await check('[data-action="retry"]', /Reiniciar arena/)
  await click('retry')
  await visible('#mission.battle')
  const battle = await page.evaluate(fight)
  assert.deepEqual(battle.waves, ['Onda 1 / 2', 'Onda 2 / 2'])
  assert.ok(battle.fired && battle.punched)
  await check('#notice', /Arena concluída/)
  const arena = (await text('#detail')).split(' ').pop()
  await shot('12-mercado')
  console.log('OK • duas ondas do Largo do Mercado em', arena)

  await tap('pause', 'up', 'accept')
  await screen('home')
  await check('.current', /^Continuar$/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  await key('Enter', 'Tab')
  await visible('.place.done')
  await key('ArrowDown')
  assert.ok((await text('.travel-info')).includes(arena))
  await key('e')
  assert.ok((await text('.route.current .record')).includes(race))
  await check('.travel-info', /Fantasma/)
  await shot('13-recordes')
  console.log('OK • recordes após recarregar')

  // The previous run used sprint. Walk to the first gate to separate the two runners.
  await key('Enter')
  await screen('play')
  await page.keyboard.down('w')
  await at('#goal').filter({ hasText: /01 · 06/ }).waitFor()
  await page.keyboard.up('w')
  await check('#split', /\d+,\d{2} s atrás/)
  const split = await text('#split')
  await shot('14-fantasma')
  for (const enabled of [false, true]) {
    await key('p')
    await click('options')
    await key('e')
    const ghost = at('.option').filter({ hasText: 'Fantasma nas provas' })
    await ghost.click()
    assert.match(await ghost.textContent(), enabled ? /Sim/ : /Não/)
    await key('Escape', 'Escape')
    await screen('play')
    await visible('#mission')
    if (enabled) assert.equal(await text('#split:not([hidden])'), split)
    else await at('#split').waitFor({ state: 'hidden' })
    await key('m', 'e')
    await check('.route.current', /Reta da Maré/)
    assert.equal((await text('.travel-info')).includes('Fantasma'), enabled)
    assert.ok((await text('.route.current .record')).includes(race))
    await key('m')
    await screen('play')
  }
  assert.deepEqual(errors, [])
  console.log('OK • fantasma, parcial e exibição opcional, sem erros no console')
}

let server, browser, page
try {
  const supplied = process.argv[2]
  if (!supplied) {
    server = await createServer({
      configFile: false, envDir: false, clearScreen: false,
      cacheDir: '.tmp/qa-controls-cache', optimizeDeps: { entries: ['index.html'] },
      server: { host: '127.0.0.1', port: 5244, strictPort: true, hmr: false, watch: null },
    })
    await server.listen()
  }
  browser = await chromium.launch({
    channel: 'chrome', headless: true, args: ['--enable-gpu', '--force-high-performance-gpu'],
  })
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  if (supplied?.startsWith('file:')) await context.setOffline(true)
  page = await context.newPage()
  await run(page, supplied || server.resolvedUrls.local[0])
} catch (error) {
  if (page) await page.screenshot({ path: output + 'falha.png', timeout: 5000 }).catch(() => {})
  throw error
} finally {
  try { await browser?.close() } finally { await server?.close() }
}
