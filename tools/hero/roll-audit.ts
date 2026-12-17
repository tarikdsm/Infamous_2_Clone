import { strict as assert } from 'node:assert'
import { SkinnedMesh, Vector3 } from 'three'
import type { Hero, HeroPose } from '../../src/contracts.ts'
import { createHero } from '../../src/hero/index.ts'
import { rollDuration as dtRoll } from '../../src/motion/landing.ts'

type Head=Hero['headStyle']
const near=(t:number,target:number)=>Math.abs(t-target)<.009
const margin=.006

/** Read the actual visible triangles, including the selected hair and
 * clothing. The unused end of a wardrobe slot is not part of the pose. */
export function rollSweep(h:Hero,hz:number,right:boolean,head:Head,wet:boolean,full=false) {
  h.setHeadStyle(head)
  h.setFaceStyle('filtro')
  const probe=new Vector3()
  const parts:{mesh:SkinnedMesh,ids:number[],bone:string[]}[]=[]
  h.root.traverse(object=>{
    if(!(object instanceof SkinnedMesh))return
    const g=object.geometry
    const {skinWeight,skinIndex}=g.attributes
    const ids=Array.from(new Set<number>(g.index!.array.slice(0,g.drawRange.count)))
    const bone=ids.map(i=>object.skeleton.bones[skinWeight.getX(i)>=.5?skinIndex.getX(i):skinIndex.getY(i)].name)
    parts.push({mesh:object,ids,bone})
  })
  const dt=1/hz
  const pose:HeroPose={mode:'ground',cut:true,velocity:new Vector3(0,0,-10.8),storm:+wet,charge:1,progress:0}
  function advance(count:number) {
    for(let i=0;i<count;i++){
      h.update(dt,pose)
      pose.cut=false
    }
  }
  if(right)advance(Math.round(.125*hz))
  pose.mode='air'
  if(right){
    pose.velocity.y=10.7
    advance(Math.round(.275*hz))
  }
  pose.velocity.y=-21
  advance(Math.round(.525*hz))
  const leftZ=h.sockets.leftFoot.getWorldPosition(probe).z
  assert.equal(leftZ>h.sockets.rightFoot.getWorldPosition(probe).z,right,'boot selection at '+hz)
  pose.mode='ground'
  pose.velocity.y=0
  pose.landingSpeed=21
  let floor=Infinity,scalp=Infinity,hair=Infinity,sash=Infinity,hand=Infinity,boot=Infinity
  let active=0,samples=0,frames=0,lowest=''
  for(let i=0;i<=Math.floor(hz*dtRoll);i++){
    const t=pose.roll=i/(hz*dtRoll)
    h.update(dt,pose)
    pose.landingSpeed=undefined
    if(!full && ![.219,.309,.42,.445,.491,.516,.557,.667,.768,.942].some(f=>near(t,f)))continue
    h.root.updateMatrixWorld(true)
    frames++
    let low=Infinity
    for(const {mesh,ids,bone} of parts){
      samples+=ids.length
      for(let j=0;j<ids.length;j++){
        const y=mesh.getVertexPosition(ids[j],probe).applyMatrix4(mesh.matrixWorld).y
        low=Math.min(low,y)
        if(y<floor){floor=y;lowest=bone[j]+' @ '+t.toFixed(3)}
        if(y>.21)continue
        const n=bone[j]
        if(n==='capuz'||n==='pescoço')scalp=Math.min(scalp,y)
        if(n.startsWith('trança'))hair=Math.min(hair,y)
        if(n.startsWith('faixa'))sash=Math.min(sash,y)
        if(n.startsWith('bota'))boot=Math.min(boot,y)
        if(n.startsWith('dedos')||n.startsWith('punho'))hand=Math.min(hand,y)
      }
    }
    assert.ok(Number.isFinite(low))
    if(t>.19&&t<.9&&low<.016)active++
  }
  assert.ok(floor>=-margin,head+' '+hz+' Hz '+lowest+' y='+floor)
  assert.ok(scalp>.027&&sash>=-margin&&hair>=-margin,'head and accessories '+[scalp,sash,hair])
  assert.ok(active>=2&&hand<.018&&boot<.018,'contact '+[active,hand,boot])
  return {floor,scalp,hair,sash,hand,boot,active,samples,frames,lowest}
}

if(process.argv[1]?.endsWith('roll-audit.ts')){
  const h=createHero()
  try{
    const all=process.argv.includes('--all')
    const heads:Head[]=all?['capuz','trancas','visor','lenco']:['trancas']
    const min={floor:1,scalp:1,hair:1,sash:1,hand:1,boot:1}
    let samples=0,frames=0,runs=0,lowest=''
    for(const hz of (all?[30,60,120,165]:[120]))for(const right of [false,true])for(const head of heads)for(const wet of [false,true]){
      const r=rollSweep(h,hz,right,head,wet,true)
      if(r.floor<min.floor)lowest=[hz,right?'D':'E',head,wet?'rain':'dry',r.lowest].join(' ')
      for(const k of Object.keys(min) as (keyof typeof min)[])min[k]=Math.min(min[k],r[k])
      samples+=r.samples;frames+=r.frames;runs++
    }
    console.log({runs,frames,samples,min,lowest})
  }finally{h.dispose()}
}
