import type { Site, Style } from './layout.ts'

interface Ledge {
  center:number
  width:number
  depth:number
  low:number
  high:number
}

export const sides = [[0,1],[1,0],[0,-1],[-1,0]] as const

/** A single footprint shared by the striped canopy and the contact solver. */
export function awnings(lot:Site<Style>,span:number,nz:number) {
  const {type,solid:{id,min}}=lot
  const market=type==='market'
  if (min.y!==0 || ['clock','beacon','office','hotel','mill'].includes(type) ||
    (!market && span<=10) || (!market && type!=='print' && id%4===2)) return []
  const count=Math.max(2,Math.floor(span/3.7)),spacing=span/count
  const result:Ledge[]=[]
  for(let i=0;i<count;i+=market?1:2) {
    // Keep the loading bay opposite Aurora clear, even for a walking approach.
    const pane=lot.x===-100 && lot.z===-100 && nz===1 && i===2 ? 1 : i
    result.push({center:(pane+.5-count/2)*spacing,width:.9*spacing,depth:.7,low:2.35,high:2.88})
  }
  return result
}

export function canopy(lot:Site<Style>,span:number,nx:number,nz:number):Ledge|null {
  if (lot.solid.min.y!==0 || (lot.type!=='office' && lot.type!=='hotel')) return null
  return {center:(nx+nz>0?-1:1)*span*.27,width:span*.325,depth:.74,low:2.42,high:2.58}
}

export function ledges(buildings:Site<Style>[],place:(x:number,z:number,w:number,d:number,h:number,y:number)=>void) {
  for(const b of buildings) for(const [nx,nz] of sides){
    const span=nx?b.d:b.w, length=nx?b.w:b.d
    const projections=awnings(b,span,nz), porch=canopy(b,span,nx,nz)
    if(porch) projections.push(porch)
    for(const {center,width,depth,low,high} of projections) {
      const reach=(length+depth)/2
      place(b.x+nx*reach+nz*center,b.z+nz*reach-nx*center,
        nx?depth:width,nx?width:depth,high-low,low)
    }
  }
}
