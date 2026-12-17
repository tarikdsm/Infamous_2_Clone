// Exercise the integrated renderer and HUD. Drive the real simulation in exact
// steps to make screenshots of a warning, a hit and a split time reproducible.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'

const output='output/qa-visual'
mkdirSync(output,{recursive:true})
const server=await createServer({
  envDir:false,cacheDir:'.tmp/qa-visual',logLevel:'error',
  server:{host:'127.0.0.1',port:5249,hmr:false,watch:null},
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const p=await browser.newPage({viewport:{width:1600,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,1024))})
  const snap=name=>p.screenshot({path:output+'/'+name+'.png'})
  await p.goto(server.resolvedUrls.local[0]+'?qa')
  await p.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  console.log('GPU',await p.locator('#gpu').textContent())
  await p.evaluate(()=>{
    const {game:g,input,menu}=window.lab
    input.device='ps'
    menu.show('play')
    g.active=false
    g.startArena(g.city.landmarks[1])
    window.framesOfGame=n=>{
      for(let i=0;i<n;i++) {
        g.frame(.05)
        menu.hud.frame(.05)
      }
    }
  })
  const turn=await p.evaluate(()=>{
    const g=window.lab.game
    let elapsed=0
    do { window.framesOfGame(1);elapsed+=.05 }
    while(elapsed<4 && !document.querySelector('.bearing:not(.injury):not([hidden])'))
    window.framesOfGame(4)
    return {elapsed,hp:g.battle.health}
  })
  assert(turn.elapsed<4)
  await snap('aviso')
  const injury=await p.evaluate(()=>{
    const g=window.lab.game
    for(let i=0;i<95 && g.battle.health===100;i++) window.framesOfGame(1)
    const element=document.querySelector('.injury')
    const {x,z}=g.hurtDirection
    const yaw=g.camera.yaw
    const bearing=Math.atan2(x,-z)-yaw
    const match=element.style.transform.match(/rotate\(([-\d.e+]+)rad\)/)
    return {hp:g.battle.health,shown:!element.hidden,agreement:match&&Math.cos(bearing-Number(match[1]))}
  })
  console.log('Impacto',injury)
  assert(injury.hp<100 && injury.shown && injury.agreement>.999)
  await snap('dano')
  const trial=await p.evaluate(()=>{
    const {game:g,input}=window.lab
    const r=g.activities.routes[0]
    g.startChallenge(r)
    input.key('KeyW',true)
    input.key('ShiftLeft',true)
    for(let i=0;i<290 && g.activities.running;i++) window.framesOfGame(1)
    const best=g.save.records[r.id]
    g.startChallenge(r)
    input.key('KeyW',true)
    window.framesOfGame(24)
    input.key('ShiftLeft',true)
    window.framesOfGame(52)
    return {best,delta:g.ghost.delta,visible:g.ghost.root.visible,split:document.getElementById('split').innerText}
  })
  console.log('Parcial da prova',trial)
  assert(trial.best>10 && trial.best<14 && trial.delta>0 && trial.visible && trial.split.includes('atrás'))
  await snap('fantasma')
  const reflections=await p.evaluate(()=>{
    const {gfx,game}=window.lab
    const sky=gfx.atmosphere, scene=gfx.scene
    const environments=new Set()
    let strongestSwitch=0
    for(const kind of ['storm','night','sunset','night','storm','sunset']) {
      for(let frame=0;frame<215;frame++) {
        const previous=scene.environment
        sky.weather(kind,1/120,game.time)
        if(previous!==scene.environment) strongestSwitch=Math.max(strongestSwitch,scene.environmentIntensity)
        environments.add(scene.environment)
      }
    }
    return {count:environments.size, strongestSwitch, hdr:gfx.renderer.extensions.has('EXT_color_buffer_float')}
  })
  console.log('Ambientes',reflections)
  assert.equal(reflections.count,reflections.hdr?3:1)
  assert(reflections.strongestSwitch<.005)
  for(const weather of ['storm','night','sunset']) {
    await p.evaluate(weather=>{
      const {game:g,gfx}=window.lab
      g.stopChallenge()
      g.travel(g.city.landmarks[0])
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,15,g.time)
      window.framesOfGame(3)
      g.notice.expires=0
      window.framesOfGame(1)
    },weather)
    await snap(weather)
    if(weather==='storm') {
      const flash=await p.evaluate(()=>{
        const g=window.lab.game
        for(let i=0;i<90&&g.storm.flash<.2;i++) window.framesOfGame(1)
        return g.storm.flash
      })
      assert(flash>.1)
      await snap('raio')
    }
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
}
