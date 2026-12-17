import { strict as assert } from 'node:assert'
import { verifyMotion } from './qa-motion.mjs'

await verifyMotion('wall',5256,device=>{
  const {input:c,game:g,gfx,menu}=window.lab
  const pad=device!=='keys'
  const hero=g.hero,p=g.player
  const weather=device==='ps'?'night':device==='xbox'?'storm':'sunset'
  g.save.settings.weather=weather
  hero.setHeadStyle(device==='ps'?'trancas':device==='xbox'?'visor':'capuz')
  gfx.atmosphere.weather(weather,20,0)
  c.setPlaying(true)
  if(pad)window.qaPad.connect(device)
  c.poll()
  g.active=true
  const shots={},log=[],states=[],miss=[]
  const snap=name=>{shots[name]=gfx.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]}
  const point=(x,y,z)=>p.pos.clone().set(x,y,z)
  const warp=(x,z)=>{
    g.warp(point(x,0,z),Math.PI/2)
    menu.hud.resetHints()
  }
  let min=100,steps=0,deviceUsed,hint
  const move=(combo,frames=1)=>{
    let changed=false
    for(let j=0;j<frames;j++){
      if(pad)window.qaPad.input({back:+combo.includes('Q'),accept:+combo.includes(' '),sprint:+combo.includes('+')},
        [+combo.includes('D')-+combo.includes('A'),-combo.includes('W'),0,0])
      else{
        for(const k of 'WADQ')c.key('Key'+k,combo.includes(k))
        c.key('ShiftLeft',combo.includes('+'))
        c.key('Space',combo.includes(' '))
      }
      c.poll()
      g.frame(1/60)
      menu.hud.frame(1/60)
      const state=p.wallRunning?'wall':p.mode
      if(state!==states.at(-1)){
        states.push(state)
        log.push([steps,state,...p.pos.toArray().map(n=>+n.toFixed(2)),p.wireId])
        changed=true
      }
      if(p.wallRunning){
        deviceUsed=c.device
        hint=document.querySelector('#hint').textContent
        if(!hero.root.visible)miss.push(steps)
        min=Math.min(g.camera.distance,min)
      }
      steps++
    }
    return changed
  }
  const until=(cmd,done)=>{
    for(let i=0;i<100&&!done();i++)move(i&&pad?cmd.replace('+',''):cmd)
    if(!done())throw Error('timeout '+cmd+' '+JSON.stringify(log))
  }
  const fast=cmd=>pad?cmd:cmd+'+'
  warp(-30,46.7)
  until('D+',()=>p.mode==='climb'&&p.pos.y>=7)
  snap('01-subida')
  move(fast('WQ'),6)
  snap('02-parede')
  move(fast('W'),12)
  snap('03-passada')
  move(fast('A '),14)
  snap('04-salto')
  move(fast('WQ'))
  move(fast('W'),5)
  snap('05-impulso')
  until(fast('W'),()=>p.mode==='wire')
  move(fast('W'),4)
  snap('06-fio')
  const wire=p.wireId
  move('')
  warp(-147.5,-140)
  until('A+',()=>p.mode==='climb'&&p.pos.y>3.1)
  const first=p.grip.id
  move(fast('WQ'),8)
  snap('07-beco')
  move(fast('W'),10)
  move(fast('D '))
  until(fast('D'),()=>p.mode==='climb')
  const second=p.grip.id
  move(fast('A '))
  until(fast('A'),()=>p.mode==='climb')
  const third=p.grip.id
  snap('08-volta')
  move('')
  g.active=false
  return {log,states,miss,min,hint,deviceUsed,wire,first,second,third,shots}
}, (data,device)=>{
  console.log(device, data.states.join(' '),data.wire,data.min.toFixed(2),'m')
  assert.equal(data.deviceUsed,device==='xbox'?'pad':device)
  assert.deepEqual(data.miss,[])
  assert.ok(data.min>3)
  assert.match(data.hint,/Saltar da parede/)
  assert.deepEqual(data.states.slice(0,7),['ground','climb','wall','air','dash','air','wire'])
  assert.equal(data.wire,73)
  assert.notEqual(data.first,data.second)
  assert.equal(data.first,data.third)
})
