import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { Flight } from '../src/hero/flight.ts'
import { animate } from '../src/hero/motion.ts'
import { buildRig } from '../src/hero/rig.ts'
import type { HeroPose } from '../src/contracts.ts'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const floor={max:v(),kind:'ground' as const,id:1}
const terrain={supportAt:()=>floor,step(){throw Error('passo no ar')}}
const limb=(f:Flight,s:number,glide=false)=>{
  const goal={foot:v(),hand:v(),pole:v(),knee:v(),grip:0,pitch:0,wrist:0,twist:0,yaw:0}
  f.limb(s,goal,glide)
  return goal
}
function pose(x:number,y:number):HeroPose {
  return {velocity:v(x,y,-9.5),mode:'air',progress:0,charge:1,terrain}
}

test('O último passo determina o joelho que avança e o braço oposto que sobe no salto',()=>{
  for(const side of [-1,1]){
    const f=new Flight()
    const p=pose(0,6)
    const at=v(0,1,0)
    for(let i=0;i<15;i++) f.prepare(1/60,p,at,.16*side,-.16*side)
    const leading=limb(f,side),trailing=limb(f,-side)
    assert.ok(leading.foot.y>trailing.foot.y+.06 && leading.foot.z<trailing.foot.z-.4)
    assert.ok(leading.hand.y<trailing.hand.y-.32 && leading.hand.z>trailing.hand.z+.5)
    const held=limb(f,side)
    f.prepare(0,p,at,0,0)
    assert.deepEqual(limb(f,side),held)
  }
})

test('Os pés se alinham com a laje à frente da queda, sem firmar o pé numa lacuna ou na água',()=>{
  for(const mode of ['air','glide'] as const){
    const p=pose(0,-8)
    p.mode=mode
    const at=v(0,.039,2)
    let probe=0
    for(const surface of ['ground','none','water'] as const){
      const f=new Flight()
      p.terrain={...terrain,supportAt:(x,z)=>{
        probe++
        assert.equal(x,0)
        assert.ok(z<at.z && at.z-z<=.49)
        return surface==='none'?null:{...floor,kind:surface}
      }}
      for(let i=0;i<40;i++)f.prepare(1/60,p,at,-.2,.2)
      const [l,r]=[-1,1].map(s=>limb(f,s,mode==='glide'))
      if(surface==='ground'){
        assert.ok(Math.max(l.foot.y,r.foot.y)<.11)
        assert.ok(Math.abs(r.pitch)<.08 && Math.abs(l.pitch)<.08)
      }else{
        assert.ok(Math.min(l.foot.y,r.foot.y)>.2)
        assert.ok(Math.abs(r.pitch)>.28 && Math.abs(l.pitch)>.28)
      }
    }
    assert.equal(probe,120)
  }
})

test('Planar inclina tronco e braços na curva de forma consistente de 30 a 165 quadros por segundo',()=>{
  const p=pose(0,-3)
  p.mode='glide'
  const high=v(0,13,0)
  for(const sign of [-1,1]){
    const samples=[]
    for(const hz of [30,60,120,165]){
      const f=new Flight()
      for(let i=0;i<=hz;i++){
        p.velocity.x=sign*8*i/hz
        f.prepare(i?1/hz:0,p,high,0,0)
      }
      const l=limb(f,-1,true),r=limb(f,1,true)
      assert.ok(sign*f.tilt>.12 && sign*(l.hand.y-r.hand.y)>.044)
      samples.push(f.tilt)
    }
    assert.ok(Math.max(...samples)-Math.min(...samples)<.003)
  }
})

test('O corte para uma origem nova elimina tensão da roupa, aceleração, onda e recuperação do salto em pausa',()=>{
  for(const prior of ['surf','launch','vehicle','glide']){
    const rig=buildRig(),fresh=buildRig()
    const draw=animate(rig,new Color())
    const start=animate(fresh,new Color())
    for(let i=0;i<80;i++){
      const p=pose(i*.22,prior==='launch'?14:0)
      rig.root.rotation.y=i*.039
      if(prior==='launch')p.launch=.251
      if(prior==='vehicle'||prior==='surf') {
        p.mode='ground'
        p.velocity.setScalar(0)
        if(prior==='surf'){
          p.skimming=true
          p.velocity.z=-17
        }else p.rideVelocity=v(4,0,-9)
      }
      if(prior==='glide')p.mode='glide'
      draw(1/60,p)
    }
    rig.root.rotation.y=0
    const idle:HeroPose={velocity:v(),mode:'ground',progress:0,charge:1,cut:true}
    draw(0,idle)
    start(0,idle)
    for(const [i,bone] of rig.bones.entries()){
      const other=fresh.bones[i]
      assert.ok(bone.position.distanceTo(other.position)<1e-6,prior+' posição '+i)
      assert.ok(bone.quaternion.angleTo(other.quaternion)<1e-6,prior+' rotação '+i)
    }
  }
})
