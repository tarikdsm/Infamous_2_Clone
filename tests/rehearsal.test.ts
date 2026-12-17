import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Quaternion, Vector3 } from 'three'
import { Rehearsal } from '../src/ui/rehearsal.ts'
import { GRAVITY,JUMP } from '../src/motion/controller.ts'
import { buildRig } from '../src/hero/rig.ts'
import { animate } from '../src/hero/motion.ts'

test('O provador reproduz nove movimentos, segura qualquer quadro e some com a prévia anterior ao sair',()=>{
  const scene=new Rehearsal()
  const labels=[]
  for(let i=0;i<9;i++){
    labels.push(scene.name)
    assert.equal(scene.frozen,false)
    assert.equal(scene.advance(.1),true)
    assert.equal(scene.advance(0),false)
    const expected=scene.next
    const p=scene.pose,v=p.velocity.clone(),y=scene.height
    scene.frozen=true
    assert.equal(scene.advance(.04),false)
    assert.deepEqual(scene.pose.velocity,v)
    assert.equal(scene.height,y)
    scene.change()
    assert.equal(scene.name,expected)
  }
  assert.deepEqual(labels,['Em pé','Caminhada','Corrida','Salto','Combate','Planar','Luva','Fio','Rolamento'])
  assert.equal(scene.name,'Em pé')
  scene.change();scene.change()
  scene.advance(.1)
  scene.frozen=true
  scene.reset()
  assert.equal(scene.advance(0),true)
  assert.equal(scene.pose.cut,true)
  assert.equal(scene.name,'Em pé')
  assert.ok(scene.pose.velocity.equals(new Vector3()))
  assert.equal(scene.height,0)
})

test('A prévia de salto usa a gravidade e impulso do próprio controle, com altura nunca negativa',()=>{
  for(const rate of [30,60,120,165]){
    const scene=new Rehearsal()
    for(let i=0;i<3;i++)scene.change()
    let high=0,land=0,inAir=false
    for(let frame=0;frame<rate*6;frame++){
      scene.advance(1/rate)
      assert.ok(scene.height>=0)
      if(scene.pose.mode==='air'){
        const speed=scene.pose.velocity.y
        assert.ok(Math.abs(JUMP**2-speed**2-2*GRAVITY*scene.height)<1e-7)
        inAir=true
        high=Math.max(high,scene.height)
      }else if(inAir){
        land++
        inAir=false
        assert.ok(scene.height===0 && !scene.pose.terrain)
      }
    }
    assert.equal(land,3)
    assert.ok(Math.abs(high-JUMP**2/(2*GRAVITY))<.004)
  }
})

test('O ensaio aplica a sequência de golpes aos ossos sem herdar ação e sem saltos de raiz ao pausar',()=>{
  const scene=new Rehearsal(),rig=buildRig()
  const pose=animate(rig,new Color())
  const actions=new Set(),origin=new Vector3(),q=new Quaternion()
  for(let i=0;i<4;i++)scene.change()
  for(let i=0;i<190;i++){
    scene.advance(1/60)
    const p=scene.pose
    if(p.action)actions.add([p.action,p.side].join('/'))
    assert.ok(p.progress>=0 && p.progress<=1)
    pose(1/60,p)
    for(const bone of rig.bones) {
      assert.ok(Number.isFinite(bone.position.length()))
      assert.ok(Math.abs(bone.quaternion.lengthSq()-1)<1e-7)
    }
  }
  assert.deepEqual([...actions],['punch/right','punch/left','kick/right','pulse/'])
  scene.change()
  scene.advance(1/60)
  assert.equal(scene.pose.action,undefined)
  assert.equal(scene.pose.mode,'glide')
  rig.root.position.y=scene.height
  pose(1/60,scene.pose)
  origin.copy(rig.hip.position)
  q.copy(rig.hip.quaternion)
  scene.frozen=true
  for(let i=0;i<200;i++){
    rig.root.rotation.y=i*.017
    if(scene.advance(1/60))pose(1/60,scene.pose)
  }
  assert.ok(q.angleTo(rig.hip.quaternion)<1e-6 && origin.equals(rig.hip.position))
})

test('a prévia Fio percorre os apoios, o impulso e a parada sem herdar a direção na troca',()=>{
  const scene=new Rehearsal()
  for(let i=0;i<7;i++)scene.change()
  assert.equal(scene.name,'Fio')
  const frames=[0,0,0,0]
  for(let i=0;i<624;i++){
    scene.advance(1/120)
    const p=scene.pose
    assert.equal(p.mode,'wire')
    assert.ok(scene.height>0 && p.support?.z===-1)
    const speed=-p.velocity.z
    if(!speed)frames[0]++
    if(speed===8)frames[1]++
    if(speed===17.5)frames[2]++
    if(speed===25)frames[3]++
  }
  assert.ok(frames[0]>90 && frames[1]>100 && frames[2]>120)
  assert.ok(frames[3]>=19 && frames[3]<=20)
  scene.change()
  scene.advance(.02)
  assert.equal(scene.pose.mode,'ground')
  assert.equal(scene.height,0)
  assert.equal(scene.pose.support,undefined)
})

test('o rolamento em câmera lenta fica parado na pose escolhida e solta a aba seguinte',()=>{
  const scene=new Rehearsal()
  for(let i=0;i<8;i++)scene.change()
  assert.equal(scene.name,'Rolamento')
  assert.equal(scene.rate,.43)
  const steps:number[]=[]
  for(let i=0;i<167;i++){
    assert.ok(scene.advance(1/120))
    assert.ok(!scene.pose.support&&scene.height===0)
    if(scene.pose.roll!==undefined)steps.push(scene.pose.roll)
  }
  const phase=steps.at(-1)!
  assert.ok(phase>.4&&phase<.52)
  assert.ok(steps.every((t,i)=>t>=0 && (i===0 || t>steps[i-1])))
  scene.frozen=true
  assert.equal(scene.advance(.083),false)
  assert.equal(scene.pose.roll,phase)
  scene.change()
  scene.advance(1/60)
  assert.equal(scene.pose.roll,undefined)
  assert.equal(scene.name,'Em pé')
  assert.equal(scene.rate,1)
})
