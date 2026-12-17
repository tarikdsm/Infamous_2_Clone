import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({configFile:false,envDir:false,clearScreen:false,
  server:{host:'127.0.0.1',port:5192,strictPort:true,hmr:false,watch:null},
  cacheDir:'node_modules/.vite-life',optimizeDeps:{entries:['tools/life/preview.html']}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
try {
  const folder=process.argv.find(arg=>['before','after'].includes(arg))
  await server.listen()
  const page=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.goto('http://127.0.0.1:5192/tools/life/preview.html')
  await page.waitForFunction(()=>typeof window.draw==='function')
  const shot=async(name,settings)=>{
    console.log(name,await page.evaluate(x=>window.draw(x),settings))
    await page.screenshot({path:'output/life/'+(folder ? folder+'/' : '')+name+'.png'})
    if(errors.length) throw new Error(errors[0])
  }
  if(process.argv.includes('diagnose')) {
    const view={person:[-7,0,20.7],at:[-20,0,20],fov:24,frames:0}
    await shot('tone',{...view,frames:4})
    await shot('direct',{...view,direct:true})
    await shot('unshadowed',{...view,direct:true,shadows:false})
  } else {
    await shot('market',{eye:[-22,1.62,18],look:[-5,1.28,18],at:[-20,0,20],frames:54})
    await shot('street',{eye:[-4,1.62,8.1],look:[-7,1.16,20],at:[-22,0,12],fov:43})
    await shot('close',{eye:[-5.1,1.47,14.2],look:[-7,1.18,18.3],at:[-22,0,12],fov:28})
    await shot('evade',{eye:[-3.5,1.32,11],look:[-7,.94,20],at:[-7,0,19],frames:29,alert:true})
    await shot('cable',{eye:[-6.55,11.4,23],look:[-6.5,7,-7],at:[-6.5,10,21]})
    await shot('roof',{eye:[-11,11.24,52],look:[-11.5,10.31,49],at:[-8,10,54]})
    await shot('takeoff',{eye:[-11,11.44,52],look:[-11.5,12.95,49],at:[-11,10,50],frames:24})
    await shot('flight',{eye:[-14,12.34,40],look:[-15,17.3,20],at:[-13,10,47],frames:56})
    await shot('plaza',{eye:[-20,3.11,33],look:[-20,1.4,8],at:[-20,0,30],frames:128})
    await page.evaluate(()=>window.reset())
    const at=[-20,0,20],person=[-7,0,20.7]
    await shot('cap',{person,at,fov:24,frames:4})
    await shot('bag',{person:[-18.3,0,7],at,fov:24,angle:-.6})
    await shot('bun',{person:[-10.8,0,24],at,fov:26,angle:-.42})
    await shot('worker',{person:[-29.2,0,15.5],at,fov:24,angle:.59})
    await shot('back',{person:[-10.8,0,24],at,fov:29,y:1.22,angle:2.67})
    for(let i=0;i<6;i++) await shot('stride'+i,{person,at,fov:36,angle:1.381,y:.94,d:3.4,frames:9})
    await shot('run',{person,at:[-7,0,22],fov:39,angle:1.1,y:.92,d:3.4,frames:20,alert:true})
  }
  if(process.argv.includes('measure')) {
    console.log(JSON.stringify(await page.evaluate(()=>window.measure())))
    if(errors.length) throw new Error(errors[0])
  }
} finally {
  await browser.close()
  await server.close()
}
