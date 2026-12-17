import { strict as assert } from 'node:assert'
import { verifyMotion } from './qa-motion.mjs'

// Start on the open north face of the Gráfica. All subsequent actions go
// through the same input and presentation pipeline as a normal session.
await verifyMotion('descent',5287,device=>{
  const {input:c,game:g,gfx,menu}=window.lab
  const {player:p,hero}=g
  const pad=device!=='keys'
  const weather=device==='ps'?'night':device==='xbox'?'storm':'sunset'
  g.save.settings.weather=weather
  hero.setHeadStyle(device==='ps'?'capuz':device==='xbox'?'visor':'trancas')
  hero.setFaceStyle(device==='ps'?'mascara':device==='xbox'?'filtro':'livre')
  gfx.atmosphere.weather(weather,20,0)
  g.warp(p.pos.clone().set(-18,10,48.85),0)
  menu.hud.resetHints()
  c.setPlaying(true)
  if(pad)window.qaPad.connect(device)
  c.poll()
  g.active=true
  const shots={},states=[],log=[]
  let frame=0,min=10,miss=0,tip=''
  const snap=name=>{shots[name]=gfx.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]}
  function step(cmd='',count=1){
    for(let j=0;j<count;j++){
      if(pad)window.qaPad.input({aim:+cmd.includes('A'),previous:+cmd.includes('L'),accept:+cmd.includes(' ')},
        [0,-cmd.includes('W'),0,0])
      else {
        c.key('KeyW',cmd.includes('W'))
        c.key('KeyZ',cmd.includes('A')&&cmd.includes('L'))
        c.key('KeyC',cmd==='C')
        c.key('Space',cmd.includes(' '))
      }
      c.poll()
      g.frame(1/60)
      menu.hud.frame(1/60)
      const name=p.settingFeet?'pivot':p.lowering?'lowering':p.mode
      if(name!==states.at(-1)){
        states.push(name)
        log.push([frame,name,...p.pos.toArray().map(x=>+x.toFixed(2))])
      }
      if(p.lowering)tip=document.querySelector('#hint').textContent
      if(!hero.root.visible)miss++
      min=Math.min(min,g.camera.distance)
      frame++
    }
  }
  step('A',1)
  step('ALW',13)
  snap('01-passo')
  step('ALW',15)
  snap('02-giro')
  step('ALW',11)
  snap('03-borda')
  step('ALW',8)
  snap('04-apoio')
  step('ALW',17)
  snap('05-pendurada')
  step('AL',27)
  snap('06-descida')
  step(device==='ps'?'L':device==='xbox'?'A':'',3)
  const y=p.pos.y
  step('',13)
  snap('07-parada')
  const released=p.mode==='climb' && Math.abs(p.pos.y-y)<.0001
  step(' ',7)
  snap('08-salto')
  step()
  g.active=false
  return {states,log,shots,min,miss,tip,released,y,controller:c.device}
}, (result,device)=>{
  console.log(device,result.states.join(' → '),result.min.toFixed(2)+' m',result.tip)
  assert.equal(result.controller,device==='xbox'?'pad':device)
  assert.deepEqual(result.states,['ground','pivot','lowering','climb','air'])
  assert.equal(result.miss,0)
  assert.ok(result.released && result.y<7.5 && result.y>6)
  assert.ok(result.min>2.1)
  assert.match(result.tip,/descendo/)
})
