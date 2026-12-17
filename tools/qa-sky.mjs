import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { createServer } from 'vite'
const out='output/qa-sky/'
mkdirSync(out,{recursive:true})
let browser, server
try {
 server=await createServer({cacheDir:'.tmp/qa-sky',server:{host:'127.0.0.1',port:5259,strictPort:true,watch:null,hmr:false},envDir:false,logLevel:'error'})
 await server.listen()
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
 const p=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,360)))
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text().slice(0,400))})
 await p.goto(server.resolvedUrls.local[0]+'?qa')
 await p.waitForFunction(()=>window.lab?.game.ready,null,{timeout:50000})
 await p.getByRole('button',{name:'Jogar',exact:true}).click()
 await p.locator('#hud').waitFor()
 console.log('GPU',await p.locator('#gpu').innerText())

 for(const weather of ['sunset','night','storm']){
 const {peak,mean,frame}=await p.evaluate(weather=>{
   const {game:g,gfx:r}=window.lab
   g.active=false
   const c=g.camera.camera
   const sun=r.atmosphere.dome.material.uniforms.lightDirection.value
   const yaw=Math.atan2(-sun.x,sun.z)
   c.position.set(0,194,0)
   c.rotation.set(.23,-yaw,0,'YXZ')
   const v=document.createElement('canvas')
   v.width=1600;v.height=900
   const ctx=v.getContext('2d',{willReadFrequently:true})
   r.atmosphere.weather(weather,80,0)
   let peak=0,mean=0,frame
   for(const obj of r.scene.children) obj.visible=obj===r.atmosphere.dome
   r.atmosphere.dome.position.copy(c.position)
   for(let j=-15;j<16;j++){
     c.rotation.y=-yaw+j*.0027
     r.renderer.render(r.scene,c)
     ctx.drawImage(r.renderer.domElement,0,0,1600,900)
     const d=ctx.getImageData(730,0,140,548).data
     // Average the sharpest single-pixel bend on each scan line.
     // A vertical mip seam repeats over most rows, unlike a cloud edge.
     let worst=0
     for(let y=1;y<548;y++){
       let high=0
       for(let x=1;x<139;x++){
         const k=(y*140+x)*4
         const diff=Math.abs(d[k]*2-d[k-4]-d[k+4])
         high=Math.max(high,diff)
       }
       worst+=high
     }
     mean+=worst/547
     if(worst/547>peak){
       peak=worst/547
       frame=v.toDataURL('image/jpeg',.96).split(',')[1]
     }
   }
   return {peak,mean:mean/31,frame}
 },weather)
 console.log(weather,peak,mean)
 writeFileSync(out+weather+'.jpg',Buffer.from(frame,'base64'))
 assert.ok(peak<10,'vertical seam in '+weather)
 assert.ok(mean>.1,'missing sky image')
}
 if(errors.length)console.error(errors.slice(0,5))
 assert.equal(errors.length,0)
}finally{
 await browser?.close()
 await server?.close()
}
