import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Quaternion, Ray, SkinnedMesh, Triangle, Vector3 } from 'three'
import type { Hero, HeroPose } from '../src/contracts.ts'
import { fitBends } from '../src/hero/flex.ts'
import { createHero } from '../src/hero/index.ts'
import { buildCharacter } from '../src/hero/rig.ts'

test('elbow and knee hold their arc without moving a planted foot or hand',()=>{
  const {rig}=buildCharacter()
  for(const limb of rig.limbs) {
    const {s,cuff,shin,knee,elbow,fold}=limb
    const hand=s<0?rig.sockets.leftHand:rig.sockets.rightHand
    const foot=s<0?rig.sockets.leftFoot:rig.sockets.rightFoot
    let previous=-.222
    for(let step=0;step<=81;step++){
      shin.rotation.x=-step*Math.PI/90
      cuff.rotation.x=step*Math.PI/100
      const palm=hand.getWorldPosition(new Vector3()),sole=foot.getWorldPosition(new Vector3())
      fitBends(limb)
      for(const [origin,support] of [[shin,knee],[cuff,elbow]]) {
        const expected=new Quaternion().slerp(origin.quaternion,.5)
        assert.ok(expected.angleTo(support.quaternion)<1e-6)
        // Two equivalent input quaternions must give the same pose.
        const {x,y,z,w}=origin.quaternion
        origin.quaternion.set(-x,-y,-z,-w)
        fitBends(limb)
        assert.ok(expected.angleTo(support.quaternion)<1e-6)
      }
      assert.ok(palm.distanceTo(hand.getWorldPosition(new Vector3()))<1e-7)
      assert.ok(sole.distanceTo(foot.getWorldPosition(new Vector3()))<1e-7)
      fold.updateMatrix()
      const lip=(z:number)=>new Vector3(0,-.027,z).applyMatrix4(fold.matrix).y
      const inside=lip(-.067)
      assert.ok(inside>=previous-1e-7 && inside<previous+.004)
      if(step===81) {
        assert.ok(inside>-.169 && inside<-.147)
        assert.ok(lip(.067)<-.196)
      }
      previous=inside
    }
  }
})

// Trace through the actual skinned faces in the joint's bisecting plane.
// A correctly rotated bone alone does not prove that the garment follows it.
function section(h:Hero,surface:string,bone:string,finish?:number) {
  const mesh=h.root.children.find((o):o is SkinnedMesh=>o instanceof SkinnedMesh && o.name.endsWith(surface))!
  const {index,attributes:a}=mesh.geometry
  const id=mesh.skeleton.bones.findIndex(j=>j.name===bone)
  assert.notEqual(id,-1,bone)
  const joint=mesh.skeleton.bones[id]
  const indices:number[]=[]
  for(let i=0;i<mesh.geometry.drawRange.count;i+=3) {
    const v=index!.getX(i)
    if(a.skinIndex.getX(v)!==id || (finish!==undefined && a.finish.getX(v)!==finish))continue
    indices.push(v,index!.getX(i+1),index!.getX(i+2))
  }
  return ()=>{
    const origin=joint.getWorldPosition(new Vector3())
    const inv=joint.getWorldQuaternion(new Quaternion()).invert()
    const points=indices.map(i=>mesh.getVertexPosition(i,new Vector3())
      .applyMatrix4(mesh.matrixWorld).sub(origin).applyQuaternion(inv))
    return (y:number)=>{
      const ray=new Ray(new Vector3(0,y,-.18),new Vector3(0,0,1)),hit=new Vector3()
      let front=Infinity,back=-Infinity
      for(let i=0;i<points.length;i+=3) {
        if(!ray.intersectTriangle(points[i],points[i+1],points[i+2],false,hit))continue
        front=Math.min(front,hit.z)
        back=Math.max(back,hit.z)
      }
      assert.ok(front<=back,'hole at '+bone+' '+surface+' '+y)
      return {front,back}
    }
  }
}

