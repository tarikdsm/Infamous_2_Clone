import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh,MeshDepthMaterial,MeshStandardMaterial,Vector3 } from 'three'
import { createFerryView, drawFerry } from '../src/city/ferry.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { ferryParts, ferryPlan } from '../src/ferry/plan.ts'
import { harborLayer } from '../src/render/mirror.ts'

const {east,west,z}=ferryPlan

test('ferry art | indexed hull, atlas and fittings respect all ride surfaces',()=>{
  const hull=new Batch(),detail=new Batch()
  drawFerry(hull,detail)
  let count=0
  const tiles=new Set<number>()
  const floors=ferryParts.map(()=>false)
  for(const batch of [hull,detail]){
    const g=batch.finish()!
    const p=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv')
    assert.ok(g.index!.array instanceof Uint16Array)
    assert.ok(g.index!.array.every(k=>k<p.count))
    assert.equal(p.count,uv.count)
    assert.equal(p.count,normal.count)
    count+=g.index!.count/3
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),d=p.getZ(i)
      assert.ok(Number.isFinite(x+y+d+uv.getX(i)+uv.getY(i)))
      const tile=Math.floor(uv.getX(i)/128)
      assert.ok(tile>=0&&tile<=Tile.Rosette)
      tiles.add(tile)
      if(y<ferryPlan.water-.1)continue
      let distance=Infinity
      for(let k=0;k<ferryParts.length;k++){
        const {min,max}=ferryParts[k]
        const dx=Math.max(min.x-x,x-max.x,0),dz=Math.max(min.z-d,d-max.z,0)
        distance=Math.min(distance,Math.hypot(dx,dz,Math.max(0,y-max.y)))
        if(dx<.001&&dz<.001&&Math.abs(max.y-y)<.007&&normal.getY(i)>.98)floors[k]=true
      }
      // Visible hardware is shallow enough for a climbing pose. No fake
      // parapets or equipment project above the route to either dock.
      assert.ok(distance<.17,'projection at '+[x,y,d].join(','))
    }
    g.dispose()
  }
  assert.ok(floors.every(Boolean))
  assert.equal(ferryParts.filter(p=>p.kind==='step').length,24)
  for(const tile of [Tile.Luminaire,Tile.Wood,Tile.Ladder,Tile.Pennants,Tile.Glass])
    assert.ok(tiles.has(tile),Tile[tile])
  assert.ok(count<12_000)
})

test('ferry art | shared materials, correct world origin, shadow and near detail culling',()=>{
  const material=new MeshStandardMaterial(),depth=new MeshDepthMaterial()
  const view=createFerryView(material,depth)
  const {root}=view
  assert.equal(root.name,ferryPlan.name)
  assert.equal(root.children.length,2)
  const [hull,detail]=root.children
  assert.ok(hull instanceof Mesh&&detail instanceof Mesh)
  let disposed=0,materialDisposed=false
  material.addEventListener('dispose',()=>{materialDisposed=true})
  depth.addEventListener('dispose',()=>{materialDisposed=true})
  for(const part of [hull,detail]){
    assert.equal(part.material,material)
    assert.equal(part.customDepthMaterial,depth)
    assert.ok(part.receiveShadow)
    part.geometry.addEventListener('dispose',()=>{disposed++})
    assert.ok(Math.abs(part.geometry.boundingSphere!.center.z-z)<.18)
  }
  assert.ok(hull.castShadow&&hull.layers.isEnabled(harborLayer))
  assert.ok(!detail.layers.isEnabled(harborLayer))
  const positions=hull.geometry.getAttribute('position')
  for(const x of [east,16.799,-12.318,west]){
    view.present(x,new Vector3(x,4,z+24),'low')
    assert.equal(root.position.x,x)
    assert.equal(root.position.z,0)
    assert.ok(detail.visible)
    view.present(x,new Vector3(x,1,z+54),'low')
    assert.ok(!detail.visible&&hull.visible)
    view.present(x,new Vector3(x,1,z+54),'high')
    assert.ok(detail.visible)
    assert.equal(hull.geometry.getAttribute('position'),positions)
  }
  view.dispose()
  assert.equal(disposed,2)
  assert.equal(root.children.length,0)
  assert.equal(materialDisposed,false)
  material.dispose()
  depth.dispose()
})
