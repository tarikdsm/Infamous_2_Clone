import assert from 'node:assert/strict'
import test from 'node:test'
import type { Vector3 } from 'three'
import type { MotionInput } from '../src/contracts.ts'
import { Combat, launchCost } from '../src/combat/index.ts'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { arrival, bell, gallery, hall, high, jumps, lines, low, pieces, roof, sea } from '../src/city/estacao-plan.ts'
import { drawStation } from '../src/city/estacao.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { drawPole, drawWire } from '../src/city/network.ts'
import { CollisionWorld, MotionController, HERO_HEIGHT, HERO_RADIUS } from '../src/motion/index.ts'
import { east, idle, north, v } from './motion.fixtures.ts'

const city=createCityLayout()
const world=new CollisionWorld(city)
const south=v(0,0,1), west=v(-1), dt=1/120
const where=(p:MotionController)=>p.mode+' at '+p.pos.toArray().map(n=>n.toFixed(3)).join(', ')
const cable=(a:Vector3,b:Vector3)=>city.wires.find(w=>w.a.equals(a)&&w.b.equals(b))!
function run(start:Vector3,sprint=true) {
  const p=new MotionController(world)
  p.teleport(start)
  const step=(move:Vector3,buttons?:Partial<MotionInput>)=>{
    p.step({...idle,move,sprint,...buttons},dt)
    assert.ok(world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT),where(p))
  }
  function until(move:Vector3,condition:()=>boolean,limit=960) {
    for(let i=0;i<limit;i++){
      step(move)
      if(condition())return
    }
    assert.fail('Timed out '+where(p))
  }
  return {p,step,until}
}

test('station | one destination in full sun, no overlaps, generous room within the bay',()=>{
  const marks=city.landmarks.filter(p=>p.id==='estacao')
  assert.equal(marks.length,1)
  assert.ok(marks[0].pos.equals(arrival))
  assert.equal(world.groundAt(arrival.x,arrival.z,arrival.y+.03)?.y,hall)
  assert.ok(world.canStand(arrival,.66,3))
  const cam=new FollowCamera(world)
  cam.snap(arrival,-.88,.14)
  assert.ok(cam.distance>3.8)
  for(const eye of [arrival.clone().add(v(0,.1)),arrival.clone().add(v(0,1.65)),cam.camera.position])
    assert.equal(world.raycast(eye,v(-.62,.56,-.55).normalize(),190),null)
  const axes=['x','y','z'] as const
  for(const [i,a] of pieces.entries()) {
    assert.ok(Math.hypot(a.max.x,a.max.z)<257)
    assert.ok(axes.every(k=>a.min[k]<a.max[k]))
    for(const b of pieces.slice(i+1))assert.ok(axes.some(k=>a.min[k]>=b.max[k]-.001 || b.min[k]>=a.max[k]-.001),a.role+' / '+b.role)
  }
})

test('station | uninterrupted promenade to the upper crest, walking or running in either direction',()=>{
  const route=[v(80,0,166),v(80,hall,189),v(110.3,hall,189),v(110.3,gallery,220),
    v(114.75,gallery,220),v(114.75,roof,189),v(80,22.62,189)]
  for(const sprint of [false,true])for(const reverse of [false,true]){
    const path=reverse?[...route].reverse():route
    const {p,until}=run(path[0],sprint)
    const cam=new FollowCamera(world)
    for (let i=1;i<path.length;i++) {
      const to=path[i],move=to.clone().sub(path[i-1]).setY(0).normalize()
      cam.snap(p.pos,Math.atan2(move.x,-move.z))
      let last=p.pos.y
      until(move,()=>{
        assert.equal(p.mode,'ground',where(p))
        assert.ok(Math.abs(last-p.pos.y)<=.205)
        last=p.pos.y
        cam.frame(p,dt,false,null,0)
        assert.ok(cam.distance>2.35,where(p))
        return p.pos.dot(move)>to.dot(move)-.4
      })
      assert.ok(Math.abs(p.pos.y-to.y)<.01,where(p))
    }
  }
})

test('station | channel crossing at water level, both directions and both ladders on each bank',()=>{
  for (const z of [198.1,201,204,207,209.9])for(const [x,move] of [[32,east],[128,west]] as const) {
    const {p,until}=run(v(x,sea,z))
    until(move,()=>{
      assert.equal(p.mode,'ground')
      assert.equal(p.pos.y,sea)
      return move.x>0?p.pos.x>127:p.pos.x<33
    })
  }
  for (const x of [63,87])for (const move of [north,south]) {
    const {p,until}=run(v(x,sea,204))
    until(move,()=>p.mode==='ground' && Math.abs(p.pos.y-hall)<.001)
  }
})

test('station | two uninterrupted pedestrian links and an open launch lane between them',()=>{
  for(const x of [54,104])for(const move of [north,south]){
    const {p,until}=run(v(x,hall,move===north?218:192))
    until(move,()=>{
      assert.equal(p.mode,'ground',where(p))
      assert.equal(p.pos.y,hall)
      return move===north?p.pos.z<192:p.pos.z>218
    })
    const under=world.raycast(v(x,sea+.01,204),v(0,1),10)
    assert.ok(under && under.distance>6.4)
  }
  assert.equal(world.raycast(v(80,sea+.01,204),v(0,1),60),null)
})

test('station | four uninterrupted climbs of the clock tower',()=>{
  for(const d of [north,south,east,west]) {
    const {p,until}=run(v(54,hall,186).addScaledVector(d,-5))
    until(d,()=>p.mode==='ground' && Math.abs(p.pos.y-bell)<.001,1200)
  }
})

