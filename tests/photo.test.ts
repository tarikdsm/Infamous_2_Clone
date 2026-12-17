import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { exportSize,PhotoRig } from '../src/render/photo.ts'

const free={raycast:()=>null}
const feet=new Vector3(0,0,0)
function origin() {
  const c=new PerspectiveCamera(56,16/9)
  c.position.set(.49,1.12,4)
  c.lookAt(.49,1.12,0)
  return c
}
test('photo camera frames independently and restores the default shot',()=>{
  const initial=origin()
  const r=new PhotoRig(free,initial,feet)
  r.update()
  assert(r.camera.position.distanceTo(initial.position)<1e-6)
  r.orbit(1.8,1.4)
  r.pan(1,.3)
  r.zoom(-.7)
  r.lens(18)
  r.update()
  assert.equal(r.camera.fov,24)
  assert(r.focalDistance>.14)
  assert(r.camera.position.distanceTo(initial.position)>1)
  assert.deepEqual(initial.position,origin().position)
  assert.equal(initial.fov,56)
  r.reset()
  r.update()
  assert(r.camera.position.distanceTo(initial.position)<1e-6)
})

test('lateral framing and backward movement stop short of a wall',()=>{
  const r=new PhotoRig({raycast:(eye,dir,distance,radius=0)=>{
    if(dir.z<=0) return null
    const d=(2-radius-eye.z)/dir.z
    if(d<0 || d>=distance) return null
    return {distance:d,point:eye.clone().addScaledVector(dir,d),normal:new Vector3(0,0,-1),solidId:1}
  }},origin(),feet)
  r.zoom(1)
  r.update()
  assert(r.camera.position.z>1.5 && r.camera.position.z<1.9)
  r.orbit(Math.PI/2,0)
  r.pan(3,1)
  r.update()
  assert(r.camera.position.z<1.9)
})

test('photo export respects 4K, aspect ratio and modest GPU budgets',()=>{
  assert.deepEqual(exportSize(1600,900,'ultra'),[3840,2160])
  assert.deepEqual(exportSize(1920,1080,'high'),[2560,1440])
  assert.deepEqual(exportSize(900,1600,'ultra'),[2160,3840])
  assert.deepEqual(exportSize(1280,720,'low'),[1280,720])
  assert.equal(exportSize(3840,1080,'ultra')[0],4096)
})
