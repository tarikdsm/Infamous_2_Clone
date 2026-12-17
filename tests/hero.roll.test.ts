import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Vector3 } from 'three'
import { createHero } from '../src/hero/index.ts'
import { rollSweep } from '../tools/hero/roll-audit.ts'

test('a troca de ombro mantém dedos, botas, trança e lenço sobre a rua durante o giro',()=>{
  const h=createHero()
  try{
    const left=rollSweep(h,120,false,'trancas',true)
    const right=rollSweep(h,120,true,'capuz',false)
    assert.ok(left.hair<.06&&right.scalp>.034)
  }finally{h.dispose()}
})

test('a saída do rolamento devolve a passada original e o corte limpa a pose mesmo em pausa',()=>{
  const a=createHero(),b=createHero(),v=new Vector3(0,0,-10.8)
  const s={mode:'ground' as const,velocity:v,charge:1,progress:0}
  const prev=new Vector3(),now=new Vector3()
  const same=()=>{
    for(const k of ['leftFoot','rightFoot','chest','head'] as const) {
      a.sockets[k].getWorldPosition(prev)
      b.sockets[k].getWorldPosition(now)
      assert.ok(prev.distanceTo(now)<1e-5,k+' '+prev.distanceTo(now))
    }
  }
  try{
    for(let i=0;i<=31;i++){
      a.update(1/60,{...s,roll:i<29?Math.min(1,i/28):undefined})
      b.update(1/60,s)
    }
    same()
    a.update(1/60,{...s,roll:.47})
    assert.ok(a.sockets.head.getWorldPosition(now).y<.49)
    a.update(0,{...s,cut:true})
    b.update(0,{...s,cut:true})
    same()
  }finally{a.dispose();b.dispose()}
})
