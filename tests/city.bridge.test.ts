import assert from 'node:assert/strict'
import test from 'node:test'
import type { Vector3 } from 'three'
import { FollowCamera } from '../src/camera.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { anchor, axis, bridle, cables, crown, jetty, level, mastX, onRamp, onSteps, outer,
  parts, refuge, towers, water } from '../src/city/bridge-plan.ts'
import { drawBridge } from '../src/city/bridge.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { CollisionWorld, MotionController, HERO_HEIGHT, HERO_RADIUS } from '../src/motion/index.ts'
import { east, idle, north, v } from './motion.fixtures.ts'

const city = createCityLayout()
const world = new CollisionWorld(city)
const south = v(0,0,1), west = v(-1)
const wires = cables.map(({a,b})=>city.wires.find(w=>w.a.equals(a) && w.b.equals(b))!)
const dt = 1/120
function walk(start:Vector3,sprint=true) {
  const hero = new MotionController(world)
  hero.teleport(start)
  function step(move:Vector3) {
    hero.step({...idle,move,sprint},dt)
    assert.ok(world.canStand(hero.pos,HERO_RADIUS,HERO_HEIGHT), 'collision at '+hero.pos.toArray())
  }
  function until(move:Vector3,done:()=>boolean,ticks=1800) {
    for(let i=0;i<ticks;i++) {
      step(move)
      if (done()) return
    }
    assert.fail('stopped at '+hero.pos.toArray()+' in '+hero.mode+' wire '+hero.wireId)
  }
  return { hero,step,until }
}

test('bridge | one safe lookout, both portals in the bay and clear steps',()=>{
  const marks = city.landmarks.filter(p=>p.id==='ponte')
  assert.equal(marks.length,1)
  assert.equal(marks[0].kind,'port')
  assert.equal(world.groundAt(axis,marks[0].pos.z,marks[0].pos.y+.05)?.y,marks[0].pos.y)
  assert.ok(world.canStand(marks[0].pos,.6,3))
  for (const {min,max} of parts) {
    for (const x of [min.x,max.x]) for (const z of [min.z,max.z])
      assert.ok(Math.hypot(x,z)<266)
  }
  for (const role of ['approach','descent']) {
    const stairs=parts.filter(p=>p.role===role)
    let y = role==='approach' ? 0 : level
    for (const {min,max} of stairs) {
      assert.ok(Math.abs(max.y-y)<=.205 && Math.min(max.x-min.x,max.z-min.z)>=1)
      y=max.y
    }
  }
})

test('bridge | quay to terminal and back without jumping, with free follow camera',()=>{
  for(const sprint of [false,true]) for(const reverse of [false,true]) {
    const {hero,step} = walk(reverse ? v(axis,.373,77) : v(-166,0,-112),sprint)
    const cam = new FollowCamera(world)
    function lane(move:Vector3,done:()=>boolean) {
      cam.snap(hero.pos,Math.atan2(move.x,-move.z))
      for(let i=0;i<3800;i++) {
        const y=hero.pos.y
        step(move)
        assert.equal(hero.mode,'ground','at '+hero.pos.toArray())
        assert.ok(Math.abs(hero.pos.y-y)<=.205)
        cam.frame(hero,dt,false,null,0)
        assert.ok(cam.distance>2.38,'camera at '+hero.pos.toArray())
        if(done())return
      }
      assert.fail('lane blocked near '+hero.pos.toArray())
    }
    if (reverse) {
      lane(north,()=>hero.pos.z<=-111.45)
      lane(east,()=>hero.pos.x>=-166)
    } else {
      lane(west,()=>hero.pos.x<=axis+.55)
      lane(south,()=>hero.pos.z>=77)
    }
    assert.ok(Math.abs(hero.pos.y-(reverse ? 0 : .373))<.001)
  }
})

test('bridge | full climbs from deck and water, emergency ladders and surf passage',()=>{
  for(const side of outer) {
    for(const {z,h} of towers) {
      for (const [start,move] of [
        [v(axis,level,z),v(side)],
        [v(mastX(side)+2.2*side,water,z),v(-side)],
        [v(mastX(side),water,z-3.1),south],
        [v(mastX(side),water,z+3.9),north],
      ]) {
        const {hero,until} = walk(start)
        until(move,()=>hero.mode==='ground' && Math.abs(hero.pos.y-h)<.001)
      }
    }
    const {hero,until}=walk(v(axis+6*side,water,refuge(side)))
    until(v(-side),()=>hero.mode==='ground' && Math.abs(hero.pos.y-level)<.001)
    const surfer=walk(v(axis+14*side,water,-31))
    surfer.until(v(-side),()=>side*(surfer.hero.pos.x-axis)<-13)
    assert.equal(surfer.hero.pos.y,water)
  }
})

test('bridge | four landing ladders allow a water approach and a real vault over the rail',()=>{
  const ladders=parts.filter(p=>p.role==='stepside')
  assert.equal(ladders.length,4)
  for (const {min,max} of ladders) {
    const centre=min.clone().lerp(max,.5)
    const x=max.x-min.x<max.z-min.z
    const move=x ? v(Math.sign(axis-centre.x)) : v(0,0,Math.sign(-112-centre.z))
    const {hero,until}=walk(centre.clone().addScaledVector(move,-2.35).setY(water))
    let highest=water
    until(move,()=>{
      highest=Math.max(highest,hero.pos.y)
      return hero.mode==='ground' && Math.abs(hero.pos.y-max.y)<.01 && hero.pos.dot(move)>centre.dot(move)+.84
    },540)
    assert.ok(highest>=max.y+.99)
  }
})

