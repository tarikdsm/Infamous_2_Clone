import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const out='output/qa-wardrobe'
mkdirSync(out,{recursive:true})
const server=await createServer({cacheDir:'.tmp/qa-wardrobe',server:{port:5296,hmr:false,watch:null},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
try{
  const errors=[]
  const p=await browser.newPage({viewport:{width:1600,height:900}})
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300))})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,650))}})
  p.setDefaultTimeout(22500)
  await p.goto(server.resolvedUrls.local[0]+'?qa')
  const capture=async name=>{
    await p.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<3;i++) await new Promise(requestAnimationFrame)})
    await p.screenshot({path:out+'/'+name+'.png',animations:'disabled'})
  }
  const enter=()=>p.locator('[data-action=gear]').click()
  await enter()
  const key=async k=>{
    await p.keyboard.press(k)
    await p.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)})
  }
  const selection=()=>p.locator('.suit.current').innerText()
  await key('ArrowDown')
  assert.match(await selection(),/maré/i)
  await key('e')
  assert.match(await selection(),/original/i)
  await key('ArrowDown')
  assert.match(await selection(),/rastro/i)
  await key('Enter')
  await p.locator('body[data-screen=home]').waitFor()
  await p.reload()
  await enter()
  assert.match(await selection(),/maré/i)
  await capture('cor')
  await key('e')
  assert.match(await selection(),/rastro/i)
  await key('ArrowDown')
  await key('Enter')
  await p.locator('.suit.current.locked').waitFor()
  assert.match(await p.locator('#tailor').innerText(),/0\s*\/\s*20/)
  await key('f')
  await p.waitForTimeout(620)
  const labels=['lisa','faixa','mosaico','guarda','aurora']
  for(const [i,name] of labels.entries()) {
    await p.locator('.suit').nth(i).hover()
    await p.waitForTimeout(55)
    assert.equal(await p.locator('.current').getAttribute('data-row'),String(i))
    for(const [side,angle] of [['f',.48],['b',3.51]]) {
      await p.evaluate(a=>{const s=window.lab.menu.studio;s.yaw=s.rotation=a},angle)
      await capture(name+'-'+side)
    }
  }
  for(const [width,height] of [[640,360],[800,450],[1280,720],[390,844]]) {
    await p.setViewportSize({width,height})
    await capture('layout-'+width)
    const bounds=await p.evaluate(()=>{
      const panel=document.querySelector('.wardrobe'),hint=document.querySelector('#tailor').getBoundingClientRect()
      return [panel.clientHeight,panel.scrollHeight,hint.bottom,document.querySelector('#legend').getBoundingClientRect().top]
    })
    console.log(width,bounds)
    assert.ok(bounds[2]<bounds[3],'hint behind footer')
  }
  await p.setViewportSize({width:1600,height:900})
  await key('Escape')
  // Feed three previously earned times through the same save used after a normal run.
  await p.evaluate(()=>{
    const g=window.lab.game
    for(const r of g.activities.routes)g.save.records[r.id]=r.gold
  })
  await enter()
  await key('e')
  await p.locator('.suit').last().click()
  await p.locator('body[data-screen=home]').waitFor()
  await p.reload()
  await p.locator('[data-action=play]').click()
  await p.locator('body[data-screen=play]').waitFor()
  assert.equal(await p.evaluate(()=>window.lab.game.save.settings.pattern),'aurora')
  await p.waitForTimeout(250)
  await capture('equipada')
  assert.deepEqual(errors,[])
  console.log('OK • cor e estampa persistem, amostras bloqueadas, guarda-roupa, combinação e jogo')
}finally{await browser.close();await server.close()}
