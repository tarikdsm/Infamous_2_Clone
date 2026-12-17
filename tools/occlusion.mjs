// Compare the previous full-resolution contact estimate to the Ultra pass
// at the exact same simulation tick. --timing measures the whole GPU frame.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const args=process.argv.slice(2)
const requested=args.filter(s=>!s.startsWith('--'))
const [width,height]=args.includes('--4k')?[3840,2160]:args.includes('--portrait')?[813,1445]:
  args.includes('--720')?[1280,720]:[1920,1080]
const dir='output/occlusion/'+width+'x'+height+'/'
mkdirSync(dir,{recursive:true})
const scenes=[
  ['bilheteria','sunset',60.7,4.68,187.7,-.12,-.074],
  ['salao','sunset',62,4.68,189,1.59,.018],
  ['temporal','storm',94,4.68,219,-2.75,-.25],
  ['noite','night',94,4.68,192.3,3.12,-.07],
  ['surfe','sunset',92,-2.5,204,-1.571,.054],
  ['rua','sunset',0,0,11,0,-.13],
  ['telhado','storm',-8,10,54,.16,-.17],
  ['mercado','night',-20,0,20,1.22,-.25],
  ['escada','sunset',80,2.6,177,Math.PI,.12],
  ['pulso','night',62,4.68,189,1.59,-.23],
]

// A level floor meets a wall seven metres away. The panel floats 80 cm
// in front of the wall, so its outline must not darken the wall behind it.
function fixture(){
  const {gfx,game}=window.lab
  const {renderer,film,width,height}=gfx
  const {quad,occlusion:ao}=film
  const camera=game.camera.camera.clone()
  camera.fov=56
  camera.zoom=1
  camera.near=.06
  camera.far=850
  camera.clearViewOffset()
  const Shader=ao.material.constructor
  const model=new Shader({
    vertexShader:ao.material.vertexShader,
    uniforms:{size:{value:[width,height]}},
    fragmentShader:`
      uniform vec2 size;
      void main(){
        vec2 ray=(gl_FragCoord.xy-.5*size)*(2.*tan(radians(28.))/size.y);
        float z=min(7.,1.75/max(.001,-ray.y));
        if(abs(ray.x)<.04 && abs(ray.y)<.07) z=6.2;
        gl_FragDepth=(850.-51./z)/(850.-.06);
        gl_FragColor=vec4(1.);
      }
    `,
  })
  renderer.setRenderTarget(film.hdr)
  quad.material=model
  quad.render(renderer)
  ao.draw(renderer,quad,camera,true)
  const gl=renderer.getContext(), {width:w,height:h}=ao.target
  const data=new Float32Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data)
  renderer.setRenderTarget(null)
  model.dispose()
  let outline=0,flat=0,corner=0,count=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4
    if(y>h*.4)outline=Math.max(outline,data[i])
    else if(data[i+1]<5.)flat=Math.max(flat,data[i])
    else if(data[i+1]>6.85 && data[i+1]<6.94){corner+=data[i];count++}
  }
  return {outline,flat,corner:corner/count}
}

async function timing() {
  const gl=window.lab.gfx.renderer.getContext()
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if (!ext) throw Error('Cronômetro da GPU indisponível')
  const samples=[[],[]], queue=[]
  function collect(){
    const skip=gl.getParameter(ext.GPU_DISJOINT_EXT)
    while(queue.length && (skip||gl.getQueryParameter(queue[0].q,gl.QUERY_RESULT_AVAILABLE))){
      const {q,mode}=queue.shift()
      if (!skip) samples[mode].push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
      gl.deleteQuery(q)
    }
  }
  const frame=()=>new Promise(requestAnimationFrame)
  for(let i=-24;i<192;i++){
    await frame()
    const mode=[0,1,1,0][Math.floor((i+24)/6)%4]
    if(i<0){window.paintContact(mode);continue}
    collect()
    const q=gl.createQuery()
    gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
    window.paintContact(mode)
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    queue.push({q,mode})
  }
  for(let j=0;j<120 && queue.length;j++){await frame();collect()}
  for(const {q} of queue)gl.deleteQuery(q)
  window.paintContact(1)
  return samples.map(list=>{
    list.sort((a,b)=>a-b)
    if(list.length<48)throw Error('Tempo de GPU inconclusivo')
    const at=p=>+list[Math.floor(list.length*p)].toFixed(3)
    return {n:list.length,median:at(.5),p95:at(.95)}
  })
}

