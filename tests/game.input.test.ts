import test from 'node:test'
import assert from 'node:assert/strict'
import { Activities } from '../src/activities.ts'
import { FerryRide } from '../src/ferry/ride.ts'
import { ferryMark } from '../src/ferry/chart.ts'
import { Game } from '../src/game.ts'
import { CollisionWorld, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { trafficState } from '../src/traffic/drivers.ts'
import { Combat } from '../src/combat/index.ts'
import { FollowCamera } from '../src/camera.ts'
import { Controls } from '../src/input.ts'
import { Presentation } from '../src/render/pose.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { idle, v, north } from './motion.fixtures.ts'

const city=createCityLayout(),dt=1/120

// Exercise the game's actual input sampling order without a renderer or audio device.
function fixture():Game {
  const world=new CollisionWorld(city),ferry=new FerryRide(world)
  const player=new MotionController(world),battle=new Combat(world,city),camera=new FollowCamera(world)
  camera.snap(player.pos)
  battle.selectArena(null)
  return Object.assign(Object.create(Game.prototype),{
    input:new Controls(),camera,battle,player,ferry,boat:ferryMark(ferry),view:new Presentation(player),
    activities:{events:[],step(){},cancel(){}},city:{...city,overload(){}},world,active:true,
    save:{settings:{assist:true,camera:1,padCamera:1,shake:0,hints:true}},
    moveInput:{move:v(),look:v()},battleInput:{origin:v(),direction:v()},
    traffic:{step(){},colliders:[],cars:[],update(){}},hurtDirection:v(),graphics:{atmosphere:{storm:0}},
    checkpoint:player.pos.clone(),checkpointLook:north.clone(),current:{emit(){},clear(){}},
    effects:{motion(){},combat(){},clear(){}},audio:{motion(){},combat(){},warning(){},roll(){}},
    down:0,time:0,realTime:0,grounded:0,ghost:{step(){},cancel(){}},landingSpeed:0,launchedAt:-Infinity,
    draw(){},freeze:0,accumulator:0,notice:{expires:0},hitNumbers:[],
  })
}

for(const hz of [30,60,120,144])test('Tração usa a rotação do próprio quadro a '+hz+' Hz',()=>{
  const g=fixture(),{player:p,input:c,camera}=g
  const step=1/hz,yaw=.12
  c.key('Mouse2',true)
  for(let i=0;i<hz;i++)g.frame(step)
  const ray=v(),eye=v(),alt=new MotionController(g.world)
  camera.yaw+=yaw
  camera.aimRay(g.view.sample(1),step,true,eye,ray)
  camera.yaw-=yaw
  const next=alt.link.find(p.pos,eye,ray,false)!
  assert.ok(next && p.link.target && next.distanceTo(p.link.target)>4)
  c.mouseX=yaw/(.65*.00235)
  c.key('KeyQ',true)
  g.frame(step)
  if(!p.link.anchor)g.frame(step)
  assert.ok(p.link.anchor && p.link.anchor.distanceTo(next)<.04)
})

function wire() {
  const g=fixture()
  for(let i=0;i<172;i++) g.player.step({...idle,sprint:true,move:north},dt)
  assert.equal(g.player.mode,'wire')
  g.view.reset()
  return g
}

function besideVan() {
  const g=fixture(),{player:p,input:c}=g
  const traffic=trafficState(city,g.world)
  Object.assign(g,{traffic})
  g.world.dynamic=traffic.colliders
  const van=traffic.cars.find(car=>car.kind===2 && car.track.name==='Mercado' && car.z>10)!
  const along=(van.model.cabinRear+van.model.cabinFront)/2
  const side=v(van.dz,0,-van.dx).normalize()
  p.teleport(v(van.x+along*van.dx,0,van.z+along*van.dz).addScaledVector(side,HERO_RADIUS+van.model.width*.442+.11))
  traffic.advance(0,p,0)
  g.view.reset()
  g.camera.snap(p.pos,Math.atan2(-side.x,side.z))
  g.battle.practiceAttacks=false
  function ticks(n:number) { for(let i=0;i<n;i++)g.frame(dt) }
  function grab() {
    c.key('KeyW',true)
    ticks(32)
    c.key('Space',true)
    ticks(20)
    c.key('Space',false)
    c.key('KeyW',false)
  }
  return {g,p,c,van,traffic,ticks,grab}
}

for(const when of ['antes de embarcar','durante a subida','no teto']) {
  test('chamar máquinas '+when+' mantém a carona livre até sofrer um impacto forte',()=>{
    const {g,p,c,van,traffic,ticks,grab}=besideVan()
    if(when==='antes de embarcar')c.key('KeyB',true)
    grab()
    assert.equal(p.mode,'mantle')
    assert.ok(traffic.rideCar===van)
    if(when==='durante a subida')c.key('KeyB',true)
    ticks(40)
    assert.equal(p.mode,'ground')
    if(when==='no teto')c.key('KeyB',true)
    const start=p.pos.clone()
    ticks(90)
    assert.ok(g.battle.sparring)
    assert.ok(traffic.rideCar===van)
    assert.equal(p.pos.y,van.model.roof)
    assert.ok(p.pos.distanceTo(start)>.5)
    g.battle.injure(20,p,p.pos.clone().add(v(-1)))
    ticks(1)
    assert.equal(g.battle.health,80)
    assert.equal(p.mode,'air')
    assert.equal(traffic.riding,false)
  })
}

for(const mode of ['prova','arena']) test('o embarque pela lateral continua bloqueado em '+mode,()=>{
  const {g,p,traffic,ticks,grab}=besideVan()
  if(mode==='prova'){
    g.activities.running=new Activities(city,g.world,g.save).selected
    g.battle.disabled=true
  }else g.battle.selectArena(g.battle.arenas[0].mark.id)
  grab()
  assert.equal(p.mode,'air')
  ticks(120)
  assert.equal(p.mode,'ground')
  assert.equal(p.pos.y,0)
  assert.equal(traffic.riding,false)
})

function buttons(g:Game,hz:number,...down:number[]) {
  padFrame(g,hz,0,...down)
}
function padFrame(g:Game,hz:number,forward:number,...down:number[]){
  const pad={id:'DualSense',index:0,connected:true,axes:[0,-forward,0,0],
    buttons:Array.from({length:18},(_,i)=>({pressed:down.includes(i),touched:down.includes(i),value:+down.includes(i)}))}
  g.input.poll([pad as unknown as Gamepad])
  g.frame(1/hz)
}

for(const hz of [30,60,120,144])for(const cause of ['carga','disparo'])
test('Ascensão negada por '+cause+' mantém o apoio até soltar e reapertar L1 a '+hz+' Hz',()=>{
  const g=wire()
  if(cause==='carga')g.battle.energy=15
  else g.battle.action='shoot'
  buttons(g,hz,3,4)
  buttons(g,hz,3,4)
  assert.equal(g.notice.tone,'danger')
  for(let i=0;i<hz/2;i++)buttons(g,hz,4)
  assert.equal(g.player.mode,'wire')
  buttons(g,hz)
  buttons(g,hz,4)
  buttons(g,hz,4)
  assert.equal(g.player.mode,'air')
  assert.ok(g.player.vel.y<0)
})

test('Ascensão confirmada gasta 25 e não lê L1 como queda no quadro seguinte',()=>{
  const g=wire()
  buttons(g,120,3,4)
  assert.ok(g.player.events.includes('launch'))
  assert.equal(g.battle.energy,75)
  buttons(g,120,4)
  assert.ok(g.player.vel.y>26)
})

test('a câmera inicial de cada destino encontra pelo menos um alvo de cada grupo livre',()=>{
  const g=fixture(),c=g.input,b=g.battle
  for(const mark of [...city.landmarks,g.boat]){
    for(const kind of ['mixed','melee','heavy','flight','trio'] as const) {
      g.travel(mark)
      b.configurePractice(g.player,g.camera.yaw,kind,true)
      c.key('KeyB',true)
      g.frame(1/60)
      c.key('KeyB',false)
      c.key('KeyX',true)
      g.frame(1/60)
      c.key('KeyX',false)
      assert.ok(b.locked,mark.name+' • '+kind)
    }
  }
})

for(const hz of [30,60,120,165]) test('Z e L2 + L1 descem a Gráfica sem soltar o apoio a '+hz+' Hz',()=>{
  const spots=[]
  for(const kind of ['keys','DualSense','Xbox Wireless Controller']){
    const g=fixture(),p=g.player
    const pad={id:kind,index:1,connected:true,mapping:'standard',axes:[0,-1,0,0],
      buttons:Array.from({length:18},()=>({pressed:false,touched:false,value:0}))}
    function act(aim:boolean,drop:boolean,move:boolean) {
      if(kind==='keys'){
        g.input.key('KeyZ',aim&&drop)
        g.input.key('KeyW',move)
      }else {
        pad.axes[1]=move?-1:0
        for(const i of [4,6,10]){
          const on=i===4?drop:i===6?aim:true
          pad.buttons[i]={pressed:on,touched:on,value:+on}
        }
        g.input.poll([pad as unknown as Gamepad])
      }
      g.frame(1/hz)
    }
    p.teleport(v(-18,10,48.85))
    g.view.reset()
    g.camera.snap(p.pos)
    act(true,false,false)
    let stepped=false
    for(let i=0;i<Math.round(1.31*hz);i++){
      act(true,true,true)
      assert.ok(g.careful)
      stepped ||= p.lowering
      assert.ok(!g.aiming)
    }
    assert.ok(stepped)
    assert.equal(p.mode,'climb')
    assert.ok(p.pos.y<8 && p.pos.y>7)
    const y=p.pos.y
    const first=kind==='DualSense'
    for(let i=0;i<hz*.15;i++)act(!first,first,false)
    assert.equal(p.mode,'climb')
    assert.equal(g.careful,false)
    assert.equal(p.pos.y,y)
    act(false,false,false)
    spots.push(y)
    if(kind==='keys')g.input.key('KeyC',true)
    for(let i=0;i<4;i++)act(false,true,false)
    assert.equal(p.mode,'air')
  }
  assert.ok(Math.max(...spots)-Math.min(...spots)<.03)
})

test('ao pedir ascensão, o triângulo tem prioridade sobre a combinação de descida',()=>{
  const g=wire()
  buttons(g,120,3,4,6)
  assert.ok(g.player.events.includes('launch'))
  assert.ok(!g.careful)
  buttons(g,120,4,6)
  assert.ok(!g.careful && g.player.vel.y>26)
})

function allowPause(g:Game) {
  Object.assign(g,{
    effects:{...g.effects,lines:{},motes:{}},audio:{...g.audio,setPaused(){}},
    graphics:{...g.graphics,configure(){}},retrySave(){},visits:1,
  })
}

for(const hz of [30,60,120,165]){
  test('L2 + L1 protege o apoio mesmo enquanto Íris termina de atirar ou absorver a '+hz+' Hz',()=>{
    for (const previous of [[6,7],[3]]){
      const g=wire()
      for(let i=0;i<Math.ceil(hz/120);i++) buttons(g,hz,...previous)
      assert.equal(g.battle.action,previous.length===1?'drain':'shoot')
      for(let i=0;i<hz/2;i++) {
        buttons(g,hz,6,4)
        assert.equal(g.player.mode,'wire')
        assert.equal(g.aiming,false)
      }
      assert.ok(g.careful)
      buttons(g,hz,4)
      assert.equal(g.player.mode,'wire')
      buttons(g,hz)
      for(let i=0;i<2;i++)buttons(g,hz,4)
      assert.equal(g.player.mode,'air')
    }
  })

  test('soltar L1 por um instante ou pausar no giro mantém a câmera fora da laje a '+hz+' Hz',()=>{
    for(const pause of [false,true]){
      const g=fixture(),p=g.player
      allowPause(g)
      p.teleport(v(-18,10,48.85))
      g.view.reset()
      g.camera.snap(p.pos)
      buttons(g,hz,6)
      for(let i=0;!p.lowering&&i<hz;i++) padFrame(g,hz,1,6,4)
      assert.ok(p.lowering)
      if(pause) {
        g.pause()
        g.resume()
        buttons(g,hz,6,4)
        buttons(g,hz)
      }
      buttons(g,hz,6)
      let min=g.camera.distance
      for(let i=0;i<hz*1.5;i++){
        buttons(g,hz,6,4)
        min=Math.min(min,g.camera.distance)
      }
      assert.equal(p.mode,'climb')
      assert.ok(min>.7,'câmera a '+min+' m')
      assert.ok(g.camera.front.z>.62)
    }
  })
}

test('retomar com L1 ainda apertado não troca o passo lento por uma queda do fio',()=>{
  const g=wire()
  allowPause(g)
  buttons(g,60,6,4)
  assert.equal(g.careful,true)
  g.pause()
  g.resume()
  buttons(g,60,4)
  assert.equal(g.player.mode,'wire')
  assert.equal(g.careful,false)
  buttons(g,60)
  buttons(g,60,4)
  assert.equal(g.player.mode,'air')
})

for(const hz of [30,60,120,165]) test('a queda da Gráfica mantém a corrida e o controle durante o rolamento a '+hz+' Hz',()=>{
  function run(action?:string){
    const g=fixture(),p=g.player
    p.teleport(v(-29,10,56))
    g.view.reset()
    g.camera.snap(p.pos)
    let shoulder=0,contact=0,age=0,pressed=false,land=0
    Object.assign(g.audio,{roll(){shoulder++},motion(name:string){if(name==='land')land++}})
    g.input.key('KeyW',true)
    g.input.key('ShiftLeft',true)
    for(let i=0;i<Math.ceil(2.3*hz);i++){
      g.frame(1/hz)
      if(g.view.roll.active) {
        if(!contact)contact=i/hz
        age++
        if(i/hz>contact+.19 && action && !pressed){
          g.input.key(action,true)
          pressed=true
        }
      }
      if(g.view.roll.active&&!pressed)assert.ok(Math.abs(p.vel.z+10.8)<.02)
      if(pressed && !g.view.roll.active)break
    }
    assert.ok(!g.view.roll.active && Math.abs(contact-1.73)<.041)
    assert.equal(shoulder,1)
    assert.equal(land,1)
    return {p,age}
  }
  const {p,age}=run()
  assert.ok(Math.abs(age/hz-.467)<.04)
  assert.equal(p.mode,'ground')
  assert.ok(p.pos.z<32.2)
  const jump=run('Space')
  assert.equal(jump.p.mode,'air')
  assert.ok(jump.p.vel.y>6)
  const dash=run('KeyQ')
  assert.equal(dash.p.mode,'dash')
})
