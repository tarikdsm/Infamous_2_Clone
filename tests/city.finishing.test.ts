import test from 'node:test'
import assert from 'node:assert/strict'
import { rows } from '../src/city/atlas.ts'
import { Batch, Tile } from '../src/city/geometry.ts'
import { planCity } from '../src/city/layout.ts'
import { shopPlan, shopWindow, trade } from '../src/city/shops.ts'
import { terraceDetails } from '../src/city/terraces.ts'

const { buildings } = planCity()

test('city | district displays fit the atlas and distinguish market, office and hotel',()=>{
  const display = new Set<Tile>(), store = new Set<Tile>()
  for(const building of buildings) {
    const tile = trade(building)
    if(building.type==='office') assert.equal(tile,Tile.TowerSign)
    if(building.type==='hotel') assert.ok([Tile.HotelSign,Tile.CoastSign,Tile.GardenSign].includes(tile))
    if(building.type==='market') {
      assert.equal(tile,Tile.Market)
      assert.equal(shopWindow(tile,0),Tile.Fruit)
    }
    store.add(tile)
    for(let i=0;i<6;i++)display.add(shopWindow(tile,i))
  }
  assert.ok(store.size>=12 && display.size>=8)
  for(const tile of [...store,...display,Tile.Rosette]) assert.ok(tile<rows*8)
})

test('city | os letreiros vizinhos distinguem o comércio local e preservam as referências do centro',()=>{
  const shops=shopPlan(buildings)
  assert.deepEqual(shops,shopPlan(buildings))
  const local=[...shops].filter(([site])=>site.type==='shop'||site.type==='flat')
  assert.ok(local.length>35)
  const bakery=local.find(([b])=>b.x===20&&b.z===60)
  assert.equal(bakery?.[1],Tile.Bakery)
  for (const [a,sign] of local) for (const [b,other] of local) {
    if(a!==b && Math.hypot(a.x-b.x,a.z-b.z)<=40)
      assert.notEqual(sign,other,`${a.x},${a.z} e ${b.x},${b.z}`)
  }
})

test('city | all rooftop artwork stays on its own deck below step height',()=>{
  for(const b of buildings) {
    const layers={solid:new Batch(),nearby:new Batch(),detail:new Batch()}
    terraceDetails(layers,b)
    const {min,max}=b.solid
    for(const batch of Object.values(layers)){
      const geo=batch.finish()
      if(!geo)continue
      geo.computeBoundingBox()
      const {min:a,max:c}=geo.boundingBox!
      assert.ok(a.x>=min.x && a.z>=min.z && c.x<=max.x && c.z<=max.z,
        'footprint on '+b.type+' '+b.solid.id)
      assert.ok(a.y>=max.y-.006 && c.y<=max.y+.18,'height on '+b.type)
      geo.dispose()
    }
  }
})
