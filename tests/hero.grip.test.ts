import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SkinnedMesh } from 'three'
import type { CityLayout, Hero, HeroPose, MotionInput, Socket, Solid } from '../src/contracts.ts'
import { createHero } from '../src/hero/index.ts'
import { approach } from '../src/hero/approach.ts'
import { angleDelta } from '../src/camera.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { Presentation } from '../src/render/pose.ts'
import { box, east, floor, idle, layout, near, north, v } from './motion.fixtures.ts'

const wall=box(1,v(-2,0,-4),v(2,11,0))
const awning:Solid={...box(2,v(-1.8,2.35,0),v(1.8,2.88,.7)),kind:'facade'}
const secondary:Solid={...box(3,v(2,2.35,-3.8),v(2.7,2.88,-.2)),kind:'facade'}
const hands=['leftHand','rightHand'] as const
const feet=['leftFoot','rightFoot'] as const
const world=(hero:Hero,name:Socket)=>hero.sockets[name].getWorldPosition(v())

// Use the same two physics ticks per 60 Hz picture and the same root lag
// as gameplay. A straight look-at hides errors while turning a corner.
function play(city:CityLayout,frames:number,check:(h:Hero,p:MotionController,i:number)=>void,
  input:(i:number,p:MotionController)=>Partial<MotionInput>=()=>({move:north}),spin=0) {
  const collision=new CollisionWorld(city)
  const p=new MotionController(collision)
  const view=new Presentation(p),h=createHero()
  try {
    for(let i=0;i<frames;i++) {
      const control={...idle,sprint:true,...input(i,p)}
      for (let j=0;j<2;j++) {
        view.beforeTick()
        p.step(control,1/120)
        control.jumpPressed=control.linkPressed=control.dashPressed=false
      }
      spin+=angleDelta(spin,Math.atan2(-p.facing.x,-p.facing.z))*(1-Math.exp(-28/60))
      h.root.rotation.y=spin
      h.root.position.copy(view.sample(0).pos)
      h.update(1/60,{mode:p.settingFeet?'ground':p.mode,support:p.support,grip:p.grip,velocity:p.vel,progress:p.progress,
        approach:p.mode==='ground' ? approach(collision,h.root.position,p.vel,spin) : null,
        link:p.link.active ? p.link.direction : undefined,charge:1})
      h.root.updateMatrixWorld()
      check(h,p,i)
    }
  } finally { h.dispose() }
}

test('climbing keeps alternating holds still on a rotated wall at 30, 60 and 120 Hz',()=>{
  const grip={min:v(-6,0,-12),max:v(0,30,12),radius:0}
  const support=v(1)
  for(const hz of [30,60,120]) for(const speed of [-3.3,5.5,8]) {
    const h=createHero()
    try {
      const velocity=v(0,speed)
      h.root.rotation.y=1.22
      const points=[...hands,...feet]
      const held=points.map(()=>0),last=points.map(()=>v())
      for(let frame=0;frame<2*hz;frame++) {
        h.root.position.set(.32,(speed<0?14:1)+speed*frame/hz,-2)
        h.update(1/hz,{mode:'climb',velocity,support,grip,progress:0,charge:1})
        for(const [index,key] of points.entries()) {
          const at=world(h,key)
          if (frame>hz/4 && at.distanceTo(last[index])*hz<.75) held[index]++
          last[index].copy(at)
          if (index<2) assert.ok(at.x>.035 && at.x<.17,key+' x='+at.x)
        }
        assert.ok(world(h,'head').x>.21)
      }
      held.forEach((count,i)=>assert.ok(count>=hz*.13,points[i]+' holds='+count+' at '+hz+' Hz'))
      assert.deepEqual(velocity.toArray(),[0,speed,0])
      assert.deepEqual(grip.max.toArray(),[0,30,12])
    } finally { h.dispose() }
  }
})

test('palms turn over the actual roof or pole cap and the right boot takes the load before release',()=>{
  const wire={id:2,a:v(0,9,0),b:v(0,9,-24),sag:1.05}
  const pole={id:1,base:v(),height:9,radius:.17}
  for(const city of [layout([floor,wall],v(0,0,.5)),layout([floor],v(0,0,.8),[wire],[pole])]) {
    let contact=0,press=0
    play(city,99,(h,p)=>{
      if(p.mode!=='mantle')return
      const grip=p.grip!
      if(p.progress>.1 && p.progress<.42) {
        for(const key of hands) {
          const at=world(h,key)
          near(at.y,grip.max.y+.051,.004)
          near(at.z,grip.max.z+grip.radius-.032,.005)
        }
        contact++
      }
      if(p.progress>.55 && p.progress<.7) {
        const boot=world(h,'rightFoot')
        near(boot.y,grip.max.y,.007)
        if(grip.radius)assert.ok(Math.hypot(boot.x,boot.z)<grip.radius)
        else assert.ok(boot.z<-.12)
        press++
      }
    })
    assert.ok(contact>=5 && press>=2)
  }
})

