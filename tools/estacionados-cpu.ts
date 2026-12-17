// node --import tsx tools/estacionados-cpu.ts
// Reproduce the three city sector streams in memory; the control skips only
// the parked geometry. Includes possible changes in the index buffer width.
import assert from 'node:assert/strict'
import { architecture } from '../src/city/buildings.ts'
import { dress } from '../src/city/fixtures.ts'
import { Batch, Tile, type Layers } from '../src/city/geometry.ts'
import { blockGrid, planCity, sectorCenter, streetGrid } from '../src/city/layout.ts'
import { blockSurface, drawPole, drawWire, junction } from '../src/city/network.ts'
import { seawall } from '../src/city/quay.ts'
import { shopPlan } from '../src/city/shops.ts'

const {buildings,fixtures,layout}=planCity()
const shops=shopPlan(buildings)
const stream=()=>({solid:new Batch(),nearby:new Batch(),detail:new Batch()})
const stats=()=>({bytes:0,triangles:0,calls:0,wide:0})
const acc=()=>({solid:stats(),nearby:stats(),detail:stats()})
function measure(layers:Layers,counts:ReturnType<typeof acc>,check=false){
  for(const key of ['solid','nearby','detail'] as const){
    const geometry=layers[key].finish()
    if(!geometry)continue
    const {index,attributes}=geometry
    const row=counts[key]
    row.calls++
    row.triangles+=index!.count/3
    row.bytes+=Object.values(attributes).reduce((n,a)=>n+a.array.byteLength,0)+index!.array.byteLength
    if(index!.array.BYTES_PER_ELEMENT===4)row.wide++
    if(check){
      const uv=attributes.uv
      for(let i=0;i<uv.count;i++){
        if(uv.getY(i)<-1.5)assert.notEqual(Math.floor(Math.abs(uv.getX(i))/128),Tile.Plain)
      }
    }
    geometry.dispose()
  }
}
const [base,all]=[acc(),acc()]
for(const x of blockGrid)for(const z of blockGrid){
  const region=(a:number,b:number)=>sectorCenter(a)===x&&sectorCenter(b)===z
  const layers=stream()
  seawall(layers,x,z)
  blockSurface(layers,x,z)
  for(const a of streetGrid)for(const b of streetGrid)if(region(a,b))junction(layers,a,b)
  for(const building of buildings)if(region(building.x,building.z))architecture(layers,building,shops.get(building))
  const local=fixtures.filter(f=>region(f.x,f.z))
  for(const f of local)if(f.solid.kind!=='vehicle')dress(layers,f)
  layers.solid.cable=layers.nearby.cable=layers.detail.cable=true
  for(const p of layout.poles)if(region(p.base.x,p.base.z))drawPole(layers,p)
  for(const w of layout.wires)if(region(w.a.x,w.a.z))drawWire(layers,w)
  measure(layers,base,true)
  layers.solid.cable=layers.nearby.cable=layers.detail.cable=false
  for(const f of local)if(f.solid.kind==='vehicle')dress(layers,f)
  measure(layers,all)
}
const delta=acc()
for(const key of ['solid','nearby','detail'] as const){
  for(const stat of ['calls','triangles','bytes','wide'] as const)delta[key][stat]=all[key][stat]-base[key][stat]
  assert.equal(delta[key].calls,0)
}
console.log('Incremento nos 64 setores fixos, antes do descarte por distância e campo de visão')
console.table(delta)
console.log('Variação total de bytes',delta.solid.bytes+delta.nearby.bytes+delta.detail.bytes)
