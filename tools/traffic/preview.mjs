import { chromium } from 'playwright'
import { createServer } from 'vite'
const server=await createServer({configFile:false,envDir:false,clearScreen:false,
  server:{host:'127.0.0.1',port:5192,strictPort:true,hmr:false,watch:null},
  cacheDir:'node_modules/.vite-traffic',optimizeDeps:{entries:['tools/traffic/preview.html']}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
try {
  const folder=process.argv.find(arg=>/^(before|after|fleet-[0-9a-z-]+)$/.test(arg))
  const height=Number(process.argv.find(arg=>/^height=(810|1080|1440|2160)$/.test(arg))?.slice(7)??810)
  const studio=process.argv.includes('studio')
  const profile=process.argv.includes('gpu')
  const variants=process.argv.includes('variantes')?[0,1,2,3]:[undefined]
  const angles=process.argv.find(arg=>arg.startsWith('angles='))?.slice(7).split(',')
  const include=process.argv.find(arg=>arg.startsWith('only='))?.slice(5).split(',')
  await server.listen()
  const page=await browser.newPage({viewport:{width:height*16/9,height}})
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
  if(profile) {
    console.log(JSON.stringify(await page.evaluate(()=>window.profile())))
    if(errors.length) throw new Error(errors[0])
  } else if(studio) {
    const names=['compacto','taxi','furgao','picape']
    for(const [kind,modelName] of names.entries())for(const style of variants){
      if(include && !include.includes(modelName))continue
      const name=modelName+(style===undefined?'':'-'+style)
      const h=kind===2 ? 1.17 : kind===3 ? 1 : .82
      const shotAt=(angle,eye,look=[0,h,0],fov=31,options={})=>
        (!angles||angles.includes(angle))&&shot(name+'-'+angle,{model:kind,style,eye,look,fov,...options})
      await shotAt('frente',[-3.66,h+.46,-5.14])
      if(angles){
        await shotAt('lado-direito',[5.84,h+.16,0])
        await shotAt('tres-quartos',[-3.79,h+.44,4.99])
        await shotAt('lado-rua',[-5.84,h+.16,0],undefined,31,{lod:'street'})
        await shotAt('lado-longe',[-5.84,h+.16,0],undefined,31,{lod:'far'})
        await shotAt('borrifo',[-2.67,.52,4.74],[-.38,.45,1.61],31,{weather:'storm',speed:7.33,clock:2.13})
        await shotAt('rua',[-3.66,h+.46,-5.14],undefined,31,{lod:'street'})
        await shotAt('longe',[-3.66,h+.46,-5.14],undefined,31,{lod:'far'})
        const j=kind===2?-.928:kind===3?-.49:-.345
        const eye=[1.19,1.15,1.69,1.38][kind]
        await shotAt('rosto',[-1.37,eye+.053,j-.187],[-.39,eye-.007,j-.021],24)
        await shotAt('maos',[-1.29,eye+.119,j+.068],[-.405,eye-.223,j-.369],26)
        await shotAt('retrato',[-.727,eye+.076,j-1.63],[-.388,eye-.053,j-.093],22)
        await shotAt('vigia',[.77,h+.46,3.42],[0,h+.256,.897],23,{weather:'storm'})
        await shotAt('limpadores',[.89,h+.685,-3.39],[0,h+.198,-1.04],24,{weather:'storm'})
      }
      await shotAt('lateral',[-5.84,h+.16,0])
      await shotAt('traseira',[3.29,h+.85,5.44])
      await shotAt('teto',[3.31,h+4.9,-1.92],undefined,39)
      await shotAt('chuva',[3.39,h+.39,-5.68],undefined,32,{weather:'storm'})
      await shotAt('noite',[-3.11,h+.49,5.21],undefined,31,{weather:'night',brakes:true})
      await shotAt('grade',[0,h-.16,-4.65],[0,h-.22,kind===0?-1.7:-2.06],33)
      await shotAt('porta',[-1.68,h+.39,-.83],[-.345,h+.309,kind===2?-.92:-.26],31)
      await shotAt('aro',[-2.09,.61,-2.25],[-.75,.405,-(kind===0 ? 1.16 : 1.42)],40)
      await shotAt('cabine',[-2.3,h+.72,-2.44],[-.34,h+.29,kind===2?-.85:-.3],27)
    }
  } else {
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
  }
  if(process.argv.includes('measure')) {
    console.log(JSON.stringify(await page.evaluate(()=>window.measure())))
    if(errors.length) throw new Error(errors[0])
  }
} finally {
  await browser.close()
  await server.close()
}
