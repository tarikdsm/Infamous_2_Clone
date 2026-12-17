import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  BackSide, DirectionalLight, Mesh, PerspectiveCamera, Scene, ShaderMaterial,
  Vector2, Vector3, type WebGLRenderer, type WebGLRenderTarget,
} from 'three'
import { ocean } from '../src/city/bay.ts'
import { HarborMirror, MirrorView, harborLayer, harborWeight } from '../src/render/mirror.ts'

const level = -2.6
function eye() {
  const c = new PerspectiveCamera(56,16/9,.06,850)
  c.position.set(30,-.6,201)
  c.rotation.set(-.15,0,0)
  c.updateMatrixWorld()
  return c
}

test('a linha de água e a imagem virtual coincidem inclusive com rotação e zoom da foto',()=>{
  const view = new MirrorView(), source = eye()
  const object = new Vector3(32,7,173)
  for (const roll of [0,-.61,1.1]) {
    source.rotation.set(-.14,.08,roll,'YXZ')
    source.fov = roll < 0 ? 28 : 70
    source.updateProjectionMatrix()
    source.updateMatrixWorld()
    assert.ok(view.update(source,level))
    const mirrored = object.clone().setY(2*level-object.y)
    const ray = mirrored.clone().sub(source.position)
    const point = ray.multiplyScalar((level-source.position.y)/ray.y).add(source.position)
    const hit = point.clone().applyMatrix4(view.projection)
    const image = object.clone().project(view.camera)
    const direct = point.clone().project(source)
    assert.ok(Math.abs(image.x-hit.x)+Math.abs(image.y-hit.y)<1e-8)
    assert.ok(Math.abs(hit.x-direct.x*.91)+Math.abs(hit.y+direct.y*.91)<1e-8)
    assert.ok(point.setY(level-.06).project(view.camera).z < -1)
    assert.ok(image.z > -1 && image.z < 1)
    assert.ok(view.camera.matrixWorld.determinant() > .999)
  }
})

test('sem captura no centro, debaixo da superfície ou olhando para o céu',()=>{
  const source=eye()
  assert.equal(harborWeight(source,level),1)
  source.position.z=0
  assert.equal(harborWeight(source,level),0)
  source.position.z=-146
  const fade=harborWeight(source,level)
  assert.ok(fade>0 && fade<1)
  source.position.z=-209
  source.rotation.x=1.1
  assert.equal(harborWeight(source,level),0)
  source.rotation.x=0
  source.position.y=level-.1
  assert.equal(harborWeight(source,level),0)
})

test('o espelho preserva o destino, a cúpula e as sombras, inclusive se o desenho falhar',()=>{
  const source=eye(), scene=new Scene(), mirror=new HarborMirror()
  const water=ocean(level,{value:new Vector2()})
  const sky = new Mesh(undefined,new ShaderMaterial({side:BackSide}))
  const light = new DirectionalLight()
  sky.position.copy(source.position)
  scene.add(water,sky,light)
  const initial={}, shadowMap={autoUpdate:true,needsUpdate:true}
  let current: unknown=initial, submissions=0
  const gl={
    domElement:{width:1920,height:1080}, shadowMap,
    getRenderTarget:()=>current, getActiveCubeFace:()=>2, getActiveMipmapLevel:()=>1,
    setRenderTarget(t: WebGLRenderTarget,face?: number,mip?: number) {
      current=t
      if(t===initial) {assert.equal(face,2);assert.equal(mip,1)}
    },
    render(_scene: Scene, camera: PerspectiveCamera) {
      assert.equal(camera.layers.isEnabled(harborLayer),true)
      assert.ok(light.layers.test(camera.layers))
      assert.ok(sky.layers.test(camera.layers))
      assert.ok(!water.layers.test(camera.layers))
      assert.ok(sky.position.equals(camera.position))
      assert.deepEqual(shadowMap,{autoUpdate:false,needsUpdate:false})
      assert.notEqual(current,initial)
      if (++submissions===2) throw new Error('interrompido')
    },
  } as unknown as WebGLRenderer
  const u=water.material.uniforms
  mirror.render(gl,scene,source,true)
  assert.equal(u.harborWeight.value,1)
  mirror.render(gl,scene,source,false)
  assert.equal(u.harborWeight.value,0)
  assert.throws(()=>mirror.render(gl,scene,source,true),/interrompido/)
  assert.equal(current,initial)
  assert.ok(sky.position.equals(source.position))
  assert.deepEqual(shadowMap,{autoUpdate:true,needsUpdate:true})
  assert.equal(u.harborWeight.value,0)
  source.position.z=0
  mirror.render(gl,scene,source,true)
  assert.equal(submissions,2)
  mirror.dispose()
  sky.geometry.dispose()
  sky.material.dispose()
  water.geometry.dispose()
  water.material.dispose()
})
