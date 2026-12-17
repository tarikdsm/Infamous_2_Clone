// CPU-only. Construct the authored meshes separately from the wire geometry
// which is submitted via existing street sectors by createCity().
import { Batch, type Layers } from '../src/city/geometry.ts'
import { drawStation } from '../src/city/estacao.ts'
import { lines, pieces } from '../src/city/estacao-plan.ts'
import { createCityLayout } from '../src/city/layout.ts'
import { drawPole, drawWire } from '../src/city/network.ts'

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
const poles=createCityLayout().poles.filter(p=>p.base.z>168)
function draws(layers:Layers) {
  lines.forEach((line,i)=>drawWire(layers,{id:i+1,...line}))
  poles.forEach(p=>drawPole(layers,p))
}
const first=probe(drawStation)
console.log('Estrutura da estação',pieces.length,'volumes')
console.table(first.metrics)
console.log('Setores existentes',lines.length,'condutores,',poles.length,'postes')
console.table(probe(draws).metrics)
const both=Array.from({length:35},()=>probe(layers=>{drawStation(layers); draws(layers)}).ms)
const samples=both.slice(5).sort((a,b)=>a-b)
console.log('CPU, malha e cabos (ms)',{median:(samples[14]+samples[15])/2,p95:samples[28]})
