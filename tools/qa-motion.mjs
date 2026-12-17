import { strict as assert } from 'node:assert'
import { mkdirSync,writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { installPad,ids,buttons } from './qa-pad.mjs'

// The dev harness only sets starting conditions and advances the clock. Each
// run uses the full input, physics, camera, audio, hero, post and HUD pipeline.
export async function verifyMotion(name,port,run,verify){
  const out='output/qa-'+name+'/'
  mkdirSync(out,{recursive:true})
  const server=await createServer({configFile:false,envDir:false,cacheDir:'.tmp/qa-'+name,
    server:{host:'127.0.0.1',port,strictPort:true,watch:null,hmr:false},logLevel:'error'})
  let browser
  try{
    await server.listen()
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
    for(const device of ['keys','ps','xbox']){
      const p=await browser.newPage({viewport:{width:1600,height:900}})
      const errors=[]
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
      p.on('pageerror',e=>errors.push(e.message.slice(0,360)))
      await p.addInitScript(installPad,{ids,buttons})
      await p.goto(server.resolvedUrls.local[0]+'?qa')
      await p.waitForFunction(()=>window.lab?.game.ready,null,{timeout:50000})
      await p.getByRole('button',{name:'Jogar',exact:true}).click()
      const result=await p.evaluate(run,device)
      const {shots,...data}=result
      for(const [name,jpeg] of Object.entries(shots))writeFileSync(out+device+'-'+name+'.jpg',Buffer.from(jpeg,'base64'))
      writeFileSync(out+device+'.json',JSON.stringify(data,null,2)+'\n')
      assert.deepEqual(errors,[])
      verify(data,device)
      await p.context().close()
    }
  }finally{
    await browser?.close()
    await server.close()
  }
}
