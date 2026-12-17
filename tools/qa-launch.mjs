// Real game, camera, HUD and renderer with controlled frame intervals.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'

const dir='output/qa-launch/'
mkdirSync(dir,{recursive:true})
const server=await createServer({cacheDir:'.tmp/qa-launch',envDir:false,server:{host:'127.0.0.1',port:5315,hmr:false,watch:null},logLevel:'error'})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const p=await browser.newPage({viewport:{width:1600,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,400))})
  await p.goto(server.resolvedUrls.local[0]+'?qa')
  await p.waitForFunction(()=>window.lab?.game.ready,null,{timeout:40000})
  for(const preset of ['keys','ps','xbox','storm','race']) {
    const {shots,...out}=await p.evaluate(preset=>{
      const {game:g,menu,input:c,gfx}=window.lab
      const ps=preset==='ps',pad=ps||preset==='xbox'
      const device=ps?'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)':'Xbox Wireless Controller'
      const unit={mapping:'standard',id:device,connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false}))}
      const saved=navigator.getGamepads
      navigator.getGamepads=()=>pad?[unit]:[]
      g.save.settings.weather=preset==='storm'?'storm':pad?'night':'sunset'
      gfx.atmosphere.weather(g.save.settings.weather,7,0)
      g.travel(g.city.landmarks[0])
      if(preset==='race') g.startChallenge(g.activities.routes[0])
      if(menu.screen!=='play') menu.show('play')
      g.active=true
      g.notice.expires=0
      const shots={}
      const key=(code,button,down)=>{
        if(pad) unit.buttons[button]={value:down?1:0,pressed:down}
        else c.key(code,down)
      }
      const run=n=>{
        for(let i=0;i<n;i++) {
          c.poll()
          g.frame(1/30)
          menu.hud.frame(1/30)
        }
      }
      const snap=name=>{
        shots[name]=gfx.renderer.domElement.toDataURL('image/png').split(',')[1]
      }
      run(2)
      if(pad) unit.axes[1]=-1
      else c.key('KeyW',true)
      run(29)
      if(pad) unit.axes[1]=0
      else c.key('KeyW',false)
      run(5)
      const start=g.player.mode
      key('KeyR',3,true)
      run(4)
      const hint=document.querySelector('#hint')?.textContent??''
      const y=g.player.pos.y, energy=g.battle.energy
      key('Space',4,true)
      run(2)
      const cost=energy-g.battle.energy
      const speed=g.player.vel.y
      const deviceUsed=c.device
      if(pad) key('Space',4,false)
      key('KeyR',3,false)
      let top=g.player.pos.y, minDistance=g.camera.distance
      const screen=[]
      for(let i=2;i<40;i++) {
        if(pad && i===14) key('Space',0,true)
        run(1)
        top=Math.max(top,g.player.pos.y)
        minDistance=Math.min(minDistance,g.camera.distance)
        if(i<24) {
          const head=g.player.pos.clone()
          head.y+=2
          screen.push(head.project(g.camera.camera).y)
        }
        if(i===3||i===7||i===14||i===35) snap(String(i))
      }
      const end=g.player.mode
      key('Space',0,false)
      navigator.getGamepads=saved
      g.active=false
      c.clear()
      return {shots,start,end,hint,speed,height:top-y,energy,cost,deviceUsed,minDistance,peakFrame:Math.max(...screen)}
    },preset)
    for(const [name,data] of Object.entries(shots)) writeFileSync(dir+preset+'-'+name+'.png',Buffer.from(data,'base64'))
    console.log(preset,out)
    assert.equal(out.start,'wire')
    if(preset!=='race') {
      assert.match(out.hint,/Ascensão/)
      assert.equal(out.cost,25)
      assert(out.height>15.8&&out.height<16.4)
      assert(out.speed>26)
      assert.equal(out.end,'glide')
      assert(out.peakFrame<.92 && out.minDistance>1)
    } else {
      assert.doesNotMatch(out.hint,/Ascensão/)
      assert(out.speed<17&&out.height<7)
      assert.equal(out.cost,0)
    }
    assert.deepEqual(errors,[])
  }
} finally {
  await browser?.close()
  await server.close()
}