const server=await createServer({
  configFile:false,envDir:false,cacheDir:'.local/ao/vite',logLevel:'error',
  server:{host:'127.0.0.1',port:5253,strictPort:true,watch:null,hmr:false},
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--enable-gpu','--force-high-performance-gpu','--mute-audio']})
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{
    if(['error','warning'].includes(m.type())){
      if(errors.length<2)console.error(m.text().slice(0,2800))
      errors.push(m.text().slice(0,280))
    }
  })
  await page.addInitScript(()=>{
    localStorage.setItem('linhaviva.save.v1',JSON.stringify({settings:{
      quality:'ultra',dynamic:false,volume:0,music:0,shake:0,
    }}))
    let seed=315
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await page.goto(server.resolvedUrls.local[0]+'?qa')
  await page.waitForFunction(()=>window.lab?.game.ready,null,{timeout:45000})
  const report=await page.evaluate(()=>{
    const {gfx,menu,game:g}=window.lab
    const ao=gfx.film.occlusion
    const warm=gfx.renderer.properties.get(ao.material).programs?.size??0
    menu.show('play')
    g.active=false
    window.paintContact=mode=>{
      ao.active=!!mode
      gfx.render(g.camera.camera,g.view.pos,g.world,0)
    }
    return {gpu:gfx.gpu,quality:gfx.quality,size:[gfx.width,gfx.height],warm,
      ao:[ao.target.width,ao.target.height],msaa:gfx.film.hdr.samples}
  })
  console.log(report)
  assert.deepEqual(errors,[])
  assert.equal(report.quality,'ultra')
  assert.ok(report.warm>0)
  assert.deepEqual(report.ao,[Math.ceil(width/2),Math.ceil(height/2)])
  for(const view of scenes){
    const [key]=view
    if(requested.length && !requested.includes(key))continue
    await page.evaluate(([name,weather,x,y,z,yaw,pitch])=>{
      const {game:g,gfx}=window.lab
      g.save.settings.weather=weather
      gfx.atmosphere.weather(weather,15,g.time)
      g.warp(g.player.pos.clone().set(x,y,z),yaw)
      g.camera.snap(g.player.pos,yaw,pitch)
      for(let i=0;i<6;i++)g.frame(1/60)
      if(name==='pulso'){
        g.effects.combat({type:'pulse',pos:g.player.pos.clone()})
        for(let i=0;i<5;i++)g.draw(1/60)
      }
      window.paintContact(1)
    },view)
    const shots=[]
    for(const mode of [0,1]){
      const {image,calls,triangles}=await page.evaluate(mode=>{
        const r=window.lab.gfx.renderer
        window.paintContact(mode)
        return {image:r.domElement.toDataURL('image/jpeg',.98).split(',')[1],
          calls:r.info.render.calls,triangles:r.info.render.triangles}
      },mode)
      shots.push({calls,triangles})
      writeFileSync(dir+key+(mode?'-novo.jpg':'-anterior.jpg'),Buffer.from(image,'base64'))
    }
    assert.equal(shots[1].calls,shots[0].calls+1)
    assert.equal(shots[1].triangles,shots[0].triangles+1)
    const result=report[key]={shots}
    // Re-evaluate the pass twice against exactly the same resolved depth.
    result.repeatedPeak=await page.evaluate(()=>{
      const {gfx,game}=window.lab
      const {film,renderer}=gfx
      const {occlusion:ao,quad}=film
      const gl=renderer.getContext(),target=ao.target
      const read=()=>{
        const mask=new Float32Array(target.width*target.height*4)
        gl.readPixels(0,0,target.width,target.height,gl.RGBA,gl.FLOAT,mask)
        return mask
      }
      renderer.setRenderTarget(target)
      const first=read()
      ao.draw(renderer,quad,game.camera.camera,true)
      const second=read()
      renderer.setRenderTarget(null)
      let peak=0
      for(let i=0;i<first.length;i+=4){
        if(first[i]!==second[i])throw Error('Duas avaliações de oclusão divergiram')
        peak=Math.max(peak,first[i])
      }
      return peak
    })
    assert.ok(result.repeatedPeak>0 && result.repeatedPeak<=.391)
    if(args.includes('--timing'))result.gpuMs=await page.evaluate(timing)
    console.log(key,JSON.stringify(result))
    assert.deepEqual(errors,[])
  }
  if(!args.includes('--quick')){
    report.checks=await page.evaluate(async()=>{
      const {menu,game:g,gfx}=window.lab
      const {scout}=await import('/src/ui/scout.ts')
      const ao=gfx.film.occlusion
      const size=()=>[ao.target.width,ao.target.height]
      const canvas=document.createElement('canvas')
      canvas.width=360;canvas.height=180
      const time=g.time
      const grid=ao.material.uniforms.rayGrid.value.clone()
      scout(g,g.city.landmarks.find(m=>m.id==='estacao'),canvas)
      const map=canvas.dataset.view==='arrival' && !!ao.pixelAngle.value && g.time===time
        && grid.equals(ao.material.uniforms.rayGrid.value)
      menu.show('photo')
      const photo=menu.photo
      photo.rig.roll=33
      photo.rig.aperture=4
      photo.rig.lens(24)
      photo.draw()
      const tele=ao.pixelAngle.value
      const output=await new Promise(resolve=>{photo.download=resolve;photo.paint(true)})
      const picture=await createImageBitmap(output)
      const png=[picture.width,picture.height]
      picture.close()
      const restored=size()
      photo.rig.lens(86)
      photo.draw()
      const wide=ao.pixelAngle.value
      const frozen=g.time===time
      menu.show('gear')
      const studio=!ao.pixelAngle.value && ao.map.value===null
      menu.show('play')
      g.active=false
      const profiles=['high','medium','low','ultra'].map(quality=>{
        gfx.settings.quality=quality
        gfx.configure()
        g.draw(0)
        return {quality,size:size(),active:!!ao.pixelAngle.value}
      })
      return {map,png,restored,frozen,studio,profiles,tele,wide}
    })
    console.log('checks',JSON.stringify(report.checks))
    assert.ok(report.checks.map && report.checks.frozen && report.checks.studio)
    assert.ok(report.checks.wide>report.checks.tele && report.checks.tele>0)
    if(width*9===height*16)assert.deepEqual(report.checks.png,[3840,2160])
    if(width<height)assert.deepEqual(report.checks.png,[2160,3840])
    assert.deepEqual(report.checks.restored,report.ao)
    assert.deepEqual(report.checks.profiles.map(s=>s.active),[false,false,false,true])
  }
  report.fixture=await page.evaluate(fixture)
  console.log('fixture',report.fixture)
  assert.ok(report.fixture.outline<.002 && report.fixture.flat<.002 && report.fixture.corner>.06)
  assert.deepEqual(errors,[])
  writeFileSync(dir+'status.json',JSON.stringify(report,null,2))
} finally {
  await browser?.close()
  await server.close()
}
