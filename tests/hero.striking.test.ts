import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Quaternion, Vector3 } from 'three'
import { buildRig } from '../src/hero/rig.ts'
import { animate } from '../src/hero/motion.ts'
import { durations,contact } from '../src/combat/timing.ts'
import type { HeroPose } from '../src/contracts.ts'

const floor={max:new Vector3(),kind:'ground' as const,id:32}
const terrain={supportAt:()=>floor,step(){}}
const a=durations.punch,b=durations.kick
function input(t:number):HeroPose {
  const p:HeroPose={mode:'ground',progress:0,charge:1,velocity:new Vector3(),terrain}
  if(t>=0 && t<2*a+b){
    p.action=t<2*a?'punch':'kick'
    p.progress=t<2*a?(t%a)/a:(t-2*a)/b
    p.side=t>=a && t<2*a?'left':'right'
  }
  return p
}

test('O combo sobe e baixa a guarda sem saltos e mantém o joelho à frente da canela',()=>{
  for(const hz of [30,60,120,165]){
    const rig=buildRig(),pose=animate(rig,new Color())
    const {rightHand,leftHand,rightFoot,leftFoot}=rig.sockets
    const knee=rig.limbs[1].shin
    const joints=[rightHand,leftHand,knee]
    const last=joints.map(()=>new Vector3())
    const angles=joints.map(()=>new Quaternion())
    const dt=1/hz
    let peak=0
    for(let i=-10;i<Math.ceil((2*a+b+.36)*hz);i++){
      const t=i*dt,p=input(t)
      pose(dt,p)
      const l=leftFoot.getWorldPosition(new Vector3())
      assert.ok(Math.abs(l.y)<.0001)
      const r=rightFoot.getWorldPosition(new Vector3())
      peak=Math.max(peak,r.y)
      for(const [j,o] of joints.entries()){
        const point=o.getWorldPosition(new Vector3()),q=o.getWorldQuaternion(new Quaternion())
        if(t>=0){
          assert.ok(point.distanceTo(last[j])*hz<(j===2?13:16),o.name+' viajou rápido demais em '+t)
          assert.ok(q.angleTo(angles[j])*hz<45,o.name+' torceu em '+t)
        }
        last[j]=point
        angles[j]=q
      }
      if(p.action==='kick' && p.progress>.17 && p.progress<.35){
        assert.ok(last[2].z<-.175)
        assert.ok(last[2].y>r.y+.184)
      }
      if(t>a*.43 && t<2*a+b+.02)assert.ok(last[0].y>1 && last[1].y>1)
    }
    assert.ok(peak>.94 && peak<1.11)
    assert.ok(last[0].y<.85 && last[1].y<.85)
  }
})

test('Cada golpe atinge a extensão no instante do dano e o apoio no chute resiste ao deslocamento lateral',()=>{
  for(const x of [-2.5,0,2.5]){
    const rig=buildRig(),draw=animate(rig,new Color())
    const {rightHand,leftHand,rightFoot,leftFoot}=rig.sockets
    let t=0
    for(const when of [a*contact,a+a*contact,2*a+b*contact]){
      for(;t<when-1/120;t+=1/120){
        const p=input(t)
        p.velocity.set(x,0,-1.2)
        rig.root.position.addScaledVector(p.velocity,1/120)
        draw(1/120,p)
      }
      const p=input(when)
      p.velocity.set(x,0,-1.2)
      draw(when-t,p)
      t=when
      const relative=(o:typeof leftFoot)=>o.getWorldPosition(new Vector3()).sub(rig.root.position)
      if(when<2*a) {
        const arm=when<a?rightHand:leftHand
        assert.ok(relative(arm).z<-.73 && relative(arm).y>1.11)
      }else{
        assert.ok(relative(rightFoot).y>.83 && relative(rightFoot).z<-.78)
        assert.ok(Math.abs(relative(leftFoot).y)<.0005)
        const support=leftFoot.getWorldPosition(new Vector3())
        for(let j=1;j<=6;j++) {
          const next=input(when+j/120)
          next.velocity.copy(p.velocity)
          rig.root.position.addScaledVector(p.velocity,1/120)
          draw(1/120,next)
          assert.ok(support.distanceTo(leftFoot.getWorldPosition(new Vector3()))<.011)
        }
      }
    }
  }
})
