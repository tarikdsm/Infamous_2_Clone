import test from 'node:test'
import assert from 'node:assert/strict'
import { angleDelta, FollowCamera } from '../src/camera.ts'
import { Controls, worldMove } from '../src/input.ts'
import { Presentation } from '../src/render/pose.ts'
import { defaults } from '../src/save.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import type { MotionInput, Solid } from '../src/contracts.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const dt=1/120
const roof=box(1,v(-5,0,-5),v(5,12,5))
const slow:MotionInput={...idle,careful:true}
const start=v(0,12,-4)

function play(extra:Solid[]=[],top=roof) {
  const world=new CollisionWorld(layout([floor,top,...extra],start))
  const p=new MotionController(world)
  function tick(input:MotionInput,ticks=1) {
    for(let i=0;i<ticks;i++) {
      p.step(input,dt)
      assert.ok(world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT),'body overlap at '+p.pos.toArray())
    }
  }
  return {p,tick,world}
}

test('o passo lento preserva o curso do analógico e não liga corrida no fim da laje',()=>{
  for(const magnitude of [.35,1]) {
    const {p,tick}=play()
    p.teleport(v(0,12,0))
    tick({...slow,move:east.clone().multiplyScalar(magnitude),sprint:true},72)
    near(p.vel.length(),1.64*magnitude)
    assert.equal(p.mode,'ground')
    tick({...idle,move:east},20)
    near(p.vel.length(),6.5)
  }
})

test('desce as quatro fachadas por trás, firma as mãos e só larga sob comando',()=>{
  for(const dir of [east,v(-1),north,v(0,0,1)]) {
    const {p,tick}=play()
    const input={...slow,move:dir,look:dir}
    p.teleport(dir.clone().multiplyScalar(4.57).setY(12))
    let climbing=false,phase=1,turn=0
    for(let i=0;i<134;i++) {
      tick(input)
      if(p.lowering) {
        assert.equal(p.mode,'mantle')
        assert.ok(p.progress<=phase)
        assert.ok(p.support.dot(dir)>.999)
        phase=p.progress
        turn+=+p.settingFeet
      }
      if(p.mode==='climb') {
        climbing=true
        near(p.pos.dot(dir),5+HERO_RADIUS,.002)
        assert.ok(p.facing.dot(dir)<-.999)
      }
    }
    assert.ok(climbing && phase<.05 && turn>12)
    const y=p.pos.y
    tick({...input,careful:false},9)
    assert.equal(p.mode,'climb')
    tick(idle,23)
    near(p.pos.y,y)
    tick({...idle,drop:true})
    assert.equal(p.mode,'air')
    assert.ok(p.vel.y<0)
  }
})

test('a descida aceita soltar o botão durante a virada, salto novo, subida e cancelamento',()=>{
  for(const command of ['stay','jump','climb','drop','restart']) {
    const {p,tick}=play()
    tick({...slow,move:north},68)
    assert.equal(p.lowering,true)
    if(command==='restart'){
      p.teleport(start)
      tick(idle,83)
      assert.equal(p.mode,'ground')
      assert.ok(!p.lowering)
      near(p.pos.distanceTo(start),0)
      continue
    }
    tick(idle,26)
    if(command==='drop'){
      tick({...idle,drop:true},24)
      assert.notEqual(p.mode,'climb')
      assert.ok(!p.lowering)
      continue
    }
    tick({...idle,jumpPressed:command==='jump'})
    tick(idle,54)
    assert.ok(!p.lowering)
    if(command==='jump'){
      assert.equal(p.mode,'air')
      assert.ok(p.vel.z<0)
      continue
    }
    assert.equal(p.mode,'climb')
    near(p.pos.y,10.88,.02)
    if(command==='climb'){
      tick({...idle,move:v(0,0,1)},52)
      assert.equal(p.mode,'ground')
      near(p.pos.y,12)
    }
  }
})

test('respeita o piso de uma marquise e continua até a calçada numa parede livre',()=>{
  for(const awning of [false,true]) {
    const ledge={...box(10,v(-3,6,-7),v(3,6.22,-5)),kind:'facade' as const}
    const {p,tick}=play(awning?[ledge]:[])
    tick({...slow,move:north},80)
    tick(slow,591)
    assert.equal(p.mode,'ground')
    near(p.pos.y,awning?6.22:0)
    tick({...slow,move:v(0,0,1)},50)
    assert.equal(p.mode,'ground')
    near(p.pos.y,awning?6.22:0)
  }
})

test('não desce entre prédios adjacentes nem atravessa o piso alto da varanda',()=>{
  for(const h of [12,11.87,11.2]) {
    const next=box(6,v(-5,0,-12),v(5,h,-5))
    const {p,tick}=play([next])
    for(let i=0;i<164;i++){
      tick({...slow,move:north})
      assert.ok(!p.lowering)
      assert.ok(p.pos.y>=h-1e-6)
    }
    near(p.pos.y,h)
  }
})

