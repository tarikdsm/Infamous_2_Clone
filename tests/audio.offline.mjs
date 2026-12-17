// Run with "node tests/audio.offline.mjs". The test loads modules and local
// score files only. It never opens the game or a live AudioContext.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

async function measure(rate) {
  const { TrafficAudio, engineSample } = await import('/src/audio/traffic.ts')
  const { AudioEngine, audioBuses } = await import('/src/audio/index.ts')
  const duration = 12
  const db = x => 20 * Math.log10(Math.max(x, 1e-10))
  const ms = []
  // Stereo RMS, single-sample peak and weaker-side rejection.
  function level(audio, from = 0, to = duration) {
    const a = audio.getChannelData(0), b = audio.getChannelData(1)
    const start = Math.round(from * rate), end = Math.round(to * rate)
    let l = 0, r = 0, peak = 0
    for (let i = start; i < end; i++) {
      l += a[i] ** 2
      r += b[i] ** 2
      peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]))
    }
    return { rms: db(Math.sqrt((l + r) / (2 * (end - start)))), peak: db(peak), balance: db(Math.sqrt(l / r)) }
  }
  // Power in 2 Hz bins up to 60 Hz in a half-second window (Goertzel).
  function lowBand(audio) {
    const n = rate / 2
    let band = 0, total = 0
    for (let side = 0; side < 2; side++) {
      const s = audio.getChannelData(side).subarray(rate * 5, rate * 5 + n)
      for (const x of s) total += x * x
      for (let k = 0; k <= 30; k++) {
        const f = 2 * Math.cos(2 * Math.PI * k / n)
        let p = 0, q = 0
        for (let i = 0; i < n; i++) {
          const next = s[i] + f * p - q
          q = p
          p = next
        }
        band += (k === 0 ? 1 : 2) * (p * p + q * q - f * p * q)
      }
    }
    return band / (n * total)
  }
  function correlation(audio, lag) {
    const s = audio.getChannelData(0), offset = Math.round(rate * lag)
    let dot = 0, l = 0, r = 0
    for (let i = rate; i < s.length - offset; i++) {
      const a = s[i], b = s[i + offset]
      dot += a * b
      l += a * a
      r += b * b
    }
    return dot / Math.sqrt(l * r)
  }

  async function render(mode, storm = 0, score, volume = .8) {
    const c = new OfflineAudioContext(2, rate * duration, rate)
    const { main, dry } = audioBuses(c, volume)
    if (score) {
      const stream = c.createBufferSource()
      stream.buffer = score
      const gain = c.createGain()
      gain.gain.value = .48 * Math.pow(10, -5 / 20)
      stream.connect(gain).connect(main)
      stream.start(0, 26)
    }
    if (mode === 'score') return c.startRendering()
    const noise = c.createBuffer(1, rate * 2, rate)
    const data = noise.getChannelData(0)
    let seed = 4231
    for (let i = 0; i < data.length; i++) {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0
      data[i] = seed / 2147483648
    }
    const prepare = performance.now()
    const exhaust = engineSample(c)
    const sample = performance.now() - prepare
    const begin = performance.now()
    const road = new TrafficAudio(c, dry, noise, exhaust)
    const setup = performance.now() - begin
    const ear = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } }
    const right = { x: 1, z: 0 }
    const flow = { cars: [] }
    // Exercise the distance rejection loop as well as the three audible cars.
    for (let i = 0; i < (mode === 'crowd' ? 64 : 1); i++) {
      flow.cars.push({ x: 0, z: 2.6, dx: 1, dz: 0, speed: 8, kind: i % 4, turn: 0, brakes: false, mileage: 0 })
    }
    if (mode === 'ride' || mode === 'gates') {
      flow.rideVelocity = { x: 8, z: 0 }
      ear.pos.y = 1.48
      ear.pos.z = 2.6
    }
    if (mode === 'idle') {
      flow.cars[0].speed = 0
      flow.cars[0].brakes = true
    }
    // Replace only the live clock and listener bindings for the control test.
    // Keep rendering while hidden, so a missing gate cannot hide behind suspend.
    const clock = { currentTime: 0, state: 'running', suspend: async () => {} }
    const settings = { volume, music: 0 }
    const engine = new AudioEngine(settings)
    Object.assign(engine, { ctx: clock, listener: ear, right, road, exhaust })
    const start = performance.now()
    for (let frame = 0; frame < 60 * duration; frame++) {
      const t = frame / 60
      for (let i = 0; i < flow.cars.length; i++) {
        const car = flow.cars[i]
        car.mileage = t * car.speed
        car.x = (t - 5.5) * car.speed
        if (flow.rideVelocity) ear.pos.x = car.x
        if (mode === 'crowd') {
          car.x += i * .7
          car.z = i < 3 ? [-2.2, 2.2, 4.5][i] : 43 + i
        }
      }
      if (mode === 'gates') {
        clock.currentTime = t
        if (frame === 120 || frame === 180) engine.setPaused(frame === 120)
        if (frame === 300 || frame === 360) engine.setHidden(frame === 300)
        settings.volume = t >= 8 && t < 9 ? 0 : volume
        if (t < 2 || t >= 3) engine.traffic(flow, storm)
      } else road.update(t, flow, ear, right, storm)
    }
    const scheduled = performance.now() - start
    const stamp = performance.now()
    const audio = await c.startRendering()
    ms.push({ sample, setup, scheduled, render: performance.now() - stamp })
    road.dispose()
    return audio
  }

  const dry = await render('pass'), rain = await render('pass', 1)
  const ride = await render('ride'), idle = await render('idle')
  const crowd = await render('crowd', 1), gates = await render('gates', 1)
  const half = await render('pass', 0, null, .4)
  const close = b => level(b, 5, 6)
  const result = {
    pass: close(dry), rain: close(rain), ride: close(ride), idle: close(idle),
    crowd: close(crowd), half: close(half),
    approach: level(dry, 4.1, 4.95).balance, depart: level(dry, 6.05, 6.9).balance,
    quiet: [2, 5, 8].map(t => [0, 1].every(side =>
      gates.getChannelData(side).subarray((t + .02) * rate, (t + 1) * rate).every(x => x === 0))),
    resumed: [3, 6, 9].map(t => level(gates, t + .25, t + .9).rms),
    lows: [dry, ride, idle, crowd].map(lowBand),
    repeat: [2, 4.536].map(lag => correlation(ride, lag)),
    music: {},
  }
  if (rate === 48000) {
    for (const name of ['baia', 'carga', 'pulso']) {
      const decoder = new OfflineAudioContext(2, 1, rate)
      const response = await fetch('/music/' + name + '.mp3')
      if (!response.ok) throw new Error(name + ' missing')
      const score = await decoder.decodeAudioData(await response.arrayBuffer())
      const alone = await render('score', 0, score)
      const mixed = await render('crowd', 1, score)
      result.music[name] = { alone: level(alone), mixed: level(mixed), closeDelta: close(mixed).rms - close(alone).rms }
    }
  }
  const span = name => [Math.min(...ms.map(t => t[name])), Math.max(...ms.map(t => t[name]))]
  result.timeMs = { sample: span('sample'), setup: span('setup'), scheduled: span('scheduled'), render: span('render') }
  return result
}

