// Compare the storm with and without world-space drops on a frozen frame.
// node tools/rain.mjs --timing  or  node tools/rain.mjs --720 rua abrigo
import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const requested=args.filter(a=>!a.startsWith('--'))
const timing=args.includes('--timing')
const height=args.includes('--720')?720:args.includes('--4k')?2160:1080
const dir='output/rain/'+height+'/'
mkdirSync(dir,{recursive:true})
const shots={
  rua:[[0,0,11],[.76,2.17,15],[0,1.35,-7]],
  mercado:[[-20,0,20],[-22.2,2.6,24],[-20,.98,20]],
  piso:[[-20,0,20],[-20.7,1.77,22.52],[-20,.42,20]],
  telhado:[[-8,10,54],[-6.36,12.29,57.12],[-8,10.75,53]],
  toldo:[[-22.6,0,-7.53],[-24.7,1.16,-7.48],[-20.2,1.11,-7.29]],
  marquise:[[14.3,0,-7.49],[11.6,1.47,-7.59],[18,1,-7.49]],
  porto:[[102,.77,-202],[100.24,3.13,-198.12],[102,2.28,-206]],
  abrigo:[[102,.77,-198],[102,2.2,-204],[102,.77,-204.1]],
  ponte:[[-220,7.8,-39],[-218.98,10.24,-34],[-220,8.47,-47]],
  passagem:[[-220,-2.5,-31],[-220,-.33,-25],[-220,.31,-43]],
  vao:[[-220,-2.5,-52],[-218.9,-.74,-47],[-218.9,-2.6,-47.12]],
  agua:[[48,-2.5,-224],[47,-.19,-220.7],[43,.34,-234]],
}
const server=await createServer({
  configFile:false,envDir:false,cacheDir:'.local/rain-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5253,strictPort:true,watch:null,hmr:false},
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const page=await browser.newPage({viewport:{width:height*16/9,height}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{
    if(['warning','error'].includes(m.type())){
      if(errors.length<3)console.error(m.text().slice(0,1800))
      errors.push(m.text().slice(0,280))
    }
  })
  await page.addInitScript(()=>{
    localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{quality:'ultra',dynamic:false,reduced:false}}))
    let seed=214
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  })
  await page.goto(server.resolvedUrls.local[0]+'?qa')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  const report=await page.evaluate(()=>{
    const {game:g,gfx,menu}=window.lab
    menu.show('play')
    g.active=false
    g.battle.selectArena(null)
    const rain=gfx.atmosphere.rain,r=gfx.renderer
    const warm=rain.children.map(m=>[m.name,r.properties.get(m.material).programs?.size??0])
    const uploaded=!!r.properties.get(rain.drops.material.uniforms.shelters.value).__webglTexture
    const checks=[]
    for(const weather of ['sunset','storm','night','storm']){
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,20,g.time)
      g.draw(0)
      checks.push({weather,programs:r.info.programs.length,visible:rain.visible})
    }
    g.save.settings.reduced=true
    g.draw(0)
    const quiet={impacts:rain.impacts.visible,count:rain.drops.geometry.instanceCount}
    g.save.settings.reduced=false
    g.draw(0)
    window.paintRain=(mode,dt=0)=>{
      rain.weather(g.time+dt,1)
      rain.visible=mode==='depois'||mode==='gotas'
      rain.impacts.visible=mode==='depois'
      gfx.render(g.camera.camera,g.view.pos,g.world,0)
      rain.weather(g.time,1)
    }
    return {gpu:gfx.gpu,quality:gfx.quality,size:[gfx.width,gfx.height],warm,uploaded,checks,quiet}
  })
  console.log(report)
  assert.deepEqual(errors,[])
  assert.ok(report.warm.every(([,n])=>n>0) && report.uploaded)
  assert.deepEqual(report.checks.map(a=>a.visible),[false,true,false,true])
  assert.equal(new Set(report.checks.map(a=>a.programs)).size,1,'Compiled shader on weather change')
  assert.equal(report.quiet.impacts,false)
  for(const [name,scene] of Object.entries(shots)){
    if(requested.length&&!requested.includes(name))continue
    const result=report[name]={}
    await page.evaluate(([pos,eye,target])=>{
      const {game:g}=window.lab
      g.warp(g.player.pos.clone().set(...pos),Math.atan2(target[0]-eye[0],eye[2]-target[2]))
      for(let j=0;j<5;j++)g.frame(1/30)
      const cam=g.camera.camera
      cam.position.set(...eye)
      cam.lookAt(...target)
      g.draw(0)
    },scene)
    const frames=['sem','gotas','depois']
    for(const mode of frames){
      const {img,calls,triangles}=await page.evaluate(mode=>{
        const r=window.lab.gfx.renderer
        window.paintRain(mode)
        return {img:r.domElement.toDataURL('image/jpeg',.97).split(',')[1],
          calls:r.info.render.calls,triangles:r.info.render.triangles}
      },mode)
      result[mode]={calls,triangles}
      writeFileSync(dir+name+'-'+mode+'.jpg',Buffer.from(img,'base64'))
    }
    assert.equal(result.depois.calls-result.sem.calls,2)
    assert.equal(result.gotas.calls-result.sem.calls,1)
    if(['abrigo','vao','rua','agua'].includes(name)){
      result.rainPixels=await page.evaluate(async()=>{
        const {gfx}=window.lab
        const {rainShelters,sceneShelters}=await import('/src/render/rainField.ts')
        const map=sceneShelters.get(gfx.scene)
        if(!map)throw Error('Mapa da cidade ausente')
        const blocked=rainShelters({solids:[]})
        blocked.image.data[0]=2 // opaque hit, no flat splash surface
        const canvas=document.createElement('canvas')
        canvas.width=gfx.width
        canvas.height=gfx.height
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        const frame=mode=>{
          window.paintRain(mode)
          ctx.drawImage(gfx.renderer.domElement,0,0)
          return ctx.getImageData(0,0,canvas.width,canvas.height).data
        }
        function changed(a,b){
          let count=0
          for(let i=0;i<a.length;i+=4){
            const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
            if(delta>4) count++
          }
          return count
        }
        try{
          const current=frame('sem')
          const drops=changed(current,frame('depois'))
          sceneShelters.set(gfx.scene,blocked)
          return {drops,surface:changed(current,frame('sem'))}
        }finally{
          sceneShelters.set(gfx.scene,map)
          window.paintRain('sem')
          blocked.dispose()
        }
      })
      for(const [label,count] of Object.entries(result.rainPixels)){
        assert.equal(count>0,name==='rua'||name==='agua',label+' in '+name+' = '+count)
      }
    }
    if(timing && ['rua','piso','telhado','porto','passagem','vao','agua'].includes(name)){
      result.gpu=await page.evaluate(async modes=>{
        const gl=window.lab.gfx.renderer.getContext()
        const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
        if(!ext)throw Error('Cronômetro de GPU indisponível')
        const frame=()=>new Promise(requestAnimationFrame)
        const samples=Object.fromEntries(modes.map(m=>[m,[]])),queue=[]
        function collect(){
          const skip=gl.getParameter(ext.GPU_DISJOINT_EXT)
          while(queue.length && (skip||gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE))){
            const {query,mode}=queue.shift()
            if(!skip)samples[mode].push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6)
            gl.deleteQuery(query)
          }
        }
        for(let j=-24;j<128*modes.length;j++){
          await frame()
          const mode=modes[Math.floor((j+24)/8)%modes.length]
          if(j<0){window.paintRain(mode);continue}
          collect()
          const query=gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
          window.paintRain(mode,j/90)
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          queue.push({query,mode})
        }
        for(let i=0;i<90 && queue.length;i++){await frame();collect()}
        for(const {query} of queue)gl.deleteQuery(query)
        return Object.fromEntries(modes.map(m=>{
          const times=samples[m].sort((a,b)=>a-b)
          const at=p=>+times[Math.floor(times.length*p)].toFixed(3)
          return [m,{n:times.length,median:at(.5),p95:at(.95)}]
        }))
      },frames)
    }
    console.log(name,JSON.stringify(result))
    writeFileSync(dir+'status.json',JSON.stringify(report,null,2))
    assert.deepEqual(errors,[])
  }
  report.freeze=await page.evaluate(async()=>{
    const {gfx,menu}=window.lab
    const time=()=>gfx.atmosphere.rain.drops.material.uniforms.clock.value
    const result={play:time()}
    for(const mode of ['pause','photo']){
      menu.show(mode)
      for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)
      result[mode]=time()
    }
    menu.photo.rig.roll=27
    menu.photo.draw()
    result.roll=time()
    return result
  })
  assert.equal(new Set(Object.values(report.freeze)).size,1)
  report.studio=await page.evaluate(async()=>{
    const {gfx,menu}=window.lab
    menu.show('gear')
    for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)
    return gfx.film.output.uniforms.shelters.value.image.width
  })
  assert.equal(report.studio,1,'Wardrobe must not sample city shelters')
  report.profiles=await page.evaluate(()=>{
    const {game:g,gfx,menu}=window.lab
    menu.show('play')
    g.active=false
    const rain=gfx.atmosphere.rain
    return ['low','medium','high','ultra'].map(quality=>{
      gfx.settings.quality=quality
      gfx.configure()
      g.draw(0)
      return {quality,drops:rain.drops.geometry.instanceCount,impacts:rain.impacts.visible}
    })
  })
  assert.deepEqual(report.profiles.map(a=>a.impacts),[false,false,true,true])
  assert.deepEqual(report.profiles.map(a=>a.drops),[2800,4100,5900,8200])
  assert.deepEqual(errors,[])
  writeFileSync(dir+'status.json',JSON.stringify(report,null,2))
} finally {
  await browser?.close()
  await server.close()
}
