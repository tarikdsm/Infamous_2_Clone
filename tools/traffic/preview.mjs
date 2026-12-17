import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({configFile:false,envDir:false,clearScreen:false,
  server:{host:'127.0.0.1',port:5192,strictPort:true,hmr:false},
  cacheDir:'node_modules/.vite-traffic',optimizeDeps:{entries:['tools/traffic/preview.html']}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
try {
  await server.listen()
  const page=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.goto('http://127.0.0.1:5192/tools/traffic/preview.html')
  await page.waitForFunction(()=>typeof window.draw==='function')
  const shot=async(name,settings)=>{
    console.log(name,await page.evaluate(x=>window.draw(x),settings))
    await page.screenshot({path:'output/traffic/'+name+'.png'})
    if(errors.length) throw new Error(errors[0])
  }
  await shot('hatch',{eye:[2.33,1.37,47.88],look:[-1.12,.91,43.7],fov:32})
  await shot('courier',{eye:[-5.67,1.38,19.1],look:[-1.12,.93,14],fov:34})
  await shot('van',{eye:[-29.33,1.45,6.46],look:[-28.66,1.18,.68],fov:32})
  await shot('taxi',{eye:[-41,1.61,75],look:[-37.6,1.06,78.8],fov:31})
  await shot('truck',{eye:[-63,1.7,74.31],look:[-68.2,1.08,78.8],fov:31})
  await shot('wire',{eye:[-5.49,11.52,44],look:[-3.5,3.71,13.66],frames:17})
  await shot('brake',{eye:[-5.46,1.71,21.13],look:[-1.12,1.13,22.9],at:[-1.12,0,24],frames:141,show:true})
  await shot('storm',{eye:[3.28,1.2,27],look:[-1.13,.99,20.31],at:[-1.12,0,24],weather:'storm'})
  await shot('night',{eye:[-5.62,1.44,27.67],look:[-1.04,1.33,21],at:[-1.12,0,24],weather:'night'})
  console.log(await page.evaluate(()=>window.measure()))
} finally {
  await browser.close()
  await server.close()
}
