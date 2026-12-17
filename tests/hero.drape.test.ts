import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Color, Group, Vector3 } from 'three'
import type { HeroPose } from '../src/contracts.ts'
import { buildCharacter } from '../src/hero/rig.ts'
import { animate } from '../src/hero/motion.ts'
import { createHero } from '../src/hero/index.ts'

const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const still:HeroPose={mode:'ground',velocity:vec(),progress:0,charge:1}

function clothStudy(hz:number) {
  const {rig,cloth}=buildCharacter()
  const pose=animate(rig,new Color())
  const tip=vec()
  const points=[...rig.scarf].map(()=>vec())
  points.push(tip)
  const frame=(p:HeroPose,dt=1/hz)=>{
    pose(dt,p)
    cloth.update(dt,p)
    rig.root.updateMatrixWorld()
    rig.scarf.forEach((joint,i)=>joint.getWorldPosition(points[i]))
    rig.scarf[5].localToWorld(tip.set(0,0,.09))
    for(const q of points)rig.back.worldToLocal(q)
  }
  return {rig,cloth,frame,points,tip}
}

test('the hem, tool loop and scarf respond to braking, turn inertia and takeoff without changing attachment lengths',()=>{
  const records:Vector3[][]=[]
  for(const hz of [30,60,120]){
    const {rig,cloth,frame,tip,points}=clothStudy(hz)
    const p={...still,velocity:vec()}
    const last=vec(),shoulder=vec(-.211,.349),hood=vec(0,.57,.022)
    const samples:Vector3[]=[]
    records.push(samples)
    let travel=0,change=0,peak=0
    for(let i=0;i<8*hz;i++) {
      const t=i/hz
      const yaw=t<3 || t>=5 ? 0 : Math.sin((t-3)*Math.PI*1.5)*.79
      const speed=t<1 || t>=6 ? 0 : t<3 ? 10.8 : t<5 ? 17.5 : 3
      const airborne=t>=5 && t<6
      rig.root.rotation.y=yaw
      p.velocity.set(-Math.sin(yaw)*speed,airborne?13-26*(t-5):0,-Math.cos(yaw)*speed)
      p.mode=airborne?'air':'ground'
      frame(p)
      const drop=.16*Math.abs(cloth.hem.rotation.z)+.114*Math.abs(cloth.hem.rotation.x)
      assert.ok(cloth.hem.position.y-drop>=.1219)
      peak=Math.max(peak,Math.abs(cloth.hem.rotation.z))
      assert.ok(cloth.lead.rotation.x<0)
      travel=Math.max(travel,Math.abs(cloth.lead.rotation.x))
      for(let j=1;j<points.length;j++) {
        const q=points[j]
        assert.ok(Math.abs(q.distanceTo(points[j-1])-.09)<1e-6,'scarf segment '+j)
        if(j>1) {
          assert.ok(q.distanceTo(shoulder)>.113)
          assert.ok(q.distanceTo(hood)>.189)
          assert.ok(q.z>0)
        }
      }
      if(i)change=Math.max(change,tip.distanceTo(last)*hz)
      last.copy(tip)
      if((i+1)%hz===0)samples.push(tip.clone())
    }
    assert.ok(travel>.215 && peak>.061)
    assert.ok(change<3.91,'max tip speed '+change)
    assert.ok(Math.abs(cloth.lead.rotation.x)<.076)
    assert.ok(Math.abs(cloth.hem.rotation.z)<.023)
  }
  for(let i=0;i<8;i++) {
    const delta=records[0][i].distanceTo(records[2][i])
    assert.ok(delta<.071,'30/120 Hz tip drift at '+(1+i)+' s = '+delta)
  }
})

test('secondary joints freeze on pause and settle after invalid intervals or fast travel',()=>{
  const h=createHero()
  try {
    const active:HeroPose={...still,storm:1,mode:'glide',velocity:vec(7,-3,-13)}
    for(let i=0;i<55;i++)h.update(1/60,active)
    const watch=['barra','cabo','faixa.3','faixa.5','capuz'].map(k=>h.root.getObjectByName(k)!)
    h.update(0,active)
    const held=watch.map(b=>b.quaternion.clone())
    for(const dt of [0,NaN,Infinity,-1]) {
      h.update(dt,active)
      watch.forEach((b,i)=>assert.ok(b.quaternion.angleTo(held[i])<.0001,b.name+' drift'))
    }
    h.root.position.set(221,3,-151)
    h.update(1/60,still)
    for(const bone of watch)assert.ok(bone.quaternion.toArray().every(Number.isFinite))
  } finally {h.dispose()}
})

