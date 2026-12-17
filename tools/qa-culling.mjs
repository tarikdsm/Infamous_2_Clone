// Compare raw RGBA pixels from a frozen world, including real shadow and
// reflection passes. The timed mode alternates the same two paths on the GPU.
import { strict as assert } from 'node:assert'
import { writeFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const timing=process.argv.includes('--timing')
const height=timing?1080:720
const server=await createServer({
  cacheDir:'.tmp/culling',server:{host:'127.0.0.1',port:5259,hmr:false,watch:null},logLevel:'error',envDir:false,
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const page=await browser.newPage({viewport:{width:height*16/9,height}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(['error','warning'].includes(msg.type()))errors.push(msg.text().slice(0,400))})
  await page.addInitScript(()=>localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{quality:'ultra'}})))
  await page.goto(server.resolvedUrls.local[0]+'tools/lab.html')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  const report=await page.evaluate(async timing=>{
    const {game:g,gfx}=window.lab
    g.pause()
    const meshes=g.city.root.children.filter(m=>Object.hasOwn(m,'intersectsFrustum'))
    if(!meshes.length)throw Error('Nenhum setor com recorte.')
    const methods=['intersectsFrustum','onBeforeRender','onAfterRender','onBeforeShadow','onAfterShadow']
    const sets=meshes.map(m=>methods.map(k=>m[k]))
    function select(clipped){
      for(let i=0;i<meshes.length;i++){
        const mesh=meshes[i],base=Object.getPrototypeOf(mesh)
        const range=mesh.geometry.drawRange
        if(range.start||range.count!==Infinity)throw Error('Trecho residual em '+mesh.name)
        for(let j=0;j<methods.length;j++)mesh[methods[j]]=clipped?sets[i][j]:base[methods[j]]
      }
    }
    const {renderer}=gfx
    const gl=renderer.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
    const read=buffer=>gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    const ref=new Uint8Array(width*height*4),after=new Uint8Array(ref.length),control=new Uint8Array(ref.length)
    const draw=()=>gfx.render(g.camera.camera,g.player.pos,g.world,0)
    const ext=timing?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null
    if(timing&&!ext)throw Error('Cronômetro da GPU indisponível.')
    const next=()=>new Promise(requestAnimationFrame)
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
    async function measure(){
      const queue=[],pairs=[]
      function collect(){
        const skip=gl.getParameter(ext.GPU_DISJOINT_EXT)
        while(queue.length&&(skip||gl.getQueryParameter(queue[0].q,gl.QUERY_RESULT_AVAILABLE))){
          const {q,index,pair}=queue.shift()
          if(!skip)pair[index]=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
          gl.deleteQuery(q)
        }
      }
      // Submit both paths within one presentation interval. Alternate AB
      // and BA so each sees the same number of first and second positions.
      // Pairs spanning a disjoint timer reset are discarded together.
      for(let i=-32;i<128;i++){
        await next()
        collect()
        const pair=[NaN,NaN]
        if(i>=0)pairs.push(pair)
        for(let j=0;j<2;j++){
          const index=(j+i)&1
          select(index)
          if(i<0){draw();continue}
          const q=gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
          draw()
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          queue.push({q,index,pair})
        }
      }
      for(let i=0;i<60&&queue.length;i++){await next();collect()}
      for(const {q} of queue)gl.deleteQuery(q)
      const valid=pairs.filter(pair=>pair.every(t=>Number.isFinite(t)&&t>0))
      if(valid.length<108)throw Error('Amostras insuficientes.')
      const medians=[0,1].map(i=>+median(valid.map(row=>row[i])).toFixed(4))
      return {gpu:medians,n:valid.length,delta:+median(valid.map(([a,b])=>b-a)).toFixed(4)}
    }
    const views=[]
    const marks=g.city.landmarks
    for(const [i,mark] of marks.entries()){
      const weather=['sunset','storm','night'][i%3]
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,22,g.time)
      g.travel(mark)
      const yaw=g.camera.yaw
      for(let j=0;j<(timing?1:4);j++){
        g.camera.snap(g.player.pos,yaw+j*Math.PI/2,[-.156,.04,-.62,-.24][j])
        g.draw(1/60)
        draw()
        select(false)
        draw()
        read(ref)
        const before=renderer.info.render
        const calls=[before.calls],triangles=[before.triangles]
        select(true)
        draw()
        read(after)
        calls.push(before.calls)
        triangles.push(before.triangles)
        let diff=0,peak=0,noiseA=0,noiseB=0
        for(let k=0;k<ref.length;k++){
          if(after[k]===ref[k])continue
          diff++
          peak=Math.max(peak,Math.abs(after[k]-ref[k]))
        }
        if(diff){
          draw()
          read(control)
          for(let k=0;k<ref.length;k++)if(after[k]!==control[k])noiseB++
          select(false)
          draw()
          read(control)
          for(let k=0;k<ref.length;k++)if(control[k]!==ref[k])noiseA++
        }
        const measurements=timing?await measure():{}
        views.push({mark:mark.name,weather,j,diff,peak,noiseA,noiseB,calls,triangles,...measurements})
        select(true)
        await next()
      }
    }
    return {gpu:gfx.gpu,quality:gfx.quality,width,height,sectors:meshes.length,views}
  },timing)
  assert.deepEqual(errors,[])
  assert.equal(report.height,height)
  mkdirSync('output/benchmark',{recursive:true})
  writeFileSync('output/benchmark/culling-'+height+'.json',JSON.stringify(report,null,2)+'\n')
  const sum=(k,i)=>report.views.reduce((n,v)=>n+v[k][i],0)
  const pair=k=>[0,1].map(i=>+(sum(k,i)/report.views.length).toFixed(3))
  const differences=report.views.filter(v=>v.diff)
  console.log({gpu:report.gpu,sectors:report.sectors,views:report.views.length,calls:pair('calls'),
    triangles:pair('triangles'),gpuMs:timing?pair('gpu'):undefined,changed:differences.length,
    channels:differences.reduce((n,v)=>n+v.diff,0),peak:Math.max(0,...differences.map(v=>v.peak))})
  // Even repeated identical draws can differ in the low bit of an MSAA
  // resolve. Keep the control measurements beside each changed frame.
  // Reject changes larger than 1/255 or more frequent than the two
  // identical-draw controls plus eight values per megapixel. The hard
  // cap is one in ten thousand RGB values, even on a noisy driver.
  const pixels=report.width*report.height
  for(const v of differences){
    const budget=Math.min(Math.ceil(3*pixels/10000),v.noiseA+v.noiseB+Math.ceil(pixels*8e-6))
    assert.ok(v.peak<=1 && v.diff<=budget,JSON.stringify(v))
  }
  assert.equal(report.views.length,17*(timing?1:4))
  assert.ok(sum('triangles',1)<sum('triangles',0))
} finally {
  await browser?.close()
  server.close()
}
