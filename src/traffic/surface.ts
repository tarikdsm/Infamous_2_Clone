import type { Point3, Shell } from './shapes.ts'

export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const clamp=(t:number)=>Math.min(1,Math.max(0,t))
export function ease(from:number,to:number,value:number) {
  const f=clamp((value-from)/(to-from))
  return f*f*(3-2*f)
}

/** Segmented profiles. To preserve intentional creases, the stations on
 * either side of a fold remain distinct. */
export function section(keys:number[],samples:number[],x:number) {
  let i=1
  while(i+1<keys.length && keys[i]<x)i++
  return mix(samples[i-1],samples[i],clamp((x-keys[i-1])/(keys[i]-keys[i-1])))
}

export const lerp=(a:Point3,b:Point3,t:number):Point3=>[
  mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),
]

/** Sweep a narrow band along an arbitrary 3D curve. The axial basis is
 * defined by the panel normal, keeping the highlight continuous at joins. */
export function bead(s:Shell,color:number,n:number,path:(u:number)=>Point3,
  radius:number,ref:Point3,steps=6,flat=1,cap=false) {
  const line=Array.from({length:n+1},(_,i)=>path(i/n))
  const [rx,ry,rz]=ref
  const basis=line.map((p,i)=>{
    const b=line[Math.min(n,i+1)],a=line[Math.max(0,i-1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const x=ry*dz-rz*dy,y=rz*dx-rx*dz,z=rx*dy-ry*dx
    const k=radius/Math.hypot(x,y,z)
    return [x*k,y*k,z*k]
  })
  const point=(i:number,j:number):Point3=>{
    const [x,y,z]=line[j],b=basis[j]
    const round=cap&&j===n?.57:1
    const theta=i*2*Math.PI/steps,t=radius*flat*Math.cos(theta)*round,k=Math.sin(theta)*round
    return [x+rx*t+b[0]*k,y+ry*t+b[1]*k,z+rz*t+b[2]*k]
  }
  s.surface(color,steps,n,point,true)
  if(cap)s.face(color,Array.from({length:steps},(_,i)=>point(i,n)))
}

/** A shallow panel with rolled top and bottom corners. Horizontal cuts
 * converge toward the ends without creating zero-area fans. */
export type Patch=(u:number,v:number)=>Point3
export function patch(s:Shell,c:number,fn:Patch,n=8,round=.11,flip=false) {
  s.surface(c,n,4,(i,j)=>{
    const u=i/n, v=[0,.08,.5,.92,1][j]
    const margin=round*[1,.33,0,.33,1][j]
    return fn(mix(margin,1-margin,u),v)
  },false,flip)
}
