import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { MeshStandardMaterial, SkinnedMesh, Vector3 } from 'three'
import { createHero } from '../src/hero/index.ts'

test('a rider braces into a bend without running on the spot or moving the physical support',()=>{
  const hero=createHero()
  const point=new Vector3(), velocity=new Vector3(), rideVelocity=new Vector3()
  const grounded={mode:'ground' as const,velocity,progress:0,charge:1}
  const ride={...grounded,rideVelocity}
  try {
    hero.update(1/60,grounded)
    const normal=hero.sockets.chest.getWorldPosition(point).y
    const feet=[hero.sockets.leftFoot,hero.sockets.rightFoot]
    for(let i=0;i<240;i++){
      const angle=Math.max(0,i-68)*.009
      const x=Math.sin(angle)*7,z=-Math.cos(angle)*7
      rideVelocity.set(x,0,z)
      hero.update(1/120,ride)
      assert.equal(rideVelocity.x,x)
      assert.equal(rideVelocity.z,z)
      if(i<68) continue
      assert.ok(hero.sockets.chest.getWorldPosition(point).y<normal-.045)
      for(const socket of feet) {
        socket.getWorldPosition(point)
        assert.ok(Math.abs(point.y)<.003)
        assert.ok(Math.abs(point.x)>.17)
      }
    }
    for(let i=0;i<72;i++) hero.update(1/120,grounded)
    assert.ok(Math.abs(hero.sockets.chest.getWorldPosition(point).y-normal)<.013)
    assert.equal(velocity.lengthSq(),0)
  } finally { hero.dispose() }
})

test('flat contact follows world velocity at walking, jogging and sprinting speeds',()=>{
  const hero=createHero()
  const current=new Vector3(), previous=new Vector3()
  for(const speed of [1,1.65,3.7,6.5,10.8]){
    const pose={mode:'ground' as const,velocity:new Vector3(0,0,-speed),progress:0,charge:1}
    for(const foot of [hero.sockets.leftFoot,hero.sockets.rightFoot]) {
      let slip=0, contacts=0, lift=0
      for(let i=0;i<300;i++){
        hero.update(1/120,pose)
        foot.getWorldPosition(current)
        if(i>=20){
          assert.ok(current.y>=-.001)
          if(current.y<.003 && previous.y<.003) {
            contacts++
            slip+=Math.abs(current.z-previous.z-speed/120)
          }
          lift=Math.max(lift,current.y)
        }
        previous.copy(current)
      }
      assert.ok(contacts>10)
      assert.ok(slip/contacts<.0004)
      assert.ok(lift>(speed>6 ? .3 : .06))
    }
  }
  hero.dispose()
})

test('boots stay centered when a sloping wire changes direction ahead of the torso',()=>{
  const hero=createHero()
  hero.root.rotation.y=.55
  const p=new Vector3()
  for(const speed of [0,8,17.5]) for(const slope of [-.25,.25]){
    const along=new Vector3(.64,0,-Math.sqrt(1-.64*.64))
    const support=along.clone().setY(slope).normalize()
    const pose={mode:'wire' as const, support, velocity:support.clone().multiplyScalar(speed),progress:0,charge:1}
    let count=0
    for(let i=0;i<240;i++){
      hero.update(1/120,pose)
      for(const foot of [hero.sockets.leftFoot,hero.sockets.rightFoot]){
        foot.getWorldPosition(p)
        const y=p.y-p.dot(along)*slope
        assert.ok(y>=-.001)
        if(y<.002){
          count++
          assert.ok(Math.abs(p.x*along.z-p.z*along.x)<.009)
        }
      }
    }
    if(speed===8) assert.ok(count>=60 && count<200)
    else assert.equal(count,480)
  }
  hero.dispose()
})

test('idle expression blinks, glances and responds to aim, cloth settles after a turn',()=>{
  const hero=createHero()
  const bone=(name:string)=>{
    const joint=hero.root.getObjectByName(name)
    assert.ok(joint)
    return joint
  }
  const lids=bone('olhos'),eyes=bone('olhar'),brow=bone('sobrancelha.D')
  const hood=bone('capuz'),braid=bone('trança.D'),tail=bone('faixa.5')
  let closed=0, low=1, high=-1
  const pose={mode:'ground' as const,velocity:new Vector3(),progress:0,charge:1}
  for(let i=0;i<500;i++){
    hero.update(1/60,pose)
    if(lids.scale.y<.15) closed++
    low=Math.min(low,eyes.position.x)
    high=Math.max(high,eyes.position.x)
  }
  assert.ok(closed>=3 && closed<30)
  assert.ok(high-low>.001)
  const idle=brow.position.y
  hero.update(1/60,{...pose,aim:new Vector3(.41,.22,-1).normalize()})
  assert.ok(brow.position.y<idle-.0007)
  const a=hood.quaternion.clone(),b=braid.quaternion.clone(),c=tail.quaternion.clone()
  pose.velocity.z=-9
  for(let i=0;i<30;i++){
    hero.root.rotation.y+=.05
    hero.update(1/60,pose)
  }
  assert.ok(hood.quaternion.angleTo(a)>.05)
  assert.ok(braid.quaternion.angleTo(b)>.04)
  assert.ok(tail.quaternion.angleTo(c)>.08)
  pose.velocity.z=0
  for(let i=0;i<120;i++) hero.update(1/60,pose)
  assert.ok(Math.abs(hood.rotation.x)<.03 && Math.abs(hood.rotation.y)<.01)
  hero.dispose()
})

test('surface detail stays in four skinned batches, each physical map is shared and released once',()=>{
  const hero=createHero()
  let count=0,triangles=0,disposed=0
  const maps=new Set()
  hero.root.traverse(o=>{
    if(!(o instanceof SkinnedMesh)) return
    count++
    triangles+=o.geometry.index!.count/3
    const mat=o.material
    if(!(mat instanceof MeshStandardMaterial) || !mat.map) return
    assert.equal(mat.map,mat.bumpMap)
    assert.equal(mat.map,mat.roughnessMap)
    assert.ok(o.geometry.attributes.uv.array.every(Number.isFinite))
    maps.add(mat.map)
    mat.map.addEventListener('dispose',()=>disposed++)
  })
  assert.equal(count,4)
  assert.ok(triangles<=41000)
  assert.equal(maps.size,2)
  hero.dispose()
  assert.equal(disposed,2)
  assert.equal(hero.root.children.length,0)
})