test('the leading boot braces on the awning while both hands transfer to the wall above it',()=>{
  let supports=0
  play(layout([floor,wall,awning],v(0,0,1.25)),45,(h,p)=>{
    if(p.grip?.kind!=='facade'||Math.abs(awning.max.y-h.root.position.y)>.05)return
    const boot=world(h,'rightFoot')
    near(boot.y,awning.max.y,.021)
    assert.ok(boot.z<awning.max.z && boot.z>awning.min.z)
    supports++
  })
  assert.ok(supports>=2)
})

// Evaluate the actual deformed skin, not just the wrist and ankle sockets.
function inspect(h:Hero,obstacles:Solid[],tolerance=.015) {
  const pt=v()
  let worst=0,bone=''
  h.root.traverse(o=>{
    if(!(o instanceof SkinnedMesh))return
    const {skinIndex,skinWeight}=o.geometry.attributes
    for(let i=0;i<skinIndex.count;i++) {
      const id=skinWeight.getX(i)>=.5?skinIndex.getX(i):skinIndex.getY(i)
      const name=o.skeleton.bones[id].name
      if(!/^(dedos|punho|bota|antebraço|braço|perna|coxa|capuz|pescoço)/.test(name))continue
      o.getVertexPosition(i,pt).applyMatrix4(o.matrixWorld)
      for(const b of obstacles) {
        const d=Math.max(b.min.x-pt.x,pt.x-b.max.x,b.min.y-pt.y,pt.y-b.max.y,b.min.z-pt.z,pt.z-b.max.z)
        if(d<worst) {worst=d;bone=name}
      }
    }
  })
  assert.ok(worst>=-tolerance,bone+' penetration '+worst+' m')
}

test('the wall preview skips rest and sidesteps and borrows one forward collider without moving the controller',()=>{
  class CountedWorld extends CollisionWorld {
    probes=0
    override grip(...args:Parameters<CollisionWorld['grip']>) {
      this.probes++
      return super.grip(...args)
    }
  }
  const collision=new CountedWorld(layout([floor,wall]))
  const feet=v(0,0,.5),velocity=v(0,0,-8)
  for (const motion of [v(),east,v(0,0,4),v(0,-1,-.05)])assert.equal(approach(collision,feet,motion,0),null)
  assert.equal(collision.probes,0)
  const found=approach(collision,feet,velocity,0)
  assert.equal(collision.probes,1)
  assert.equal(found?.max,wall.max)
  assert.deepEqual(feet,v(0,0,.5))
  assert.deepEqual(velocity,v(0,0,-8))
  assert.equal(approach(collision,v(0,0,1),velocity,0),null)
  const pole={id:1,base:v(),height:9,radius:.17}
  assert.equal(approach(new CollisionWorld(layout([floor],v(),[],[pole])),feet,velocity,0)?.radius,.17)
  for(const obstacle of [{...wall,kind:'vehicle' as const},{...wall,climbable:false},{...wall,max:v(2,.65,0)}])
    assert.equal(approach(new CollisionWorld(layout([floor,obstacle])),feet,velocity,0),null)
})

test('the last running stride clears a wall from a short start, at speed and on diagonal arrivals',()=>{
  const building=box(1,v(-6,0,-8),v(6,8,0))
  for(const [z,yaw] of [[.5,0],[.82,0],[1.11,.39],[1.62,.88],[2.15,-.88],[3.4,0]]) {
    const move=v(-Math.sin(yaw),0,-Math.cos(yaw))
    let braced=0,caught=false
    play(layout([floor,building],v(0,0,z)),35,(h,p)=>{
      if(p.mode==='ground' && h.root.position.z<.85) {
        inspect(h,[building],0)
        braced++
      }
      if(!caught && p.mode==='climb') {
        inspect(h,[building],.009)
        caught=true
      }
    },()=>({move}),yaw)
    assert.ok(braced>=2 && caught)
  }
})

test('an interrupted preview leaves the ordinary stride, jump, ride, shot and gestures untouched',()=>{
  const braced=createHero(),regular=createHero()
  const preview={...wall,radius:0}
  const run:HeroPose={mode:'ground',velocity:v(0,0,-8),progress:0,charge:1}
  try {
    for(const h of [braced,regular])h.root.position.set(0,0,.41)
    const cuts:Partial<HeroPose>[]=[
      {mode:'air',velocity:v(0,10,-5)},{rideVelocity:v(4)},{skimming:true},
      {action:'shoot',aim:north},{aim:north},{action:'kick',progress:.42},
      {action:'punch',progress:.42},{action:'drain'},{action:'pulse'},{velocity:v()},{}
    ]
    for(const cut of cuts) {
      for(let i=0;i<14;i++) {
        braced.update(1/60,{...run,approach:preview})
        regular.update(1/60,run)
      }
      assert.ok(world(braced,'leftHand').distanceTo(world(regular,'leftHand'))>.12)
      braced.update(1/60,{...run,...cut,approach:Object.keys(cut).length ? preview : null})
      regular.update(1/60,{...run,...cut})
      for(const key of Object.keys(braced.sockets) as Socket[])
        near(world(braced,key).distanceTo(world(regular,key)),0,1e-6)
    }
  } finally { braced.dispose();regular.dispose() }
})

