import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { buildRig } from '../src/hero/rig.ts'
import { animate } from '../src/hero/motion.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { FerryRide } from '../src/ferry/ride.ts'
import { ferryPlan } from '../src/ferry/plan.ts'
import { v, idle } from './motion.fixtures.ts'

const city=createCityLayout()
const ground={max:v(),kind:'ground' as const,id:1}
const aim=v(0,0,-1)
const point=new Vector3()

function track(speed:number,rate:number,side:number,hz:number,back=false) {
  const dt=1/hz
  const rig=buildRig(),update=animate(rig,new Color())
  const velocity=v(),old=[v(),v()]
  let sounds=0,lastSide=0
  const terrain={supportAt:()=>ground,step(sign:number) {
    assert.notEqual(lastSide,sign)
    lastSide=sign
    sounds++
  }}
  let slip=0,n=0,lift=0
  const feet=[rig.sockets.leftFoot,rig.sockets.rightFoot]
  for(let i=0;i<hz*4;i++){
    rig.root.rotation.y=i*dt*rate
    velocity.set(side*speed,0,(back?1:-1)*Math.sqrt(Math.max(0,1-side*side))*speed)
      .applyQuaternion(rig.root.quaternion)
    rig.root.position.addScaledVector(velocity,dt)
    update(dt,{mode:'ground',velocity,aim:side||back?aim:undefined,terrain,progress:0,charge:1})
    for(const [index,f] of feet.entries()){
      f.getWorldPosition(point)
      if(i>hz){
        assert.ok(point.y>=-.001)
        if(point.y<.003 && old[index].y<.003){
          n++
          slip+=Math.hypot(point.x-old[index].x,point.z-old[index].z)
        }
        lift=Math.max(lift,point.y)
      }
      old[index].copy(point)
    }
  }
  return {samples:n,slip:slip/Math.max(n,1)/dt,lift,sounds}
}

test('as botas deixam de patinar com a mira travada em deslocamentos laterais e diagonais',()=>{
  for(const speed of [1.65,4.55,6.5,10.8])for(const side of [-1,-.7071,0,.7071,1])for(const rate of [0,2.3]) {
    const result=track(speed,rate,side,120)
    const note=JSON.stringify({speed,rate,side,...result})
    assert.ok(result.samples>=35 && result.lift>.04,note)
    assert.ok(result.slip<(rate ? .22 : .072),note)
  }
})

test('o sinal do passo alterna pés, sincronizado em várias frequências, inclusive no recuo',()=>{
  for(const speed of [1.65,4.55,6.5,10.8])for(const side of [-1,0,.7071]) {
    const trials=[30,60,120,165].map(hz=>track(speed,0,side,hz,!side))
    for(const t of trials){
      assert.ok(t.sounds>8 && t.sounds<=21)
      assert.ok(Math.abs(t.sounds-trials[0].sounds)<=1)
    }
  }
})

test('a descida, a subida e os 24 degraus da barca em movimento respeitam o calcanhar e o bico',()=>{
  for(const dir of [1,-1])for(const speed of [.35,.7,1]){
    const world=new CollisionWorld(city),rig=buildRig(),update=animate(rig,new Color())
    const ferry=new FerryRide(world),body=new MotionController(world),dt=1/120
    for(let i=0;i<13*120;i++)ferry.step(dt,body)
    body.teleport(v(ferry.x+(dir===1?-9:7),dir===1?ferryPlan.rescue:ferryPlan.roof,ferryPlan.z+2.5))
    const input={...idle,move:v(speed*dir)}
    let steps=0,prior=0
    const terrain={supportAt:world.supportAt.bind(world),step(){steps++}}
    for(let i=0;i<1200 && (body.pos.x-ferry.x)*dir<(dir===1?7:9);i++){
      body.step(input,dt)
      ferry.step(dt,body)
      rig.root.position.copy(body.pos)
      rig.root.rotation.y=dir*-Math.PI/2
      update(dt,{mode:body.mode,velocity:body.vel,charge:1,progress:0,terrain,rideVelocity:ferry.rideVelocity})
      rig.root.updateMatrixWorld()
      const y=rig.sockets.chest.getWorldPosition(point).y
      if(i)assert.ok(Math.abs(prior-y)<.068,'degrau transmitido ao tronco')
      prior=y
      for(const {boot} of rig.limbs)for(const z of [-.175,-.02,.065]){
        boot.localToWorld(point.set(0,-.09,z))
        const support=world.supportAt(point.x,point.z,body.pos.y+.35,.005)
        assert.ok(support && point.y>=support.max.y-.02,'sola no degrau '+[dir,speed,i,z])
      }
    }
    assert.ok(steps>=8)
    assert.equal(body.pos.y,dir===1?ferryPlan.roof:ferryPlan.rescue)
  }
})
