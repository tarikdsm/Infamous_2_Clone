// Paired captures, without advancing physics between the two versions.
// node tools/mirror.mjs --timing  or  node tools/mirror.mjs chuva barco
import { strict as assert } from 'node:assert'
import { mkdirSync,writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const timing=args.includes('--timing')
const requested=args.filter(s=>!s.startsWith('--'))
const height=args.includes('--4k')?2160:1080
const output='output/mirror/'+height+(args.includes('--repeat')?'-repeat/':'/')
mkdirSync(output,{recursive:true})
const scenes={
  barco:[-48,-2.5,245,-.37,30,'sunset'],
  terminal:[101,-2.5,-172,0,6,'sunset'],
  carga:[-38,-2.5,224,-.97,4,'night'],
  cidade:[2,-2.5,226,0,22,'sunset'],
  luzes:[2,-2.5,226,0,22,'night'],
  chuva:[143,-2.5,-184,1.18,31,'storm'],
  sol:[-34,-2.5,210,Math.PI*.68,38,'sunset'],
  foto:[114,45.81,-204,Math.PI,1,'sunset'],
  margem:[32,-2.5,258,Math.PI,16,'sunset'],
  centro:[-20,0,20,0,1,'sunset'],
}
const server=await createServer({configFile:false,envDir:false,cacheDir:'.tmp/qa-mirror',logLevel:'error',
  server:{host:'127.0.0.1',port:5253,strictPort:true,watch:null,hmr:false}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const page=await browser.newPage({viewport:{width:height*16/9,height}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{
    if(['error','warning'].includes(m.type())) {
      if(errors.length<4) console.error(m.text().slice(0,1800))
      errors.push(m.text().slice(0,320))
    }
  })
  await page.addInitScript(()=>{
    localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{quality:'ultra',dynamic:false}}))
    let seed=107
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  })
  await page.goto(server.resolvedUrls.local[0]+'?qa')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  const report=await page.evaluate(()=>{
    const {game:g,gfx,menu}=window.lab
    menu.show('play')
    g.active=false
    const mirror=gfx.mirror
    const original=mirror.render.bind(mirror)
    window.reflect=true
    window.captures=0
    const draw=gfx.renderer.render.bind(gfx.renderer)
    gfx.renderer.render=(scene,camera)=>{
      if(camera===mirror.view.camera) window.captures++
      return draw(scene,camera)
    }
    mirror.render=(gl,scene,eye,enabled)=>original(gl,scene,eye,enabled && window.reflect)
    return {gpu:gfx.gpu,quality:gfx.quality,size:[gfx.width,gfx.height]}
  })
  console.log(report)
  assert.match(report.gpu,/RTX/)
  assert.equal(report.quality,'ultra')
  for(const [name,scene] of Object.entries(scenes)) {
    if(requested.length && !requested.includes(name)) continue
    report[name]=await page.evaluate(([x,y,z,yaw,steps,weather])=>{
      const {game:g,gfx,input:c}=window.lab
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,20,0)
      g.battle.selectArena(x===-20 && z===20?'mercado':null)
      g.warp(g.player.pos.clone().set(x,y,z),yaw)
      c.setPlaying(true)
      if(steps>10) {c.key('KeyW',true); c.key('ShiftLeft',true)}
      window.reflect=false
      for(let i=0;i<steps;i++) g.frame(1/30)
      c.clear()
      const programs=gfx.renderer.info.programs.length
      window.reflect=true
      g.draw(0)
      return {programs,after:gfx.renderer.info.programs.length,eye:g.camera.camera.position.toArray()}
    },scene)
    for(const on of [false,true]) {
      const label=on?'depois':'antes'
      const {frame,stats}=await page.evaluate(on=>{
        const {game:g,gfx}=window.lab
        window.reflect=on
        window.captures=0
        g.draw(0)
        const r=gfx.renderer
        return {frame:r.domElement.toDataURL('image/jpeg',.97).split(',')[1],
          stats:{passes:window.captures,calls:r.info.render.calls,triangles:r.info.render.triangles}}
      },on)
      report[name][label]=stats
      assert.equal(stats.passes,+(on && name!=='centro'))
      writeFileSync(output+name+'-'+label+'.jpg',Buffer.from(frame,'base64'))
    }
    if(timing && ['barco','centro','luzes','chuva','terminal'].includes(name)) {
      report[name].cost=await page.evaluate(async()=>{
        const {game:g,gfx}=window.lab
        const gl=gfx.renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
        if(!ext) throw Error('Cronômetro indisponível')
        const frame=()=>new Promise(requestAnimationFrame)
        const gpu=[[],[]],cpu=[[],[]],todo=[]
        function collect(){
          const skip=gl.getParameter(ext.GPU_DISJOINT_EXT)
          while(todo.length && (skip || gl.getQueryParameter(todo[0].query,gl.QUERY_RESULT_AVAILABLE))){
            const {query,i}=todo.shift()
            if(!skip)gpu[i].push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6)
            gl.deleteQuery(query)
          }
        }
        for(let j=-40;j<240;j++) {
          await frame()
          window.reflect=((j+45)%20)<10
          if(j<0) {g.draw(0);continue}
          collect()
          const i=+window.reflect,query=gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
          const start=performance.now()
          g.draw(0)
          cpu[i].push(performance.now()-start)
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          todo.push({query,i})
        }
        for(let j=0;j<100 && todo.length;j++){await frame();collect()}
        for(const {query} of todo)gl.deleteQuery(query)
        const stats=data=>{
          data.sort((a,b)=>a-b)
          return {n:data.length,p50:+data[data.length>>1]?.toFixed(3),p95:+data[Math.floor(data.length*.95)]?.toFixed(3)}
        }
        return {gpu:gpu.map(stats),cpu:cpu.map(stats)}
      })
    }
    console.log(name,JSON.stringify(report[name]))
    writeFileSync(output+'status.json',JSON.stringify(report,null,2))
    assert.deepEqual(errors,[])
  }
  if(timing){
    report.travel=await page.evaluate(async()=>{
      const {game:g,input,gfx}=window.lab
      const tick=()=>new Promise(requestAnimationFrame)
      g.battle.selectArena(null)
      g.warp(g.player.pos.clone().set(2,-2.5,226),0)
      input.key('KeyW',true)
      input.key('ShiftLeft',true)
      window.reflect=true
      const start=gfx.renderer.info.programs.length
      const times=[]
      let previous=await tick()
      window.captures=0
      for(let j=0;j<192;j++) {
        if(j===10) g.save.settings.weather='night'
        if(j===65) g.save.settings.weather='storm'
        if(j===135) g.save.settings.weather='sunset'
        g.frame(1/90)
        const now=await tick()
        times.push(now-previous)
        previous=now
      }
      input.clear()
      times.sort((a,b)=>a-b)
      return {start,end:gfx.renderer.info.programs.length,captures:window.captures,
        fps:Math.round(times.length*1000/times.reduce((s,t)=>s+t)),max:+times.at(-1).toFixed(2),
        p95:+times[Math.floor(.95*times.length)].toFixed(2)}
    })
    console.log('Viagem',report.travel)
    assert.equal(report.travel.captures,192)
  }
  const {idle,shot}=await page.evaluate(async()=>{
    const {game:g,menu,input}=window.lab
    g.warp(g.player.pos.clone().set(101,-2.5,-172),0)
    window.reflect=true
    g.draw(0)
    const result={}
    input.clear()
    for(const screen of ['pause','map','photo']){
      menu.show(screen)
      for(let i=0;i<3;i++) await new Promise(requestAnimationFrame)
      window.captures=0
      for(let i=0;i<10;i++) await new Promise(requestAnimationFrame)
      result[screen]=window.captures
    }
    menu.photo.rig.roll=32
    menu.photo.draw()
    result.rotating=window.captures
    return {idle:result,shot:g.graphics.renderer.domElement.toDataURL('image/jpeg',.97)}
  })
  console.log('Pausa',idle)
  assert.deepEqual(idle,{pause:0,map:0,photo:0,rotating:1})
  writeFileSync(output+'rolagem.jpg',Buffer.from(shot.split(',')[1],'base64'))
  assert.deepEqual(errors,[])
  writeFileSync(output+'status.json',JSON.stringify({...report,idle},null,2))
} finally {
  await browser?.close()
  await server.close()
}
