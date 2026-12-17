import { strict as assert } from 'node:assert'
import { verifyMotion } from './qa-motion.mjs'

// Run straight off the ten-metre roof. Only the initial location and clock
// are set by the harness. The camera and character use the real fall.
await verifyMotion('roll',5289,device=>{
  const {input:c,game:g,gfx}=window.lab
  const {player:p,hero}=g
  const pad=device!=='keys'
  const weather=device==='ps'?'night':device==='xbox'?'storm':'sunset'
  g.save.settings.weather=weather
  hero.setHeadStyle(device==='ps'?'capuz':device==='xbox'?'lenco':'trancas')
  hero.setFaceStyle('livre')
  gfx.atmosphere.weather(weather,20,0)
  g.warp(p.pos.clone().set(-29,10,56),0)
  c.setPlaying(true)
  if(pad)window.qaPad.connect(device)
  g.active=true
  const shots={},states=[],positions=[],events=[]
  const point=p.pos.clone()
  const snap=name=>{shots[name]=gfx.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]}
  let fall=0,contact=-1,minY=10,headAt=10,miss=0,minDistance=10
  for(let i=0;i<164;i++){
    if(pad)window.qaPad.input({sprint:+(i===0)},[0,-1,0,0])
    else {c.key('ShiftLeft',true);c.key('KeyW',true)}
    c.poll()
    g.frame(1/60)
    const phase=g.view.roll.sample(g.accumulator*120)
    const state=phase===undefined?p.mode:'roll'
    if(states.at(-1)!==state){
      states.push(state)
      positions.push([i,...p.pos.toArray().map(v=>+v.toFixed(3))])
    }
    if(!hero.root.visible)miss++
    minDistance=Math.min(minDistance,g.camera.distance)
    if(i===32)snap('01-corrida')
    if(i===92)snap('02-queda')
    if(phase!==undefined){
      if(contact<0)contact=i
      fall=Math.max(fall,p.landingSpeed)
      const y=hero.sockets.head.getWorldPosition(point).y-p.pos.y
      if(y<minY){minY=y;headAt=phase}
      if(!events.length || phase-events.at(-1)>.0001)events.push(phase)
    }
    if(contact>=0) {
      const age=i-contact
      if(age===1)snap('03-apoio')
      if(age===6)snap('04-maos')
      if(age===11)snap('05-ombro')
      if(age===14)snap('06-costas')
      if(age===20)snap('07-quadril')
      if(age===24)snap('08-impulso')
      if(age===29)snap('09-corrida')
      if(age===32)break
    }
  }
  g.active=false
  return {shots,events,states,miss,positions,fall,headAt,minY,minDistance,contact,controller:c.device,
    speed:Math.hypot(p.vel.x,p.vel.z)}
},(r,device)=>{
  console.log(device,r.states.join(' → '),JSON.stringify(r.positions),r.minY.toFixed(3),r.speed.toFixed(1))
  assert.equal(r.controller,device==='xbox'?'pad':device)
  assert.deepEqual(r.states,['ground','air','roll','ground'])
  assert.equal(r.miss,0)
  assert.ok(r.fall>22 && r.fall<23)
  assert.ok(r.minDistance>.71)
  assert.ok(r.minY>.11 && r.minY<.45 && r.headAt>.3 && r.headAt<.61)
  assert.ok(r.speed>10.6 && r.events.length>=26 && r.events.length<=30)
  assert.ok(r.events.every((w,i)=>w>=0 && w<=1 && (!i || w>r.events[i-1])))
})
