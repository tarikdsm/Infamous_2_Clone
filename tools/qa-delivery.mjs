import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { serve } from './serve.mjs'

// Intercept only this local build. Do not simulate outages on a real host.
const {server,url}=await serve({port:0,base:'/Infamous_2_Clone/'})
const base=url+'?v=teste'
let browser
try {
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  async function check(pattern,permanent=false,blocked=false){
    const page=await browser.newPage({viewport:{width:1160,height:660}})
    try {
      let missed=0,documents=0,attempts=0,received=0
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('request',r=>{if(r.url()===base && r.isNavigationRequest())documents++})
      page.on('response',response=>{
        if(pattern.test(response.url()) && response.ok())received++
      })
      await page.addInitScript(blocked=>{
        if(blocked)Object.defineProperty(window,'sessionStorage',{get(){throw new Error('indisponível')}})
        if(!localStorage.getItem('outra-partida'))localStorage.setItem('outra-partida',JSON.stringify([78,51]))
      },blocked)
      let down=true
      await page.route(pattern,route=>{
        attempts++
        if(down && (!missed || permanent)){
          missed++
          return route.fulfill({status:503,contentType:'text/plain',body:'falha de teste'})
        }
        return route.continue()
      })
      await page.goto(base,{waitUntil:'commit'})
      const button=page.locator('#download button')
      if(permanent){
        await button.waitFor({timeout:12500})
        await page.waitForTimeout(1250)
        assert.equal(documents,blocked?1:2)
        assert.ok(await button.isVisible())
        assert.ok(missed>=1)
        await page.screenshot({path:'output/qa-delivery/falha-'+(blocked?'direta':'dupla')+'.png'})
        down=false
        await button.click()
      }
      await page.waitForSelector('body[data-screen=home]',{timeout:45000})
      assert.ok(missed>0,'nenhum recurso interceptado, '+pattern)
      assert.ok(received>=1 && attempts>=missed+1,'o recurso não foi recuperado')
      // A failed speculative modulepreload can be fetched again during
      // import, without a navigation. Entry failures need a fresh page.
      if(!permanent && /(?:iris|frota)-/.test(pattern.source))assert.ok(documents===1 || documents===2)
      else assert.equal(documents,permanent&&!blocked?3:2)
      assert.equal(page.url(),base)
      assert.equal(await page.evaluate(()=>localStorage.getItem('outra-partida')),'[78,51]')
      if(!blocked)assert.equal(await page.evaluate(()=>sessionStorage.getItem('linha-viva:recarregou')),null)
      assert.ok(await page.locator('#download').isHidden())
      await page.getByRole('button',{name:'Jogar',exact:true}).click()
      await page.waitForSelector('body[data-screen=play] #hud')
      assert.equal(await page.locator('#mission').isVisible(),false)
      assert.deepEqual(errors,[])
      console.log('OK •',pattern.source,{missed,attempts,received,documents},'retorno ao livre',blocked?'sem armazenamento de sessão':'')
    }finally{await page.close()}
  }
  await check(/\/assets\/index-[\w-]+\.js$/)
  await check(/\/assets\/index-[\w-]+\.css$/)
  await check(/\/assets\/app-[\w-]+\.css$/)
  await check(/\/assets\/iris-[\w-]+\.js$/)
  await check(/\/assets\/frota-[\w-]+\.js$/)
  await check(/\/assets\/porto-ambar-[\w-]+\.js$/,true)
  await check(/\/assets\/index-[\w-]+\.js$/,true,true)
}finally{
  await browser?.close()
  server.close()
}
