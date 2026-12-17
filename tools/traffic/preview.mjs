import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({configFile:false,envDir:false,clearScreen:false,
  server:{host:'127.0.0.1',port:5192,strictPort:true,hmr:false,watch:null},
  cacheDir:'node_modules/.vite-traffic',optimizeDeps:{entries:['tools/traffic/preview.html']}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
try {
  const folder=process.argv.find(arg=>['before','after'].includes(arg))
  await server.listen()
  const page=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.goto('http://127.0.0.1:5192/tools/traffic/preview.html')
  await page.waitForFunction(()=>typeof window.draw==='function')
  const shot=async(name,settings)=>{
    console.log(name,await page.evaluate(x=>window.draw(x),settings))
    await page.screenshot({path:'output/traffic/'+(folder ? folder+'/' : '')+name+'.png'})
    if(errors.length) throw new Error(errors[0])
  }
  await shot('hatch',{eye:[2.33,1.37,47.88],look:[-1.12,.91,43.7],fov:32})
  await shot('courier',{eye:[-5.67,1.38,19.1],look:[-1.12,.93,14],fov:34})
  await shot('van',{eye:[-33.65,1.74,-3.33],look:[-28.66,1.18,.68],fov:32})
  await shot('taxi',{eye:[-41,1.61,75],look:[-37.6,1.06,78.8],fov:35})
  await shot('truck',{eye:[-63,1.7,74.31],look:[-68.2,1.08,78.8],fov:31})
  await shot('curve',{eye:[120.44,1.56,7.61],look:[117.5,.89,2.47],fov:36})
  await shot('wire',{eye:[-5.49,11.52,44],look:[-3.5,3.71,13.66],frames:17})
  await shot('brake',{eye:[-5.46,1.71,21.13],look:[-1.12,1.13,22.9],at:[-1.12,0,24],frames:141,show:true})
  await shot('storm',{eye:[3.28,1.2,27],look:[-1.13,.99,20.31],at:[-1.12,0,24],weather:'storm'})
  await shot('night',{eye:[-5.62,1.44,27.67],look:[-1.04,1.33,21],at:[-1.12,0,24],weather:'night'})
  await shot('landing',{eye:[4.33,3.88,25.98],look:[-1.12,2.11,20.56],at:[-1.12,3.51,20.56],frames:32,show:true,land:true,fov:33})
  await shot('driver',{eye:[2.11,1.81,23.38],look:[-1.12,1.39,21.25],at:[-1.12,0,24],fov:22})
  await shot('wheel',{eye:[1.6,.52,22.96],look:[-.18,.46,22.02],at:[-1.12,0,24],fov:39})
  await shot('profile',{eye:[5.08,1.2,20.6],look:[-1.12,1.07,20.56],at:[-1.12,0,24],fov:31})
  if(process.argv.includes('measure')) {
    console.log(JSON.stringify(await page.evaluate(()=>window.measure())))
    if(errors.length) throw new Error(errors[0])
  }
} finally {
  await browser.close()
  await server.close()
}
