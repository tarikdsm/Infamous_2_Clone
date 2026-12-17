import { Batch, TAU, Tile, type Point } from './geometry.ts'
import { randomStream } from './layout.ts'
import { arcs, coastline, landPoint } from './ranges.ts'

const pigments = [0xf5d196,0xd6e1dc,0xe7dfb8,0xdb8b65,0xaad1c6,0x7bb3b4,0xe9c993]
const roofs = [0xbe5436,0xe87a43,0x983e2d,0xbd7653,0xb46d43,0x767d72]

function position(a: number, radius: number, height: number): Point {
  return [Math.sin(a)*radius,height,-Math.cos(a)*radius]
}

function shorePalm(batch: Batch, a: number, radius: number, rng: () => number) {
  const base = position(a,radius,.2)
  const crown = position(a+(rng()-.5)*.006,radius-1.04,5+rng()*4.1)
  batch.tube(base,crown,.2,0x463e2e,4,.11)
  for(let i=0;i<8;i++) {
    const b = TAU*i/8+a, w = .46+rng()*.23
    const tip = 1.91+rng()*.97
    const p = (t: number, u: number, y: number): Point => [
      crown[0]+Math.sin(b)*t+Math.cos(b)*u,crown[1]+y,
      crown[2]-Math.cos(b)*t+Math.sin(b)*u]
    const h = .28+rng()*.61
    const end = p(tip,0,h-rng()*1.9)
    const left = p(tip*.5,w,h), right = p(tip*.5,-w,h)
    const green = i%2 ? 0x688140 : 0x435c34
    batch.quad(crown,left,end,right,green)
    batch.quad(crown,right,end,left,0x344f38)
  }
}

function outcrop(batch: Batch, a: number, rng: () => number) {
  const size = 1.7+rng()*3.1
  for(let i=0;i<6;i++){
    const angle = a+.008*(i-3)
    const r = coastline(angle)-rng()*6.7
    const s = size*(1.-Math.abs(i-2.5)*.19)*(.56+rng()*.5)
    const low = position(angle,r,-3.42)
    const crest = position(angle-.0016,r+.26,-2.58+s*.76)
    batch.tube(low,crest,s, i%3 ? 0x918571 : 0xb9ae95,5,s*.56,true,Tile.Slab)
  }
}

/** A quay follows the contour of the bay. Its exposed edge extends into the
 * water. The rear lip runs into the low forest and covers the whole inlet. */
function quay(batch: Batch, a: number, b: number, rng: () => number) {
  const ar = coastline(a)-8, br = coastline(b)-8
  const p = position(a,ar,.28), q = position(b,br,.28)
  batch.quad(position(a,ar,-4.7),position(b,br,-4.7),q,p,0x767768)
  batch.quad(p,q,position(b,br+23,.28),position(a,ar+23,.28),0xb79165)
  batch.quad(position(a,ar,.22),position(b,br,.22),position(b,br,.67),
    position(a,ar,.67),0xefd4aa)
  for(const [sign,r,angle] of [[-1,ar,a],[1,br,b]] as const) {
    const low = position(angle,r,-4)
    const high = position(angle,r,.28)
    const lowBack = position(angle,r+22,-4)
    const highBack = position(angle,r+22,.28)
    if(sign<0) batch.quad(lowBack,low,high,highBack,0x73694d)
    else batch.quad(low,lowBack,highBack,high,0x766854)
    batch.tube(low,position(angle,r,.82),.31,0x4f5150,4)
  }
  if (rng()>.095) return
  const span = 8+rng()*13, t = (a+b)/2, k = (ar+br)*.5
  const half = .005
  batch.quad(position(t-half,k-span,.08),position(t+half,k-span,.08),
    position(t+half,k+6,.08),position(t-half,k+6,.08),0x966541)
  for(const side of [-1,1]){
    const v=t+side*half
    for(let j=1;j<5;j++){
      const r=k-span*j*.25
      batch.tube(position(v,r,-3.2),position(v,r,.53),.16,0x654633,4)
    }
  }
}

/** Front faces align with the water. Six-storey hotels cluster near the
 * seawall, while smaller homes follow the slope away from the waterfront. */
