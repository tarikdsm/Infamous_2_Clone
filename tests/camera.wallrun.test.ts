import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FollowCamera } from '../src/camera.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { box, floor, layout, near, v } from './motion.fixtures.ts'

const alley=new CollisionWorld(layout([
  floor,box(1,v(-6,0,-12),v(0,20,12)),box(2,v(3.2,0,-12),v(8,20,12)),
]))

test('corrida rente à fachada centraliza a câmera se o ombro estiver encostado na parede',()=>{
  for(const hz of [30,60,120,165])for(const dir of [-1,1])for(const normal of [-1,1]){
    const camera=new FollowCamera(alley)
    const p={pos:v(normal>0?.32:2.88,5,7*dir),vel:v(0,4,0),mode:'climb' as const,support:v(normal)}
    const yaw=dir>0?0:Math.PI,shoulder=-normal*dir
    camera.shoulder=shoulder
    camera.snap(p.pos,yaw)
    for(let i=0;i<hz*.37;i++)camera.frame(p,1/hz,false,null,0)
    p.vel.set(0,.42,-dir*12.5)
    for(let i=0;i<hz*.72;i++){
      p.pos.addScaledVector(p.vel,1/hz)
      camera.frame(p,1/hz,false,null,0)
      near(camera.yaw,yaw)
      assert.equal(camera.shoulder,shoulder)
      assert.ok(camera.distance>3.65,'occluded at '+camera.distance)
      assert.ok(Math.abs(camera.camera.position.x-p.pos.x)<.02)
    }
    p.pos.set(1.6,0,-3*dir)
    for(let i=0;i<hz/2;i++)camera.frame({...p,mode:'ground',vel:v()},1/hz,false,null,0)
    near(camera.camera.position.x,1.6+shoulder*dir*.49,.01)
  }
})

test('o ombro livre mantém a distância e o lado da mira no beco',()=>{
  const camera=new FollowCamera(alley)
  const p={pos:v(.32,5,6),vel:v(0,2,0),mode:'climb' as const,support:v(1)}
  camera.snap(p.pos,0)
  for(let i=0;i<60;i++)camera.frame(p,1/60,false,null,0)
  near(camera.camera.position.x,.32+.49,.01)
  for(let i=0;i<60;i++)camera.frame(p,1/60,true,null,0)
  near(camera.camera.position.x,.32+.73,.01)
})
