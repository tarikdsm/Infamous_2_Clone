import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3, type InstancedMesh, type ShaderMaterial } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { fleet } from '../src/traffic/drivers.ts'
import { livery,registration } from '../src/traffic/livery.ts'
import { vehicleScene } from '../src/traffic/render.ts'

function sample(){
  const city=createCityLayout()
  const cars=fleet(city,new CollisionWorld(city))
  const styles=cars.map((c,i)=>livery(c.kind,c.paint,registration(i)))
  return {cars,styles}
}

test('pintura | cada frota tem quatro variantes, placas e números de teto estáveis e distintos',()=>{
  const {cars,styles}=sample()
  assert.equal(new Set(styles.map(s=>s.serial)).size,cars.length)
  assert.equal(new Set(styles.map(s=>s.serial%1000)).size,cars.length)
  assert.equal(new Set(styles.map(s=>s.phase)).size,cars.length)
  for(const kind of [0,1,2,3]){
    const group=styles.filter((_,i)=>cars[i].kind===kind)
    assert.deepEqual(new Set(group.map(s=>s.variant)),new Set([0,1,2,3]))
    if(kind===1)for(const s of group){
      assert.ok(s.base.r>.93 && s.base.g>.34 && s.base.b<.05,'táxi deve permanecer amarelo')
    }
  }
  const stylesAt=styles.map((s,i)=>[cars[i].kind,s.base.getHex(),s.variant].join('/'))
  assert.ok(new Set(stylesAt).size>=29)
  let repeated=0
  for(let z=-160;z<160;z+=10)for(let x=-160;x<=160;x+=10){
    const nearby=stylesAt.filter((_,i)=>(x-cars[i].x)**2+(z-cars[i].z)**2+1.6**2<52**2)
    if(new Set(nearby).size<nearby.length)repeated++
  }
  assert.ok(repeated<100,'repetição local em '+repeated+' dos 1056 pontos')
})

test('pintura | lotes, vidros e limpadores conservam a mesma identidade nas três faixas',()=>{
  const {cars,styles}=sample()
  const scene=vehicleScene(cars)
  const eye=new Vector3()
  const meshes=scene.root.children as InstancedMesh[]
  const panes=meshes.find(m=>m.geometry.hasAttribute('widths'))!
  for(const car of cars)car.x=car.z=500
  for(const [i,car] of cars.entries()){
    const {base,trim,serial,variant,phase}=styles[i]
    car.z=0
    for(const distance of [12,31,91]){
      car.x=distance
      scene.present(1,eye,'ultra',1,0,1,true)
      const active=meshes.filter(b=>b.visible&&b.geometry.hasAttribute('enamel'))
      assert.equal(active.length,1)
      const g=active[0].geometry
      const color=g.getAttribute('enamel'),edition=g.getAttribute('edition')
      assert.equal(color.getW(0),serial)
      assert.equal(edition.getW(0),variant)
      assert.deepEqual([color.getX(0),color.getY(0),color.getZ(0)],base.toArray().map(Math.fround))
      assert.deepEqual([edition.getX(0),edition.getY(0),edition.getZ(0)],trim.toArray().map(Math.fround))
      assert.equal(panes.visible,distance<52)
      if(panes.visible)assert.equal(panes.geometry.getAttribute('stance').getW(0),Math.fround(phase))
    }
    car.x=car.z=500
  }
  const material=panes.material as ShaderMaterial
  assert.equal(material.uniforms.calm.value,1)
  scene.present(1,eye,'ultra',1,0)
  assert.equal(material.uniforms.calm.value,0)
  scene.dispose()
})

test('pintura | reflexos seguem os prédios e postes e respeitam qualidade, redução e descarte',()=>{
  const city=createCityLayout()
  const cars=fleet(city,new CollisionWorld(city))
  const scene=vehicleScene(cars,undefined,city)
  const meshes=scene.root.children as InstancedMesh[]
  const pane=meshes.find(m=>m.geometry.hasAttribute('widths'))!
  const uniforms=(pane.material as ShaderMaterial).uniforms
  const atlas=uniforms.district.value
  const grid=atlas.image
  assert.deepEqual([grid.width,grid.height,grid.data.byteLength],[256,256,262144])
  const offset=(x:number,z:number)=>4*((Math.floor(z/1.5)+128)*256+Math.floor(x/1.5)+128)
  const tower=city.solids.find(b=>b.kind==='building'&&b.min.y===0&&b.max.y>3&&
    b.max.x-b.min.x>4&&b.max.z-b.min.z>4&&b.max.x<180&&b.max.z<180&&b.min.x>-180&&b.min.z>-180)!
  const cell=offset((tower.min.x+tower.max.x)/2,(tower.min.z+tower.max.z)/2)
  assert.ok(grid.data[cell]>=Math.min(255,Math.round(tower.max.y*4)))
  assert.equal(grid.data[cell+2],255)
  const {base}=city.poles.find(p=>!p.base.y && Math.abs(p.base.x)<130 && Math.abs(p.base.z)<130)!
  assert.ok(grid.data[offset(base.x+2.53,base.z)+3]>=247)
  const eye=new Vector3()
  for(const quality of ['ultra','high','medium','low'] as const){
    scene.present(0,eye,quality,1,1)
    assert.equal(uniforms.districtGain.value,+['high','ultra'].includes(quality))
    scene.present(0,eye,quality,1,1,1,true)
    assert.equal(uniforms.districtGain.value,0)
  }
  let released=0
  atlas.addEventListener('dispose',()=>released++)
  scene.dispose()
  assert.equal(released,1)
})
