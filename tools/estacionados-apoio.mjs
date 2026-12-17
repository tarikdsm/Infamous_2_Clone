// Real controller (120 Hz) and rig (60 Hz), with a fixed side camera per vehicle.
// node tools/estacionados-apoio.mjs --label=apoio [optional view names]
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const chosen=args.filter(s=>!s.startsWith('--'))
const label=args.find(a=>a.startsWith('--label='))?.split('=')[1]??'apoio'
if(!/^[a-z0-9-]+$/.test(label)) throw Error('Invalid label')
const output='output/estacionados/'+label
mkdirSync(output,{recursive:true})

const server=await createServer({
  envDir:false,cacheDir:'.local/estacionados-apoio',logLevel:'error',
  server:{host:'127.0.0.1',port:5215,hmr:false,watch:null},
})
// Name, car, starting position from the nose, lateral drift per metre,
// fraction of walking speed, simulation ticks, camera side and distance.
const views=[
  ['capo',527,.281,.12,0,0,1.87],
  ['capo-botas',527,.281,.12,0,0,-1.183],
  ['subida',527,.299,.164,.38,19,1.4],
  ['subida-passo',527,.299,.164,.38,29,-1.49],
  ['subida-alta',527,.299,.164,.38,43,1.689],
  ['teto',527,.299,.164,.38,86,2.64],
  ['corrida',527,.28,.287,1.2,19,2.55],
  ['subida-hatch',442,.256,.269,.39,22,-1.635],
  ['descida',442,1.47,.16,-.48,30,-1.734],
  ['porta-malas',435,3.983,-.205,0,0,1.867],
  ['traseira',435,4.044,-.14,-.35,17,-1.82],
  ['rampa',397,.237,.266,.38,12,1.556],
  ['rampa-alta',397,.237,.266,.38,24,1.693],
  ['teto-furgao',397,.237,.266,.38,52,-2.572],
  ['descida-furgao',440,1.47,.21,-.34,36,1.987],
  ['descida-botas',440,1.47,.21,-.34,47,1.633],
  ['rampa-lateral',397,.842,0,0,0,2.24,true],
  ['lateral',527,.825,0,0,0,1.81,true],
  ['chute',397,.379,.169,0,25,2.33,false,true],
  ['recolher',397,.38,.169,0,39,2.1,false,true],
  ['joelho',397,.38,.169,0,25,-2.3,false,true],
  ['retorno',397,.38,.169,0,39,-2.1,false,true],
  ['chute-capo',527,.375,.19,0,25,-2.66,false,true],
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

    const state=await page.evaluate(([,id,start,side,speed,ticks,d,across,kick])=>{
      const {game:g,gfx,menu}=window.lab
      const site=g.city.solids.find(s=>s.id===id&&s.kind==='vehicle')
      const center=site.min.clone().lerp(site.max,.5)
      const vertical=site.max.z-site.min.z>site.max.x-site.min.x
      const end=Math.max(site.max.z-center.z,site.max.x-center.x)
      const offset=vertical?center.x:center.z
      const sign=Math.sign(offset-40*Math.round(offset/40))*(vertical?-1:1)
      const at=(u,y,v)=>center.clone().set(center.x+sign*(vertical?u:v),y,center.z+sign*(vertical?v:-u))
      const feet=at(-side*.63,0,end-start)
      feet.y=g.world.groundAt(feet.x,feet.z,3.4).y
      const look=(across?at(1,0,.13):at(side,0,speed<0?1:-1)).sub(at(0,0,0)).normalize()
      const yaw=Math.atan2(look.x,-look.z)
      const move=look.clone().multiplyScalar(Math.min(1,Math.abs(speed)))
      const idle={move:move.clone().set(0,0,0),look,sprint:false,jumpPressed:false,jumpHeld:false,
        dashPressed:false,slamPressed:false,drop:false}
      const input={...idle,move,sprint:Math.abs(speed)>1}
      const p=g.player
      p.teleport(feet)
      p.facing.copy(look)
      g.cut=true
      g.view.reset()
      g.camera.snap(feet,yaw,0)
      g.spin=-yaw
      g.notice.expires=0
      g.lastLand=0
      g.launchedAt=-50
      g.accumulator=.57/120
      const cam=g.camera.camera
      for(let i=-16;i<=ticks;i++){
        const dt=1/120
        g.view.beforeTick()
        g.time+=dt
        p.step(i<1?idle:input,dt)
        g.battle.action=kick && i>=0?'kick':undefined
        if(kick){
          g.battle.attackDir.copy(look)
          g.battle.age=i*dt
        }
        cam.position.copy(at(d,0,.621*Math.abs(d))).sub(at(0,0,0)).add(p.pos)
        cam.position.y=p.pos.y+.55*Math.abs(d)
        const target=p.pos.clone()
        target.y+=Math.max(.193,(Math.abs(d)-1)*.41)
        cam.lookAt(target)
        cam.updateMatrixWorld()
        if(i%2===0 || i===ticks)g.draw(i%2===0?2*dt:dt)
      }
      menu.hud.frame(1/60)
      const boots=['leftFoot','rightFoot'].map(k=>g.hero.sockets[k].getWorldPosition(center).toArray())
      return {id,mode:p.mode,feet:p.pos.toArray(),boots}
    },view)
    console.log(name,state.mode,state.feet[1])
    assert.equal(state.mode,'ground')
    await page.screenshot({path:output+'/'+name+'.jpg',quality:96})
    results.push({name,...state})
  }
  assert.deepEqual(errors,[])
  writeFileSync(output+'/views.json',JSON.stringify({info,results},null,2))
} finally {
  await browser?.close()
  await server.close()
}
