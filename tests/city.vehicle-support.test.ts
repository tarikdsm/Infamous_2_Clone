import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { planCity } from '../src/city/layout.ts'
import { laneSign } from '../src/city/vehicle-profile.ts'
import { canPlaceReturn, destination, levels } from '../src/free.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { parkedSections } from '../src/motion/parked.ts'
import { scoutEye } from '../src/ui/scout.ts'
import { idle } from './motion.fixtures.ts'

const {layout,fixtures}=planCity()
const world=new CollisionWorld(layout)
const bays=fixtures.filter(s=>s.solid.kind==='vehicle' && s.type!=='bus')
type Bay=(typeof bays)[number]
const at=(s:Bay,u:number,v:number)=>{
  const k=laneSign(s.x,s.z,s.w,s.d)
  return s.d>s.w ? new Vector3(s.x+u*k,0,s.z+v*k) : new Vector3(s.x+v*k,0,s.z-u*k)
}
const down=new Vector3(0,-1,0)

test('parked | a single ID and floor per bay, lower hood, transparent ignoreId, intact bus',()=>{
  assert.equal(bays.length,67)
  for(const s of fixtures)if(s.type==='bus')assert.equal(parkedSections(s.solid),undefined)
  for(const s of bays) {
    const {id}=s.solid
    const end=Math.max(s.d,s.w)*.5
    const hood=s.type==='van'?1.057:.934
    const sections=parkedSections(s.solid)!
    assert.equal(sections.length,s.type==='van'?6:4)
    assert.ok(sections.every(q=>q.id===id && q.parked===sections[0].parked))
    assert.equal(parkedSections({...s.solid,id:-id}),undefined)
    assert.equal(s.solid.max.y,s.h)
    assert.equal(world.supportAt(s.x,s.z,s.h-.05,.1)?.kind,'ground')
    for(const [v,y] of [[end-.255,hood],[0,s.h],[-end+.087,s.type==='van'?s.h:hood]]) {
      const start=at(s,0,v).setY(3)
      const hit=world.raycast(start,down,2.5)
      assert.equal(hit?.solidId,id)
      assert.ok(Math.abs(hit.point.y-y)<.001)
      assert.equal(world.raycast(start,down,2.5,0,id),null)
      const ground=world.groundAt(start.x,start.z,3)
      assert.equal(ground?.solidId,id)
      assert.ok(Math.abs(ground.y-y)<.001)
      assert.equal(levels(layout,world,start.x,start.z).filter(l=>l.pos.y<s.h+.1).length,1)
    }
  }
})

test('parked | map preview and return are reachable at exact seams and both ends',()=>{
  const player=new MotionController(world)
  for(const s of bays) for(const section of parkedSections(s.solid)!)for(const key of ['min','max'] as const) {
    const q=at(s,0,0),axis=s.d>s.w?'z':'x'
    q[axis]=section[key][axis]
    const mark=destination(layout,world,q.x,q.z)
    assert.ok(mark)
    player.teleport(mark.pos)
    assert.equal(player.mode,'ground')
    assert.ok(canPlaceReturn(world,player.pos,false))
    const eye=scoutEye(world,mark,.51)
    const dir=mark.pos.clone().sub(eye)
    assert.ok(dir.length()>=1.5,'view '+s.solid.id)
    assert.equal(world.raycast(eye,dir,dir.length()-.12),null)
  }
})

test('parked | cross both panes without a skipped riser, stall or airborne tick',()=>{
  const player=new MotionController(world)
  for(const s of bays) for(const sign of [-1,1]) for(const sprint of [false,true]) for(const u of [0,.61,-.68]) {
    const end=Math.max(s.d,s.w)*.5
    const start=at(s,u,sign*(end-.122))
    player.teleport(start.setY(world.groundAt(start.x,start.z,4)!.y))
    const move=at(s,0,-sign).sub(at(s,0,0))
    const input={...idle,move,sprint}
    const before=new Vector3()
    let dist=0,top=0
    for(let i=0;i<160 && dist<end*2-.24;i++) {
      before.copy(player.pos)
      player.step(input,1/120)
      assert.equal(player.mode,'ground')
      assert.ok(Math.abs(before.y-player.pos.y)<=.3)
      assert.ok(world.canStand(player.pos,HERO_RADIUS,HERO_HEIGHT))
      assert.ok(canPlaceReturn(world,player.pos,false))
      const advance=before.sub(player.pos).dot(move)*-1
      assert.ok(advance>.00001)
      dist+=advance
      top=Math.max(top,player.pos.y)
    }
    assert.equal(top,s.h)
    assert.ok(dist>=end*2-.24)
  }
})

test('parked | rounded approaches and side grips on a riser boundary',()=>{
  const player=new MotionController(world)
  function climb(s:Bay,u:number,v:number,du:number,dv:number,sprint:boolean) {
    const move=at(s,du,dv).sub(at(s,0,0)).normalize()
    const input={...idle,move,sprint}
    player.teleport(at(s,u,v))
    for(let i=0;i<180;i++){
      player.step(input,1/120)
      if(player.mode==='ground' && player.pos.y>.8 && player.pos.x>=s.solid.min.x && player.pos.x<=s.solid.max.x
        && player.pos.z>=s.solid.min.z && player.pos.z<=s.solid.max.z)return
    }
    assert.fail(JSON.stringify({id:s.solid.id,u,v,du,dv,sprint}))
  }
  for(const s of bays)for(const side of [-1,1])for(const sign of [-1,1]) {
    const end=Math.max(s.d,s.w)*.5
    for(const degrees of [1,36,45,89])for(const sprint of [true,false]) {
      const a=degrees*Math.PI/180,u=side*Math.sin(a),v=sign*Math.cos(a)
      climb(s,.95*side+.88*u,sign*end+.88*v,-u,-v,sprint)
    }
    // The back of a delivery van is a single upright door, without seams.
    if(s.type==='van' && sign<0)continue
    const k=laneSign(s.x,s.z,s.w,s.d),axis=s.d>s.w?'z':'x'
    for(const c of parkedSections(s.solid)!.slice(0,-1)){
      const v=k*((k*sign>0?c.max:c.min)[axis]-s[axis])
      climb(s,side*1.71,v,-side,0,true)
    }
  }
})