test('o comando tradicional segue permitindo sair correndo e pular da beirada',()=>{
  for(const careful of [false,true]){
    const {p,tick}=play()
    p.teleport(v(0,12,-4.85))
    if(careful)tick({...slow,move:north,jumpPressed:true})
    tick({...idle,move:north,sprint:true},40)
    assert.equal(p.mode,'air')
    assert.ok(careful?p.pos.y>12:p.pos.y<12)
    assert.ok(p.pos.z<-5.6)
    assert.ok(!p.lowering)
  }
})

test('o mesmo gesto desce um poste sem inverter a órbita nem se prender de novo na rua',()=>{
  const post={id:3,base:v(),height:13,radius:.17}
  const world=new CollisionWorld(layout([floor],v(0,0,1.1),[],[post]))
  const p=new MotionController(world)
  for(let i=0;i<178;i++) p.step({...idle,move:north},dt)
  assert.equal(p.mode,'pole')
  const y=p.pos.y
  for(let i=0;i<120;i++)p.step(slow,dt)
  near(p.pos.y,y-3.3,.06)
  near(p.pos.z,.49,.002)
  for(let i=0;i<300;i++)p.step({...slow,move:north},dt)
  assert.equal(p.mode,'ground')
  near(p.pos.y,0)
})

test('a câmera contorna a laje nas quatro orientações, preserva o ombro e não realimenta o movimento',()=>{
  for(const hz of [30,60,120,165])for(const shoulder of [-1,1])for(const dir of [east,v(-1),north,v(0,0,1)]) {
    const {p,tick,world}=play()
    const view=new Presentation(p),cam=new FollowCamera(world),controls=new Controls()
    p.teleport(dir.clone().multiplyScalar(4.42).setY(12))
    cam.shoulder=shoulder
    cam.snap(p.pos,Math.atan2(dir.x,-dir.z))
    view.reset()
    const input={...slow,move:v(),look:v()}
    let min=Infinity,acc=0,active=false
    for(let i=0;i<hz*1.65;i++) {
      const previous=cam.yaw
      cam.input(controls,1/hz,defaults,false)
      acc+=1/hz
      while(acc>=dt){
        acc-=dt
        worldMove(input.look,0,-1,cam.yaw)
        worldMove(input.move,0,-1,cam.yaw)
        view.beforeTick()
        tick(input)
        active ||= p.lowering
      }
      cam.frame(view.sample(acc/dt),1/hz,false,null,0)
      assert.ok(Math.abs(angleDelta(previous,cam.yaw))<=4.94/hz)
      assert.equal(cam.shoulder,shoulder)
      assert.ok(!world.raycast(cam.focus,cam.camera.position.clone().sub(cam.focus).normalize(),cam.distance-.002,.193))
      min=Math.min(min,cam.distance)
    }
    assert.ok(active && p.mode==='climb' && p.vel.y<0)
    assert.ok(cam.front.dot(dir)<-.62 && cam.pitch<-.26)
    assert.ok(min>2.85,'neck clipping '+min)
    const y=p.pos.y
    for(let i=0;i<25;i++) {
      worldMove(input.move,0,-1,cam.yaw)
      worldMove(input.look,0,-1,cam.yaw)
      tick({...input,careful:false})
    }
    near(p.pos.y,y)
    assert.equal(p.mode,'climb')
  }
})

test('um movimento deliberado do mouse assume a órbita durante a manobra',()=>{
  const {p,tick,world}=play()
  const c=new Controls(),cam=new FollowCamera(world)
  cam.snap(p.pos)
  for(let i=0;!p.lowering && i<80;i++) tick({...slow,move:north})
  assert.ok(p.lowering)
  cam.frame(p,1/60,false,null,0)
  c.mouseX=38
  cam.input(c,1/60,defaults,false)
  const heading=cam.yaw
  for(let i=0;i<34;i++){
    tick(idle,2)
    cam.frame(p,1/60,false,null,0)
    cam.input(c,1/60,defaults,false)
    near(cam.yaw,heading)
  }
  assert.ok(p.lowering)
})

test('uma plataforma móvel que chega após a virada interrompe o trecho antes da colisão',()=>{
  const {p,tick,world}=play()
  tick({...slow,move:north},71)
  assert.ok(p.lowering)
  const van={...box(-5,v(-2,5,-8),v(2,11.38,-5)),radius:0,kind:'vehicle' as const}
  world.dynamic=[van]
  tick(idle,80)
  assert.ok(!p.lowering)
  assert.ok(p.pos.y>=van.max.y-1e-5)
})

test('numa cobertura estreita escolhe o sentido do giro que evita a torre vizinha',()=>{
  const tower=box(12,v(-4,12,-2.5),v(4.5,29,2.5))
  for(const side of [1,-1]){
    const {p,world,tick}=play([tower])
    const cam=new FollowCamera(world),view=new Presentation(p)
    p.teleport(v(4.54,12,side*2.84))
    view.reset()
    cam.shoulder=side
    cam.snap(p.pos,Math.PI/2)
    for(let i=0;i<58;i++){
      view.beforeTick()
      tick({...slow,move:east,look:east},2)
      cam.frame(view.sample(1),1/60,false,null,0)
      assert.ok(cam.distance>.72,'boom '+cam.distance)
    }
    assert.equal(p.mode,'climb')
    assert.equal(cam.shoulder,side)
  }
})