let server, browser
try {
  server = await createServer({
    configFile: false, envDir: false, clearScreen: false,
    cacheDir: '.tmp/qa-audio-cache', optimizeDeps: { entries: ['src/audio/index.ts'] },
    server: { host: '127.0.0.1', port: 5249, hmr: false, watch: null },
  })
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--disable-gpu', '--disable-software-rasterizer', '--mute-audio', '--disable-audio-output'],
  })
  const page = await browser.newPage()
  // A plain JS response establishes a local origin without starting the game.
  await page.goto(server.resolvedUrls.local[0] + 'src/resources.ts')
  for (const hz of [48000, 44100]) {
    const m = await page.evaluate(measure, hz)
    console.log(hz, JSON.stringify(m, (_, v) => typeof v === 'number' ? +v.toFixed(4) : v, 2))
    assert.ok(m.pass.rms > -49 && m.pass.rms < -34 && m.crowd.peak < -14)
    assert.ok(m.rain.rms > m.pass.rms && m.rain.rms - m.pass.rms < 4)
    assert.ok(m.idle.rms < m.pass.rms - 7 && m.ride.rms < m.pass.rms - 3)
    assert.ok(m.approach > 7 && m.depart < -7 && Math.abs(m.ride.balance) < .1)
    assert.ok(m.quiet.every(Boolean) && m.resumed.every(x => x > -53))
    assert.ok(Math.abs(m.half.rms - m.pass.rms + 6.02) < .08)
    assert.ok(m.lows.every(x => x < .09) && m.repeat.every(x => Math.abs(x) < .15))
    for (const { alone, mixed, closeDelta } of Object.values(m.music)) {
      assert.ok(mixed.peak < -4 && Math.abs(mixed.rms - alone.rms) < 1 && Math.abs(closeDelta) < 1.5)
    }
  }
} finally {
  try { await browser?.close() } finally { await server?.close() }
}
