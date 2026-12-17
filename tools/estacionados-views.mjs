// Local QA: fixed eyes in vehicle space, plus two normal third-person views.
// node tools/estacionados-views.mjs --label=atual --sample [optional view names]
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const chosen=args.filter(s=>!s.startsWith('--'))
const label=args.find(a=>a.startsWith('--label='))?.split('=')[1]??'atual'
if(!/^[a-z0-9-]+$/.test(label)) throw Error('Invalid label')
const output='output/estacionados/'+label
mkdirSync(output,{recursive:true})
// An optional Vite-only control scene skips the geometry writer, while
// keeping the lighting, physics proxies and moving vehicles identical.
const empty=args.includes('--empty')
let applied=false
const server=await createServer({
  envDir:false,cacheDir:'.local/estacionados-cache',logLevel:'error',
  plugins:empty ? [{
    name:'empty-parking-control',enforce:'pre',
    transform(code,id){
      if(!id.endsWith('/src/city/fixtures.ts'))return
      const call='return parkedVehicle(layers, f)'
      assert.ok(code.includes(call))
      applied=true
      return {code:code.replace(call,'return'),map:null}
    }
  }] : [],
  server:{host:'127.0.0.1',port:5215,hmr:false,watch:null},
})
// Camera and target are expressed in metres, +z forward, +x to the left.
const views=[
  ['hatch',442,'sunset',3.55,1.19,4.22,0,.72,.44],
  ['rodas',442,'sunset',2.16,.61,1.96,.93,.39,1.33],
  ['cauda',442,'sunset',-2.95,1.48,-4.63,0,.69,-.62],
  ['hatch-noite',442,'night',3.55,1.19,4.22,0,.72,.44],
  ['hatch-chuva',442,'storm',3.55,1.19,4.22,0,.72,.44],
  ['compacto',443,'sunset',-3.18,1.08,3.77,0,.73,.65],
  ['perfil',445,'sunset',4.8,.98,.6,0,.71,0],
  ['cupe',417,'sunset',-3.19,1.21,-4.06,0,.68,-.38],
  ['retrovisor',445,'sunset',-1.75,1.4,2.46,-.86,1.05,.67],
  ['furgao',440,'sunset',3.5,1.41,4.91,0,1.12,.64],
  ['carga',422,'sunset',-3.16,1.75,-4.84,0,1.1,-.7],
  ['furgao-chuva',446,'storm',-4.34,1.37,5.53,0,1.14,.74],
  ['onibus',439,'sunset',-5.36,1.72,8.46,0,1.41,1.03],
  ['onibus-noite',439,'night',-5.36,1.72,8.46,0,1.41,1.03],
  ['onibus-chuva',439,'storm',-5.36,1.72,8.46,0,1.41,1.03],
  ['linha',436,'sunset',.32,2.23,7.11,0,1.74,4.7],
  ['traseira',399,'sunset',3.84,2.5,-8.06,0,1.5,-1.03],
  ['portas',399,'sunset',-4.78,1.67,3.3,-1,1.61,2.83],
  ['lateral',439,'sunset',8.96,2.16,1.19,0,1.42,.19],
  ['cima',436,'sunset',4.83,8.4,-5.84,0,2.31,-.3],
  ['teto',439,'sunset',0,3.1,.7,0,0,5.68,true],
  ['sombra',435,'sunset',3.88,1.65,4,0,.76,0],
  ['sol',527,'sunset',3.16,1.19,4.24,0,.73,.52],
  ['frente',399,'sunset',4.13,1.36,7.52,0,1.28,1.8],
  ['motor',397,'sunset',-3.34,1.57,5.22,0,1.05,.24],
  ['rua',445,'sunset',1.32,0,4.49,0,.86,0,true],
  ['nariz',527,'sunset',1.21,.969,3.417,.357,.627,1.953],
  ['arco',527,'sunset',1.894,.495,1.692,.95,.391,1.382],
  ['vidro',527,'sunset',2.223,1.55,.62,.85,1.214,-.046],
  ['lanterna',445,'sunset',-2.591,1.035,-2.935,-.382,.701,-1.711],
  ['ônibus-sol',512,'sunset',-4.33,1.518,8.17,0,1.48,1.36],
  ['flor',397,'sunset',3.55,1.235,-4.98,0,1.173,-1.74],
  ['estacionamento',527,'sunset',8.3,7.49,10.64,0,.71,0],
  ['panorama',439,'sunset',3.1,21,32.6,0,1.3,1],
  ['orla',529,'sunset',3.55,1.35,4.26,0,.75,.49],
  ['orla-cima',529,'sunset',1.83,5.39,2.69,0,.7,0],
  ['orla-pneu',529,'sunset',2.15,.561,1.92,.93,.37,1.33],
  ['orla-lado',529,'sunset',4.27,.91,-1.33,0,.69,-.26],
  ['orla-noite',529,'night',3.55,1.35,4.26,0,.75,.49],
  ['canal',507,'sunset',-2.81,1.22,4.39,0,.739,.53],
  ['canal-cima',507,'sunset',2.66,5.95,-2.96,0,.871,-.19],
  ['canal-pneu',507,'sunset',2.07,.579,1.865,.92,.322,1.355],
  ['canal-perfil',507,'sunset',3.89,1.09,.48,0,.678,0],
  ['canal-noite',507,'night',-2.81,1.22,4.39,0,.739,.53],
  ['canal-farois',507,'sunset',-.739,.808,3.69,-.31,.68,2],
  ['sul',527,'sunset',-3.57,.981,3.46,0,.731,.498],
  ['sul-cima',527,'sunset',1.92,5.32,-2.29,0,.855,-.18],
  ['sul-fundo',527,'sunset',3.07,1.28,-3.97,0,.745,-.411],
  ['sul-noite',527,'night',3.16,1.19,4.24,0,.73,.52],
  ['entrega',397,'sunset',-3.91,2.08,-4.37,0,1.11,-.56],
  ['entrega-pneu',397,'sunset',-2.37,.72,2.16,-.912,.436,1.708],
  ['entrega-cima',397,'sunset',2.98,6.417,3.21,0,1.48,.221],
  ['circular',399,'sunset',-3.03,1.091,6.76,-.761,1.124,3.29],
  ['circular-pneu',399,'sunset',-2.849,.701,3.343,-1.065,.489,2.867],
  ['circular-cima',399,'sunset',3.72,9.36,5.96,0,3.11,.28],
]
const results=[]
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--enable-gpu','--force-high-performance-gpu','--mute-audio']})
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  const errors=[]
  const note=(message)=>{
    if(errors.length===0)console.error(message.slice(0,1200))
    if(errors.length<3)errors.push(message.slice(0,800))
  }
  page.on('pageerror',e=>note(e.message))
  page.on('console',m=>{ if(m.type()==='error')note(m.text()) })
  await page.addInitScript(()=>localStorage.setItem('linhaviva.save.v1',JSON.stringify({
    settings:{quality:'ultra',dynamic:false,volume:0,music:0,shake:0}
  })))
  await page.goto(server.resolvedUrls.local[0]+'?qa')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  assert.equal(applied,empty)
  const info=await page.evaluate(()=>{
    const {game:g,gfx,menu}=window.lab
    menu.show('play')
    g.active=false
    g.hideHud=true
    g.audio.setPaused(true)
    return {adapter:gfx.adapter,quality:gfx.quality,resolution:[gfx.width,gfx.height]}
  })
  console.log(info)
  for(const view of views){
    const [name]=view
    if(chosen.length && !chosen.includes(name)) continue
    const state=await page.evaluate(([,id,weather,x,y,z,tx,ty,tz,playing])=>{
      const {game:g,gfx,menu}=window.lab
      const site=g.city.solids.find(s=>s.id===id&&s.kind==='vehicle')
      if(!site) throw Error('Missing parked vehicle '+id)
      const center=site.min.clone().lerp(site.max,.5)
      const vertical=site.max.z-site.min.z>site.max.x-site.min.x
      const offset=vertical?center.x:center.z
      const sign=Math.sign(offset-40*Math.round(offset/40))*(vertical?-1:1)
      const point=(u,h,v)=>center.clone().set(center.x+sign*(vertical?u:v),h,center.z+sign*(vertical?v:-u))
      const eye=point(x,y,z),target=point(tx,ty,tz)
      const feet=playing?eye:point(0,0,11)
      const yaw=Math.atan2(target.x-eye.x,eye.z-target.z)
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,15,g.time)
      g.player.teleport(feet)
      g.player.facing.set(Math.sin(yaw),0,-Math.cos(yaw))
      g.view.reset()
      g.camera.snap(feet,yaw,playing?-.36:0)
      g.spin=-yaw
      g.notice.expires=0
      for(let i=0;i<(weather==='storm'?16:4);i++)g.frame(1/60)
      if(!playing){
        const cam=g.camera.camera
        cam.position.copy(eye)
        cam.lookAt(target)
        cam.updateMatrixWorld()
        g.draw(1/60)
      }
      menu.hud.frame(1/60)
      const {calls,triangles}=gfx.renderer.info.render
      return {id,calls,triangles,mode:g.player.mode,feet:g.player.pos.toArray(),center:center.toArray()}
    },view)
    console.log(name,state.mode,state.calls,state.triangles)
    await page.screenshot({path:output+'/'+name+'.jpg',quality:96})
    const row={name,...state}
    if(args.includes('--sample') && ['hatch','onibus','rua','orla','canal','sol'].includes(name)) {
      row.samples=await page.evaluate(async()=>{
        const {game:g}=window.lab
        const durations=[]
        for(let i=0;i<92;i++){
          await new Promise(requestAnimationFrame)
          const start=performance.now()
          g.draw(1/60)
          const gl=g.graphics.renderer.getContext()
          // Read one framebuffer pixel to make this sample GPU-inclusive.
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
          if(i>=12)durations.push(performance.now()-start)
        }
        durations.sort((a,b)=>a-b)
        return {frames:durations.length,mean:durations.reduce((a,b)=>a+b)/durations.length,
          p50:durations[39],p90:durations[71]}
      })
      console.log(row.samples)
    }
    results.push(row)
  }
  assert.deepEqual(errors,[])
  writeFileSync(output+'/views.json',JSON.stringify({info,empty,results},null,2))
} finally {
  await browser?.close()
  await server.close()
}
