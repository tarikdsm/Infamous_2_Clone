import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SkinnedMesh, Vector3 } from 'three'
import { createHero } from '../src/hero/index.ts'
import type { Hero, HeroPose } from '../src/contracts.ts'
import { headStyles } from '../src/wardrobe.ts'

const meshes=(h:Hero):SkinnedMesh[]=>h.root.children.filter(o=>o instanceof SkinnedMesh)
const pose=():HeroPose=>({mode:'ground',velocity:new Vector3(),progress:0,charge:1})
const controls=['mandíbula','lábio','sorriso.E','sorriso.D']
const styles=['mascara','livre','filtro'] as const

test('as doze combinações usam quatro lotes e removem a boca articulada sob a máscara',()=>{
  const h=createHero()
  const batch=meshes(h),geometry=batch.map(m=>m.geometry),skeleton=batch[0].skeleton
  let disposed=0
  for(const g of geometry)g.addEventListener('dispose',()=>disposed++)
  try {
    assert.equal(h.faceStyle,'mascara')
    assert.equal(batch.length,4)
    const joints=controls.map(n=>skeleton.bones.findIndex(b=>b.name===n))
    assert.ok(joints.every(i=>i>=0))
    for(const head of headStyles) {
      h.setHeadStyle(head.id)
      const counts=new Set<number>()
      for(const id of styles) {
        h.setFaceStyle(id)
        assert.equal(h.faceStyle,id)
        assert.equal(h.headStyle,head.id)
        const live=new Set<number>()
        let total=0
        for(const [i,m] of meshes(h).entries()) {
          assert.equal(m,batch[i])
          assert.equal(m.geometry,geometry[i])
          assert.equal(m.skeleton,skeleton)
          const {attributes:a,drawRange:range,index}=m.geometry
          assert.equal(range.start,0)
          assert.ok(index!.array instanceof Uint16Array)
          assert.ok(range.count<=index!.count && range.count%3===0)
          total+=range.count/3
          const used=new Set(index!.array.subarray(0,range.count))
          for(const v of used) {
            if(v>=a.position.count)assert.fail('índice fora do lote '+m.name)
            for(let j=0;j<2;j++) {
              const bone=a.skinIndex.getComponent(v,j)
              if(joints.includes(bone)&&a.skinWeight.getComponent(v,j)>0)live.add(bone)
            }
          }
        }
        counts.add(total)
        assert.ok(total<=84000)
        assert.equal(live.size,id==='livre'?controls.length:0)
      }
      assert.equal(counts.size,3)
    }
  } finally {h.dispose()}
  assert.equal(disposed,4)
})

test('alternar cabeça, rosto, estampa e paleta em ordens opostas gera o mesmo desenho',()=>{
  const x=createHero(),y=createHero()
  try {
    x.setPalette('mare')
    x.setHeadStyle('visor')
    x.setFaceStyle('filtro')
    x.setPattern('mosaico')
    y.setFaceStyle('livre')
    y.setHeadStyle('trancas')
    y.setPattern('mosaico')
    y.setFaceStyle('filtro')
    y.setHeadStyle('visor')
    y.setPalette('mare')
    const other=meshes(y)
    for(const [i,m] of meshes(x).entries()) {
      const a=m.geometry,b=other[i].geometry
      assert.deepEqual(a.drawRange,b.drawRange)
      const n=a.drawRange.count
      assert.deepEqual(a.index!.array.subarray(0,n),b.index!.array.subarray(0,n))
      for(const k of Object.keys(a.attributes))assert.deepEqual(a.attributes[k].array,b.attributes[k].array,k)
    }
  } finally {x.dispose();y.dispose()}
})

// Read the actual inner lip vertices in skull space. Running and knockback
// move the entire head, so their world-space separation is misleading.
function aperture(h:Hero) {
  const skin=meshes(h).find(m=>m.name.endsWith('skin'))!
  const a=skin.geometry.attributes
  const head=h.root.getObjectByName('pescoço')!
  const point=new Vector3()
  let upper=-1,lower=-1
  for(let i=0;i<a.position.count;i++) {
    if(Math.abs(a.position.getX(i))>.0001)continue
    const name=skin.skeleton.bones[a.skinIndex.getX(i)].name
    const y=a.position.getY(i)
    if(name==='lábio'&&(upper<0||y<a.position.getY(upper)))upper=i
    if(name==='mandíbula'&&(lower<0||y>a.position.getY(lower)))lower=i
  }
  assert.ok(upper>=0&&lower>=0)
  const at=(i:number)=>head.worldToLocal(skin.getVertexPosition(i,point)).y
  return ()=>{
    h.root.updateMatrixWorld()
    return at(upper)-at(lower)
  }
}

test('a respiração, o esforço e o golpe variam a abertura sem cruzar os lábios de 30 a 165 Hz',()=>{
  const h=createHero()
  try {
    h.setFaceStyle('livre')
    const gap=aperture(h)
    const samples:number[][]=[]
    for(const hz of [30,60,120,165]) {
      const p=pose()
      h.update(0,{...p,cut:true})
      let last=gap(),peak=0
      const record:number[]=[]
      for(let i=0;i<6*hz;i++) {
        const t=i/hz
        p.velocity.z=t>=1&&t<3?-10.8:0
        p.action=t>=3&&t<3.4?'punch':t>=3.4&&t<3.8?'hit':undefined
        p.progress=p.action==='punch'?(t-3)/.4:p.action==='hit'?(t-3.4)/.4:0
        h.update(1/hz,p)
        const d=gap()
        assert.ok(d>.0001&&d<.011)
        assert.ok(Math.abs(d-last)*hz<.125)
        peak=Math.max(peak,d)
        last=d
        if((i+1)%(hz/5)===0)record.push(d)
      }
      assert.ok(peak>.007)
      assert.ok(record[4]>record[0]+.0003)
      assert.ok(record[9]>.003)
      assert.ok(record[23]<.002)
      samples.push(record)
    }
    for(const sample of samples)sample.forEach((d,i)=>assert.ok(Math.abs(d-samples[0][i])<.00056))
  } finally {h.dispose()}
})

test('a pausa conserva a expressão e o corte no mesmo local limpa o impacto',()=>{
  const h=createHero()
  try {
    h.setFaceStyle('livre')
    const p=pose()
    const gap=aperture(h)
    h.update(0,p)
    const cold=gap()
    for(let i=0;i<15;i++)h.update(1/60,{...p,action:'hit'})
    const frozen=gap()
    assert.ok(frozen>cold+.006)
    for(const dt of [0,-1,NaN,Infinity]) {
      h.update(dt,p)
      assert.ok(Math.abs(gap()-frozen)<1e-6)
    }
    h.update(0,{...p,cut:true})
    assert.ok(Math.abs(gap()-cold)<1e-6)
    h.setFaceStyle('filtro')
    h.update(1/60,{...p,action:'hit'})
    h.setFaceStyle('livre')
    h.update(0,{...p,cut:true})
    assert.ok(Math.abs(gap()-cold)<1e-6)
  } finally {h.dispose()}
})
