import { chromium } from 'playwright'
import { createServer } from 'vite'
import { strict as assert } from 'node:assert'
import { readFileSync,mkdirSync } from 'node:fs'

const folder='output/qa-photo/'
mkdirSync(folder,{recursive:true})
const server=await createServer({envDir:false,cacheDir:'.tmp/qa-photo',logLevel:'warn',server:{host:'127.0.0.1',watch:null,hmr:false,port:5227}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const page=await browser.newPage({viewport:{width:1600,height:900},acceptDownloads:true})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,384)) })
  page.on('pageerror',e=>errors.push(e.message))
  const key=k=>page.keyboard.press(k)
  const snap=name=>page.screenshot({path:folder+name+'.png'})
  const screen=name=>page.locator('body[data-screen="'+name+'"]').waitFor()
  const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
  await page.addInitScript(()=>{
    localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{quality:'ultra',weather:'night'}}))
    window.pad=null
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
  })
  await page.goto(server.resolvedUrls.local[0]+'?qa')
  await page.getByRole('button',{name:'Jogar',exact:true}).click({timeout:45000})
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.lab.game.player.mode==='wire')
  await page.waitForTimeout(340)
  await key('F2')
  await screen('photo')
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  const state=()=>page.evaluate(()=>{
    const {game:g,gfx}=window.lab
    return {mode:g.player.mode,t:g.time,yaw:g.camera.yaw,pitch:g.camera.pitch,pos:g.player.pos.toArray(),
      camera:g.camera.camera.position.toArray(),width:gfx.renderer.domElement.width,height:gfx.renderer.domElement.height,
      aperture:gfx.film.output.uniforms.lens.value.y,exposure:gfx.renderer.toneMappingExposure}
  })
  const before=await state()
  assert.equal(before.mode,'wire')
  await snap('entrada')
  await page.mouse.move(1050,328)
  await page.mouse.down()
  await page.mouse.move(615,324,{steps:22})
  await page.mouse.up()
  await page.mouse.wheel(0,-220)
  for (const k of ['ArrowDown','ArrowRight','ArrowDown','ArrowRight','ArrowDown','ArrowRight','ArrowRight','ArrowRight','ArrowRight','ArrowDown','ArrowRight']) {
    await key(k);await frame()
  }
  await page.locator('#photo-grid').waitFor()
  await snap('ajustes')
  await key('c')
  await page.locator('.photo-panel').waitFor({state:'hidden'})
  await snap('limpa')
  const download=page.waitForEvent('download')
  await key('Enter')
  const file=await download
  await file.saveAs(folder+'captura.png')
  const png=readFileSync(folder+'captura.png')
  assert(png.length>150000)
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3840,2160])
  console.log('PNG',png.length,'bytes at 3840 × 2160')
  await key('c')
  await frame()
  await key('f')
  await frame()
  await page.locator('#photo-grid').waitFor({state:'hidden'})
  await page.setViewportSize({width:1280,height:720})
  await frame()
  await snap('720')
  await page.setViewportSize({width:1600,height:900})
  await frame()
  assert.deepEqual(await state(),before)
  await key('F2')
  await screen('play')
  await frame()
  assert((await state()).t>before.t)
  await key('p')
  await screen('pause')
  await snap('pausa')
  await page.getByRole('button',{name:'Modo foto'}).click()
  await screen('photo')
  const hold=async (ids=[],axes=[0,0,0,0])=>{
    await page.evaluate(([keys,axes])=>{
      window.pad={id:'DualSense Wireless Controller',index:0,connected:true,axes,
        buttons:Array.from({length:18},(_,i)=>({pressed:keys.includes(i),value:Number(keys.includes(i))}))}
    },[ids,axes])
    await frame()
  }
  await hold()
  await hold([6],[.1,0,-.94,0])
  await page.waitForTimeout(485)
  await hold()
  await hold([13])
  await hold()
  await hold([15])
  await hold()
  await snap('controle')
  await hold([1])
  await screen('pause')
  assert.equal(await page.locator('.current').innerText().then(t=>t.toLowerCase()),'modo foto')
  await hold()
  await hold([9])
  await screen('play')
  assert.deepEqual(errors,[])
  console.log('Photo, pause, export, keyboard and virtual pad OK')
}finally{
  await browser?.close()
  await server.close()
}
