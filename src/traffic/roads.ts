import { Vector3 } from 'three'
import type { CityLayout, Queries } from '../contracts.ts'

export interface Track {
  name: string
  x: Float32Array
  z: Float32Array
  dx: Float32Array
  dz: Float32Array
  turn: Float32Array
  length: number
  stops: number[]
}

export interface Point {
  x: number
  z: number
  dx: number
  dz: number
  turn: number
}

const plans: [string,number,number,number,number][] = [
  ['Mercado',-80,0,0,80],
  ['Cais',40,0,120,80],
  ['Farol',-80,-120,80,-40],
  ['Palmeiras',-160,-120,-120,80],
  ['Terminal',120,-120,160,-40],
  ['Orla',-120,120,120,160],
]

const blend=(x:number)=>{
  const v=Math.max(0,Math.min(1,x))
  return v*v*(3-2*v)
}

// A lane inside each rectangle. Opposite sides of a block belong to a single circuit.
export function roads(city:CityLayout, world:Queries) {
  const parked=city.solids.filter(s=>s.kind==='vehicle' && s.min.y<.1)
  const tracks:Track[]=[]
  const at = new Vector3()
  for (const [name,x0,z0,x1,z1] of plans) {
    if (x0<city.bounds.minX || z0<city.bounds.minZ || x1>city.bounds.maxX || z1>city.bounds.maxZ) continue
    const curve=4.6, lane=1.14
    const px:number[]=[], pz:number[]=[], bend:number[]=[], stops:number[]=[]
    const xs=[x0,x1,x1,x0],zs=[z0,z0,z1,z1]
    let clear=true
    for (let i=0;i<4;i++) {
      const j=(i+1)%4
      const fx=Math.sign(xs[j]-xs[i]),fz=Math.sign(zs[j]-zs[i])
      const nx=-fz,nz=fx
      const span=Math.abs(xs[j]-xs[i])+Math.abs(zs[j]-zs[i])
      const inset=lane+curve, straight=span-2*inset, count=Math.round(straight/.36)
      const base=px.length
      // Marked approaches require a full stop ahead of the crosswalk.
      for(let distance=40;distance<=span;distance+=40) {
        const jx=xs[i]+distance*fx, jz=zs[i]+distance*fz
        if((jx+jz)%80===0) stops.push(base+Math.round(count*(distance-10.15-inset)/straight))
      }
      for(let k=0;k<count;k++) {
        const along=inset+straight*k/count
        const x=xs[i]+fx*along, z=zs[i]+fz*along
        let offset=lane
        for (let p=0;p<parked.length;p++) {
          const {min,max}=parked[p]
          const across=nx>0 ? min.x-x : nx<0 ? x-max.x : nz>0 ? min.z-z : z-max.z
          if(across<0 || across>=lane+1.22) continue
          const gap=fx ? Math.max(min.x-x,x-max.x) : Math.max(min.z-z,z-max.z)
          const taper=blend((8.2-gap)/5)
          offset=Math.min(offset,lane+taper*(across-1.22-lane))
        }
        px.push(x+nx*offset)
        pz.push(z+nz*offset)
        bend.push(0)
      }
      const arcCount=Math.round(curve*Math.PI/2/.36)
      for(let k=0;k<arcCount;k++) {
        const a=k/arcCount*Math.PI/2
        const side=inset-curve*Math.cos(a), before=inset-curve*Math.sin(a)
        px.push(xs[j]-fx*before+nx*side)
        pz.push(zs[j]-fz*before+nz*side)
        bend.push(1)
      }
    }
    const n=px.length, dx=new Float32Array(n), dz=new Float32Array(n)
    for(let i=0;i<n;i++) {
      const j=(i+1)%n,k=(i+n-1)%n
      const vx=px[j]-px[k],vz=pz[j]-pz[k],norm=Math.hypot(vx,vz)
      dx[i]=vx/norm
      dz[i]=vz/norm
      // Five overlapping probes cover a van, including its overhang in bends.
      for (let k=-2;k<=2;k++) {
        const a=k*.996
        at.set(px[i]+dx[i]*a,0,pz[i]+dz[i]*a)
        if(!world.canStand(at,1.12,2.48) || world.groundAt(at.x,at.z,.05)?.y!==0) {
          clear=false
          break
        }
      }
      if(!clear) break
    }
    if (!clear) continue
    tracks.push({name,x:new Float32Array(px),z:new Float32Array(pz),dx,dz,
      turn:new Float32Array(bend),length:n*.36,stops:stops.map(i=>i*.36)})
  }
  return tracks
}

export function sample(track:Track,d:number,out:Point) {
  const n=track.x.length, t=((d/track.length)%1+1)%1*n
  const i=Math.floor(t),j=(i+1)%n,a=t-i,b=1-a
  out.x=b*track.x[i]+a*track.x[j]
  out.z=b*track.z[i]+a*track.z[j]
  out.dx=b*track.dx[i]+a*track.dx[j]
  out.dz=b*track.dz[i]+a*track.dz[j]
  out.turn=b*track.turn[i]+a*track.turn[j]
}