test('flexed skin and denim retain volume and the rigid kneecap stays seated on its lining',()=>{
  const h=createHero()
  try {
    const base:HeroPose={mode:'ground',charge:1,progress:0,velocity:new Vector3()}
    const poses:HeroPose[]=[base,
      {...base,action:'land',landingSpeed:20,progress:.08},
      {...base,action:'kick',progress:.27},
      {...base,velocity:new Vector3(0,0,-10.8)},
      {...base,mode:'wire',velocity:new Vector3(0,0,-17.5),support:new Vector3(0,1,0)},
      {...base,mode:'climb',velocity:new Vector3(0,8,0),support:new Vector3(0,0,1)},
    ]
    const sides=['.D','.E'].map(side=>({
      side,
      arm:section(h,'skin','cotovelo'+side),
      denim:section(h,'cloth','joelho'+side,3),
      lining:section(h,'cloth','joelho'+side,2),
      plate:section(h,'hard','joelho'+side),
    }))
    let knee=0,elbow=0
    for(const p of poses) {
      h.update(0,{...base,cut:true})
      for(let i=1;i<=56;i++) {
        h.update(1/60,p)
        if(![3,12,31,55].includes(i))continue
        h.root.updateMatrixWorld(true)
        for(const sample of sides) {
          const angle=(name:string)=>h.root.getObjectByName(name+sample.side)!.quaternion
          for(const [lower,mid] of [['perna','joelho'],['antebraço','cotovelo']])
            assert.ok(new Quaternion().slerp(angle(lower),.5).angleTo(angle(mid))<1e-6)
          knee=Math.max(knee,angle('perna').angleTo(new Quaternion()))
          elbow=Math.max(elbow,angle('antebraço').angleTo(new Quaternion()))
          const leg=sample.denim(),pad=sample.lining(),shell=sample.plate()
          const point=sample.arm()(0).back
          assert.ok(point>.046 && point<.059)
          assert.ok(leg(0).front<-.069)
          for(const y of [-.044,0,.044]) {
            const cloth=leg(y),lining=pad(y),plate=shell(y)
            assert.ok(plate.front<Math.min(cloth.front,lining.front))
            assert.ok(lining.back>cloth.front && lining.front<plate.back)
          }
        }
      }
    }
    assert.ok(knee>2.25 && elbow>1.98)
  } finally {h.dispose()}
})

test('the thread on the rolled sleeve traces the visible cuff through compression',()=>{
  const h=createHero()
  try {
    const mesh=h.root.children.find((o):o is SkinnedMesh=>o instanceof SkinnedMesh && o.name.endsWith('cloth'))!
    const {index,attributes:a}=mesh.geometry
    const {bones}=mesh.skeleton
    const pose:HeroPose={mode:'climb',charge:1,progress:0,velocity:new Vector3(0,8,0),support:new Vector3(0,0,1)}
    for(let frame=0;frame<=31;frame++) {
      h.update(1/60,frame?pose:{...pose,mode:'ground',velocity:new Vector3(),cut:true})
      if(frame!==0 && frame!==31)continue
      h.root.updateMatrixWorld(true)
      for(const side of ['.E','.D']) {
        const fold=bones.findIndex(j=>j.name==='manga'+side)
        const local=bones[fold].matrixWorld.clone().invert().multiply(mesh.matrixWorld)
        const at=(i:number)=>mesh.getVertexPosition(index!.getX(i),new Vector3()).applyMatrix4(local)
        const fabric:Triangle[]=[],thread:Vector3[]=[]
        for(let i=0;i<mesh.geometry.drawRange.count;i+=3) {
          const k=index!.getX(i)
          if(a.skinIndex.getY(k)!==fold)continue
          const tri=new Triangle(at(i),at(i+1),at(i+2))
          if(a.dyed.getX(k))fabric.push(tri)
          else if(a.skinWeight.getY(k)>.99)thread.push(tri.getMidpoint(new Vector3()))
        }
        assert.ok(thread.length>60)
        const hit=new Vector3()
        for(const p of thread) {
          const ray=new Ray(p,p.clone().setY(0).normalize())
          let gap=Infinity
          for(const f of fabric) {
            assert.ok(!ray.intersectTriangle(f.a,f.b,f.c,false,hit),'thread buried in sleeve')
            gap=Math.min(gap,f.closestPointToPoint(p,hit).distanceTo(p))
          }
          assert.ok(gap<.0015,'thread lifted from the cuff')
        }
      }
    }
  } finally {h.dispose()}
})
