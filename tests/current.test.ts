import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld } from '../src/motion/index.ts'
import { sample } from '../src/motion/wires.ts'
import { Current, trace } from '../src/render/current.ts'
import { Particles, Ribbons } from '../src/render/particles.ts'
import { box, floor, layout, near, v } from './motion.fixtures.ts'

function smallGrid() {
  return new CollisionWorld(layout([floor],v(),[
    {id:1,a:v(-10,12),b:v(10,12),sag:2},
    {id:2,a:v(0,11,-10),b:v(0,11,10),sag:1},
    {id:3,a:v(6,22,-8),b:v(6,22,8),sag:1},
    {id:4,a:v(10,12),b:v(10,12,10),sag:.5},
    {id:5,a:v(10,12,10),b:v(0,11,10),sag:.38},
  ]))
}

test('a corrente se divide no cruzamento de mesma altura, acompanha a flecha e termina mesmo com ciclos',()=>{
  const world=smallGrid()
  const line=world.wires.query(-5,0,.001).find(l=>l.id===1 && l.a.x===-10)!
  const legs=trace(line,.5,80)
  assert.equal(legs.length,7)
  assert.equal(legs.filter(l=>l.line.id===1).length,3)
  assert.equal(legs.filter(l=>l.line.id===2).length,2)
  assert.ok(!legs.some(l=>l.line.id===3))
  for(const leg of legs){
    let distance=0
    const last=sample(leg.line,leg.from,v())
    const p=v()
    for(let i=1;i<=200;i++){
      sample(leg.line,leg.from+(leg.end-leg.from)*i/200,p)
      distance+=p.distanceTo(last)
      last.copy(p)
    }
    near(leg.finish-leg.start,distance,.002)
  }
  assert.equal(trace(line,.5,4).length,2)
})

test('pausa e modo foto preservam a curva e o brilho sem criar efeitos permanentes',()=>{
  const world=smallGrid()
  const net=new Current(world)
  const root=new Group(),lines=new Ribbons(root),motes=new Particles(root)
  const origin=v(-5,10.5,.02)
  const length=net.emit(4,origin,1,.5)!.distanceTo(v(-5,10.5,0))
  near(length,0)
  const visual=(time:number)=>{
    lines.begin(v(0,5,5))
    motes.begin(720)
    net.draw(time,{lines,motes})
    motes.finish(0,lines)
    lines.finish()
    return root.children.map(c=>{
      assert.ok('geometry' in c)
      const g=c.geometry as import('three').BufferGeometry
      const count=g.drawRange.count
      const vertices=count*(g.index ? 2/3 : 1)
      return Array.from(g.getAttribute('position').array.slice(0,3*vertices))
    }).flat()
  }
  const data=visual(4.1)
  assert.ok(data.length>72 && data.every(Number.isFinite))
  assert.deepEqual(visual(4.1),data)
  assert.notDeepEqual(visual(4.2),data)
  assert.deepEqual(visual(6),[])
  net.emit(7,origin,1,.5)
  net.clear()
  assert.deepEqual(visual(7.1),[])
  lines.dispose()
  motes.dispose()
})

test('um cabo oculto por um prédio fica fora do pulso visual da caixa de energia',()=>{
  const world=new CollisionWorld(layout([floor,box(1,v(-10,0,-4),v(10,20,-3))],v(),[
    {id:1,a:v(-5,11,-8),b:v(5,11,-8),sag:1},
  ]))
  assert.equal(new Current(world).emit(0,v(0,3),null,30,true,true),null)
})

test('os contatos partem dos isoladores e cada fio real admite pulsos com caminho finito',()=>{
  const city=createCityLayout(), w=new CollisionWorld(city)
  const net=new Current(w)
  for (const {base,height} of city.poles) {
    const p=base.clone().setY(base.y+height)
    const end=net.emit(3,p,null,.05,true,true)
    assert.ok(end && end.distanceToSquared(p)<1e-6)
  }
  for (const line of city.wires){
    const p=sample(line,.5,new Vector3())
    const end=net.emit(0,p,line.id,.25)
    assert.ok(end && end.distanceToSquared(p)<1e-6,'fio '+line.id)
    for(const track of w.wires.query(p.x,p.z,.42)){
      if(track.id!==line.id)continue
      const legs=trace(track,track.project(p),95)
      assert.ok(legs.length>0 && legs.length<=32)
      assert.ok(legs.every(l=>l.finish>l.start && l.start<95))
    }
  }
})

test('a coleta de uma célula deixa espaço no centro e perde intensidade em efeitos reduzidos',()=>{
  const root=new Group(),lines=new Ribbons(root),motes=new Particles(root)
  try{
    const center=v(-5.5,10.21,5.5)
    const mesh=root.children.find(c=>c.type==='Points') as import('three').Points
    for(const brightness of [1,.41]){
      motes.clear()
      motes.brightness=lines.brightness=brightness
      motes.pickup(center)
      lines.begin(v(4,14,6))
      motes.begin(900)
      motes.finish(0,lines)
      const {drawRange,attributes:{position,glow}}=mesh.geometry
      assert.equal(drawRange.count,brightness===1?30:12)
      for(let i=0;i<drawRange.count;i++){
        const d=Math.hypot(position.getX(i)-center.x,position.getZ(i)-center.z)
        assert.ok(d>.52 && d<.86)
        assert.ok(position.getY(i)<center.y+.26)
        assert.ok(glow.getX(i)<=4*brightness && glow.getW(i)<.218)
      }
      for(let i=0;i<40;i++){
        motes.begin(900)
        motes.finish(1/60,lines)
      }
      near(mesh.geometry.drawRange.count,0)
    }
  } finally{lines.dispose();motes.dispose()}
})
