import { chromium } from 'playwright'
import { createServer } from 'vite'
const studio = await createServer({
  configFile:false, envDir:false, clearScreen:false,
  server:{host:'127.0.0.1',port:5192,strictPort:true,hmr:false,watch:null},
  cacheDir:'node_modules/.vite-hero', optimizeDeps:{entries:['tools/hero/studio.html','tools/hero/review.html']},
})
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
try {
  await studio.listen()
  const page = await browser.newPage({viewport:{width:1500,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{ if(msg.type()==='error') errors.push(msg.text())})
  await page.goto('http://127.0.0.1:5192/tools/hero/studio.html')
  await page.waitForFunction(()=>typeof window.draw==='function',null,{timeout:5000})
  const capture = async (name,views,cols,rows) => {
    const stats = await page.evaluate(({views,cols,rows})=>window.draw(views,cols,rows),{views,cols,rows})
    console.log(name,stats)
    await screenshot(name)
  }
  const sets = process.argv.slice(2)
  const base='output/hero/'+(sets.includes('before')?'before/':sets.includes('after')?'after/':'')
  const screenshot = async name=>{
    await page.screenshot({path:base+name+'.png'})
    if(errors.length) throw Error(errors.join('\n'))
  }
  if(!sets.length || sets.includes('body')) await capture('body',[[0],[.8],[Math.PI],[4.31]],4,1)
  if(!sets.length || sets.includes('face')) await capture('face',[[.46,1.64,1.515,1.52],[2.82,1.7,1.34,1.8]],2,1)
  if(sets.includes('modes')) {
    const views=[['ground',6.5],['wire',0],['wire',16],['dash',10],['air',6],['air',-8],['glide',8],['slam',7],['climb',6],['pole',0],['mantle',0],['down',0]]
    for(const a of [1.1,3.76])await capture('modes'+a,views.map(([m,v])=>[a,1.62,.91,5.11,m,v]),4,3)
  }
  if(sets.includes('fight')) await capture('fight',['punch','kick','pulse','drain','shoot','hit','land','ground'].flatMap(m=>[
    [1.49,1.43,.87,5.32,m],[3.7,1.57,.87,5.32,m],
  ]),4,4)
  if(sets.includes('run')) await capture('run',Array.from({length:16},(_,i)=>[i<8?1.54:3.64,1.31,.91,5.18,'ground',9,.5,60+i%8*3]),4,4)
  if(sets.includes('gait')) for(const [label,mode,speed] of [['walk','ground',1.65],['jog','ground',6.5],['balance','wire',8]]) {
    const duration=label==='walk'?46:label==='jog'?29:24
    await capture(label,Array.from({length:16},(_,i)=>[i<8?1.54:3.64,1.31,.91,5.18,mode,speed,.5,60+Math.round(i%8*duration/8)]),4,4)
  }
  if(sets.includes('details')){
    await capture('portrait',[[0,1.62,1.58,.99],[.94,1.65,1.56,1.12]],2,1)
    await capture('gloves',[[1.13,1.09,.96,1.44],[4.12,1.05,.94,1.47]],2,1)
    await capture('soles',[[1.32,.13,.17,1.07],[2.91,.26,.21,1.31]],2,1)
  }
  if(sets.includes('palettes')) await capture('palettes',['ambar','mare','brasa','nevoa'].map((p,i)=>[i%2===0?.63:2.8,1.44,1.32,2.38,'ground',0,.5,60,p]),4,1)
  if(sets.includes('turn')) {
    await capture('turn',[-.454,0,.454].map(a=>[a,1.58,1.22,2.98]),3,1)
    await capture('orbit',Array.from({length:12},(_,i)=>[i*Math.PI/6,1.58,1.22,2.98]),4,3)
  }
  if(sets.includes('surf')) {
    await page.setViewportSize({width:1800,height:960})
    const glide=(a,speed,turn=0,action)=>[a,1.64,.8,5.07,'surf',speed,turn,63,'ambar',action]
    await capture('surf',[3.14,1.46,.38].flatMap(a=>[0,10.5,22].map(s=>glide(a,s))),3,3)
    await capture('carve',[3.14,.38].flatMap(a=>[-1.6,0,1.6].map(t=>glide(a,22,t))),3,2)
    await capture('surf-actions',['shoot','pulse','punch','kick'].map(action=>glide(1.22,22,0,action)),2,2)
    await capture('surf-jump',[3.37,1.42].flatMap(a=>[0,5,10,44,50,58].map(n=>[a,1.6,.85,5.73,'surf-jump',22,0,n])),6,2)
  }
  if(sets.includes('grip')) {
    await page.setViewportSize({width:1800,height:920})
    const hold=(mode,n,a=1.64,d=5.33,y=.87,high=1.33)=>[a,high,y,d,mode,0,0,n]
    await capture('wall',[3.2,1.72].flatMap(a=>[14,18,21,24,27].map(n=>hold('wall',n,a))),5,2)
    await capture('vault',[2.7,1.61].flatMap(a=>[76,81,85,87,90,95].map(n=>hold('wall',n,a,5.24,.82))),6,2)
    await capture('post',[2.56,1.32].flatMap(a=>[21,29,65,71,77,83].map(n=>hold('shaft',n,a,5.68,.89))),6,2)
    await capture('awning',[2.97,1.67].flatMap(a=>[14,17,19,23,27,30].map(n=>hold('lip',n,a,5.37,.94))),6,2)
    await capture('corners',[...([27,28,29,35].map(n=>hold('inner',n,3.91,5.8))),
      ...([43,45,47,50].map(n=>hold('outer',n,2.62,5.63)))],4,2)
  }
  if(sets.includes('link')) {
    await page.setViewportSize({width:1800,height:920})
    await capture('link',[2.62,1.32].flatMap(a=>[0,5,12,19,26,31].map(n=>[a,1.29,.85,7.4,'link',0,0,n])),6,2)
    await capture('cable',[3.72,1.61].flatMap(a=>[-.87,-.44,0,.44,.87].map(t=>[a,1.45,.77,5.31,'cable',17.5,t])),5,2)
  }
  if(sets.includes('game')){
    await page.setViewportSize({width:1600,height:900})
    await page.goto('http://127.0.0.1:5192/tools/hero/review.html')
    await page.waitForFunction(()=>typeof window.advance==='function')
    for(const pal of ['ambar','mare','back','full']){
      await page.evaluate(id=>window.studio(id),pal)
      await screenshot('gear-'+pal)
    }
    const advance=async(label,n)=>{
      console.log(label,await page.evaluate(n=>window.advance(n),n))
      await screenshot(label)
    }
    await advance('spawn',8)
    await page.keyboard.down('w')
    await advance('start',5)
    await advance('jogging',12)
    await advance('approach',19)
    await advance('crossing',32)
    await advance('line',30)
    await page.keyboard.down('Shift')
    await advance('slide',24)
    await page.keyboard.down('Space')
    await advance('jump',16)
    await advance('glide',31)
    await page.evaluate(()=>window.cleanup())
    if(errors.length) throw Error(errors.join('\n'))
  }
} finally {
 await browser.close()
 await studio.close()
}
