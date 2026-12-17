// Compare alternating samples on the same frozen scene. Reports GL execution
// using asynchronous timer queries. Use benchmark.mjs for actual frame intervals.
import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const height=Number(process.argv[2] ?? 1080)
assert([720,1080,1440,2160].includes(height),'Use 720, 1080, 1440 ou 2160')
const viewport={width:height*16/9,height}
const server=await createServer({
  cacheDir:'.tmp/gpu-run', server:{port:5234,hmr:false,watch:null}, logLevel:'error',
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const page=await browser.newPage({viewport})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())) errors.push(m.text().slice(0,510))})
  await page.addInitScript(()=>localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{quality:'ultra'}})))
  await page.goto(server.resolvedUrls.local[0]+'tools/lab.html')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  const report=await page.evaluate(async()=>{
    const {game,gfx}=window.lab
    game.pause()
    const gl=gfx.renderer.getContext(), ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!ext) throw Error('Este navegador não expõe os tempos de execução da GPU.')
    const frame=()=>new Promise(requestAnimationFrame)
    const result={gpu:gfx.gpu,quality:gfx.quality,width:gfx.width,height:gfx.height}
    const full=gfx.film.draw.bind(gfx.film)
    // Film uses the presence of the city shadow to select local occlusion.
    // Only remove its texture, so both bins keep the same contact pass.
    const noShafts={map:null}
    const stats=data=>{
      data.sort((a,b)=>a-b)
      const at=p=>Number(data[Math.floor((data.length-1)*p)]?.toFixed(3))
      return {n:data.length,p10:at(.1),median:at(.5),p95:at(.95)}
    }

    async function measure(weather,eye,focus) {
      const sunlight=weather==='sunset'
      let enabled=true
      gfx.film.draw=(scene,camera,state,shadow)=>{
        // Isolate just the wet-surface reflection or the integration along
        // the sun ray without changing any scene materials or lights.
        if(enabled) return full(scene,camera,state,shadow)
        // Clearing rainNight also makes Film infer daylight. Keep shafts off
        // when isolating wet reflections at night or in the storm.
        return full(scene,camera,sunlight?state:{...state,night:0,storm:0},noShafts)
      }
      game.save.settings.weather=weather
      gfx.atmosphere.weather(weather,20,game.time)
      game.startArena(game.city.landmarks.find(m=>m.id==='mercado'))
      const camera=game.camera.camera
      camera.position.fromArray(eye)
      camera.lookAt(...focus)
      camera.updateMatrixWorld()
      for(let i=0;i<44;i++) {
        await frame()
        enabled=i%2===0
        game.draw(1/60)
      }
      const todo=[], timings=[[],[]], cpu=[]
      let invalid=0
      function collect() {
        const skip=gl.getParameter(ext.GPU_DISJOINT_EXT)
        if(skip) invalid+=todo.length
        while(todo.length&&(skip||gl.getQueryParameter(todo[0].query,gl.QUERY_RESULT_AVAILABLE))) {
          const {query,bin}=todo.shift()
          if(!skip) timings[bin].push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6)
          gl.deleteQuery(query)
        }
      }
      for(let i=0;i<288;i++) {
        await frame()
        collect()
        const query=gl.createQuery()
        enabled=(i%24>=6 && i%24<18)
        gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
        const start=performance.now()
        game.draw(1/60)
        const cost=performance.now()-start
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        todo.push({query,bin:+enabled})
        if(enabled) cpu.push(cost)
      }
      for(let i=0;todo.length&&i<90;i++) {await frame();collect()}
      for(const {query} of todo) gl.deleteQuery(query)
      const {calls,triangles}=gfx.renderer.info.render
      return {off:stats(timings[0]),on:stats(timings[1]),cpu:stats(cpu),invalid,lost:todo.length,calls,triangles}
    }

    try {
      result.shafts=await measure('sunset',[4,1.6,20],[-14,10,4])
      result.rain=await measure('storm',[-17.25,1.1,22],[-10,1.7,17])
      result.night=await measure('night',[-17.25,1.1,22],[-10,1.7,17])
    } finally { gfx.film.draw=full }
    return result
  })
  assert.deepEqual(errors,[])
  assert.equal(report.width,viewport.width)
  assert.equal(report.height,viewport.height)
  for(const scene of [report.shafts,report.rain,report.night]) {
    assert(scene.off.n>=108 && scene.on.n>=108,'Amostras válidas insuficientes.')
    assert(scene.off.median>0 && scene.on.median>0,'Cronômetro da GPU indisponível.')
  }
  const serialized=JSON.stringify({chrome:browser.version(),...report},null,2)
  mkdirSync('output/benchmark',{recursive:true})
  writeFileSync('output/benchmark/gpu-'+height+'.json',serialized+'\n')
  console.log(JSON.stringify(report))
} finally {
  await browser?.close()
  await server.close()
}