test('bridge | the four saddle columns take a climber from each viewing platform to the conductor',()=>{
  for (const side of outer) for(const [i,{z,h}] of towers.entries()) {
    const {hero,until,step}=walk(v(axis,h,z+1.68),false)
    until(v(side),()=>(hero.pos.x-axis)*side>4.78)
    until(north,()=>hero.mode==='ground' && hero.pos.y>h+2.4)
    hero.step({...idle,jumpPressed:true},dt)
    assert.equal(hero.mode,'air')
    until(v(),()=>hero.mode==='wire',120)
    assert.ok(hero.pos.distanceTo(crown(side,i))<.05)
    for (let k=0;k<30;k++)step(i===0 ? south : north)
    assert.equal(hero.mode,'wire')
    assert.ok(hero.pos.distanceTo(crown(side,i))>1)
  }
})

test('bridge | all conductors in both directions, including a continuous ride over each pair of saddles',()=>{
  for(const line of wires) for (const a of [line.a,line.b]) {
    const b=a===line.a?line.b:line.a
    const move=b.clone().sub(a).setY(0).normalize()
    const {hero,until}=walk(a.clone().addScaledVector(move,.65).setY(a.y+.15))
    let rode=false
    until(move,()=>{
      rode ||= hero.wireId===line.id
      return rode && hero.mode==='wire' && hero.pos.distanceTo(b)<.18
    },420)
  }
  for (const side of outer) for (const move of [south,north]) {
    const foot = move===south ? v(mastX(side),22.46,-116.35) : v(-221+13*side,15.84,75)
    const {hero,until}=walk(foot)
    for(const i of move===south ? [0,1] : [1,0])
      until(move,()=>hero.mode==='wire' && hero.pos.distanceTo(crown(side,i))<.18,1000)
    until(move,()=>hero.mode==='wire' && (move===south ? hero.pos.z>74.84 : hero.pos.z< -116.19))
  }
})

test('bridge | ramp takeoffs connect to the live network from a grounded approach',()=>{
  for(const [start,move] of [[onRamp,west],[onSteps,south]] as const) {
    const from = start.clone().addScaledVector(move,-2)
    from.y=world.groundAt(from.x,from.z,level+.05,HERO_RADIUS)!.y
    const {hero,until}=walk(from)
    const line=wires.find(w=>w.a.equals(start))!
    until(move,()=>hero.wireId===line.id,100)
    until(move,()=>hero.mode==='wire' && hero.pos.distanceTo(line.b)<.18,520)
  }
})

test('bridge | coast to coast rides from the old grid with only the two bend commands',()=>{
  for (const sprint of [false,true]) for(const reverse of [false,true]) {
    const enter=reverse ? jetty(1) : anchor(1), leave=reverse ? anchor(1) : jetty(1)
    const a=v(-165.5,15,reverse ? 85.5 : -114.5), b=v(-165.5,15,reverse ? -114.5 : 85.5)
    const {hero,until}=walk(a,sprint)
    const stage=(move:Vector3,to:Vector3,limit:number)=>{
      until(move,()=>{
        assert.equal(hero.mode,'wire')
        return hero.pos.distanceTo(to)<limit
      },3500)
    }
    stage(west,enter,1.75)
    stage(reverse ? north : south,leave,1.7)
    stage(east,b,.18)
  }
})

test('bridge | exit from the descending cable reaches the stair instead of swinging straight through the splice',()=>{
  for(const sprint of [false,true]) {
    const {hero,until}=walk(crown(1,0),sprint)
    const steer = onRamp.clone().sub(bridle).setY(0).normalize()
    until(north,()=>hero.pos.distanceTo(bridle)<1.89)
    until(steer,()=>hero.pos.distanceTo(onRamp)<.18)
    until(east,()=>hero.mode==='ground',15)
    assert.ok(Math.abs(hero.pos.y-onRamp.y)<.21)
  }
})

test('bridge | finite atmospheric geometry in three indexed layers, inside the playable bay',()=>{
  const layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
  drawBridge(layers)
  let triangles=0
  for (const batch of Object.values(layers)) {
    assert.equal(batch.cable,false)
    const g=batch.finish()!
    const p=g.getAttribute('position'),uv=g.getAttribute('uv')
    assert.equal(p.count,uv.count)
    assert.ok(g.index!.array instanceof Uint16Array)
    assert.ok(g.index!.array.every(i=>i<p.count))
    let tagged=0
    for(let i=0;i<p.count;i++) {
      assert.ok(Math.hypot(p.getX(i),p.getZ(i))<266)
      assert.ok(p.getY(i)>=-3 && p.getY(i)<=65)
      if(uv.getX(i)<0)tagged++
      const u=Math.abs(uv.getX(i))
      assert.ok(u>0 && Math.floor(u/128)<=Tile.Rosette)
    }
    assert.ok(tagged>0 && tagged<p.count)
    triangles+=g.index!.count/3
    g.dispose()
  }
  assert.ok(triangles<46_000)
})
