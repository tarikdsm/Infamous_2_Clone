import { writeFileSync,mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { serve } from './serve.mjs'
import assert from 'node:assert/strict'

// A fresh Chrome context, the production files and regular input. No assistance from the game loop.
const {url,server}=await serve({port:0,base:'/Infamous_2_Clone/'})
const args=process.argv.slice(2)
const [quality='auto',weather='sunset']=args
const defaultGpu=args.includes('--default-gpu')
const dynamic=!args.includes('--fixed')
const height=args.includes('--4k') ? 2160 : args.includes('--1440') ? 1440 : args.includes('--720') ? 720 : 1080
const viewport={width:height*16/9,height}
const seconds=args.includes('--quick') ? 2.7 : 6
assert(['auto','low','medium','high','ultra'].includes(quality))
assert(['sunset','night','storm'].includes(weather))
let browser
function summarize(dts) {
  const total=dts.reduce((s,t)=>s+t,0)
  dts.sort((a,b)=>a-b)
  const p=x=>Number(dts[Math.floor((dts.length-1)*x)].toFixed(2))
  return {frames:dts.length,meanFps:Number((1000*dts.length/total).toFixed(1)),p50:p(.5),p95:p(.95),p99:p(.99),over25ms:dts.filter(t=>t>25).length,max:p(1)}
}
try {
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu',...(defaultGpu?[]:['--force-high-performance-gpu'])]})
  const p=await browser.newPage({viewport})
  const problems=[]
  p.on('pageerror',err=>problems.push(err.message))
  p.on('console',m=>{if(m.type()==='error') problems.push(m.text())})
  p.on('response',r=>{if(r.status()>=400) problems.push([r.status(),r.url()])})
  await p.addInitScript(settings=>localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings})),{quality,weather,dynamic,fps:true})
  await p.goto(url)
  const play=p.getByRole('button',{name:'Jogar',exact:true})
  await play.waitFor({timeout:60000})
  const startup=await p.evaluate(()=>{
    const canvas=document.querySelector('#view')
    const gl=canvas.getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {
      readyMs:Math.round(performance.now()),adapter:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',
      resources:performance.getEntriesByType('resource').length,
      payload:performance.getEntriesByType('resource').reduce((s,e)=>s+e.encodedBodySize,0),
      renderWidth:canvas.width,renderHeight:canvas.height,
      hooks:'lab' in window,
    }
  })
  assert.equal(startup.hooks,false)
  const output={chrome:browser.version(),viewport,quality,weather,dynamic,seconds,defaultGpu,startup,scenes:{}}
  console.log({quality,weather,dynamic,viewport,startup})
  const track=async name=>{
    const info=await p.evaluate(async seconds=>{
      const deltas=[]
      const frame=()=>new Promise(requestAnimationFrame)
      const start=await frame()
      let last=start
      while(last-start<seconds*1000) {
        const t=await frame()
        deltas.push(t-last)
        last=t
      }
      const text=id=>document.getElementById(id)?.innerText
      const canvas=document.getElementById('view')
      return {deltas,stats:text('stats'),area:document.getElementById('location')?.textContent,width:canvas.width,height:canvas.height}
    },seconds)
    const {deltas,...where}=info
    const metrics={...summarize(deltas),...where}
    output.scenes[name]=metrics
    console.log(name,metrics)
    assert.deepEqual(problems,[])
  }
  await play.click()
  await p.locator('#hud').waitFor()
  await p.waitForTimeout(2100)
  await track('roof')
  await p.keyboard.down('Shift')
  await p.keyboard.down('w')
  await p.waitForTimeout(1180)
  await track('cable')
  await p.keyboard.up('w')
  await p.keyboard.up('Shift')
  await p.keyboard.press('m')
  await p.locator('body[data-screen=map]').waitFor()
  await p.getByRole('button',{name:'Arenas',exact:true}).click()
  await p.getByRole('button',{name:/Largo do Mercado/}).click()
  await p.locator('#mission').waitFor()
  await p.keyboard.press('x')
  await p.waitForTimeout(300)
  await p.mouse.down({button:'left'})
  await track('combat')
  await p.mouse.up({button:'left'})
  assert.equal(await p.locator('#loss').isVisible(),false)
  // Repeatable open-water run with the port and full skyline reflected.
  const destination=async name=>{
    await p.keyboard.press('m')
    await p.locator('body[data-screen=map]').waitFor()
    await p.locator('.place').filter({hasText:name}).click()
    await p.locator('#hud').waitFor()
    await p.locator('#location').filter({hasText:name}).waitFor()
    assert.ok(await p.locator('#mission').isHidden())
  }
  await destination('Gráfica Estrela')
  await p.keyboard.press('m')
  const chart=p.locator('.cartography canvas')
  await chart.waitFor()
  const box=await chart.boundingBox()
  await chart.click({position:{x:box.width*(.5-77/564),y:box.height*(.5+236/564)}})
  await p.locator('#landing').filter({hasText:'Água'}).waitFor()
  await p.keyboard.press('Enter')
  await p.locator('#hud').waitFor()
  await p.keyboard.down('Shift')
  await p.keyboard.down('d')
  await p.waitForTimeout(610)
  await track('bay')
  await p.keyboard.up('d')
  await p.keyboard.up('Shift')
  assert.equal(output.scenes.bay.area,'Baía do Farol')
  await destination('Estação das Marés')
  await p.waitForTimeout(610)
  await track('station')
  assert.equal(output.scenes.station.area,'Estação das Marés')
  await destination('Ponte das Velas')
  await p.waitForTimeout(610)
  await track('bridge')
  assert.equal(output.scenes.bridge.area,'Ponte das Velas')
  await destination('Barca Luz da Maré')
  await p.waitForTimeout(610)
  await track('ferry')
  // A street-level vehicle with the camera facing up the active avenue.
  await destination('Gráfica Estrela')
  await p.keyboard.press('m')
  await p.locator('body[data-screen=map]').waitFor()
  await p.keyboard.press('g')
  await p.locator('#landing').waitFor()
  const street=await chart.boundingBox()
  await chart.click({position:{x:street.width*(.5+2.95/564),y:street.height*(.5+14.61/564)}})
  await p.locator('#landing').filter({hasText:'Veículo estacionado'}).waitFor()
  await p.keyboard.press('Enter')
  await p.locator('#hud').waitFor()
  await p.waitForTimeout(610)
  await track('traffic')
  await p.keyboard.press('p')
  await p.locator('body[data-screen=pause]').waitFor()
  assert.deepEqual(problems,[])
  mkdirSync('output/benchmark',{recursive:true})
  const tag=[viewport.height,quality,weather,defaultGpu?'default':'fast',dynamic?'dynamic':'fixed'].join('-')
  writeFileSync('output/benchmark/'+tag+'.json',JSON.stringify(output,null,2)+'\n')
} finally {
  await browser?.close()
  server.close()
}
