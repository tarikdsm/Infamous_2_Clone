import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DirectionalLight, HalfFloatType, Mesh, NearestFilter, PerspectiveCamera, RGFormat,
  Scene, ShaderMaterial, Vector3, type WebGLRenderer, type WebGLRenderTarget,
} from 'three'
import { Film } from '../src/render/film.ts'

function capture(float = true) {
  const passes: {target:WebGLRenderTarget|null, material?:ShaderMaterial}[]=[]
  let target:WebGLRenderTarget|null=null
  const gl={
    capabilities:{maxSamples:4}, extensions:{has:()=>float},
    setRenderTarget(value:WebGLRenderTarget|null) {target=value},
    render(node:Scene|Mesh) {
      passes.push({target,material:node instanceof Mesh ? node.material as ShaderMaterial : undefined})
    },
  } as unknown as WebGLRenderer
  const film=new Film(gl)
  const city=new Scene(), sun=new DirectionalLight()
  const camera=new PerspectiveCamera(56,16/9,.06,850)
  const frame=(studio=false)=>{
    passes.length=0
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    film.draw(city,camera,{time:0,speed:0,damage:0,glare:0},studio?undefined:sun.shadow)
    return passes.find(p=>p.material?.name==='Oclusão local')
  }
  return {film,frame,camera,passes}
}

test('oclusão | uma etapa só no Ultra, com profundidade resolvida e sem amostras extras na cena',()=>{
  const {film,frame,passes}=capture()
  film.resize(1920,1080,'ultra')
  const pass=frame()
  assert.ok(pass?.target && pass.material)
  const {material,target}=pass
  assert.equal(passes.length,6)
  assert.equal(passes[0].target?.samples,4)
  assert.equal(passes[0].target?.depthTexture,material.uniforms.surfaceDepth.value)
  assert.equal(target.texture.format,RGFormat)
  assert.equal(target.texture.type,HalfFloatType)
  assert.equal(target.texture.minFilter,NearestFilter)
  assert.equal(target.samples,0)
  assert.equal(target.depthBuffer,false)
  assert.equal(passes.at(-1)?.target,null)
  assert.equal(passes.at(-1)?.material?.uniforms.contactMap.value,target.texture)
  assert.equal(frame(true),undefined)
  assert.equal(passes.at(-1)?.material?.uniforms.contactMap.value,null)
  assert.equal(passes.at(-1)?.material?.uniforms.pixelAngle.value,0)
  for(const quality of ['high','medium','low'] as const){
    film.resize(1920,1080,quality)
    assert.equal(frame(),undefined)
    assert.equal(passes.length,quality==='low'?1:5)
    assert.deepEqual([target.width,target.height],[1,1])
  }
  film.dispose()
  const fallback=capture(false)
  fallback.film.resize(1920,1080,'ultra')
  assert.equal(fallback.frame(),undefined)
  assert.equal(fallback.passes.length,1)
  fallback.film.dispose()
})

test('oclusão | desprojeção e resolução acompanham a câmera, o retrato e a captura de 4K',()=>{
  const {film,frame,camera}=capture()
  camera.rotation.set(-.19,.42,.57,'YXZ')
  for(const [w,h,angle] of [[1920,1080,56],[813,1445,86],[3840,2160,24],[1920,1080,56]]){
    camera.fov=angle
    camera.setViewOffset(w,h,29,-7,w,h)
    film.resize(w,h,'ultra')
    const pass=frame()
    assert.ok(pass?.target && pass.material)
    assert.deepEqual([pass.target.width,pass.target.height],[Math.ceil(w/2),Math.ceil(h/2)])
    const {x,y,z,w:b}=pass.material.uniforms.rayGrid.value
    for(const [px,py] of [[1.5,1.5],[w*.5,h*.5],[w-.5,h-.5]]){
      const projected=new Vector3(px*x+z,py*y+b,-1).multiplyScalar(7.3)
        .applyMatrix4(camera.matrixWorld).project(camera)
      assert.ok(Math.abs((projected.x+1)*w*.5-px)<1e-7)
      assert.ok(Math.abs((projected.y+1)*h*.5-py)<1e-7)
    }
  }
  const pass=frame()!
  let disposed=0
  pass.material!.addEventListener('dispose',()=>disposed++)
  pass.target!.addEventListener('dispose',()=>disposed++)
  film.dispose()
  assert.equal(disposed,2)
})