test('station | all six pontoons are within a normal jump, without glide or dash',()=>{
  for(const [i,from] of jumps.slice(0,-1).entries()){
    const {p,step,until}=run(from,false)
    until(south,()=>p.pos.z>from.z+1.3)
    step(south,{jumpPressed:true})
    assert.equal(p.mode,'air')
    until(south,()=>{
      assert.ok(p.mode==='air'||p.mode==='ground',where(p))
      return p.mode==='ground'
    },160)
    assert.ok(p.pos.distanceTo(jumps[i+1])<.5,where(p))
  }
})

test('station | launch into the oculus, water to gallery, landing to walkable roof',()=>{
  for(const [start,direction,delay,target] of [
    [v(71,sea,204),north,0,gallery],[v(92,hall,196),east,104,roof],[v(80,hall,196),south,0,hall],
  ] as const) {
    const {p,step,until}=run(start)
    const combat=new Combat(world,city)
    combat.selectArena(null)
    assert.ok(combat.requestLaunch(p),'Cannot charge at '+where(p))
    assert.equal(combat.onInductor,true)
    assert.ok(combat.drainSource.distanceToSquared(start)<.1)
    step(delay?v():direction,{launchPressed:combat.requestLaunch(p)})
    if(p.events.includes('launch')) combat.launched()
    assert.equal(combat.energy,100-launchCost)
    assert.ok(p.events.includes('launch'))
    let peak=start.y
    for(let i=0;i<delay;i++)step(v())
    until(direction,()=>{
      peak=Math.max(peak,p.pos.y)
      assert.ok(p.mode==='air'||p.mode==='ground',where(p))
      return p.mode==='ground'
    },380)
    assert.ok(peak>start.y+15.95)
    assert.ok(Math.abs(p.pos.y-target)<.001,where(p))
  }
})

test('station | induction only works on a pad, at its own level and in free play',()=>{
  const sources=city.inductors!
  assert.equal(sources.length,3)
  const combat=new Combat(world,city)
  const {p}=run(sources[0])
  combat.selectArena(null)
  for (const at of sources) {
    p.teleport(at.clone().add(v(-.6,0,.23)))
    assert.ok(combat.requestLaunch(p),where(p))
    assert.equal(combat.onInductor,true)
    combat.energy=launchCost-1
    assert.equal(combat.requestLaunch(p),false)
    assert.equal(combat.canDrain,true)
    combat.energy=100
    p.teleport(at.clone().add(v(0,1)))
    assert.equal(combat.requestLaunch(p),false)
    assert.equal(combat.onInductor,false)
    p.teleport(at.clone().add(v(-2)))
    assert.equal(combat.requestLaunch(p),false)
    assert.equal(combat.onInductor,false)
    p.teleport(at)
    combat.disabled=true
    assert.equal(combat.requestLaunch(p),false)
    combat.disabled=false
  }
  combat.reset(p)
  assert.equal(combat.onInductor,false)
})

test('station | two continuous conductors in both directions, all four shore connections',()=>{
  assert.equal(lines.length,9)
  for(const {a,b} of lines)assert.ok(cable(a,b)&&a.distanceTo(b)<50)
  for(const sprint of [false,true])for(const route of [high,low])for(const reverse of [false,true]) {
    const path=reverse?[...route].reverse():route
    const {p,until}=run(path[0],sprint)
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i],move=b.clone().sub(a).setY(0).normalize()
      const id=(reverse?cable(b,a):cable(a,b)).id
      until(move,()=>{
        assert.equal(p.mode,'wire',where(p))
        return p.wireId===id&&p.pos.distanceTo(b)<(i===path.length-1?.19:1.2)
      })
    }
  }
})

test('station | walk from the gallery directly onto the low runs over water',()=>{
  for(const x of [74.5,102])for(const sprint of [false,true]){
    const {p,until}=run(v(x,gallery,189),sprint)
    until(south,()=>p.mode==='wire',110)
    until(south,()=>p.mode==='wire'&&p.pos.z>219.8)
  }
})

test('station | bounded indexed architecture with the municipal atlas, masts and nine service runs',()=>{
  const batches=()=>({solid:new Batch(),nearby:new Batch(),detail:new Batch()})
  const station=batches(), network=batches()
  drawStation(station)
  for(const {a,b} of lines)drawWire(network,cable(a,b))
  for(const p of high.slice(1,-1)){
    const mast=city.poles.find(s=>s.base.x===p.x && s.base.z===p.z)!
    assert.ok(mast && mast.base.y+mast.height===p.y)
    assert.equal(world.groundAt(p.x,p.z,mast.base.y+.01)?.y,mast.base.y)
    drawPole(network,mast)
  }
  let triangles=0
  for(const batch of [...Object.values(station),...Object.values(network)]){
    const geometry=batch.finish()!
    const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv')
    assert.ok(geometry.index!.array instanceof Uint16Array)
    assert.ok(geometry.index!.array.every(i=>i<p.count))
    assert.equal(p.count,uv.count)
    for(let i=0;i<p.count;i++) {
      assert.ok(Math.hypot(p.getX(i),p.getZ(i))<258)
      assert.ok(p.getY(i)>=-3 && p.getY(i)<=38)
      assert.ok(Math.floor(uv.getX(i)/128)<=Tile.Rosette && Number.isFinite(uv.getY(i)))
    }
    triangles+=geometry.index!.count/3
    geometry.dispose()
  }
  assert.ok(triangles<60_000)
})
