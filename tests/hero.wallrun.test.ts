import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHero } from '../src/hero/index.ts'
import type { Hero, Socket } from '../src/contracts.ts'
import { near, v } from './motion.fixtures.ts'

const hand=(s:number)=>s===1?'rightHand':'leftHand'
const position=(h:Hero,id:Socket)=>h.sockets[id].getWorldPosition(v())

test('cada passada encontra a fachada com a sola, sem perder contato com a mão de apoio',()=>{
  for(const hz of [30,60,120,165])for(const normal of [-1,1])for(const speed of [10.1,12.5]){
    const hero=createHero(),support=v(normal)
    const grip={min:v(normal>0?-5:0,0,-40),max:v(normal>0?0:5,12,40),radius:0}
    const previous=[v(),v()],plants=[0,0],still=[0,0]
    try{
      for(let i=0;i<=hz*.84;i++){
        const t=i/hz
        hero.root.position.set(normal*.32,4+1.75*t-2.6*t*t,-t*speed)
        hero.root.rotation.y=normal*1.4*Math.exp(-t*28)
        hero.update(1/hz,{mode:'climb',support,grip,velocity:v(0,1.75-5.2*t,-speed),
          wallRunning:true,progress:t/.85,charge:1})
        hero.root.updateMatrixWorld()
        const inside=position(hero,hand(-normal)),outside=position(hero,hand(normal))
        assert.ok(inside.x*normal>.02 && inside.x*normal<.107, 'palm '+inside.x)
        assert.ok(outside.x*normal>.4)
        assert.ok(position(hero,'head').x*normal>.5)
        for(const [id,key] of (['leftFoot','rightFoot'] as const).entries()){
          const at=position(hero,key)
          assert.ok(at.x*normal>=-.005 && at.y>hero.root.position.y+.07, key+' '+at.toArray())
          if(at.x*normal<.016) {
            plants[id]++
            if(at.distanceTo(previous[id])*hz<.31) still[id]++
          }
          previous[id].copy(at)
        }
      }
      assert.ok(plants.every(n=>n>=2),'no boot on wall '+plants)
      assert.ok(still.every(n=>n>=Math.floor(hz*.031)),'sliding '+still)
      near(grip.max.y,12)
      near(support.x,normal)
    }finally{hero.dispose()}
  }
})
