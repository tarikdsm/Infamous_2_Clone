// Local visual QA for the west crossing. Use --sample to compare the three
// bridge batches in the same scene, with all wires and motion kept active.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const chosen=args.filter(s=>!s.startsWith('--'))
const output='output/bridge'
mkdirSync(output,{recursive:true})
const server=await createServer({
  envDir:false,cacheDir:'.local/bridge-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5206,hmr:false,watch:null},
})
const views=[
  ['mirante','sunset'],['mirante-noite','night'],
  ['entrada','sunset',-166.1,-112,-Math.PI*.5,-.079],
  ['alimentador','sunset',-187,-110.62,-1.62,-.146],
  ['patamar','sunset',-211.9,-112,-1.468,-.1],
  ['passeio','sunset',-220,-82,Math.PI,-.083],
  ['temporal','storm',-220,-58,Math.PI,-.102],
  ['luz','night',-220,-31,Math.PI,-.105],
  ['escada','sunset',-238,-26,Math.PI*.5,.128],
  ['resgate','sunset',-227,-26,Math.PI*.5,.105,'climb'],
  ['pilar','sunset',-230,-64,.563,.136],
  ['ponte-abaixo','sunset',-211,-52,-.81,.215],
  ['lateral','sunset',-180,-126,-2.778,.115],
  ['porto','sunset',-220,70,.066,-.041],
  ['condutor','sunset',-214.8,-45,0,.11,'wire'],
  ['sela','sunset',-219,11.68,1.274,.083,'saddle'],
  ['perfil','sunset',-141,-42,-1.674,-.103,'wide'],
  ['perfil-noite','night',-141,-42,-1.674,-.103,'wide'],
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
    const state=await page.evaluate(([,weather,x,z,yaw,pitch,kind])=>{
      const {game:g,gfx,menu}=window.lab
      const mark=g.city.landmarks.find(l=>l.id==='ponte')
      g.travel(mark)
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,15,g.time)
      if(x!==undefined) {
        const foot=mark.pos.clone().set(x,g.world.groundAt(x,z,9.12,.32)?.y ?? -2.5,z)
        if(kind==='saddle') foot.y=mark.pos.y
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
      if(kind==='climb') {
        window.lab.input.key('KeyW',true)
        for(let i=0;i<19;i++)g.frame(.05)
        window.lab.input.key('KeyW',false)
      }
      for(let i=0;i<(weather==='storm'?16:5);i++)g.frame(1/60)
      if(kind==='wide'){
        // Review the full silhouette from an elevated free camera.
        const cam=g.camera.camera
        cam.position.set(x,38,z)
        cam.lookAt(-220,29,-34)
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
    if (args.includes('--sample') && ['passeio','escada'].includes(name)) {
      row.samples=await page.evaluate(async()=>{
        const {game:g,gfx}=window.lab
        const objects=g.city.root.children.filter(o=>['Ponte das Velas','Passarela da ponte','Detalhes da ponte'].includes(o.name))
        if(objects.length!==3)throw new Error('Bridge batches missing')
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
