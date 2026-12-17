import {
  BufferGeometry, Float32BufferAttribute, Group, InstancedMesh,
  Frustum, Matrix4, MeshBasicMaterial, Sphere, Vector3, type PerspectiveCamera,
} from 'three'
import type { CityLayout, Quality, Queries } from '../contracts.ts'
import { gulls } from './gulls.ts'
import { walkerDepth, walkerMaterial, walkers } from './people.ts'
import { populate, stroll } from './walks.ts'

const nearRange: Record<Quality, number> = {low:6,medium:8,high:9.5,ultra:21}
const farRange: Record<Quality, number> = {low:41,medium:60,high:75,ultra:108}

function footprints(capacity: number) {
  const shape = new BufferGeometry()
  const xyz:number[]=[], color:number[]=[], index:number[]=[]
  // Fade with distance from the feet. The upper lobes follow the afternoon sun.
  function lobe(along:number,length:number,width:number,density:number) {
    const center = xyz.length/3
    xyz.push(.748*along,0,.664*along)
    color.push(.008,.013,.024,density)
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6
      const u=along+length*Math.sin(a), v=width*Math.cos(a)
      xyz.push(.748*u-.664*v,0,.664*u+.748*v)
      color.push(.008,.013,.024,0)
      index.push(center,center+1+i,center+1+(i+1)%12)
    }
  }
  lobe(0,.51,.43,.7)
  lobe(.79,1.24,.34,.45)
  lobe(1.68,.87,.41,.33)
  shape.setAttribute('position',new Float32BufferAttribute(xyz,3))
  shape.setAttribute('color',new Float32BufferAttribute(color,4))
  shape.setIndex(index)
  const material=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
  const shadows=new InstancedMesh(shape,material,capacity)
  shadows.name='Sombras de contato'
  shadows.frustumCulled=false
  shadows.count=0
  return shadows
}

export function createLife(layout: CityLayout, world: Queries) {
  const root = new Group()
  root.name='Vida de Porto Âmbar'
  const residents=populate(layout,world)
  const detailed=new Uint8Array(residents.length)
  const close=walkerMaterial(true),far=walkerMaterial(false),depth=walkerDepth()
  const groups=Array.from({length:8},(_,i)=>{
    const kind=i%4
    const batch=walkers(kind,i<4,i<4 ? close : far,residents.filter(p=>p.kind===kind).length)
    if(i<4) batch.mesh.customDepthMaterial=depth
    return batch
  })
  const birds=gulls(layout,world)
  const shade=footprints(residents.length*2)
  const last=new Vector3()
  const matrix=new Matrix4()
  const view=new Frustum(), bounds=new Sphere()
  let initialized=false
  for (const group of groups) root.add(group.mesh)
  root.add(shade,birds.mesh)
  return {
    root,
    // compileAsync traverses material, not customDepthMaterial. The first
    // street-level walker would otherwise link its shadow during traversal.
    // Submit the shared variant alongside the city, before awaiting the GPU.
    prepareShadows<T>(compile:(caster:InstancedMesh)=>T):T {
      const proxy=new InstancedMesh(groups[0].mesh.geometry,depth,0)
      proxy.visible=false
      try {
        return compile(proxy)
      } finally {
        proxy.dispose()
      }
    },
    update(dt:number, time:number, camera:Vector3|PerspectiveCamera, player:Vector3, inCombat:boolean, quality:Quality) {
      dt=Number.isFinite(dt) ? Math.min(.1,Math.max(0,dt)) : 0
      const project='isPerspectiveCamera' in camera
      const eye=project ? camera.position : camera
      const fov=project ? camera.fov : 56
      if(project) view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const moved=player.distanceToSquared(last)
      const rush=initialized && dt>0 && moved>(dt*4.29)**2 && moved<(dt*37)**2
      const simulate=!initialized || dt>0
      initialized=true
      last.copy(player)
      // A long lens keeps faces readable farther down the street. Keep a small
      // overlap so a resident walking past the cutoff doesn't flicker.
      const zoom=quality==='ultra' && fov<56 ? Math.min(2.25,.53171/Math.tan(fov*Math.PI/360)) : 1
      const near=nearRange[quality]*zoom, far2=farRange[quality]**2
      const near2=near**2, hold2=(near*1.12)**2
      shade.count=0
      for (let i=0;i<groups.length;i++) groups[i].mesh.count=0
      for (let i=0;i<residents.length;i++) {
        const p=residents[i]
        if(simulate) stroll(p,dt,player,inCombat,rush)
        const d=p.position.distanceToSquared(eye)
        const useDetail=d<(detailed[i]?hold2:near2)
        detailed[i]=+useDetail
        if (d>far2) continue
        if(project) {
          // All residents keep walking, including those just behind the eye.
          // Nearby bounds also enclose the foot-to-shadow span for the fixed sun.
          bounds.center.set(p.position.x,p.position.y+.93,p.position.z)
          bounds.radius=1.42
          if(!view.intersectsSphere(bounds)) {
            if(!useDetail) continue
            bounds.center.set(p.position.x+1.18,p.position.y+.06,p.position.z+1.04)
            bounds.radius=2.24
            if(!view.intersectsSphere(bounds)) continue
          }
        }
        const batch=groups[p.kind+(useDetail ? 0 : 4)]
        batch.add(p,time)
        if(useDetail) {
          const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
          for(let j=0;j<2;j++) {
            const x=(j===0 ? -1 : 1)*(.091-(.024+.017*p.sprint)*p.effort)*p.size.x
            const z=(batch.contacts[j]-.046)*p.size.z
            const contact=1-batch.contacts[2+j]*(.43+.26*p.sprint)
            matrix.makeScale(.43*contact,1,.53*contact).setPosition(p.position.x+x*cos+z*sin,.043,p.position.z+z*cos-x*sin)
            shade.setMatrixAt(shade.count++,matrix)
          }
        } else if (d<48*48) {
          matrix.makeScale(p.size.y,1,p.size.y).setPosition(p.position.x,.046,p.position.z)
          shade.setMatrixAt(shade.count++,matrix)
        }
      }
      for (let i=0;i<groups.length;i++) groups[i].commit()
      shade.visible=shade.count>0
      shade.instanceMatrix.needsUpdate=true
      birds.update(dt,time,player,eye,quality,project?view:undefined)
    },
    dispose() {
      for (const {mesh} of groups) {
        mesh.dispose()
        mesh.geometry.dispose()
      }
      close.dispose()
      far.dispose()
      depth.dispose()
      birds.dispose()
      shade.geometry.dispose()
      shade.material.dispose()
      shade.dispose()
      root.clear()
    },
  }
}
