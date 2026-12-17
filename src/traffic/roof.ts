import type { BufferGeometry } from 'three'
import type { Model } from './drivers.ts'

const step=.0125
const mix=(x:number,a:number,b:number)=>a+x*(b-a)

/** Rasterize only the standing surface from the near mesh. Each car of the
 * same model shares one centimetre-scale table. Leave the taxi sign, boxes
 * and bonnet to their dedicated supports. */
export function roofHeight(g:BufferGeometry,m:Model) {
  const dx=m.width*.5,dz=m.cabinFront
  const w=Math.ceil(m.width/step)+1,h=Math.ceil((dz-m.cabinRear)/step)+1
  const data=new Int8Array(w*h).fill(-77)
  const p=g.getAttribute('position').array,ind=g.index!.array
  const off=m.roof-.022
  for(let j=0;j<ind.length;j+=3) {
    const a=ind[j]*3,b=ind[j+1]*3,c=ind[j+2]*3
    const top=Math.max(p[a+1],p[b+1],p[c+1])-off
    if(top<-.077 || top>.078)continue
    const lx=Math.max(0,Math.ceil((Math.min(p[a],p[b],p[c])+dx)/step))
    const rx=Math.min(w-1,Math.floor((Math.max(p[a],p[b],p[c])+dx)/step))
    const fz=Math.max(0,Math.ceil((Math.min(p[a+2],p[b+2],p[c+2])+dz)/step))
    const bz=Math.min(h-1,Math.floor((Math.max(p[a+2],p[b+2],p[c+2])+dz)/step))
    const ex=p[b]-p[a],ez=p[b+2]-p[a+2],fx=p[c]-p[a],fz2=p[c+2]-p[a+2]
    const area=ex*fz2-fx*ez
    if(Math.abs(area)<1e-9)continue
    for(let z=fz;z<=bz;z++)for(let x=lx;x<=rx;x++){
      const u=x*step-dx-p[a],v=z*step-dz-p[a+2]
      const i=(u*fz2-v*fx)/area,k=(v*ex-u*ez)/area
      if(i< -1e-6 || k< -1e-6 || i+k>1.000001)continue
      const height=p[a+1]-off+i*(p[b+1]-p[a+1])+k*(p[c+1]-p[a+1])
      data[w*z+x]=Math.max(data[w*z+x],Math.round(height*1000))
    }
  }
  return (x:number,z:number)=>{
    const u=Math.min(w-1,Math.max(0,(x+dx)/step))
    const v=Math.min(h-1,Math.max(0,(z+dz)/step))
    const a=Math.min(w-2,Math.floor(u)),b=Math.min(h-2,Math.floor(v))
    const i=b*w+a
    return .001*mix(v-b,mix(u-a,data[i],data[i+1]),mix(u-a,data[i+w],data[i+w+1]))
  }
}
