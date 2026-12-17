import test from 'node:test'
import assert from 'node:assert/strict'
import { createCityLayout } from '../src/city/layout.ts'
import { skimHeight } from '../src/city/port.ts'
import { ferryPlan as plan } from '../src/ferry/plan.ts'
import { FerryRide } from '../src/ferry/ride.ts'
import { deckOffset, ferryMark, followFerry, openWater, passage } from '../src/ferry/chart.ts'
import { arrival, canPlaceReturn, levels, reached } from '../src/free.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { FerryField, propellerSample } from '../src/audio/ferry.ts'
import { near, v } from './motion.fixtures.ts'

const city=createCityLayout()
function fixture() {
  const world=new CollisionWorld(city)
  const ferry=new FerryRide(world)
  const p=new MotionController(world)
  const advance=(t:number)=>{for(let i=0;i<t*120;i++)ferry.step(1/120,p)}
  return {world,ferry,advance}
}

test('a viagem, o retorno e os pontos no mapa acompanham cada piso sem mover a água',()=>{
  const {world,ferry,advance}=fixture()
  const mark=ferryMark(ferry)
  assert.match(passage(ferry),/^Cargueiro Sul.*Saída/)
  assert.ok(canPlaceReturn(world,mark.pos,false,ferry))
  assert.equal(canPlaceReturn(world,mark.pos,false),false)
  const points=[[-9,plan.rescue,0],[-4,plan.deck,0],[4,plan.roof,0],[8,plan.roof,2.1]].map(([offset,y,dz])=>{
    const choices=levels(city,world,ferry.x+offset,plan.z+dz,[],ferry)
    assert.equal(choices.length,1)
    const at=choices[0]
    assert.equal(at.name,plan.name)
    near(at.pos.y,y)
    near(at.ferryOffset!,offset)
    assert.ok(reached(at,at.pos,null))
    return at
  })
  const water=levels(city,world,plan.west,plan.z,[],ferry)[0]
  assert.equal(water.ferryOffset,undefined)
  points.push(mark)
  for(const dt of [14,7,4,8,12,5]) {
    advance(dt)
    followFerry(ferry,water)
    near(water.pos.x,plan.west)
    for(const point of points) {
      followFerry(ferry,point)
      near(point.pos.x,ferry.x+point.ferryOffset!)
      near(deckOffset(world,ferry,point.pos)!,point.ferryOffset!)
      assert.equal(arrival(world,point.pos,[]),point.pos)
      assert.ok(canPlaceReturn(world,point.pos,false,ferry))
    }
    if(ferry.stop==='freighter')assert.match(passage(ferry),/^Estação das Marés.*Saída/)
  }
})

test('um retorno na água sob o casco é deslocado para o mesmo lado da baía',()=>{
  const {world,ferry,advance}=fixture()
  advance(15)
  for(const sign of [-1,1]) {
    const mark=v(ferry.x,city.waterY+skimHeight,plan.z+sign*2)
    assert.equal(arrival(world,mark,[]),null)
    const side=openWater(world,ferry,mark)!
    near(side.x,mark.x)
    near(side.y,mark.y)
    near(mark.z,plan.z+sign*2)
    assert.ok((side.z-plan.z)*sign>plan.halfWidth)
    assert.equal(arrival(world,side,[]),side)
    assert.equal(openWater(world,ferry,side),null)
  }
})

test('as duas margens e cada junta das escadas admitem mapa, inclusive em trânsito',()=>{
  const {world,ferry,advance}=fixture()
  for(const delay of [0,14,11,15]){
    advance(delay)
    for(let a=-22;a<=22;a++)for(let b=-10;b<=10;b++) {
      const x=ferry.x+a*.5,z=plan.z+b*.4
      const options=levels(city,world,x,z,[],ferry)
      assert.ok(options.length,[a,b,delay].join())
      for(const point of options) {
        const pos=point.pos
        assert.ok(canPlaceReturn(world,pos,false,ferry))
        assert.ok(Math.hypot(pos.x-x,pos.z-z)<2.52)
        if(point.ferryOffset!==undefined)near(deckOffset(world,ferry,pos)!,point.ferryOffset)
      }
    }
  }
})

test('motor e água são panorâmicos, o toque de partida soa uma vez e respeita pausa e distância',()=>{
  const field=new FerryField(),right=v(1),feet=v(0,plan.deck,plan.z)
  const boat={x:18,speed:0,stop:'station' as const,seconds:3}
  const sample=()=>field.sample(boat,feet,right)
  sample()
  const idle=field.propeller
  assert.ok(idle>0 && field.pan>0 && !field.bell)
  boat.seconds=1.21
  sample()
  assert.ok(field.bell>0)
  sample()
  assert.equal(field.bell,0)
  boat.x=-18
  boat.speed=-6.86
  sample()
  assert.ok(field.propeller>2*idle && field.pan<0 && field.rate>1)
  field.clear()
  sample()
  assert.equal(field.bell,0)
  field.sample(boat,v(0,0,0),right)
  assert.equal(field.propeller+field.wash+field.bell,0)
})

test('hélice fecha o ciclo de duas voltas de modulação em 44,1 e 48 kHz sem corte',()=>{
  for(const sampleRate of [44100,48000]){
    const ctx={sampleRate,createBuffer:()=>({getChannelData:()=>data})}
    const data=new Float32Array(2*sampleRate)
    propellerSample(ctx as unknown as BaseAudioContext)
    let peak=0,rms=0
    for(const s of data){peak=Math.max(peak,Math.abs(s));rms+=s*s}
    assert.ok(peak<1 && Math.sqrt(rms/data.length)>.27)
    near(data.at(-1)!-data.at(-2)!,data[0]-data.at(-1)!,.0006)
  }
})
