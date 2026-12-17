// Fixed input and frame delivery isolate motion sampling from GPU performance.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({envDir:false,cacheDir:'.tmp/qa-cadence',logLevel:'error',server:{host:'127.0.0.1',watch:null,hmr:false,port:5272}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const p=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,384)) })
  await p.goto(server.resolvedUrls.local[0]+'tools/lab.html')
  await p.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  await p.evaluate(()=>lab.game.pause())
  for (const hz of [165,144,60,90,120]) {
    const report=await p.evaluate(hz=>{
      const {game:g,input}=window.lab
      g.startChallenge(g.activities.routes[0])
      input.key('KeyW',true)
      input.key('ShiftLeft',true)
      // Get up to speed. Probe the straight wire between the first two gates.
      for(let i=0;i<20;i++) g.frame(.1)
      const root=g.hero.root.position, physical=g.player.pos
      let last=root.z,lastStep=physical.z,cam=g.camera.camera.position.z
      const seen=[],steps=[],eyes=[]
      for(let i=0;i<Math.round(hz*.63);i++){
        g.frame(1/hz)
        seen.push((last-root.z)*hz)
        steps.push((lastStep-physical.z)*hz)
        eyes.push((cam-g.camera.camera.position.z)*hz)
        last=root.z
        lastStep=physical.z
        cam=g.camera.camera.position.z
      }
      const describe=data=>{
        const n=data.length,mean=data.reduce((s,v)=>s+v,0)/n
        const sigma=Math.sqrt(data.reduce((s,v)=>s+(v-mean)**2,0)/n)
        return {n,stops:data.filter(v=>Math.abs(v)<.001).length,mean:+mean.toFixed(2),sd:+sigma.toFixed(3)}
      }
      return {hz,physics:describe(steps),model:describe(seen),camera:describe(eyes),mode:g.player.mode}
    },hz)
    console.log(JSON.stringify(report))
    assert.equal(report.mode,'wire')
    assert.deepEqual(errors,[])
    if(!process.argv.includes('--inspect')) {
      assert.equal(report.model.stops,0)
      assert.equal(report.camera.stops,0)
      assert(report.model.sd<1.1)
      assert(report.camera.sd<1.2)
    }
  }
}finally{
  await browser?.close()
  await server.close()
}
