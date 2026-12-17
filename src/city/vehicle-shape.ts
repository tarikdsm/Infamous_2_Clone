import { Batch, Tile, type Layers, type Point } from './geometry.ts'
import type { Site, Fixture } from './layout.ts'
import { cabinProfile, laneSign } from './vehicle-profile.ts'

export const iron=0x303b43, rubber=0x192128, seal=0x111821, bright=0xb3bfbe, white=0xffffff
export const gold=0xf8bb37, cream=0xffedc5, teal=0x057978, navy=0x164761, cherry=0xcc2e22
const carColours=[0x248988,0xe3a628,0xa63129,0x2a5379,0xdce2dc,0x6799ab,0xe06836,0x673441,0x87b3a3,0xf9d699]
export const sides=[1,-1]
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t

// Local axes: +v points forward and -u faces the curb. All dimensions are
// derived from the same bay as the physics proxy. No mesh per parked car.
export function bodyShape(layers: Layers,site: Site<Fixture>) {
  const {x,z,w,d,h,type,solid:{id}}=site
  const bus=type==='bus', van=type==='van', car=type==='car'
  const model=id%3, fleet=id%4
  const facing=laneSign(x,z,w,d)
  const edge=Math.min(w,d)*.5, end=Math.max(w,d)*.5
  const radius=bus?.465:van?.354:[.338,.344,.33][model], well=radius+(bus?.061:.053)
  const axle=end-(bus?1.83:van?.91:[.791,.78,.772][model])
  const sill=bus?.237:car&&model===0?.172:car&&model===1?.211:.193
  const pad=bus?.436:van?.389:.327
  const paint=car ? carColours[(id*7+model)%carColours.length] : bus ? [teal,navy,0xb43c29,0x167485][fleet] :
    [0xe1cfac,0xacc2b4,0xd6dedb,0xf3dfc8][fleet]
  const roof=car ? model===0?0x23313c:model===1?(fleet===3?0x273039:0xf3e5c5):paint : 0xeee4cb
  const {top,waist,belt,nose,tail,front,rear}=cabinProfile(bus?'bus':van?'van':'car',id,end,h)
  const lowW=edge-(bus?.031:.044), highW=lowW-(bus?.034:van?.081:[.186,.093,.143][model])
  const bevel=bus?.169:van?.125:[.162,.105,.129][model]

  function p(u:number,y:number,v:number):Point {
    return d>w?[x+u*facing,y,z+v*facing]:[x+v*facing,y,z-u*facing]
  }
  function plate(g:Batch,side:number,offset:number,y:number,center:number,width:number,height:number,
    color:number,tile=Tile.Plain,finish=0,along=true) {
    // Lower left when viewed from the outside, including text on the rear.
    const a=side*offset, b=width*.5*side
    const at=(k:number,yy:number)=>along?p(a,yy,center-k):p(center+k,yy,a)
    g.quad(at(-b,y),at(b,y),at(b,y+height),at(-b,y+height),color,tile,1,1,.89,finish)
  }
  function flat(g:Batch,u:number,y:number,v:number,width:number,length:number,
    color:number,tile=Tile.Plain,finish=0){
    const a=u-width/2,b=u+width/2,f=v+length/2,r=v-length/2
    g.quad(p(a,y,f),p(b,y,f),p(b,y,r),p(a,y,r),color,tile,1,1,1,finish)
  }
  function box(g:Batch,u:number,y:number,v:number,width:number,height:number,length:number,color:number,tile=Tile.Plain){
    g.box(...p(u,y,v),d>w?width:length,height,d>w?length:width,color,tile)
  }


  // The front and the flanks use the same rows. Each pair of patches meets
  // exactly at the corner of the wheel guard. Only the arc itself is cut out.
  const peak=radius+well
  const rows=[sill,sill+.071,radius,radius+.092,peak,waist,waist+.04,belt]
  const widths=bus
    ? [.039,.014,.005,.008,.003,0,.013,edge-lowW]
    : [.074,.033,.017,.009,0,.005,.018,edge-lowW]
  const chamfer=bus?.418:van?.376:[.422,.303,.37][model]
  const limits=car&&model===0 ? [.097,.017,0,.009,.045,.102,.139,.196]
    : car&&model===1 ? [.079,.021,0,.003,.013,.051,.074,.136]
    : car ? [.091,.019,0,.006,.032,.069,.106,.157]
    : [.092,.019,0,.006,.033,.058,.084,.128]
  const section=(values:number[],y:number)=>{
    for(let i=1;i<rows.length;i++){
      if(y<=rows[i])return mix(values[i-1],values[i],(y-rows[i-1])/(rows[i]-rows[i-1]))
    }
    return values[rows.length-1]
  }
  const width=(y:number)=>edge-section(widths,y)
  const side=(s:number,v:number,y:number,lift=0)=>p(s*(width(y)+lift),y,v)
  const face=(s:number,u:number,y:number,lift=0)=>{
    // Project a horizontal line around the bumper. End lamps, grille,
    // surround and splitter all share the same compound radius.
    const t=Math.max(0,(Math.abs(u)-edge+chamfer)/chamfer)
    const arc=1-Math.sqrt(Math.max(0,1-t*t))
    const bow=(bus?.028:.041)*(u/edge)**2
    const lean=section(limits,y)*(s>0?(bus?.58:1):.613)
    const v=end-mix(lean+bow,pad,arc)
    return p(u*(width(y)+lift*arc)/edge,y,s*(v+lift))
  }
  const mid=(edge-chamfer)
  const curve=[0,mid*.55,mid,...[1,2,3,4].map(i=>mid+chamfer*Math.sin(i*Math.PI/8))]
  const columns=curve.slice(1).reverse().map(v=>-v).concat(curve)
  const glassWidth=(q:number)=>mix(lowW,highW,q)+(bus?.006:van?.011:model===1?.012:.026)*4*q*(1-q)
  const cabin=(s:number,v:number,q:number,lift=0)=>p(s*(glassWidth(q)+lift),mix(belt,top,q),v)

  return { ...layers, id,h,bus,van,car,model,fleet,edge,end,radius,well,axle,sill,waist,pad,paint,roof,top,belt,
    lowW,highW,nose,tail,front,rear,bevel,p,plate,flat,box,peak,rows,side,face,columns,glassWidth,cabin }
}

export type Shape=ReturnType<typeof bodyShape>
export type Patch=(t:number,q:number)=>Point

/** Rounded rectangular panel on a non-planar support. Edge samples are shared
 * by the two rows reaching each curved corner. A narrow trim can be made
 * with just one cell along the length while a curved intake uses eight. */
export function panel(g: Batch, at: Patch, color:number, finish=0, rx=0, ry=0, cols=1, tile=Tile.Plain) {
  const v=ry ? [0,ry*.293,ry,1-ry,1-ry*.293,1] : [0,1]
  g.surface(cols,v.length-1,(i,j)=>{
    const d=ry ? rx*[1,.293,0,0,.293,1][j] : 0
    return at(mix(d,1-d,i/cols),v[j])
  },color,finish,.89,false,tile,v)
}

/** Thin seams between body panels need only one shaded strip. */
export function seam(g:Batch,path:Patch,n:number,color=seal,finish=0) {
  g.surface(n,1,(i,j)=>path(i/n,j-.5),color,finish)
}
