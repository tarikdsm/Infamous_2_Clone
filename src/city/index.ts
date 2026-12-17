import { Group, Mesh, Vector2 } from 'three'
import type { City, Quality } from '../contracts.ts'
import { harborLayer } from '../render/mirror.ts'
import { CableVisibility } from '../motion/visibility.ts'
import { ocean, skyline } from './bay.ts'
import { leafAtlas } from './botany.ts'
import { architecture } from './buildings.ts'
import { drawBridge } from './bridge.ts'
import { clipStaticBatch } from './culling.ts'
import { drawStation } from './estacao.ts'
import { ferryPlan } from '../ferry/plan.ts'
import { createFerryView } from './ferry.ts'
import { dress } from './fixtures.ts'
import { Batch, Tile, type Layers } from './geometry.ts'
import { blockGrid, planCity, sectorCenter, streetGrid } from './layout.ts'
import { cityDepth, cityMaterial } from './materials.ts'
import { blockSurface, drawPole, drawWire, junction } from './network.ts'
import { seawall } from './quay.ts'
import { shopPlan } from './shops.ts'
import { cliffs, fishingVillage } from './terrain.ts'
import { streetTrees } from './trees.ts'

export { createCityLayout } from './layout.ts'

const detailRange: Record<Quality, number> = { low: 21, medium: 38, high: 50, ultra: 83 }
const furnishingRange: Record<Quality, number> = { low: 60, medium: 81, high: 113, ultra: 170 }

