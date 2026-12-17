// Use node tests/audio.shelter.offline.mjs. No game canvas, audio device or GPU.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

async function measure({rate, clip}) {
  const { AudioEngine } = await import('/src/audio/index.ts')
  const { CollisionWorld } = await import('/src/motion/collision.ts')
  const { createCityLayout } = await import('/src/city/layout.ts')
  const { roofSample } = await import('/src/audio/shelter.ts')
  const city = createCityLayout()
  const world = new CollisionWorld(city)
  const seconds = 10
  let rays = 0, scheduled = 0
  const queries = {
    groundAt:world.groundAt.bind(world),
    raycast(pos, direction, limit) {
      rays++
      return world.raycast(pos, direction, limit)
    },
  }

  const db = x => 10*Math.log10(Math.max(x, 1e-18))
  function level(buffer, start, end) {
    const a = buffer.getChannelData(0), b = buffer.getChannelData(1)
    const first = Math.round(start*rate), last = Math.round(end*rate)
    let l = 0, r = 0, peak = 0, sides = 0, change = 0
    for (let i = first; i < last; i++) {
      l += a[i]**2
      r += b[i]**2
      peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]))
      sides += ((a[i]-b[i])*.5)**2
      change += (a[i]-a[i-1])**2 + (b[i]-b[i-1])**2
    }
    return {
      rms: db((l+r)/(2*(last-first))), balance: db(l/r), peak: db(peak*peak),
      sides: db(sides/(last-first)), brightness: db(change/(l+r)),
    }
  }

  async function render(storm, mode) {
    const c = new OfflineAudioContext(2, rate*seconds, rate)
    const settings = {volume:.8, music:0, weather:storm?'storm':'sunset'}
    const engine = new AudioEngine(settings)
    const weather = {storm}
    engine.shelters(queries, weather)
    let seed = 25361
    Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296
    // Build the game's real graph, including the compressor, noise and
    // reverb. Only the clock changes while scheduling all frames in advance.
    engine.waiting = c
    engine.create()
    let now = 0
    engine.ctx = new Proxy(c, {
      get(ctx,key) {
        if (key === 'state') return 'running'
        if (key === 'currentTime') return now
        if (key === 'suspend') return async()=>{}
        const value = ctx[key]
        return typeof value === 'function' ? value.bind(ctx) : value
      },
    })
    // Isolate the wind, rain and roof. Keep incidental drops in the clip.
    engine.nextGull = engine.nextHorn = Infinity
    if (!clip) engine.nextDrip = Infinity
    const player = {pos:city.spawn.clone(), vel:city.spawn.clone().set(0,0,0), mode:'ground'}
    const right = player.vel.clone().set(1,0,0)
    const start = performance.now()
    const before = rays
    for (let i = 0; i < seconds*60; i++) {
      now = i/60
      // Compare fixed positions. Turn the camera around at the entrance.
      const x = now<2 ? -229 : now<4 ? -220 : now<8 ? -222 : -229
      player.pos.set(x,-2.5,-47)
      right.x = now>=6 && now<8 ? -1 : 1
      if (mode === 'awning') player.pos.set(14.3,0,now<2 || now>=8 ? -4 : -7.49)
      if (mode === 'station') {
        if (now<2 || now>=8) player.pos.set(80,-2.5,204)
        else if (now<4) player.pos.set(94,4.68,219)
        else if (now<6) player.pos.set(64,10.92,222)
        else player.pos.set(64,-2.5,219)
      }
      if (mode === 'weather') {
        player.pos.x = -220
        // Keep the same menu selection while the sky actually fades out
        // and back in. The taps should follow the sky, including in shade.
        weather.storm = Math.min(1,Math.max(0,2-now,now-6))
      }
      if (mode === 'gates') {
        player.pos.x = -220
        if (i===60 || i===120) engine.setPaused(i===60)
        if (i===180 || i===240) engine.setHidden(i===180)
        settings.volume = now>=5 && now<6 ? 0 : .8
      }
      if (clip) {
        const span = Math.min(1,Math.max(0,Math.min(now-1.4,8.6-now)/1.7))
        player.pos.x = -229 + 9*span
        right.x = 1
      }
      engine.update(1/60, 'baia', player, right)
      if (mode === 'warnings' && (i===180 || i===360)) {
        engine.warning(player.pos.clone().setX(player.pos.x+5),false)
      }
    }
    scheduled += performance.now() - start
    const takes = rays-before
    const audio = await c.startRendering()
    engine.weather.dispose()
    return {audio,takes}
  }

  if (clip) {
    const {audio} = await render(1,'bridge')
    const pcm = new Int16Array(2*audio.length)
    for (let side=0; side<2; side++) {
      const data = audio.getChannelData(side)
      for (let i=0; i<data.length; i++) pcm[i*2+side] = Math.round(32767*data[i])
    }
    let raw=''
    const bytes = new Uint8Array(pcm.buffer)
    for (let i=0; i<bytes.length; i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(raw)
  }

  const sampler = new OfflineAudioContext(2,1,rate)
  const start = performance.now()
  const buffer = roofSample(sampler)
  const setup = performance.now() - start
  let peak = 0
  for (const s of buffer.getChannelData(0)) peak = Math.max(peak,Math.abs(s))

  const result = {setup, peak, scheduled, samples:buffer.length}
  for (const [name, storm, mode] of [
    ['bridge',1,'bridge'], ['dry',0,'bridge'], ['awning',1,'awning'], ['sun',0,'awning'],
  ]) {
    const {audio,takes} = await render(storm,mode)
    result[name] = {
      open:level(audio,1,1.95), covered:level(audio,3,3.95), left:level(audio,5,5.95).balance,
      right:level(audio,7,7.95).balance, resumed:level(audio,9,9.95), rays:takes,
    }
  }
  const gates = await render(1,'gates')
  result.silent = [1,3,5].map(t => level(gates.audio,t+.35,t+.95).peak)
  result.resumed = [2,4,6].map(t => level(gates.audio,t+.45,t+.95).rms)
  result.gatedRays = gates.takes
  const warnings = await render(1,'warnings')
  result.warnings = [3,6].map(t => level(warnings.audio,t+.01,t+.08).balance)
  const weather = await render(1,'weather')
  result.transition = [1,4,8].map(t => level(weather.audio,t,t+.8).sides)
  const station = await render(1,'station')
  result.station = [1,3,5,7].map(t => level(station.audio,t,t+.95))
  result.scheduled = scheduled
  return result
}

