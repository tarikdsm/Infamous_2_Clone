import assert from 'node:assert/strict'
import test from 'node:test'
import { createCityLayout } from '../src/city/layout.ts'
import { Combat, type BattleInput } from '../src/combat/index.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { box, floor, layout, near, north, v } from './motion.fixtures.ts'

const dt=1/120
const pole={id:6,base:v(0,0,-9),height:10,radius:.18}
const source={...box(5,v(-1,0,-12),v(1,2,-11)),energized:true}
function game(map=layout([floor,source])) {
  const world=new CollisionWorld(map)
  const p=new MotionController(world)
  const b=new Combat(world,map)
  b.selectArena(null)
  function tick(input:Partial<BattleInput>={}) {
    b.step(dt,p,{origin:v(0,1.12,0),direction:north,aim:true,shoot:false,melee:false,pulse:false,
      lock:false,assist:true,drain:false,pad:true,...input})
    return b.events
  }
  return {world,b,p,tick}
}

test('uma descarga em cada caixa ou poste tem intervalo próprio e o reinício restaura a rede',()=>{
  for (const [map,id] of [[layout([floor,source]),5],[layout([floor],v(),[],[pole]),6]] as const) {
    const {b,p,tick}=game(map)
    tick()
    assert.equal(b.grid.id,id)
    assert.equal(b.grid.remaining,0)
    const events=tick({shoot:true})
    assert.deepEqual(events.map(e=>e.type),['bolt','overload'])
    near(events[1].to!.y,id===5?2:10)
    near(b.energy,91)
    near(b.grid.remaining,2.4)
    for(let i=0;i<30;i++)tick()
    assert.deepEqual(tick({shoot:true}).map(e=>e.type),['bolt'])
    assert.ok(b.grid.remaining>2)
    for(let i=0;i<263;i++)tick()
    assert.deepEqual(tick({shoot:true}).map(e=>e.type),['bolt','overload'])
    b.reset(p)
    assert.equal(b.grid.id,null)
    assert.equal(b.grid.remaining,0)
    assert.deepEqual(tick({shoot:true}).map(e=>e.type),['bolt','overload'])
  }
})

test('a corrente parte da fonte e respeita o alcance, as paredes e a preferência pela mira direta',()=>{
  for(const scenario of ['dupla','distante','protegido','direto','travado']){
    const wall=box(2,v(.55,0,-10),v(3,4,-9.75))
    const {b,p,tick}=game(layout(scenario==='protegido'?[floor,source,wall]:[floor,source]))
    b.startSparring(p,0)
    const [hunter,wasp]=b.sparring!.units
    // The first machine overlaps the assist cone on an analog stick.
    hunter.pos.set(scenario==='direto'?0:-1,0,-7)
    wasp.pos.set(scenario==='distante'?12:3,2,-8)
    const events=tick({shoot:true,lock:scenario==='travado'})
    if (scenario==='direto'||scenario==='travado'){
      assert.equal(b.grid.id,null)
      assert.ok(b.target)
      assert.equal(hunter.hp,hunter.maxHp-24)
      assert.ok(!events.some(e=>e.type==='overload'))
    } else {
      assert.equal(b.target,null)
      assert.equal(b.grid.id,5)
      assert.equal(hunter.hp,hunter.maxHp-32)
      assert.equal(hunter.mode,'stun')
      assert.ok(hunter.impulse.z>0)
      assert.equal(wasp.hp,wasp.maxHp-(scenario==='dupla'?32:0))
      assert.equal(events.filter(e=>e.type==='chain').length,scenario==='dupla'?2:1)
      assert.equal(b.sparring!.time,0)
      assert.equal(b.health,100)
    }
  }
})

test('nenhum disparo conduz sem mira, carga, linha livre da personagem ou em atividade competitiva',()=>{
  for(const condition of ['energia','ombro','olho','mira','prova','arena']){
    const wall=box(2,v(-.21,0,-2),v(.21,4,-1))
    const map=layout(condition==='ombro'||condition==='olho'?[floor,wall,source]:[floor,source])
    map.landmarks.push({pos:v(30,0,30),id:'usina',kind:'arena',name:'Treino',radius:4})
    const {b,tick}=game(map)
    if (condition==='energia') b.energy=5
    if (condition==='prova') b.disabled=true
    if (condition==='arena') b.selectArena('usina')
    const origin=v(condition==='ombro'?1.6:0,1.12,0)
    const events=tick({origin,direction:v(0,1.12,-11).sub(origin).normalize(),shoot:true,aim:condition!=='mira'})
    assert.ok(!events.some(e=>e.type==='overload'),condition)
    if(condition!=='energia')assert.equal(b.grid.id,null,condition)
    else assert.ok(events.some(e=>e.type==='empty'))
  }
})

test('o telhado inicial permite sobrecarregar a caixa da Gráfica, com recarga independente do poste',()=>{
  const city=createCityLayout(), {b,p,tick}=game(city)
  const origin=p.pos.clone().add(v(0,1.12))
  const point=v(-14.2,10.9,50.6)
  assert.ok(tick({origin,direction:point.sub(origin).normalize(),shoot:true}).some(e=>e.type==='overload'))
  const id=b.grid.id!
  assert.ok(city.solids.find(s=>s.id===id)?.energized)
  const local=city.poles.find(s=>s.base.x===-5.5&&s.base.z===45.5)!
  p.teleport(local.base.clone().add(v(2,0,0)))
  origin.copy(p.pos).y+=1.12
  for(let n=0;n<30;n++)tick({origin,direction:v(-1)})
  assert.equal(b.grid.id,local.id)
  assert.equal(b.grid.remaining,0)
  assert.ok(tick({origin,direction:v(-1),shoot:true}).some(e=>e.type==='overload'))
})