function house(batch: Batch, a: number, center: Point, wide: number, deep: number,
    storeys: number, rng: () => number) {
  const [x,y,z] = center, ca = Math.cos(a), sa = Math.sin(a)
  const p = (u: number, h: number, v: number): Point => [x+ca*u-sa*v,y+h,z+sa*u+ca*v]
  const pigment = pigments[Math.floor(rng()*pigments.length)]
  const columns = Math.max(2,Math.round(wide/2.1))
  const top = 2.48*storeys, w=wide/2,d=deep/2
  const style = storeys>=6 ? Tile.Modern : rng()<.51 ? Tile.Sash : Tile.Shutters
  const trim = storeys>=6 ? 0xd9d3a9 : 0xffe5bc
  const foundation = Math.min(y+3.4,13.4)
  for(const side of [-1,1]) {
    const i=w*side, k=d*side
    if(side>0){
      batch.quad(p(-w,-foundation,d),p(w,-foundation,d),p(w,0,d),p(-w,0,d),0x938675)
      batch.quad(p(-w,0,d),p(w,0,d),p(w,top,d),p(-w,top,d),pigment,style,columns,storeys,.47)
      batch.quad(p(-w-.18,top-.37,d+.03),p(w+.18,top-.37,d+.03),
        p(w+.18,top,d+.03),p(-w-.18,top,d+.03),trim)
    } else {
      batch.quad(p(w,-foundation,-d),p(-w,-foundation,-d),p(-w,top,-d),p(w,top,-d),pigment)
    }
    batch.quad(p(i,-foundation,k),p(i,-foundation,-k),p(i,0,-k),p(i,0,k),0x867866)
    batch.quad(p(i,0,k),p(i,0,-k),p(i,top,-k),p(i,top,k),pigment,style,columns,storeys,.53)
  }
  if(storeys>=6 || rng()<.19) {
    batch.quad(p(-w,top,d),p(w,top,d),p(w,top,-d),p(-w,top,-d),trim)
    batch.box(x,y+top+.64,z,w,1.28,d,0xd1cbb5)
    if(storeys>=6){
      for(let j=1;j<storeys;j++){
        const v=j*2.48
        batch.quad(p(-w,v-.17,d+.06),p(w,v-.17,d+.06),p(w,v+.11,d+.06),
          p(-w,v+.11,d+.06),0x645e51)
      }
      if(rng()<.37){
        batch.tube([x,y+top+.91,z],[x,y+top+5,z],.109,0x454341,4)
        batch.box(x,y+top+5,z,.35,.32,.35,0xff6e32,Tile.Luminaire)
      }
    }
  } else {
    const roof = roofs[Math.floor(rng()*roofs.length)], height = top + 1.1+rng()*.96
    for (const side of [-1,1]) {
      const i = (w+.23)*side, k=(d+.19)*side
      batch.quad(p(-i,top,k),p(i,top,k),p(i*.72,height,0),p(-i*.72,height,0),roof,Tile.Tiles,4,1,.63)
      batch.quad(p(i,top,k),p(i,top,-k),p(i*.72,height,-k*.02),p(i*.72,height,k*.02),
        roof,Tile.Tiles,3,1,.67)
    }
  }
}

export function settlement(arc: number) {
  const rng=randomStream(2536+arc*29), batch=new Batch()
  const greenery=randomStream(471+arc*109)
  const count=22
  for(let i=0;i<count;i++){
    const a=(arc+i/count)*TAU/arcs
    const b=(arc+(i+1)/count)*TAU/arcs
    const t=(a+b)/2
    const density = Math.cos(t*8+.45) + .76*Math.sin(t*13+.61) + .43*Math.cos(t*21)
    const harbor = density>-.38
    if (harbor) quay(batch,a,b,rng)
    if (harbor && greenery()<.32)
      shorePalm(batch,t,(coastline(a)+coastline(b))/2-4.94,greenery)
    if (!harbor && greenery()<.37) outcrop(batch,t,greenery)
    const tiers=[.048,.17,.29,.43,.59,.7]
    for(let j=0;j<tiers.length;j++) {
      if (rng()>.73+.47*density-j*.11 || (!j && !harbor)) continue
      const v=tiers[j]
      const angle=t+(rng()-.5)*.0072
      const [x,y,z]=landPoint(angle,0,v)
      const adjacent = landPoint(angle+.009,0,v)[1]
      if (Math.abs(y-adjacent)>3.7 || y>39 || (j>0 && y<.15)) continue
      const width=4.66+rng()*2.11, depth=4.1+rng()*2.47
      const home = j>1 || rng()>.34 || !harbor
      const storeys = home ? 1 + Math.floor(rng()*3) : 5 + Math.floor(rng()*6)
      const shoreSide = landPoint(angle,0,Math.max(.0,v-.044))[1]
      const base = Math.max(.27,Math.min(y-.19,shoreSide+.43))
      house(batch,angle,[x,base,z],width,depth,storeys,rng)
    }
  }
  return batch.finish()
}
