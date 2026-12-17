import test from 'node:test'
import assert from 'node:assert/strict'
import { Batch, Tile } from '../src/city/geometry.ts'
import { planCity } from '../src/city/layout.ts'
import { bodyShape } from '../src/city/vehicle-shape.ts'
import { laneSign, rotor } from '../src/city/vehicle-finish.ts'
import { parkedVehicle } from '../src/city/vehicles.ts'

const vehicles=planCity().fixtures.filter(s=>s.solid.kind==='vehicle')

test('parked | independent body tapers and axle spacing, recessed brakes and clear centreline',()=>{
  const tapers=new Set<number>(),wheelbase=new Set<number>()
  for(const site of vehicles){
    const layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
    const a=bodyShape(layers,site)
    const {x,z,w,d,h}=site
    const sign=laneSign(x,z,w,d)
    if(a.car){
      tapers.add(a.highW)
      wheelbase.add(a.axle)
    }
    assert.ok(a.axle+a.well<a.end-a.pad)
    assert.ok(a.peak<a.waist)
    parkedVehicle(layers,site)
    const brakes=new Set<number>()
    for(const batch of Object.values(layers)){
      const geo=batch.finish()!
      const p=geo.getAttribute('position'),uv=geo.getAttribute('uv')
      for(let i=0;i<p.count;i++){
        const dx=p.getX(i)-x,dz=p.getZ(i)-z
        const u=sign*(d>w?dx:-dz),v=sign*(d>w?dz:dx)
        const y=p.getY(i)
        if(!a.bus){
          assert.ok(y<=h+.021,'low trim on '+a.id)
          if(Math.abs(u)<.5)assert.ok(y<=h+.014,'free tread on '+a.id)
        }
        const r=Math.hypot(y-a.radius,Math.abs(v)-a.axle)
        if(Math.floor(uv.getX(i)/128)===Tile.Luminaire){
          assert.ok(r>a.well+.048,'side reflector over wheel arch '+a.id)
        }
        if(uv.getY(i)>=rotor && uv.getY(i)<=rotor+1){
          assert.equal(batch,layers.detail)
          assert.ok(Math.abs(u)<a.edge-.039)
          assert.ok(r<a.radius*.58)
          brakes.add(Math.sign(u)+2*Math.sign(v))
        }
      }
      geo.dispose()
    }
    assert.equal(brakes.size,a.car?4:0)
  }
  assert.equal(tapers.size,3)
  assert.equal(wheelbase.size,3)
})
