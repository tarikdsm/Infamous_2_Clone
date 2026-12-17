import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSave, writeSave } from '../src/save.ts'
import { faceStyles, headStyles, patterns, patternProgress, equipped } from '../src/wardrobe.ts'
import { Activities } from '../src/activities.ts'
import { createCityLayout } from '../src/city/index.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { createHero } from '../src/hero/index.ts'
import { type SkinnedMesh } from 'three'

function fixture() {
  let data=''
  const disk={ getItem(){return data}, setItem(_:string,text:string){data=text} }
  const save=readSave(disk)
  const city=createCityLayout()
  const activities=new Activities(city,new CollisionWorld(city),save)
  const battle={arenas:city.landmarks.filter(p=>p.kind==='arena').map(mark=>({mark}))}
  return {save,activities,battle,disk}
}

test('o cabelo e os acessórios ficam disponíveis sem desafios e persistem sem afetar o traje',()=>{
  const {save,disk}=fixture()
  save.settings.palette='nevoa'
  save.settings.pattern='faixa'
  assert.equal(save.settings.head,'capuz')
  assert.deepEqual(headStyles.map(h=>h.id),['capuz','trancas','lenco','visor'])
  for(const {id} of headStyles){
    save.settings.head=id
    assert.equal(writeSave(save,disk),true)
    const s=readSave(disk).settings
    assert.equal(s.head,id)
    assert.equal(s.pattern,'faixa')
    assert.equal(s.palette,'nevoa')
  }
  for(const invalid of [undefined,null,true,'desconhecido','',{},['lenco'],2]){
    disk.setItem('',JSON.stringify({settings:{head:invalid,pattern:'faixa',palette:'brasa'}}))
    const s=readSave(disk).settings
    assert.equal(s.head,'capuz')
    assert.equal(s.pattern,'faixa')
    assert.equal(s.palette,'brasa')
  }
})

test('máscara, rosto descoberto e respirador são independentes do cabelo e compatíveis com o progresso antigo',()=>{
  const {save,disk}=fixture()
  assert.equal(save.settings.face,'mascara')
  assert.deepEqual(faceStyles.map(h=>h.id),['mascara','livre','filtro'])
  for(const head of headStyles) for(const face of faceStyles) {
    save.settings.head=head.id
    save.settings.face=face.id
    assert.ok(writeSave(save,disk))
    const settings=readSave(disk).settings
    assert.equal(settings.face,face.id)
    assert.equal(settings.head,head.id)
  }
  for(const face of [undefined,null,true,'desconhecido','',{},['livre'],2,'__proto__']) {
    disk.setItem('',JSON.stringify({settings:{head:'visor',face,pattern:'faixa',palette:'mare'}}))
    const s=readSave(disk).settings
    assert.equal(s.face,'mascara')
    assert.equal(s.head,'visor')
    assert.equal(s.palette,'mare')
    assert.equal(s.pattern,'faixa')
  }
})

test('as duas estampas iniciais ficam disponíveis com qualquer cor',()=>{
  const g=fixture()
  assert.deepEqual(patterns.filter(p=>patternProgress(p.id,g).open).map(p=>p.id),['lisa','faixa'])
  g.save.settings.palette='mare'
  g.save.settings.pattern='faixa'
  assert.ok(writeSave(g.save,g.disk))
  const loaded=readSave(g.disk)
  assert.equal(loaded.settings.palette,'mare')
  assert.equal(equipped({...g,save:loaded}),'faixa')
  for(const invalid of ['mosaico','inexistente','<script>',{}]){
    g.disk.setItem('',JSON.stringify({settings:{pattern:invalid}}))
    assert.equal(equipped({...g,save:readSave(g.disk)}),'lisa')
  }
})

test('cada objetivo libera somente a sua estampa e depende de todos os locais corretos',()=>{
  const g=fixture()
  g.save.cells.push(...g.activities.cells.map(c=>c.id))
  assert.ok(patternProgress('mosaico',g).open)
  g.save.arenas.push('mercado','usina','usina')
  assert.ok(!patternProgress('guarda',g).open)
  g.save.arenas.push('docas')
  assert.ok(patternProgress('guarda',g).open)
  for(const r of g.activities.routes) g.save.records[r.id]=r.gold
  g.save.records.farol+=1/120
  assert.ok(!patternProgress('aurora',g).open)
  g.save.records.farol=g.activities.routes[2].gold
  assert.ok(patternProgress('aurora',g).open)
  g.save.settings.pattern='aurora'
  assert.ok(writeSave(g.save,g.disk))
  assert.equal(equipped({...g,save:readSave(g.disk)}),'aurora')
})

test('o desenho é aplicado ao tecido de Íris sem alterar malhas ou esqueleto',()=>{
  const hero=createHero()
  try {
    const meshes=hero.root.children.filter(o=>(o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh[]
    assert.equal(meshes.length,4)
    const cloth=meshes.find(m=>m.name.endsWith('cloth'))!
    const marks=cloth.geometry.getAttribute('dyed')
    assert.equal(marks.count,cloth.geometry.attributes.position.count)
    assert.ok(marks.array.includes(0)&&marks.array.includes(1))
    for(const p of patterns){
      hero.setPattern(p.id)
      assert.equal(cloth.geometry.getAttribute('dyed'),marks)
    }
  } finally { hero.dispose() }
})
