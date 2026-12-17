import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Vector3, type BufferGeometry } from 'three'
import { Batch } from '../src/city/geometry.ts'
import { planCity } from '../src/city/layout.ts'
import { laneSign } from '../src/city/vehicle-profile.ts'
import { parkedVehicle } from '../src/city/vehicles.ts'
import { animate } from '../src/hero/motion.ts'
import { buildRig } from '../src/hero/rig.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { Presentation } from '../src/render/pose.ts'
import { idle } from './motion.fixtures.ts'

// Independent vertical triangle query, including the rubber edging and wipers.
// No collision or animation height functions are used for this comparison.
function surface(geometry:BufferGeometry[]){
  const triangles: Array<{
    x:number, y:number, z:number, ax:number, az:number, bx:number, bz:number, det:number, ay:number, by:number
  }>=[]
  for(const m of geometry){
    const v=m.attributes.position,index=m.index!.array
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      if(Math.max(v.getY(a),v.getY(b),v.getY(c))<.88)continue
      const x=v.getX(c),y=v.getY(c),z=v.getZ(c)
      const ax=v.getX(a)-x,az=v.getZ(a)-z,bx=v.getX(b)-x,bz=v.getZ(b)-z
      const det=ax*bz-az*bx
      if(det>=-1e-9)continue
      triangles.push({x,y,z,ax,az,bx,bz,det,ay:v.getY(a)-y,by:v.getY(b)-y})
    }
    m.dispose()
  }
  return (point:Vector3)=>{
    let top=0
    for(const f of triangles){
      const dx=point.x-f.x,dz=point.z-f.z
      const a=(dx*f.bz-dz*f.bx)/f.det
      if(a<0||a>1)continue
      const b=(dz*f.ax-dx*f.az)/f.det
      if(b<0||a+b>1)continue
      top=Math.max(top,f.y+f.ay*a+f.by*b)
    }
    return top
  }
}

const {layout,fixtures}=planCity()
const world=new CollisionWorld(layout)
const terrain={supportAt:world.supportAt.bind(world),step(){}}

test('parked | diagonal boot contact with convex hoods and glass, both directions under interpolation',()=>{
  const ids=[442,443,435,440]
  for(const id of ids){
    const s=fixtures.find(f=>f.solid.id===id)!
    assert.ok(s.type==='car'||s.type==='van')
    const k=laneSign(s.x,s.z,s.w,s.d)
    const at=(u:number,v:number)=>s.d>s.w?new Vector3(s.x+u*k,0,s.z+v*k):new Vector3(s.x+v*k,0,s.z-u*k)
    const layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
    parkedVehicle(layers,s)
    const height=surface(Object.values(layers).map(b=>b.finish()!))
    const end=Math.max(s.w,s.d)*.5
    // Strike into the glass, including the return through chamber.
    for(const distance of [.18,.38,.53,.7,.9]) {
      const rig=buildRig(),update=animate(rig,new Color())
      const start=at(-.186,end-distance),facing=at(.169,-1).sub(at(0,0)).normalize()
      const point=new Vector3()
      rig.root.position.copy(start).setY(world.groundAt(start.x,start.z,3)!.y)
      rig.root.rotation.y=Math.atan2(-facing.x,-facing.z)
      for(let i=-20;i<=60;i++){
        update(1/120,{mode:'ground',velocity:idle.move,charge:1,progress:Math.max(0,i/60),terrain,
          action:i>=0?'kick':undefined})
        rig.root.updateMatrixWorld()
        if(s.type==='van')for(const {shin} of rig.limbs){
          shin.getWorldPosition(point)
          assert.ok(point.y-height(point)>.14,'knee clearance '+[id,distance,i])
        }
        for(const {boot} of rig.limbs)for(const z of [-.175,-.02,.065]){
          boot.localToWorld(point.set(0,-.09,z))
          const d=point.y-height(point)
          assert.ok(d>-.024,'kick '+[id,distance,i,z,d])
        }
      }
    }
    for(const speed of [.34,1.2])for(const dir of [-1,1]){
      const rig=buildRig(),update=animate(rig,new Color())
      const p=new MotionController(world),view=new Presentation(p)
      const start=at(-.186,end-(dir>0?2.05:.232)),facing=at(.169,dir).sub(at(0,0)).normalize()
      const input={...idle,move:facing.clone().multiplyScalar(Math.min(speed,1)),sprint:speed>1}
      p.teleport(start.setY(world.groundAt(start.x,start.z,3)!.y))
      view.reset()
      const point=new Vector3()
      let prior=0,frames=0,sum=0
      for(let i=-28;i<160;i++){
        view.beforeTick()
        p.step(i<0?idle:input,1/120)
        if(p.pos.distanceTo(start)>(dir>0?1.9:2.04))break
        rig.root.position.copy(view.sample(.45).pos)
        rig.root.rotation.y=Math.atan2(-facing.x,-facing.z)
        update(1/120,{mode:p.mode,velocity:p.vel,charge:1,progress:p.progress,terrain})
        rig.root.updateMatrixWorld()
        if(i< -1)continue
        const y=rig.sockets.chest.getWorldPosition(point).y
        if(prior && speed<1)assert.ok(Math.abs(prior-y)<.068,'step transmitted to torso')
        prior=y
        let contact=Infinity
        for(const {boot} of rig.limbs)for(const z of [-.175,-.02,.065]){
          boot.localToWorld(point.set(0,-.09,z))
          const d=point.y-height(point)
          assert.ok(d>-.024,'sole '+[id,speed,dir,i,z,d])
          contact=Math.min(contact,d)
        }
        if(i===-1)assert.ok(contact<.021,'floating idle '+contact)
        frames++
        sum+=Math.abs(contact)
      }
      assert.ok(frames>15)
      if(speed<1)assert.ok(sum/frames<.024,'diagonal stance '+[id,speed,dir,sum/frames])
    }
  }
})
