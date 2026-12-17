import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHero } from '../src/hero/index.ts'
import { models } from '../src/traffic/drivers.ts'
import { near, v } from './motion.fixtures.ts'

const ease=(t:number)=>t*t*(3-2*t)

test('as palmas pressionam a borda real da cabine nas duas laterais de uma curva',()=>{
  const h=createHero()
  try {
    for(const hz of [30,60,120,165]) for(const s of [-1,1]) for(const model of models) {
      const {roof}=model
      const width=.442*model.width
      const half=(model.cabinFront-model.cabinRear)/4
      const local={x:0,z:0,dx:0,dz:0,min:v(-half,0,-width),max:v(half,roof,width),radius:0}
      const grip={min:v(),max:v(),local,kind:'vehicle' as const,radius:0}
      let sampled=0
      for(let i=0;i<.32*hz;i++) {
        const t=i/hz,phase=t/.32
        const angle=.72+1.32*t
        const dx=local.dx=Math.cos(angle),dz=local.dz=Math.sin(angle)
        const x=local.x=6+5*dz,z=local.z=-26-5*dx
        const w=Math.abs(dz)*width+Math.abs(dx)*half
        const d=Math.abs(dx)*width+Math.abs(dz)*half
        grip.min.set(x-w,0,z-d)
        grip.max.set(x+w,roof,z+d)
        const normal=v(-s*dz,0,s*dx)
        const y=roof-(roof-1)*(1-ease(Math.min(1,phase/.6)))
        const gap=.32-.7*ease(Math.max(0,(phase-.6)/.4))
        const vy=i===0 ? 0 : (y-h.root.position.y)*hz
        h.root.position.set(x,y,z).addScaledVector(normal,width+gap)
        h.root.rotation.y=Math.atan2(normal.x,normal.z)
        h.update(1/hz,{mode:'mantle',progress:phase,velocity:v(0,vy),support:normal,grip,
          rideVelocity:v(dx*6.6,0,dz*6.6),charge:1,cut:i===0})
        if(phase>.09&&phase<.41) {
          for(const key of ['leftHand','rightHand'] as const) {
            const at=h.sockets[key].getWorldPosition(v())
            near(at.y,roof+.051,.008)
            near((at.x-x)*normal.x+(at.z-z)*normal.z,width-.032,.009)
            const offset=(at.x-x)*dx+(at.z-z)*dz
            near(Math.abs(offset),.205,.009)
          }
          sampled++
        }
        if(phase>.56&&phase<.68) {
          const at=h.sockets.rightFoot.getWorldPosition(v())
          near(at.y,roof,.013)
          assert.ok((at.x-x)*normal.x+(at.z-z)*normal.z<width-.087)
        }
      }
      assert.ok(sampled>=3)
    }
  } finally { h.dispose() }
})
