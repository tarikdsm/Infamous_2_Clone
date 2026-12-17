import { strict as assert } from 'node:assert'
import { SkinnedMesh, Vector3 } from 'three'
import { planCity } from '../../src/city/layout.ts'
import { Batch } from '../../src/city/geometry.ts'
import { architecture } from '../../src/city/buildings.ts'
import { createHero } from '../../src/hero/index.ts'
import { CollisionWorld, MotionController } from '../../src/motion/index.ts'
import { Presentation } from '../../src/render/pose.ts'
import { idle } from '../../tests/motion.fixtures.ts'

// Both runs use the same geometry and 120 Hz controller. Suppress only
// the optional surface profile in the reference animation.
const routes=[
  ['floreira',201,-18.75,48,-1,4.62],
  ['ar condicionado',201,-17.14,48,-1,5.08],
  ['grade',201,-8.25,48,-1,7.54],
  ['grade e vaso',201,-15.25,72,1,4.81],
  ['vaso alto',201,-11.75,48,-1,7.33],
  ['luminária',288,88.97,-48,1,5.09],
] as const
const {buildings,layout}=planCity()
for(const b of buildings)if(routes.some(r=>r[1]===b.solid.id)){
  architecture({solid:new Batch(),nearby:new Batch(),detail:new Batch()},b)
}
const world=new CollisionWorld(layout)
const h=createHero()
h.setHeadStyle('trancas')
h.setFaceStyle('livre')
const parts:{mesh:SkinnedMesh,ids:number[],bones:string[]}[]=[]
h.root.traverse(m=>{
  if(!(m instanceof SkinnedMesh))return
  const g=m.geometry,{skinWeight:w,skinIndex:index}=g.attributes
  const ids=Array.from(new Set<number>(g.index!.array.slice(0,g.drawRange.count)))
  const bones=ids.map(i=>m.skeleton.bones[w.getX(i)>=.5?index.getX(i):index.getY(i)].name)
  parts.push({mesh:m,ids,bones})
})
const point=new Vector3()
function analyze(route:typeof routes[number],useProfile:boolean,hz:number,skip:number){
  const [,id,x,z,n,y]=route
  const a=new MotionController(world),view=new Presentation(a)
  const panels=layout.solids.find(b=>b.id===id)!.relief!.filter(r=>r.nz===n&&
    r.u0<n*x+1 && r.u1>n*x-1 && r.y0<y+1.95 && r.y1>y-1.95)
  assert.ok(panels.length)
  a.teleport(point.set(x,y>6?3.04:1.55,z+n*.354),undefined,n===1?0:Math.PI)
  view.reset()
  const move=new Vector3(0,0,-n),input={...idle,sprint:true,move,look:move}
  let elapsed=0,samples=0,contacts=0,frames=0,affected=0,deep=0,worst=0,worstAt=''
  const counts:Record<string,number>={}
  const positions:string[]=[]
  for(let i=0;i<2*hz;i++){
    elapsed+=1/hz
    while(elapsed>=1/120){
      view.beforeTick()
      a.step(input,1/120)
      elapsed-=1/120
    }
    const shown=view.sample(elapsed*120)
    h.root.position.copy(shown.pos)
    h.root.rotation.y=n===1?0:Math.PI
    const grip=a.grip
    h.update(1/hz,{mode:a.mode,grip:!grip||useProfile?grip:{...grip,relief:undefined},
      velocity:a.vel,support:a.support,progress:a.progress,cut:i===0,charge:1})
    positions.push(a.mode+' '+a.pos.toArray().join(','))
    if(shown.pos.y>y+.29)break
    if(a.mode!=='climb'||shown.pos.y<y-1.86)continue
    assert.equal(grip?.id,id)
    const surfaces=panels.filter(r=>r.y0<shown.pos.y+2.15 && r.y1>shown.pos.y-.13)
    h.root.updateMatrixWorld(true)
    frames++
    let any=false
    for(const {mesh,ids,bones} of parts){
      for(let j=0;j<ids.length;j+=skip){
        samples++
        mesh.getVertexPosition(ids[j],point).applyMatrix4(mesh.matrixWorld)
        const u=point.x*n,v=point.y,d=(point.z-z)*n
        // Distance to the nearest exposed face of the conservative
        // rectangular envelope. Its back is flush with the building.
        let hit=0
        for(const b of surfaces){
          if(u<=b.u0||u>=b.u1||v<=b.y0||v>=b.y1||d>=b.depth)continue
          hit=Math.max(hit,Math.min(u-b.u0,b.u1-u,v-b.y0,b.y1-v,b.depth-d))
        }
        if(hit<=.001)continue
        any=true
        contacts++
        if(hit>.025)deep++
        const part=bones[j].split('.')[0]
        counts[part]=(counts[part]??0)+1
        if(hit>worst){
          worst=hit
          worstAt=bones[j]+' @ '+shown.pos.y.toFixed(2)
        }
      }
    }
    if(any)affected++
  }
  assert.ok(frames>=hz*.15)
  const pieces=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([p,c])=>p+' '+c)
  return {positions,metrics:{frames,samples,contacts,deep,affected,mm:+(1000*worst).toFixed(2),worstAt,pieces}}
}

const wide=process.argv.includes('--all')
const skip=process.argv.includes('--quick')?11:1
const total=[0,0],deep=[0,0]
try{
  for(const hz of wide?[30,60,120,165]:[60])for(const route of routes){
    const before=analyze(route,false,hz,skip),after=analyze(route,true,hz,skip)
    assert.deepEqual(after.positions,before.positions)
    const pair=[before.metrics,after.metrics]
    for(let i=0;i<2;i++){
      total[i]+=pair[i].contacts
      deep[i]+=pair[i].deep
    }
    console.log(JSON.stringify({route:route[0],hz,pair}))
    assert.equal(after.metrics.deep,0,route[0]+' '+hz+' Hz')
    assert.ok(after.metrics.contacts < before.metrics.contacts*.01,route[0]+' '+hz+' Hz')
  }
  console.log(JSON.stringify({total,deep}))
}finally{h.dispose()}