const clip = process.argv.includes('--clip')
const server = await createServer({
  configFile:false, envDir:false, clearScreen:false, logLevel:'error', cacheDir:'.tmp/qa-audio-cache',
  optimizeDeps:{entries:['src/audio/index.ts']},
  server:{host:'127.0.0.1',port:5264,strictPort:true,hmr:false,watch:null},
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel:'chrome',headless:true,
    args:['--disable-gpu','--disable-software-rasterizer','--mute-audio','--disable-audio-output'],
  })
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'src/resources.ts')
  for (const rate of clip ? [24000] : [48000,44100]) {
    const m = await page.evaluate(measure,{rate,clip})
    if (clip) {
      const pcm = Buffer.from(m,'base64')
      const header = Buffer.alloc(44)
      header.write('RIFF')
      header.writeUInt32LE(pcm.length+36,4)
      header.write('WAVEfmt ',8)
      header.writeUInt32LE(16,16)
      header.writeUInt16LE(1,20)
      header.writeUInt16LE(2,22)
      header.writeUInt32LE(rate,24)
      header.writeUInt32LE(rate*4,28)
      header.writeUInt16LE(4,32)
      header.writeUInt16LE(16,34)
      header.write('data',36)
      header.writeUInt32LE(pcm.length,40)
      process.stdout.write(Buffer.concat([header,pcm]))
      continue
    }
    console.log(rate,JSON.stringify(m,(_,x)=>typeof x==='number'?+x.toFixed(3):x))
    assert.ok(m.peak < 1 && m.samples < 80000)
    for (const scene of [m.bridge,m.dry,m.awning,m.sun]) {
      assert.ok(scene.rays <= 1250)
      assert.ok(scene.open.rms-scene.covered.rms > 1.5 && scene.open.rms-scene.covered.rms < 10)
      assert.ok(Math.abs(scene.open.rms-scene.resumed.rms) < 1.5)
      assert.ok(scene.covered.peak < -16)
      assert.ok(scene.covered.brightness < scene.open.brightness)
    }
    assert.ok(m.bridge.left > 1 && m.bridge.right < -1)
    assert.ok(m.bridge.covered.sides > -64 && m.dry.covered.sides < -100)
    assert.ok(m.gatedRays < .75*m.bridge.rays)
    assert.ok(m.silent.every(x=>x < -100) && m.resumed.every(x=>x > -55))
    assert.ok(m.warnings[0] < -6 && m.warnings[1] > 6)
    assert.ok(m.transition[0] > -65 && m.transition[1] < -100 && m.transition[2] > -65)
    const [channel,hall,gallery,below] = m.station
    assert.ok(hall.rms < channel.rms - 2 && gallery.sides > below.sides + 5)
  }
} finally {
  try { await browser?.close() } finally { await server.close() }
}
