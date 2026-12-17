import type { BufferGeometry } from 'three'
import { Batch, Tile } from './geometry.ts'
import type { terminals } from './port.ts'

type Terminal = typeof terminals[number]
type Distance = (x:number,z:number)=>number

// Bake a short, diffuse contact falloff into the existing slab vertices.
// Only the silhouettes need subdivisions. Skip concrete hidden inside solids.
function pave(batch:Batch,x:number,z:number,w:number,d:number,y:number,distance:Distance){
  const nx=Math.ceil(w/2),nz=Math.ceil(d/2),sx=w/nx,sz=d/nz
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const a=x-w*.5+i*sx,b=z-d*.5+j*sz
    const gap=distance(a+sx*.5,b+sz*.5)
    if(gap < -1.5)continue
    const n=gap<1.05?3:gap<2.15?2:1
    for(let u=0;u<n;u++)for(let v=0;v<n;v++){
      batch.floor(a+(u+.5)*sx/n,y,b+(v+.5)*sz/n,sx/n,sz/n,0xc3b7a3,Tile.Slab)
    }
  }
}

function dockGap(terminal:Terminal,x:number,z:number){
  let gap=100
  for(const [a,b] of terminal.cargo)
    gap=Math.min(gap,Math.max(Math.abs(x-a)-3.05,Math.abs(z-b-2.53)-3.74))
  for(const [a,b] of terminal.silos)gap=Math.min(gap,Math.hypot(x-a,z-b)-5.31)
  for(const [a,b,span] of terminal.cranes)
    gap=Math.min(gap,Math.max(Math.abs(x-a)-span*.4,Math.abs(z-b)-9.7))
  return gap
}
const trackGap=(x:number,z:number)=>Math.max(Math.abs(Math.abs(x)-6.2)-1.78,Math.abs(z)-7.36)

export function quay(batch:Batch,terminal:Terminal){
  pave(batch,...terminal.dock,.373,(x,z)=>dockGap(terminal,x,z))
}

export function rails(batch:Batch,x:number,z:number,span:number){
  // Only two rectangular footprints here. Long strips between their edges
  // capture the contact gradient without tessellating the entire apron.
  const paired=(a:number[])=>[...a.map(t=>-t).reverse(),...a]
  const xs=paired([2.8,3.72,4.13,4.42,4.83,7.57,7.98,8.27,8.68,9.6,span*.4])
  const zs=paired([6.95,7.36,7.65,8.06,8.98,9.7])
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++)
    batch.floor(x+(xs[i]+xs[i-1])*.5,.77,z+(zs[j]+zs[j-1])*.5,
      xs[i]-xs[i-1],zs[j]-zs[j-1],0xc3b7a3,Tile.Slab)
}

export function finishQuay(batch:Batch,terminal:Terminal){
  const geometry:BufferGeometry=batch.finish()!
  const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv'),rgb=geometry.getAttribute('color')
  const [cx,cz]=terminal.dock
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(Math.abs(y-.373)>.0001 && Math.abs(y-.77)>.0001)continue
    if(Math.floor(uv.getX(i)/128)!==Tile.Slab)continue
    const x=p.getX(i),z=p.getZ(i)
    let distance=100
    if(y<.5)distance=dockGap(terminal,x,z)
    else for(const [a,b] of terminal.cranes)distance=Math.min(distance,trackGap(x-a,z-b))
    const contact=1-.69*Math.exp(-2.6*Math.max(distance,0))
    rgb.setXYZ(i,rgb.getX(i)*contact,rgb.getY(i)*contact,rgb.getZ(i)*contact)
    // Keep tile boundaries continuous across both adjoining deck heights.
    uv.setXY(i,Tile.Slab*128+32+(x-cx)*.25,32-(z-cz)*.25)
  }
  return geometry
}