export function createCity(): City {
  const plan = planCity()
  const { layout, buildings, fixtures } = plan
  const shops=shopPlan(buildings)
  const root = new Group()
  root.name = 'Porto Âmbar'
  const weather = { value: new Vector2(0,0) }
  const water = ocean(layout.waterY,weather)
  // Three independent local faults, newest first. The material takes a
  // fast path when no neighbourhood is recovering.
  const faults=new Float32Array(12)
  const sight=new CableVisibility()
  const material = cityMaterial(plan,water.material.uniforms.tick,weather,{value:faults},sight)
  const distant = [...cliffs(weather),...fishingVillage(weather)]
  const port = skyline(material)
  root.add(water,...distant,...port)
  for (const mesh of [...distant,...port]) mesh.layers.enable(harborLayer)
  const depth = cityDepth(water.material.uniforms.tick)
  const ferry = createFerryView(material,depth)
  root.add(ferry.root)
  const trees = streetTrees(fixtures, leafAtlas(), water.material.uniforms.tick, weather)
  trees.update(layout.spawn, 'high')
  root.add(...trees.meshes)
  for (const mesh of trees.meshes) mesh.layers.enable(harborLayer)
  const statics: Mesh[] = port
  function mount(batch: Batch, name: string, shadow = false) {
    const geometry = batch.finish()
    if (!geometry) return null
    const mesh = new Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = shadow
    mesh.customDepthMaterial = depth
    mesh.receiveShadow = true
    mesh.updateMatrix()
    mesh.matrixAutoUpdate = false
    statics.push(mesh)
    root.add(mesh)
    return mesh
  }
  const foundation = new Batch()
  foundation.box(0,-3.58,0,336,7,336,0x847d72,Tile.Slab,60,1)
  for (const sign of [-1,1]) {
    foundation.floor(0,0,166.2*sign,336,3.6,0xab9c89,Tile.Slab,58,1)
    foundation.floor(166.2*sign,0,0,3.6,328.8,0xab9c89,Tile.Slab,1,58)
  }
  mount(foundation,'Cais')?.layers.enable(harborLayer)
  const sectors: { x: number; z: number; rx?:number; rz?:number; nearby: Mesh | null; detail: Mesh | null }[] = []
  const bridge:Layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
  drawBridge(bridge)
  mount(bridge.solid,'Ponte das Velas',true)?.layers.enable(harborLayer)
  sectors.push({x:-201,z:-21.5,rx:33,rz:96.5,
    nearby:mount(bridge.nearby,'Passarela da ponte'),detail:mount(bridge.detail,'Detalhes da ponte')})
  const station:Layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
  drawStation(station)
  mount(station.solid,'Estação das Marés',true)?.layers.enable(harborLayer)
  sectors.push({x:80,z:198,rx:38,rz:30,
    nearby:mount(station.nearby,'Galerias da estação'),detail:mount(station.detail,'Detalhes da estação')})

  // Flush each region to GPU-ready typed buffers before building the next.
  for (const x of blockGrid) for (const z of blockGrid) {
    const layers: Layers = { solid: new Batch(), nearby: new Batch(), detail: new Batch() }
    const inRegion = (px: number, pz: number) => sectorCenter(px) === x && sectorCenter(pz) === z
    seawall(layers,x,z)
    blockSurface(layers,x,z)
    for (const a of streetGrid) for (const b of streetGrid)
      if (inRegion(a,b)) junction(layers,a,b)
    // The waterfront hides low inner blocks from the reflected eye.
    let skylineVisible = Math.max(Math.abs(x),Math.abs(z)) === blockGrid.at(-1)
    for (const b of buildings) if (inRegion(b.x,b.z)) {
      architecture(layers,b,shops.get(b))
      if (b.solid.max.y>21) skylineVisible=true
    }
    for (const f of fixtures) if (inRegion(f.x,f.z)) dress(layers,f)
    layers.solid.cable=layers.nearby.cable=layers.detail.cable=true
    for (const p of layout.poles) if (inRegion(p.base.x,p.base.z)) drawPole(layers,p)
    for (const w of layout.wires) if (inRegion(w.a.x,w.a.z)) drawWire(layers,w)
    const region = x + ' ' + z
    const solid = mount(layers.solid, 'Estruturas ' + region,true)
    if (skylineVisible) solid?.layers.enable(harborLayer)
    sectors.push({x,z, nearby: mount(layers.nearby, 'Rua ' + region),
      detail: mount(layers.detail, 'Detalhes ' + region)})
  }
  for (const mesh of statics) clipStaticBatch(mesh)
  for (const mesh of distant) clipStaticBatch(mesh)
  return {
    ...layout,
    root,sight,ferryX:ferryPlan.east,ferrySpeed:0,
    overload(at,time,reduced) {
      if (!at) { faults.fill(0); return }
      faults.copyWithin(4,0,8)
      faults[0]=at.x
      faults[1]=at.z
      faults[2]=time
      faults[3]=reduced ? .27 : 1
    },
    setWeather(storm, night) {
      const wet = Math.max(0,storm), dark = Math.max(0,night)
      weather.value.set(wet,dark).divideScalar(Math.max(1,wet+dark))
    },
    update(time, eye, quality) {
      water.material.uniforms.tick.value = time
      if(faults[3] && time-faults[2]>2.45) faults.fill(0)
      trees.update(eye,quality)
      ferry.present(this.ferryX,eye,quality)
      water.material.uniforms.ferry.value.set(this.ferryX,this.ferrySpeed)
      for (const {x,z,rx=20,rz=20,nearby,detail} of sectors) {
        const dx = Math.max(0, Math.abs(eye.x - x) - rx)
        const dz = Math.max(0, Math.abs(eye.z - z) - rz)
        const dist2 = dx * dx + dz * dz
        if (nearby) {
          nearby.visible = dist2 < (furnishingRange[quality] + (nearby.visible ? 6 : 0)) ** 2
          nearby.castShadow = (quality === 'high' || quality === 'ultra') && dist2 < 50 * 50
        }
        if (detail) detail.visible = dist2 < (detailRange[quality] + (detail.visible ? 6 : 0)) ** 2
      }
    },
    dispose() {
      ferry.dispose()
      trees.dispose()
      for (const mesh of statics) mesh.geometry.dispose()
      water.geometry.dispose()
      water.material.dispose()
      for (const mesh of distant) mesh.geometry.dispose()
      for (const shared of new Set(distant.map(mesh => mesh.material))) shared.dispose()
      material.dispose()
      depth.dispose()
      root.clear()
    }
  }
}
