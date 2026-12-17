import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { crown } from '../src/city/bridge-plan.ts'
import { CollisionWorld, HERO_HEIGHT, HERO_RADIUS, MotionController } from '../src/motion/index.ts'
import { Current } from '../src/render/current.ts'
import { idle, v } from './motion.fixtures.ts'

const city=createCityLayout()
const world=new CollisionWorld(city)
const top=(x:number,z:number)=>{
  const p=city.poles.find(({base})=>base.x===x && base.z===z)!
  return p.base.clone().setY(p.base.y+p.height)
}

test('rede alta | cada mastro tem piso, quatro faces de subida e ligação com a tampa próxima',()=>{
  const relay=new Current(world)
  const elevated=city.poles.filter(p=>p.base.y>0)
  assert.equal(elevated.length,8)
  for (const p of elevated){
    assert.equal(world.groundAt(p.base.x,p.base.z,p.base.y+.01)?.y,p.base.y)
    for(const d of [v(1),v(-1),v(0,0,1),v(0,0,-1)]) {
      const start=p.base.clone().addScaledVector(d,.9)
      // On the curved roof of the ferry station the adjacent step may
      // sit 19.5 cm above or below the pole's own mounting point.
      const foot=world.groundAt(start.x,start.z,start.y+.20)
      assert.ok(foot && Math.abs(foot.y-start.y)<.20)
      assert.ok(world.canStand(start.setY(foot.y),HERO_RADIUS,HERO_HEIGHT))
    }
  }
  for(const device of city.solids.filter(s=>s.energized)){
    const source=device.min.clone().lerp(device.max,.5).setY(device.max.y)
    const end=relay.emit(0,source,null,23,true,true)
    assert.ok(end,'sem ligação da caixa '+device.id)
    const ray=new Vector3().subVectors(end,relay.via)
    assert.ok(!world.raycast(relay.via,ray,ray.length()-.22,.018))
  }
})

test('rede alta | da ponte ao mirante, pela segunda torre de volta à ponte e descida à rua sem soltar o fio',()=>{
  const north=top(-149.74,-65.33), ridge=top(-137.3,25.31)
  const beacon=top(-101.98,-57.83),central=top(-110.38,18.13),east=top(-69.69,55.6)
  for (const route of [
    [crown(1,0),north,beacon,central,ridge,crown(1,1)],
    [top(-125.5,-114.5),north,beacon,central,east,top(-85.5,5.5)],
  ]) for(const points of [route,route.slice().reverse()])for(const sprint of [false,true]){
    const m=new MotionController(world)
    m.teleport(points[0])
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],move=b.clone().sub(a).setY(0).normalize()
      let distance=m.pos.distanceTo(b), ticks=0
      while(distance>.7 && ticks++<1850){
        m.step({...idle,move,sprint},1/120)
        assert.equal(m.mode,'wire',m.pos.toArray().join(','))
        assert.ok(world.canStand(m.pos,HERO_RADIUS,HERO_HEIGHT))
        distance=m.pos.distanceTo(b)
      }
      assert.ok(distance<=.7,'de '+a.toArray()+' até '+b.toArray()+' a '+distance+' m')
    }
  }
})
