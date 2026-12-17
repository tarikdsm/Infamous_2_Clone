import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Batch, Tile } from '../src/city/geometry.ts'
import { planCity } from '../src/city/layout.ts'
import { dress } from '../src/city/fixtures.ts'
import { registration } from '../src/city/vehicle-fascia.ts'
import { laneSign, enamel, windshield, saloon } from '../src/city/vehicle-finish.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { idle } from './motion.fixtures.ts'

const {layout,fixtures} = planCity()
const parked=fixtures.filter(s=>s.solid.kind==='vehicle')
const layers=()=>({solid:new Batch(),nearby:new Batch(),detail:new Batch()})
const world=new CollisionWorld(layout)

test('parked | each municipal registration is unique, stable and three digits',()=>{
  const plates=parked.map(s=>registration(s.solid.id))
  assert.equal(new Set(plates).size,parked.length)
  for(const n of plates)assert.ok(Number.isInteger(n)&&n>=100&&n<=999)
  assert.deepEqual(plates,planCity().fixtures.filter(s=>s.solid.kind==='vehicle').map(s=>registration(s.solid.id)))
})

test('parked | permanent body, four tyre contacts and roof align with each physical bay',()=>{
  assert.ok(parked.length>75)
  for(const site of parked){
    const {solid:{min,max,id},x,z,h}=site
    const g=layers()
    dress(g,site)
    const body=g.solid.finish()!
    body.computeBoundingBox()
    const {min:a,max:b}=body.boundingBox!
    assert.ok(a.distanceTo(min)<.001 && b.distanceTo(max)<.001,'bounds '+id)
    const wheels=new Set<number>()
    const pos=body.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)<.0001)wheels.add(Math.sign(pos.getX(i)-x)+Math.sign(pos.getZ(i)-z)*2)
    }
    assert.equal(wheels.size,4,'wheels '+id)
    assert.deepEqual(world.groundAt(x,z,h+.04),{y:h,solidId:id})
    assert.ok(world.canStand(new Vector3(x,h,z),HERO_RADIUS,HERO_HEIGHT))
    body.dispose()
  }
})

test('parked | stable sector batches, indexed smooth surfaces and atlas bands',()=>{
  let bytes=0,triangles=0
  const kind=new Set<string>()
  for(const site of parked){
    const g=layers()
    dress(g,site)
    const {type,solid:{id,min,max},x,z,w,d}=site
    const sign=laneSign(x,z,w,d)
    const offset=d>w?x:z
    assert.ok(Math.abs(offset-40*Math.round(offset/40)+(d>w?1:-1)*2.95*sign)<.001)
    kind.add(type+sign)
    const coatings=new Set<number>()
    const tiles=new Set<number>()
    let front=0,rear=0,total=0
    for(const batch of Object.values(g)){
      const body=batch.finish()!
      const count=body.index!.count/3
      total+=count
      triangles+=count
      assert.ok(count<(batch===g.solid?1450:batch===g.nearby?1650:5400))
      bytes+=Object.values(body.attributes).reduce((a,b)=>a+b.array.byteLength,0)+body.index!.array.byteLength
      const p=body.getAttribute('position'),n=body.getAttribute('normal')
      const uv=body.getAttribute('uv'),c=body.getAttribute('color')
      assert.ok(p.array.every(Number.isFinite))
      assert.ok(body.index!.array.every(i=>i<p.count))
      for(let i=0;i<p.count;i++){
        const tile=Math.floor(uv.getX(i)/128)
        assert.ok(tile>=0&&tile<=Tile.Rosette)
        const v=uv.getY(i)
        if(v<0){
          assert.equal(tile,Tile.Plain)
          coatings.add(v)
        }
        tiles.add(tile)
        assert.ok(p.getY(i)>=-.001&&p.getY(i)<=max.y+.09,'roof details '+id)
        assert.ok(p.getX(i)>=min.x-.21 && p.getX(i)<=max.x+.21 && p.getZ(i)>=min.z-.21 && p.getZ(i)<=max.z+.21)
        assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.015)
        if(tile!==Tile.Luminaire)continue
        const vLocal=sign*(d>w?p.getZ(i)-z:p.getX(i)-x)
        if(vLocal>Math.max(w,d)/2 && c.getZ(i)>.4)front++
        if(vLocal<-Math.max(w,d)/2 && c.getX(i)>.4 && c.getY(i)<.1)rear++
      }
      body.dispose()
    }
    assert.ok(total<=8000,'close vehicle '+id)
    assert.ok(front>=8 && rear>=8,'front and tail optics '+id)
    assert.ok(coatings.has(enamel) && coatings.has(windshield))
    assert.ok(tiles.has(Tile.Taxi))
    assert.equal(coatings.has(saloon),type==='bus')
    assert.equal(tiles.has(Tile.Bus),type==='bus')
  }
  assert.equal(kind.size,6)
  assert.ok(bytes<18*1024*1024,'parked bytes '+bytes)
  assert.ok(triangles<650000,'parked triangles '+triangles)
})

test('parked | climb from roadway and curb and stand on each parked roof',()=>{
  const p=new MotionController(world)
  for(const {x,z,w,d,h,solid} of parked) for(const side of [1,-1]){
    const sign=laneSign(x,z,w,d)*side
    const move=d>w?new Vector3(-sign,0,0):new Vector3(0,0,sign)
    const start=new Vector3(x,0,z).addScaledVector(move,-Math.min(w,d)*.5-1.1)
    assert.ok(world.canStand(start,HERO_RADIUS,HERO_HEIGHT))
    p.teleport(start)
    const input={...idle,move,sprint:true}
    for(let i=0;i<220;i++){
      p.step(input,1/120)
      if(p.mode==='ground'&&Math.abs(p.pos.y-h)<.02)break
    }
    assert.equal(p.mode,'ground')
    assert.ok(Math.abs(p.pos.y-h)<.02,'bay '+solid.id)
    assert.ok(world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT))
  }
})