test('hands, elbows, hood and legs clear both sides of a corner, a paired awning and a lateral jump',()=>{
  const inner=box(2,v(.8,0,0),v(4,11,2))
  const dir=v(-1,0,-1).normalize()
  let switched=false
  play(layout([floor,wall,inner],v(0,0,.5)),34,(h,p,i)=>{
    if(i>=24)inspect(h,[wall,inner])
    if(p.grip?.id===inner.id)switched=true
  },i=>({move:i<24?north:east}))
  assert.ok(switched)
  play(layout([floor,wall,awning,secondary],v(2).addScaledVector(dir,-.88)),32,(h,p,i)=>{
    if(i>=13 && p.mode==='climb')inspect(h,[wall,awning,secondary])
  },()=>({move:dir}),Math.PI/4)
  play(layout([floor,wall],v(0,0,.5)),30,(h,p,i)=>{
    if(i>=24) {
      assert.equal(p.mode,'air')
      inspect(h,[wall])
    }
  },i=>({move:i<24?north:east,jumpPressed:i===24}))
})

test('both sole sockets stay on the tangent on the steep harbour runs',()=>{
  const h=createHero()
  try {
    h.root.position.set(5,13,9)
    h.root.rotation.y=.39
    for(const angle of [-.9,-.67,.67,.9]) for(const speed of [0,8,17.5]) {
      const support=v(0,Math.sin(angle),-Math.cos(angle)),velocity=support.clone().multiplyScalar(speed)
      for(let i=0;i<32;i++) {
        h.update(1/60,{mode:'wire',velocity,support,progress:0,charge:1})
        if(i<8)continue
        for(const key of feet) {
          const boot=world(h,key).sub(h.root.position)
          near(boot.x,0,.004)
          near(boot.y,boot.z*support.y/support.z,.002)
        }
      }
    }
  } finally { h.dispose() }
})

test('Tração reaches for the anchor from the first frame and gathers both feet onto a crossing cable',()=>{
  const cable={id:3,a:v(-16,11,-15),b:v(16,11,-15),sag:1.05}
  const eye=v(0,1.62,3),aim=v(0,9.866,-15).sub(eye).normalize()
  let reached=0,caught=0
  play(layout([floor],v(),[cable]),53,(h,p)=>{
    if(p.link.active && p.progress<.72) {
      const arm=world(h,'rightHand').sub(h.root.getObjectByName('braço.D')!.getWorldPosition(v()))
      assert.ok(arm.dot(p.link.direction)>.53)
      near(p.link.direction.length(),1)
      reached++
    }
    if(p.mode==='wire') {
      for(const key of feet)near(world(h,key).z,cable.a.z,.005)
      caught++
    }
  },(i,p)=>{
    if(i===10)assert.ok(p.link.find(p.pos,eye,aim,false))
    return {move:i<10?idle.move:east,linkPressed:i===10,dashPressed:i===10}
  })
  assert.ok(reached>15 && caught>6)
})

test('a rotated reach uses the world direction and a missing or zero anchor preserves ordinary dash',()=>{
  const h=createHero()
  try {
    h.root.rotation.y=1.12
    const link=v(-.6,.68,-.42).normalize(),before=link.clone()
    const pose={mode:'dash' as const,velocity:link.clone().multiplyScalar(28),progress:.38,charge:1}
    h.update(1/60,pose)
    const ordinary=world(h,'rightHand')
    h.update(1/60,{...pose,link:v()})
    near(world(h,'rightHand').distanceTo(ordinary),0,.001)
    h.update(1/60,{...pose,link})
    const hand=world(h,'rightHand')
    assert.ok(hand.distanceTo(ordinary)>.85)
    assert.ok(hand.sub(h.root.getObjectByName('braço.D')!.getWorldPosition(v())).dot(link)>.51)
    assert.deepEqual(link,before)
  } finally { h.dispose() }
})

test('ao descer da laje, as mãos apoiam na quina e as pernas passam pela borda',()=>{
  let presses=0,feetLoaded=0,held=0
  play(layout([floor,wall],v(0,11,-.78)),118,(h,p)=>{
    if(p.lowering && !p.settingFeet) {
      if(p.progress>.1 && p.progress<.42){
        for(const key of hands){
          const at=world(h,key)
          near(at.y,wall.max.y+.051,.005)
          near(at.z,wall.max.z-.032,.006)
        }
        presses++
      }
      if(p.progress>.56 && p.progress<.71){
        const at=world(h,'rightFoot')
        near(at.y,wall.max.y,.007)
        assert.ok(at.z<-.094)
        feetLoaded++
      }
      inspect(h,[wall])
    }
    if(p.mode==='climb' && p.pos.y<8.7) {
      assert.ok(world(h,'head').z>.2)
      held++
    }
  },()=>({move:v(0,0,1),look:v(0,0,1),careful:true}),Math.PI)
  assert.ok(held>13 && presses>=6 && feetLoaded>=2)
})
