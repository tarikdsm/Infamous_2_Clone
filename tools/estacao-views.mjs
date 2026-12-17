// Local visual QA for the ferry terminal. Use --sample to compare the three
// station batches in the same scene, with all wires and motion kept active.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const chosen=args.filter(s=>!s.startsWith('--'))
const output='output/estacao'
mkdirSync(output,{recursive:true})
const server=await createServer({
  envDir:false,cacheDir:'.local/estacao-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5209,hmr:false,watch:null},
})
const views=[
  ['chegada','sunset'],['noite','night'],['temporal','storm'],
  ['entrada','sunset',80,0,166,Math.PI,.142],
  ['escada','sunset',80,2.6,177,Math.PI,.12],
  ['perfil','sunset',142,31,254,0,0,'wide'],
  ['perfil-noite','night',133,16,248,0,0,'wide'],
  ['externa','sunset',26,10,154,0,0,'wide'],
  ['norte','sunset',34.5,16,165.5,2.03,.08],
  ['salao','sunset',62,4.68,189,1.59,.018],
  ['bilheteria','sunset',60.7,4.68,187.7,-.12,-.074],
  ['jardim','sunset',105.4,17.16,210.2,1.431,-.12],
  ['terraço','sunset',81,22.62,182,3.08,-.526],
  ['embarque','sunset',94,4.68,192.3,3.12,-.07],
  ['teto','sunset',80,22.62,186,2.66,-.434],
  ['cobertura','sunset',115,17.16,188,-1.557,.089],
  ['torre','sunset',54,31.2,187.6,2.15,-.488],
  ['surfe','sunset',92,-2.5,204,-1.571,.054],
  ['surfe-noite','night',82,-2.5,204,-1.571,.097],
  ['ponte','sunset',54,4.68,209,.34,.064],
  ['lateral','sunset',35,-2.5,204,1.571,.108],
  ['salto','sunset',45.5,7.8,203.88,Math.PI,-.095],
  ['cais','sunset',77,4.68,213,.645,-.074],
  ['fio','sunset',74.5,11,204,Math.PI,-.145,'wire'],
  ['ascensao','sunset',74.5,11,214,0,-.087,'wire'],
  ['ala-leste','sunset',110.3,4.68,189,Math.PI,.017],
  ['veranda','sunset',96,17.16,204,-1.53,-.13],
  ['descida','sunset',114.8,17.16,189,Math.PI,-.315],
  ['cais-2','sunset',70,-2.5,241,-.05,.162],
]
const results=[]
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--enable-gpu','--force-high-performance-gpu','--mute-audio']})
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{ if(m.type()==='error')errors.push(m.text().slice(0,800)) })
  await page.addInitScript(()=>localStorage.setItem('linhaviva.save.v1',JSON.stringify({
    settings:{quality:'ultra',dynamic:false,volume:0,music:0,shake:0}
  })))
  await page.goto(server.resolvedUrls.local[0]+'?qa')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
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
    const state=await page.evaluate(([,weather,x,y,z,yaw,pitch,kind])=>{
      const {game:g,gfx,menu}=window.lab
      const mark=g.city.landmarks.find(l=>l.id==='estacao')
      g.travel(mark)
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,15,g.time)
      if(x!==undefined) {
        const foot=mark.pos.clone().set(x,y,z)
        if(kind==='wire') {
          const w=g.city.wires.find(w=>w.a.x===x && w.b.x===x && w.a.z<z && w.b.z>z)
          const t=(z-w.a.z)/(w.b.z-w.a.z)
          foot.lerpVectors(w.a,w.b,t)
          foot.y+=.088-4*w.sag*t*(1-t)
        }
        if(kind!=='wide') {
          g.player.teleport(foot)
          g.player.facing.set(Math.sin(yaw),0,-Math.cos(yaw))
          g.view.reset()
          g.camera.snap(foot,yaw,pitch)
          g.spin=-yaw
        }
      }
      g.notice.expires=0
      for(let i=0;i<(weather==='storm'?16:5);i++)g.frame(1/60)
      if(kind==='wide'){
        // Review the full silhouette from an elevated free camera.
        const cam=g.camera.camera
        cam.position.set(x,y,z)
        cam.lookAt(80,11,204)
        cam.updateMatrixWorld()
        g.draw(1/60)
      }
      menu.hud.frame(1/60)
      const {calls,triangles}=gfx.renderer.info.render
      return {calls,triangles,mode:g.player.mode,feet:g.player.pos.toArray()}
    },view)
    console.log(name,state.mode,state.calls,state.triangles)
    await page.screenshot({path:output+'/'+name+'.jpg',quality:94})
    const row={name,...state}
    if (args.includes('--sample') && ['chegada','surfe'].includes(name)) {
      row.samples=await page.evaluate(async()=>{
        const {game:g,gfx}=window.lab
        const objects=g.city.root.children.filter(o=>['Estação das Marés','Galerias da estação','Detalhes da estação'].includes(o.name))
        if(objects.length!==3)throw new Error('Station batches missing')
        const masks=objects.map(o=>o.layers.mask)
        const samples=[]
        for(const shown of [true,false,false,true]) {
          objects.forEach((o,i)=>o.layers.mask=shown ? masks[i] : 0)
          const durations=[]
          let before=0
          for(let i=0;i<56;i++){
            const t=await new Promise(requestAnimationFrame)
            if(i>=8)durations.push(t-before)
            before=t
            g.frame(1/60)
          }
          const {calls,triangles}=gfx.renderer.info.render
          samples.push({shown,calls,triangles,frames:durations.length,
            mean:durations.reduce((a,b)=>a+b)/durations.length,
            median:durations.sort((a,b)=>a-b)[23]})
        }
        return samples
      })
      console.table(row.samples)
    }
    results.push(row)
  }
  assert.deepEqual(errors,[])
  writeFileSync(output+'/views.json',JSON.stringify({info,results},null,2))
} finally {
  await browser?.close()
  await server.close()
}
