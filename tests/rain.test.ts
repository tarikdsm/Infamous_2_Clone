import assert from 'node:assert/strict'
import test from 'node:test'
import { NearestFilter, OneFactor, Scene, Vector3, ZeroFactor, type DataTexture } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import type { Solid } from '../src/contracts.ts'
import { Rain } from '../src/render/rain.ts'
import { rainField, rainShelters } from '../src/render/rainField.ts'

const layout=createCityLayout()

// Mirror the shader's texel address, including the lateral travel of a drop.
function read(map:DataTexture,x:number,y:number,z:number){
  const {extent,resolution,windX,windZ,units,offset}=rainField
  const u=Math.floor((.5+(x+y*windX)/extent)*resolution)
  const v=Math.floor((.5+(z+y*windZ)/extent)*resolution)
  const code=map.image.data![u+resolution*v]
  return {height:code?(code>>1)/units-offset:layout.waterY,wet:!!(code&1)}
}

test('chuva | todo toldo e marquise da planta interrompe a trajetória no alto',()=>{
  const map=rainShelters(layout)
  assert.equal(map.image.data!.byteLength,8*1024*1024)
  assert.equal(map.minFilter,NearestFilter)
  assert.equal(map.magFilter,NearestFilter)
  assert.equal(map.generateMipmaps,false)
  const covers=layout.solids.filter(s=>s.kind==='facade')
  assert.ok(covers.length>400)
  for(const {min,max,id} of covers){
    for(const u of [.08,.5,.92]) for(const v of [.08,.5,.92]){
      const x=min.x+u*(max.x-min.x), z=min.z+v*(max.z-min.z)
      const drop=read(map,x,max.y,z)
      assert.ok(drop.height>=max.y-.002,'toldo '+id)
    }
  }
  assert.deepEqual(read(map,0,0,0),{height:0,wet:true})
  assert.deepEqual(read(map,-8,10,54),{height:10,wet:true})
  assert.deepEqual(read(map,0,-2.5,213),{height:layout.waterY,wet:false})
  assert.deepEqual(read(map,80,-2.5,204),{height:layout.waterY,wet:false})
  // Rain enters through the oculus but not through the east gallery.
  assert.ok(read(map,104,-2.5,205).height>10)
  assert.deepEqual(read(map,-210,-2.5,-47),{height:layout.waterY,wet:false})
  for(const y of [-2.5,7.8]){
    const deck=read(map,-220,y,-47)
    assert.ok(Math.abs(deck.height-7.8)<.002)
    assert.equal(deck.wet,true)
  }
  assert.ok(Math.abs(read(map,102,.77,-204).height-45.81)<.002)
  assert.ok(Math.abs(read(map,102,.77,-195).height-.77)<.002)
  map.dispose()
})

test('chuva | textura neutra para cenas sem abrigos',()=>{
  const map=rainShelters({solids:[]})
  assert.equal(map.image.width,1)
  assert.equal(map.image.height,1)
  assert.equal(map.image.data![0],0)
  map.dispose()
})

test('chuva | vento, paredes, vão sob ponte e coberturas sobrepostas',()=>{
  const box=(kind:Solid['kind'],a:number[],b:number[]):Solid=>
    ({kind,id:1,climbable:true,min:new Vector3().fromArray(a),max:new Vector3().fromArray(b)})
  const solids=[
    box('ground',[-60,-1,-60],[60,0,60]),
    box('bridge',[-4,11,-3],[4,12,3]),
    box('facade',[-2,2,-2],[2,3,2]),
    box('building',[7,0,-2],[13,18,2]),
  ]
  for(const order of [solids,[...solids].reverse()]){
    const map=rainShelters({solids:order})
    // A drop aimed beneath the bridge stops on the deck. The wind carries
    // the sheltered region downwind of the deck's vertical footprint.
    assert.deepEqual(read(map,0,0,0),{height:12,wet:true})
    assert.equal(read(map,4.8,0,0).height,12)
    assert.equal(read(map,-3.7,0,0).height,0)
    assert.equal(read(map,4.8,13,0).height,0)
    const side=read(map,8.4,0,0)
    assert.ok(side.height>8 && side.height<14)
    assert.equal(side.wet,false)
    const target=read(map,1,0,0)
    for(const y of [-2,.5,8,23,31]){
      assert.deepEqual(read(map,1-rainField.windX*y,y,-rainField.windZ*y),target)
    }
    map.dispose()
  }
})

test('chuva | recurso compartilhado, relógio congelado, perfis, SSR e descarte',()=>{
  const scene=new Scene(),rain=new Rain(),settings={reduced:false}
  scene.add(rain)
  const map=rain.shelters(layout,settings)
  assert.equal(rain.visible,false)
  rain.quality(3072)
  rain.weather(13.625,1)
  const count=rain.drops.geometry.instanceCount
  assert.equal(rain.visible,true)
  assert.equal(rain.impacts.visible,true)
  assert.equal(rain.impacts.geometry.instanceCount,count)
  assert.equal(rain.impacts.geometry.getAttribute('seed'),rain.drops.geometry.getAttribute('seed'))
  let disposed=0
  map.addEventListener('dispose',()=>disposed++)
  for(const mesh of [rain.drops,rain.impacts]){
    assert.equal(mesh.material.uniforms.shelters.value,map)
    assert.equal(mesh.material.uniforms.clock.value,13.625)
    assert.equal(mesh.material.depthWrite,false)
    assert.equal(mesh.material.blendSrcAlpha,ZeroFactor)
    assert.equal(mesh.material.blendDstAlpha,OneFactor)
    mesh.material.addEventListener('dispose',()=>disposed++)
    mesh.geometry.addEventListener('dispose',()=>disposed++)
  }
  settings.reduced=true
  rain.weather(13.625,1)
  assert.equal(rain.drops.material.uniforms.clock.value,13.625)
  assert.equal(rain.impacts.visible,false)
  assert.ok(rain.drops.geometry.instanceCount<count)
  settings.reduced=false
  rain.quality(1024)
  rain.weather(14,1)
  assert.equal(rain.impacts.visible,false)
  assert.ok(rain.drops.geometry.instanceCount<count*.5)
  rain.weather(15,0)
  assert.equal(rain.visible,false)
  rain.dispose()
  assert.equal(disposed,5)
  assert.equal(scene.children.length,0)
})
