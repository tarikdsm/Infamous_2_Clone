import assert from 'node:assert/strict'
import test from 'node:test'
import { MeshStandardMaterial, type BufferGeometry } from 'three'
import { skyline, terminals } from '../src/city/bay.ts'
import { TAU } from '../src/city/geometry.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { arcs, coastline, landPoint, rangeGeometry } from '../src/city/ranges.ts'
import { settlement } from '../src/city/shore.ts'

const { bounds, waterY } = createCityLayout()

test('city | the three ranges close around the bay with submerged bases', () => {
  const corner = Math.hypot(bounds.maxX,bounds.maxZ)
  for(let i=0;i<=360;i++) {
    const a=i*TAU/360
    assert.ok(coastline(a)>corner+36)
    for(let layer=0;layer<3;layer++) {
      assert.ok(landPoint(a,layer,0)[1]<waterY)
      for(const t of [.12,.33,.76,1]) {
        const p=landPoint(a,layer,t), q=landPoint(a+TAU,layer,t)
        assert.ok(p.every((v,j)=>Math.abs(v-q[j])<1e-8))
      }
    }
  }
})

function validate(g: BufferGeometry) {
  const position = g.getAttribute('position')
  for(const attr of Object.values(g.attributes)) {
    assert.equal(attr.count,position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  assert.ok(g.index && g.index.count%3===0)
  assert.ok(g.index.array.every(i => i<position.count))
  return g.index.count/3
}

test('city | the outer shore has finite, indexed meshes outside the playable island', () => {
  let trees=0, triangles=0
  for(let i=0;i<arcs;i++){
    const cliffs=rangeGeometry(i), homes=settlement(i)
    assert.ok(homes)
    triangles+=validate(cliffs)+validate(homes)
    const code=cliffs.getAttribute('patchInfo')
    for(let j=0;j<code.count;j++) if(code.getW(j)>=0) trees+=.25
    for(const g of [cliffs,homes]){
      const p=g.getAttribute('position')
      for(let j=0;j<p.count;j++) {
        assert.ok(Math.abs(p.getX(j))>bounds.maxX || Math.abs(p.getZ(j))>bounds.maxZ)
      }
      g.dispose()
    }
  }
  assert.ok(trees>5000)
  assert.ok(triangles<140000,'terrain budget across all sectors')
})

test('city | every crane sits on an above-water pier attached to a terminal', () => {
  const [ships,...piers]=skyline(new MeshStandardMaterial())
  assert.equal(piers.length,terminals.length)
  let count=0
  for(const [i,{dock:[x,z,w,d],cranes}] of terminals.entries()) {
    const g=piers[i].geometry
    validate(g)
    const p=g.getAttribute('position')
    for(const [cx,cz,span,h] of cranes){
      assert.ok(Math.abs(cx-x)<w/2+.39*span && Math.abs(cz-z)<d/2+9.5)
      assert.ok(Math.abs(cx)-span*.4>bounds.maxX || Math.abs(cz)-9.7>bounds.maxZ)
      assert.ok(.39*span>8+1.21)
      let submerged=0, deck=0, tip=0
      for(let j=0;j<p.count;j++) {
        const dx=Math.abs(p.getX(j)-cx),dz=Math.abs(p.getZ(j)-cz),y=p.getY(j)
        if(Math.abs(dx-.39*span)<.01 && Math.abs(dz-9.5)<.01 && y<waterY) submerged++
        if(Math.abs(dx-.4*span)<.01 && Math.abs(dz-9.7)<.01 && y>.7) deck++
        if(dx<.25 && dz<.25 && y>h+15) tip++
      }
      assert.ok(submerged>=4 && deck>=4 && tip>0)
      count++
    }
    g.dispose()
  }
  assert.equal(count,5)
  ships.geometry.dispose()
  ships.material.dispose()
})
