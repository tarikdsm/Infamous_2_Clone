import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  Box3, Frustum, Group, Matrix4, Mesh, MeshStandardMaterial, OrthographicCamera,
  PerspectiveCamera, Scene, Vector3, type Camera, type WebGLRenderer,
} from 'three'
import { skyline } from '../src/city/bay.ts'
import { clipStaticBatch } from '../src/city/culling.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { MirrorView } from '../src/render/mirror.ts'

const renderer={} as WebGLRenderer, scene=new Scene(), group=new Group()
const paint=new MeshStandardMaterial()
function frustum(camera: Camera) {
  camera.updateMatrixWorld()
  const matrix=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  return new Frustum().setFromProjectionMatrix(matrix)
}

function draw(mesh: Mesh, camera: Camera, shadow?: Camera) {
  const g=mesh.geometry
  if (shadow) mesh.onBeforeShadow(renderer,scene,camera,shadow,g,paint,group)
  else mesh.onBeforeRender(renderer,scene,camera,g,paint,group)
  const {start,count}=g.drawRange
  if (shadow) mesh.onAfterShadow(renderer,scene,camera,shadow,g,paint,group)
  else mesh.onAfterRender(renderer,scene,camera,g,paint,group)
  assert.deepEqual(g.drawRange,{start:0,count:Infinity})
  return {start,count}
}

function strips(xs: number[]) {
  const batch=new Batch()
  xs.forEach((x,i)=>{
    const n=i===xs.length-1?9:128
    for (let j=0;j<n;j++) {
      const y=j*.005
      batch.quad([x,y,-10],[x+.1,y,-10],[x+.1,y+.1,-10],[x,y+.1,-10],0xffffff,Tile.Flag)
    }
  })
  const mesh=new Mesh(batch.finish()!,paint)
  const sphere=mesh.geometry.boundingSphere!.clone()
  clipStaticBatch(mesh)
  assert.ok(mesh.geometry.boundingSphere!.equals(sphere))
  return mesh
}

test('cidade | a lista principal sobrevive à sombra e à troca de câmera, inclusive no último lote parcial',()=>{
  const mesh=strips([-40,0,40]), g=mesh.geometry
  const eye=new PerspectiveCamera(30,1,.05,100)
  const sun=new OrthographicCamera(-2,2,2,-2,.1,40)
  sun.position.x=-40
  const indices=g.index!.array.slice()
  assert.ok(mesh.intersectsFrustum(frustum(eye)))
  assert.ok(mesh.intersectsFrustum(frustum(sun)))
  assert.deepEqual(g.drawRange,{start:0,count:Infinity})
  assert.deepEqual(draw(mesh,eye,sun),{start:0,count:768})
  assert.deepEqual(draw(mesh,eye),{start:768,count:768})
  eye.position.x=40
  assert.ok(mesh.intersectsFrustum(frustum(eye)))
  assert.deepEqual(draw(mesh,eye),{start:1536,count:54})
  eye.position.x=20
  const gap=frustum(eye)
  assert.ok(gap.intersectsObject(mesh))
  assert.equal(mesh.intersectsFrustum(gap),false)
  // Boxes in world space are only valid at the original transform.
  mesh.position.x=20
  mesh.updateMatrixWorld()
  assert.ok(mesh.intersectsFrustum(gap))
  assert.deepEqual(draw(mesh,eye),{start:0,count:Infinity})
  assert.deepEqual(g.index!.array,indices)
})

test('cidade | a bandeirola que o vento pode trazer para dentro do quadro é preservada',()=>{
  const mesh=strips([-40,2.06,40]), camera=new OrthographicCamera(-2,2,2,-2,.1,40)
  assert.ok(mesh.intersectsFrustum(frustum(camera)))
  assert.deepEqual(draw(mesh,camera),{start:768,count:768})
  camera.position.x=-.5
  assert.equal(mesh.intersectsFrustum(frustum(camera)),false)
})

test('cidade | compara os envios do porto e verifica cada triângulo omitido na câmera, no espelho, na sombra e na foto',()=>{
  const port=skyline(paint)
  for (const mesh of port) clipStaticBatch(mesh)
  const eye=new PerspectiveCamera(56,16/9,.06,850)
  eye.position.set(-62,4,232)
  eye.lookAt(-70,3,206)
  const mirror=new MirrorView()
  assert.ok(mirror.update(eye,-2.6))
  const sun=new OrthographicCamera(-58,58,58,-58,1,265)
  sun.position.set(-148,76,131)
  sun.lookAt(-64,0,206)
  const photo=new PerspectiveCamera(25,9/16,.06,850)
  photo.position.set(189,18,-83)
  photo.lookAt(197,35,-78)
  photo.rotateZ(.43)
  photo.setViewOffset(900,1600,135,80,720,1280)
  const triangle=new Box3(), p=new Vector3()
  let before=0, after=0
  for (const camera of [eye,mirror.camera,sun,photo]) {
    const f=frustum(camera)
    for (const mesh of port) {
      if (!f.intersectsObject(mesh)) continue
      const g=mesh.geometry, position=g.attributes.position, index=g.index!
      before+=index.count
      const {start,count}=!mesh.intersectsFrustum(f)?{start:0,count:0}
        :camera===sun?draw(mesh,eye,sun):draw(mesh,camera)
      assert.ok(start%3===0 && count%3===0 && start+count<=index.count)
      after+=count
      for (let i=0;i<index.count;i+=3) {
        if (i>=start && i<start+count) continue
        triangle.makeEmpty()
        for (let j=0;j<3;j++) triangle.expandByPoint(p.fromBufferAttribute(position,index.getX(i+j)))
        assert.ok(!f.intersectsBox(triangle.expandByScalar(.12)),mesh.name)
      }
    }
  }
  assert.ok(after>0 && after<.85*before,`índices enviados ${before} → ${after}`)
  for (const mesh of port) mesh.geometry.dispose()
  paint.dispose()
})