const compare=(a:ReturnType<typeof createHero>,b:ReturnType<typeof createHero>,names:string[])=>{
  for(const name of names) {
    const l=a.root.getObjectByName(name)!,r=b.root.getObjectByName(name)!
    assert.ok(l.quaternion.angleTo(r.quaternion)<.0001,name+' rotation')
    assert.ok(l.position.distanceTo(r.position)<1e-6,name+' translation')
    assert.ok(l.scale.distanceTo(r.scale)<1e-6,name+' scale')
  }
}

test('a zero-dt cut to the wardrobe at the same position drops takeoff or fall inertia',()=>{
  const a=createHero(),b=createHero()
  const cut={...still,cut:true}
  try {
    for(const h of [a,b])h.setHeadStyle('trancas')
    b.update(0,still)
    for(const vy of [22,-32]) {
      for(let i=0;i<36;i++) {
        a.root.rotation.y=i*.063
        a.update(1/60,{...still,mode:'air',velocity:vec(7,vy,-12),launch:vy>0?i/60:undefined})
      }
      a.root.rotation.y=0
      a.update(0,cut)
      compare(a,b,['barra','cabo','trança.nuca.0','trança.nuca.3','capuz','faixa.1','faixa.5'])
    }
  } finally {a.dispose();b.dispose()}
})

test('the thumb opposes a fist while a charged palm opens without moving the wrist anchor',()=>{
  const h=createHero()
  try {
    for(const side of ['left','right'] as const) {
      const suffix=side==='right'?'.D':'.E'
      const palm=h.root.getObjectByName('punho'+suffix)!
      const index=h.root.getObjectByName('dedos.indicador'+suffix)!
      const small=h.root.getObjectByName('dedos.mínimo'+suffix)!
      const thumb=h.root.getObjectByName('punho.polegar'+suffix)!
      const tip=()=>palm.worldToLocal(index.localToWorld(vec(side==='right'?-.018:.018,-.0446,-.0022)))
      for(let j=0;j<24;j++)h.update(1/60,{...still,action:'pulse',progress:.42})
      assert.ok(tip().y<-.148)
      assert.ok(index.rotation.x>0 && small.rotation.x<0)
      const thumbOpen=thumb.quaternion.clone()
      const anchor=side==='right'?h.sockets.rightHand:h.sockets.leftHand
      const local=anchor.position.clone()
      for(let j=0;j<24;j++)h.update(1/60,{...still,side,action:'punch',progress:.42})
      const p=tip()
      assert.ok(p.y>-.057 && Math.abs(p.x)>.027)
      assert.ok(thumb.quaternion.angleTo(thumbOpen)>.11)
      assert.equal(anchor.parent,palm)
      assert.ok(anchor.position.equals(local))
    }
  } finally {h.dispose()}
})

test('both thumbs clear the folding index finger before settling across it',()=>{
  const {rig,hands}=buildCharacter()
  // Sample the centre lines of the nail and proximal phalanx through an
  // uninterrupted squeeze. Distances are in the palm frame, in metres.
  for(const hand of hands) {
    const {s,fingers,hand:palm}=hand.limb
    const index=hand.digits[0]
    let along=0
    for(let i=0;i<=64;i++) {
      fingers.rotation.z=-s*1.61*i/64
      hand.update()
      rig.root.updateMatrixWorld()
      const pad=palm.worldToLocal(hand.thumb.localToWorld(vec(-.0147*s,-.0374,-.0128)))
      const tip=palm.worldToLocal(hand.thumb.localToWorld(vec(-.0168*s,-.0474,-.0109)))
      let nearest=Infinity
      for(let j=0;j<=12;j++) {
        const t=j/12
        const base=palm.worldToLocal(fingers.localToWorld(vec(-.0034*s*t,-.0339*t,-.0343)))
        const end=palm.worldToLocal(index.localToWorld(vec(-s*t*(.00446+.01382*t),.0014-.046*t,-.0024*t)))
        nearest=Math.min(nearest,pad.distanceTo(base),pad.distanceTo(end))
        assert.ok(tip.distanceTo(base)>.015 && tip.distanceTo(end)>.015)
      }
      assert.ok(nearest>.018,'overlap while curling at '+i)
      if(i===64) {
        assert.ok(nearest<.023)
        assert.ok(tip.z>-.029 && s*tip.x<-.045)
      }
      if(i===0)along=tip.z
      else if(i===64)assert.ok(tip.z-along>.026)
    }
  }
})

test('spinning a parent turntable never generates wind or changes the local garment pose',()=>{
  const a=createHero(),b=createHero(),stand=new Group()
  try {
    stand.add(a.root)
    for(const h of [a,b])h.setHeadStyle('trancas')
    for(let i=0;i<96;i++) {
      stand.rotation.y=2*Math.sin(i*.21)
      stand.updateMatrixWorld()
      a.update(1/60,still)
      b.update(1/60,still)
      compare(a,b,['barra','cabo','trança.nuca.0','trança.nuca.3','capuz','faixa.1','faixa.5'])
    }
  } finally {a.dispose();b.dispose()}
})
