import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { InstancedMesh, Vector3, type Material } from 'three'
import { createCityLayout } from '../src/city/index.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { models, fleet } from '../src/traffic/drivers.ts'
import { vehicle } from '../src/traffic/models.ts'
import { vehicleScene } from '../src/traffic/render.ts'
import { sample } from '../src/traffic/roads.ts'

test('baked profiles fit the model, carry four rolling tyre pivots and have unit normals',()=>{
  for(const [kind,model] of models.entries()) for(const detail of [false,'street',true] as const) {
    const mesh=vehicle(kind,detail)
    const features=mesh.getAttribute('feature')
    const normals=mesh.getAttribute('normal')
    const pivots=new Set<string>()
    const joints=new Set<number>()
    for(let i=0;i<features.count;i++){
      const part=Math.floor(features.getX(i)/16)
      joints.add(part)
      const length=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))
      assert.ok(Math.abs(length-1)<.001)
      if(part!==1) continue
      const x=features.getY(i),y=features.getZ(i),z=features.getW(i)
      assert.ok(Math.abs(y-model.wheel)<1e-6)
      assert.ok(Math.abs(Math.abs(z)-model.axle)<1e-6)
      pivots.add(Math.sign(x)+','+Math.sign(z))
    }
    assert.equal(pivots.size,4)
    assert.deepEqual(joints,detail===true ? new Set([0,1,2,3,4,5]) : new Set([0,1]))
    mesh.computeBoundingBox()
    const box=mesh.boundingBox!
    assert.ok(box.min.y>=-.001 && box.min.y<.04)
    // The exterior mirrors stay within the original 14.2 cm envelope.
    assert.ok(Math.max(-box.min.x,box.max.x)<=model.width*.5+.142)
    assert.ok(Math.max(-box.min.z,box.max.z)<=model.length*.5+.09)
    assert.ok(box.max.y<=model.roof+(kind===1 ? .187 : .05))
    assert.ok(mesh.index!.count/3 < (detail===true ? 44500 : detail==='street' ? 6200 : 600))
    mesh.dispose()
  }
})

test('steering follows road curvature, glazing follows the suspension and stopped vehicles settle',()=>{
  const city=createCityLayout()
  const car=fleet(city,new CollisionWorld(city))[0]
  const scene=vehicleScene([car])
  const {track}=car
  const firstBend=track.turn.findIndex(v=>v>.8)
  assert.ok(firstBend>6)
  const eye=new Vector3()
  const approach=(offset:number,time:number)=>{
    car.d=(firstBend+offset)/track.turn.length*track.length
    sample(track,car.d,car)
    eye.set(car.x,1.6,car.z)
    scene.present(time,eye,'ultra',.92,.03)
  }
  car.speed=4
  car.mileage=6.1
  car.brakes=true
  approach(-6,.1)
  const meshes=scene.root.children as InstancedMesh[]
  const body=meshes.find(m=>m.visible && m.geometry.hasAttribute('motion'))!
  const glass=meshes.find(m=>m.geometry.hasAttribute('widths'))!
  const pavement=meshes.find(m=>m.geometry.hasAttribute('footprint'))!
  const motion=body.geometry.getAttribute('motion')
  const stance=body.geometry.getAttribute('stance')
  const pane=glass.geometry.getAttribute('stance')
  assert.equal(motion.getY(0),0)
  assert.equal(motion.getZ(0),1)
  assert.ok(Math.abs(motion.getX(0)-(car.mileage/car.model.wheel)%(2*Math.PI))<1e-5)
  approach(-2,.2)
  const partial=motion.getY(0)
  assert.ok(partial>0 && partial<1)
  approach(6,.3)
  assert.ok(motion.getY(0)>.97)
  assert.ok(stance.getY(0)>.021 && stance.getZ(0)>.01)
  assert.equal(stance.getX(0),pane.getX(0))
  assert.equal(stance.getY(0),pane.getY(0))
  assert.equal(stance.getZ(0),pane.getZ(0))
  // The water on the glass and the physical blade share a sweep phase.
  const serial=body.geometry.getAttribute('enamel').getW(0)
  assert.ok(Math.abs(pane.getW(0)-(serial%997)*2*Math.PI/997)<1e-6)
  assert.equal(pavement.geometry.getAttribute('footprint').getY(0),1)
  car.speed=0
  for(let i=4;i<=20;i++) approach(6,i*.1)
  assert.equal(stance.getX(0),0)
  assert.equal(stance.getY(0),0)
  assert.ok(stance.getZ(0)<1e-6)
  scene.present(2.1,eye.addScalar(24),'low',0,0)
  assert.equal(glass.visible,false)
  assert.ok(meshes.some(m=>m.visible && !m.castShadow && m.geometry.hasAttribute('motion')))
  scene.dispose()
})

test('all batches share and release one body material and one shadow material',()=>{
  const city=createCityLayout()
  const scene=vehicleScene(fleet(city,new CollisionWorld(city)))
  const meshes=scene.root.children as InstancedMesh[]
  const materials=new Set<Material>()
  let geometryCount=0,instanceCount=0
  for(const mesh of meshes) {
    assert.ok(!Array.isArray(mesh.material))
    materials.add(mesh.material)
    if(mesh.castShadow) {
      assert.ok(mesh.customDepthMaterial)
      materials.add(mesh.customDepthMaterial)
    }
    mesh.geometry.addEventListener('dispose',()=>geometryCount++)
    mesh.addEventListener('dispose',()=>instanceCount++)
  }
  assert.equal(materials.size,4)
  let materialCount=0
  for(const material of materials) material.addEventListener('dispose',()=>materialCount++)
  scene.dispose()
  assert.equal(materialCount,4)
  // Four profiles in each of three LOD bands plus glazing and road.
  assert.equal(geometryCount,14)
  assert.equal(instanceCount,14)
  assert.equal(scene.root.children.length,0)
})
