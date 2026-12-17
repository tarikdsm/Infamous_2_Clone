import { strict as assert } from 'node:assert'
import { Vector3 } from 'three'
import { FollowCamera } from '../../src/camera.ts'
import { planCity } from '../../src/city/layout.ts'
import { Controls, worldMove } from '../../src/input.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../../src/motion/index.ts'
import { Presentation } from '../../src/render/pose.ts'
import { defaults } from '../../src/save.ts'
import { idle } from '../../tests/motion.fixtures.ts'

// Try an outward approach on all sides of every storey. A roof covered by
// a higher storey, a roof fitting or the next tread is not an open edge.
const {layout,buildings}=planCity(),world=new CollisionWorld(layout)
const p=new MotionController(world),view=new Presentation(p),camera=new FollowCamera(world)
const controls=new Controls(),pos=new Vector3(),dir=new Vector3()
const move=new Vector3(),look=new Vector3()
const input={...idle,move,look,careful:true}
const all=process.argv.includes('--all')
const stats={faces:0,blocked:0,open:0,unable:0,turned:0,land:0,air:0,hidden:0,overlap:0,frames:0}
const worst={distance:4,at:[],stage:''} as {distance:number,at:number[],stage:string}
const issues:string[]=[]
for(const {x,z,w,d,solid} of buildings)for(const side of [-1,1])for(const axis of ['x','z'] as const){
  stats.faces++
  const width=axis==='x'?d:w
  const across=axis==='x'?'z':'x'
  dir.setScalar(0)[axis]=side
  const edge=side===1?solid.max[axis]:solid.min[axis]
  for(const f of all?[0,-.22,.22,-.41,.41]:[0])for(const shoulder of all?[1,-1]:[1]){
    pos.set(x,solid.max.y,z)
    pos[axis]=edge-side*.46
    pos[across]+=width*f
    if(!world.canStand(pos,HERO_RADIUS,HERO_HEIGHT)
      || world.supportAt(pos.x,pos.z,pos.y,HERO_RADIUS)?.id!==solid.id) {stats.blocked++;continue}
    const ox=pos.x+dir.x*.781,oz=pos.z+dir.z*.781
    const below=world.supportAt(ox,oz,pos.y+.005,HERO_RADIUS)
    if(below && pos.y-below.max.y<1.145 || !world.canStand(pos.clone().set(ox,pos.y-1.12,oz),HERO_RADIUS,HERO_HEIGHT)){
      stats.blocked++
      continue
    }
    stats.open++
    const yaw=Math.atan2(dir.x,-dir.z)
    p.teleport(pos,undefined,yaw)
    view.reset()
    camera.shoulder=shoulder
    camera.snap(pos,yaw)
    let begun=false,atWall=false,hidden=0,overlap=0
    const id=solid.id+' @ '+pos.toArray().map(x=>x.toFixed(2))+' '+axis+side+' shoulder '+shoulder
    for(let i=0;i<92;i++){
      camera.input(controls,1/60,defaults,false)
      for(let j=0;j<2;j++) {
        view.beforeTick()
        worldMove(look,0,-1,camera.yaw)
        move.copy(look)
        p.step(input,1/120)
        if(!world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT))overlap++
        if(p.lowering)begun=true
        if(begun && p.mode==='climb')atWall=true
      }
      camera.frame(view.sample(0),1/60,false,null,0)
      if(!begun && i>14)break
      if(!begun)continue
      stats.frames++
      if(camera.distance<worst.distance){
        worst.distance=camera.distance
        worst.at=pos.toArray()
        worst.stage=p.mode+' '+i+' '+axis+side+' shoulder '+shoulder
      }
      if(camera.distance<=.7)hidden++
      if(atWall && p.mode!=='climb')break
    }
    if(!begun||!atWall){stats.unable++;issues.push('unable '+id+' '+p.mode);continue}
    stats.turned++
    if(hidden){stats.hidden++;issues.push('hidden '+hidden+' '+id)}
    if(overlap){stats.overlap++;issues.push('overlap '+overlap+' '+id)}
    if(p.mode==='climb') {
      move.setScalar(0)
      for(let i=0;i<3600 && p.mode==='climb';i++){
        p.step(input,1/120)
        if(!world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT)){stats.overlap++;issues.push('wall overlap '+id);break}
      }
    }
    if(p.mode==='ground')stats.land++
    else {stats.air++;issues.push('end '+id+' '+p.mode+' y '+p.pos.y.toFixed(2))}
  }
}
console.log(JSON.stringify({stats,worst}))
if(issues.length)console.log(issues.slice(0,24).join('\n'))
assert.ok(stats.open>0)
assert.equal(stats.turned,stats.open)
assert.equal(stats.land,stats.turned)
assert.equal(stats.hidden,0)
assert.equal(stats.overlap,0)
