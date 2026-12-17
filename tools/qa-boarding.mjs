import { strict as assert } from 'node:assert'
import { verifyMotion } from './qa-motion.mjs'

// Only the initial street placement uses the dev API. The driver, controls,
// animation, camera, roof and launch must agree over normal game frames.
await verifyMotion('boarding',5286,device=>{
  const {game:g,input:c,menu,gfx}=window.lab
  const {hero,player:p,traffic}=g
  const van=traffic.cars.find(car=>car.kind===2 && car.track.name==='Mercado' && car.dz>.999)
  const weather=device==='ps'?'night':device==='xbox'?'storm':'sunset'
  g.save.settings.weather=weather
  gfx.atmosphere.weather(weather,20,0)
  hero.setHeadStyle(device==='ps'?'trancas':device==='xbox'?'visor':'capuz')
  hero.setFaceStyle(device==='keys'?'livre':device==='ps'?'mascara':'filtro')
  g.warp(p.pos.clone().set(van.x+1.55,0,van.z-.51),0)
  menu.hud.resetHints()
  const pad=device!=='keys'
  c.setPlaying(true)
  if(pad)window.qaPad.connect(device)
  c.poll()
  g.active=true
  // Keep one street empty. Start a stationary practice group before
  // boarding on PS and call it during the two-hand grab on keyboard.
  g.battle.configurePractice(p,g.camera.yaw,'mixed',false)
  if(device==='ps')g.toggleTraining()
  const states=[],log=[],shots={}
  const snap=name=>{shots[name]=gfx.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]}
  let step=0,min=100,missing=0,hold=0,ride=0,hint=''
  const move=(x,jump,count)=>{
    for(let j=0;j<count;j++){
      if(pad)window.qaPad.input({accept:+jump},[x,0,0,0])
      else{
        c.key('KeyA',x<0)
        c.key('KeyD',x>0)
        c.key('Space',jump)
        c.key('KeyB',hold===3)
      }
      c.poll()
      g.frame(1/60)
      menu.hud.frame(1/60)
      step++
      const state=traffic.riding&&p.mode==='ground'?'ride':p.mode
      if(state!==states.at(-1)){
        states.push(state)
        log.push([step,state,...p.pos.toArray().map(v=>+v.toFixed(3)),c.device])
      }
      if(!hero.root.visible)missing++
      min=Math.min(min,g.camera.distance)
      if(state==='mantle'){
        hold++
        if(hold===3)snap('02-apoio')
        if(hold===11)snap('03-subida')
      }
      if(state==='ride'){
        ride++
        hint ||= document.querySelector('#hint').textContent
      }
    }
  }
  move(-1,false,24)
  snap('01-porta')
  move(-1,true,11)
  move(0,false,27)
  const height=p.pos.y
  const from=van.mileage
  move(0,false,63)
  const distance=van.mileage-from
  snap('04-teto')
  move(1,true,1)
  const vz=p.vel.z
  move(1,false,16)
  snap('05-salto')
  g.active=false
  return {training:!!g.battle.sparring,states,log,shots,hold,ride,hint,height,roof:van.model.roof,distance,vz,min,missing,deviceUsed:c.device}
},(data,device)=>{
  console.log(device,data.states.join(' '),data.height.toFixed(2),'m',data.distance.toFixed(2),'m no teto')
  assert.equal(data.training,device!=='xbox')
  assert.equal(data.deviceUsed,device==='xbox'?'pad':device)
  assert.deepEqual(data.states,['ground','air','mantle','ride','air'])
  assert.equal(data.missing,0)
  assert.ok(data.min>1.5)
  assert.ok(data.hold>=15)
  assert.ok(data.ride>=60)
  assert.match(data.hint,/De carona/)
  assert.ok(Math.abs(data.height-data.roof)<.001)
  assert.ok(data.distance>1)
  assert.ok(data.vz>1)
})
