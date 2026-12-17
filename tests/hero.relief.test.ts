import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SkinnedMesh, Vector3 } from 'three'
import type { Hero, HeroPose, Relief } from '../src/contracts.ts'
import { createHero } from '../src/hero/index.ts'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const panel=(y0:number,y1:number,depth:number,half=.86):Relief=>
  ({nx:0,nz:1,u0:-half,u1:half,y0,y1,depth})
const wall=(relief:Relief[])=>({min:v(-8,0,-8),max:v(8,16,0),radius:0,relief})
const base:HeroPose={mode:'climb',support:v(0,0,1),velocity:v(),progress:0,charge:1}
const sockets=['leftHand','rightHand','leftFoot','rightFoot','head','chest'] as const

test('loaded palms and toes meet the outermost detail on all four faces with the root fixed',()=>{
  const h=createHero()
  try {
    const centre=v(-16.8,3.2,25.7)
    for(const n of [v(0,0,1),v(-1),v(0,0,-1),v(1)]) {
      const u=n.z*centre.x-n.x*centre.z
      const relief=[.28,.394,.245].map(depth=>({
        nx:n.x,nz:n.z,u0:u-.88,u1:u+.88,y0:2,y1:7,depth,
      }))
      const grip=wall(relief)
      grip.min.copy(centre).addScaledVector(n,-4).sub(v(4,3.2,4))
      grip.max.copy(centre).addScaledVector(n,-4).add(v(4,10,4))
      const root=centre.clone().addScaledVector(n,.32)
      const yaw=Math.atan2(n.x,n.z)+.28
      h.root.position.copy(root)
      h.root.rotation.y=yaw
      const pose={...base,support:n,grip}
      h.update(0,{...pose,cut:true})
      for(let i=0;i<8;i++)h.update(1/60,pose)
      assert.deepEqual(h.root.position,root)
      assert.equal(h.root.rotation.y,yaw)
      for(const [i,name] of sockets.entries()) {
        const depth=h.sockets[name].getWorldPosition(v()).sub(centre).dot(n)-.394
        if(i<2)assert.ok(depth>.04 && depth<.065,name+' '+depth)
        else if(i<4)assert.ok(depth>.16 && depth<.2,name+' '+depth)
        else assert.ok(depth>.17,name+' '+depth)
      }
    }
  }finally{h.dispose()}
})

test('a different face, a rotated corner, a pole, an awning and the final vault keep their grips',()=>{
  const h=createHero()
  const r=panel(1,8,.39)
  try {
    const plain=wall([r])
    const vertex=wall([r])
    vertex.max.x=0
    const cases:[HeroPose['mode'],NonNullable<HeroPose['grip']>,Vector3,Vector3][]=[
      ['climb',wall([{...r,nz:-1}]),v(0,3,.32),v(0,0,1)],
      ['climb',wall([{...r,u0:5,u1:6}]),v(0,3,.32),v(0,0,1)],
      ['climb',vertex,v(.226,3,.226),v(1,0,1).normalize()],
      ['pole',{...plain,radius:.17,min:v(),max:v(0,12)},v(0,3,.49),v(0,0,1)],
      ['climb',{...plain,kind:'facade'},v(0,3,.32),v(0,0,1)],
      ['mantle',{...plain,max:v(8,3.63)},v(0,3,.32),v(0,0,1)],
      ['mantle',{...plain,max:v(8,3.36),kind:'vehicle'},v(0,3,.32),v(0,0,1)],
    ]
    for(const [mode,grip,root,support] of cases) {
      h.root.position.copy(root)
      const read=(enabled:boolean)=>{
        const pose={...base,mode,support,progress:.31,grip:enabled?grip:{...grip,relief:undefined}}
        h.update(0,{...pose,cut:true})
        h.update(1/60,pose)
        return sockets.map(k=>h.sockets[k].getWorldPosition(v()))
      }
      const before=read(false),after=read(true)
      after.forEach((p,i)=>assert.ok(p.distanceTo(before[i])<1e-7,mode+' '+sockets[i]))
    }
  }finally{h.dispose()}
})

// Signed overlap with the exposed sides and front of the actual rectangular
// details. Only sample indexed vertices, excluding the wardrobe reserve.
function probe(h:Hero) {
  const groups=h.root.children.filter((o):o is SkinnedMesh=>o instanceof SkinnedMesh).map(mesh=>{
    const g=mesh.geometry
    const ids=Array.from(new Set<number>(g.index!.array.slice(0,g.drawRange.count)))
    return {mesh,ids}
  })
  const p=v()
  return (boxes:Relief[])=>{
    let depth=0
    h.root.updateMatrixWorld(true)
    for(const {mesh,ids} of groups)for(let i=0;i<ids.length;i+=19) {
      mesh.getVertexPosition(ids[i],p).applyMatrix4(mesh.matrixWorld)
      for(const b of boxes)depth=Math.max(depth,Math.min(p.x-b.u0,b.u1-p.x,p.y-b.y0,b.y1-p.y,b.depth-p.z))
    }
    return depth
  }
}

test('clear a planter, grille and appliance on ascent, descent and wall runs with a continuous hip path',()=>{
  const h=createHero()
  try {
    const measure=probe(h)
    const planter=[panel(5.1,5.31,.3485),panel(5.24,5.36,.394),panel(5.16,6.4,.245)]
    const air=[panel(5.05,5.49,.265,.38),panel(5.12,5.43,.28,.31)]
    const routes:[Relief[],number,number,number,number][]=[
      [planter,0,3,0,5.5],[air,0,3,0,8],[planter,0,5.72,0,-3.4],
      [planter,-3.71,4.42,12.5,-.27],[planter,3.71,4.42,-12.5,-.27],
    ]
    for(const [boxes,x,y,dx,dy] of routes) {
      const run=!!dx
      const pose={...base,wallRunning:run,velocity:v(dx,dy),grip:wall(boxes)}
      const hip=h.root.getObjectByName('pelve')!
      let prev=0,closest=Infinity,max=0
      h.root.rotation.y=run?-Math.sign(dx)*Math.PI/2:0
      for(let i=0;i<54;i++) {
        pose.progress=i/120
        h.root.position.set(x+dx*i/60,y+dy*i/60,.32)
        if(!i)h.update(0,{...pose,cut:true})
        h.update(1/60,pose)
        const z=hip.getWorldPosition(v()).z
        if(i)assert.ok(Math.abs(z-prev)<(run?.135:.076),'hip depth jump at '+i)
        max=Math.max(max,z)
        closest=Math.min(closest,z)
        prev=z
        if(i%2===0)assert.ok(measure(boxes)<.012,'contact at '+i+' moving '+dx+','+dy)
      }
      assert.ok(max-closest>.12)
    }
  }finally{h.dispose()}
})
