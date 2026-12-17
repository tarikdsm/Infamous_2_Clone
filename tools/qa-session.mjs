// Revisit the same districts and swap outfits and weather in one WebGL
// context. Cached geometry, programs and textures may grow during warmup.
import { strict as assert } from 'node:assert'
import { mkdirSync,writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({
  cacheDir:'.tmp/tour',envDir:false,server:{host:'127.0.0.1',port:5243,watch:null,hmr:false},logLevel:'error',
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,300))})
  await page.addInitScript(()=>localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{quality:'ultra'}})))
  await page.goto(server.resolvedUrls.local[0]+'tools/lab.html')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:50000})
  const report=await page.evaluate(async()=>{
    const {game:g,gfx,input}=window.lab
    g.pause()
    input.setPlaying(true)
    const gl=gfx.renderer.getContext(),info=gfx.renderer.info
    const next=()=>new Promise(requestAnimationFrame)
    const marks=g.city.landmarks
    const stats=[],modes={}
    let fights=0,frames=0,water=0
    for(let lap=0;lap<12;lap++){
      const weather=['sunset','night','storm'][lap%3]
      const head=['capuz','trancas','lenco','visor'][lap%4]
      const face=['livre','mascara','filtro'][lap%3]
      g.hero.setHeadStyle(head)
      g.hero.setFaceStyle(face)
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,20,g.time)
      for(const [i,mark] of marks.entries()){
        g.travel(mark)
        input.key('KeyW',true)
        input.key('ShiftLeft',true)
        if(i%3===1){
          g.battle.configurePractice(g.player,g.camera.yaw,'mixed',false)
          g.toggleTraining()
          if(g.battle.sparring)fights++
          input.key('KeyX',true)
          input.key('Mouse0',true)
        }
        for(let frame=0;frame<60;frame++){
          if(frame===12&&i%3===2)input.key('Space',true)
          if(frame===35)input.key('KeyQ',true)
          input.poll()
          g.frame(1/30)
          frames++
          const p=g.player
          modes[p.mode]=(modes[p.mode]||0)+1
          if(g.skimming)water++
          if(!Number.isFinite(p.pos.lengthSq()+g.camera.distance)||gl.isContextLost()){
            throw Error('Estado inválido em '+mark.name)
          }
          if(frame%12===11)await next()
        }
        input.clear()
      }
      stats.push({lap:lap+1,weather,head,face,programs:info.programs.length,
        textures:info.memory.textures,geometries:info.memory.geometries})
    }
    return {gpu:gfx.gpu,landings:marks.length*stats.length,frames,fights,modes,water,stats}
  })
  assert.deepEqual(errors,[])
  mkdirSync('output/benchmark',{recursive:true})
  writeFileSync('output/benchmark/session.json',JSON.stringify(report,null,2)+'\n')
  console.log(report.gpu,report.landings,'viagens',report.frames,'quadros',report.fights,'treinos',report.modes)
  assert.equal(report.landings,204)
  assert.equal(report.frames,12240)
  assert.equal(report.fights,72)
  assert.ok(report.modes.wire && report.modes.glide && report.modes.climb && report.water)
  for(const key of ['programs','textures','geometries']){
    const values=report.stats.map(row=>row[key])
    console.log(key,values.join(' '))
    const peak=Math.max(...values.slice(0,6))
    assert.ok(peak>0 && values.slice(6).every(value=>value>0 && value<=peak),key+' outside warmup range')
  }
} finally {
  await browser?.close()
  await server.close()
}
