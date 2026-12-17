// CPU-only. Construct the authored meshes separately from the wire geometry
// which is submitted via existing street sectors by createCity().
import { Batch, type Layers } from '../src/city/geometry.ts'
import { drawBridge } from '../src/city/bridge.ts'
import { cables, parts } from '../src/city/bridge-plan.ts'
import { drawWire } from '../src/city/network.ts'

function probe(build:(layers:Layers)=>void) {
  const layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
  const begin=performance.now()
  build(layers)
  const metrics=Object.entries(layers).map(([layer,batch])=>{
    const geometry=batch.finish()!
    const {index,attributes}=geometry
    const bytes=index!.array.byteLength+Object.values(attributes).reduce((n,a)=>n+a.array.byteLength,0)
    const position=attributes.position
    const stats={layer,triangles:index!.count/3,vertices:position.count,bytes}
    geometry.dispose()
    return stats
  })
  return {metrics,ms:performance.now()-begin}
}
const draws=(layers:Layers)=>cables.forEach((line,i)=>drawWire(layers,{id:i+1,...line}))
const first=probe(drawBridge)
console.log('Estrutura da ponte',parts.length,'volumes')
console.table(first.metrics)
console.log('Setores existentes',cables.length,'condutores')
console.table(probe(draws).metrics)
const both=Array.from({length:35},()=>probe(layers=>{drawBridge(layers); draws(layers)}).ms)
const samples=both.slice(5).sort((a,b)=>a-b)
console.log('CPU, malha e cabos (ms)',{median:(samples[14]+samples[15])/2,p95:samples[28]})
