import { Batch, Tile, TAU, type Layers, type Point } from './geometry.ts'
import { surface } from './bridge-steel.ts'
import { arrival, bell, hall, sea } from './estacao-plan.ts'

export const ink=0x132e3e, seaGlass=0x14726f, jade=0x25898a, pearl=0xf7ebcc
export const copper=0xb77843, brass=0xf0b256, red=0xd95033
export const tealLight=0x59cda9, lamp=0xffb956, white=0xffffff, lit=Tile.Luminaire
export const directions=[[1,0],[-1,0],[0,1],[0,-1]]
type Frame=ReturnType<typeof surface>

// Condensed line lettering for the enamel signs. Coordinates in a 6×8 grid.
const strokes:Record<string,string[]> = {
  A:['003860','1454'], B:['00084867554404','4453614000'], C:['6758180701105061'],
  E:['68080060','0454'], H:['0008','6068','0464'], I:['1858','3830','1050'],
  L:['080060'], M:['0008346860'], R:['00085867655404','3460'], S:['681807051453625100'],
  T:['0868','3830'], '1':['163830','1050'], '2':['0718586765540060'],
}
export function title(batch:Batch,f:Frame,word:string,y:number,h:number,depth:number,col=pearl,glow=true) {
  const unit=h/8
  let u=-(word.length*9-3)*unit/2
  for(const letter of word) {
    let i=0
    function line(a:number,b:number,c:number,d:number) {
      const len=Math.hypot(c-a,d-b), scale=.527/len
      const x=(c-a)*scale,v=(d-b)*scale
      const point=(s:number,t:number)=>f.p(u+s*unit,y+(t-4)*unit,depth+i*.0025)
      batch.quad(point(a-x+v,b-v-x),point(c+x+v,d+v-x),
        point(c+x-v,d+v+x),point(a-x-v,b-v+x),col,glow?lit:Tile.Stucco)
      i++
    }
    for(const l of strokes[letter==='É'?'E':letter]??[])for(let j=2;j<l.length;j+=2)
      line(+l[j-2],+l[j-1],+l[j],+l[j+1])
    if(letter==='É')line(2.3,9.5,4.9,10.8)
    u+=9*unit
  }
}

/** A civic tide dial inlaid into the floor. Its brass needle follows the
 * afternoon light from the aperture. The two nested waves point to the sea. */
export function dial({solid,nearby,detail}:Layers) {
  const {x,z}=arrival
  const p=(a:number,r:number,y:number):Point=>[x+Math.sin(a)*r,hall+y,z+Math.cos(a)*r]
  function arc(g:Batch,a:number,b:number,r:number,t:number,y:number,color:number,tile=Tile.Plain) {
    g.quad(p(a,r,y),p(a,t,y),p(b,t,y),p(b,r,y),color,tile)
  }
  for(let i=0;i<64;i++){
    const a=i*TAU/64,b=a+TAU/64
    arc(solid,a,b,.02,3.46,.012,ink,Tile.Terrace)
    arc(nearby,a,b,3.01,3.28,.018,i%8===0?lamp:seaGlass,i%8===0?lit:Tile.Marble)
    arc(nearby,a,b,2.73,2.79,.018,brass)
    arc(nearby,a,b,3.38,3.49,.023,copper)
    arc(nearby,a,b,.51,2.18,.018,i%8<4?jade:seaGlass,Tile.Stucco)
    arc(detail,a-.006,a+.006,i%4===0?2.38:2.61,3,.024,pearl)
    if(!(i%4)){
      arc(nearby,a-.016,a+.016,2.34,3.23,.026,pearl,lit)
      arc(nearby,a-.012,a+.012,.3,1.95,.025,brass)
    }
  }
  for(let i=0;i<8;i++) {
    const a=i*TAU/8
    nearby.quad(p(a,.34,.028),p(a-.108,1.03,.028),p(a,i%2?1.73:2.52,.028),
      p(a+.108,1.03,.028),i%2?pearl:brass)
  }
  nearby.floor(x,hall+.032,z,.61,.61,brass,Tile.Plain,1,1,Math.PI*.25)
  const a=Math.atan2(-.62,-.55)
  nearby.quad(p(a,.16,.035),p(a-.068,1.22,.035),p(a,3.55,.035),p(a+.068,1.22,.035),red)
  for(const s of [-1,1]){
    for(const dx of [-.17,0,.17]) {
      const r=dx===0?.075:.044
      nearby.floor(x+dx,hall+.012,z+5.22*s,r,2.92,dx===0?brass:ink)
    }
  }
}

/** The tide clock has four porcelain faces, a green ventilated shaft and
 * a cylindrical bezel with a separate brass winding mark at each quarter. */
export function clock({solid,nearby,detail}:Layers) {
  const x=54,z=186,h=bell
  solid.box(x,(h+sea-.45)/2,z,5.6,h-sea+.45,5.6,ink,Tile.Stucco,3,11,true)
  for(const [nx,nz] of directions) {
    const f=surface(x+nx*2.8,z+nz*2.8,nx,nz),face=f.panel
    face(solid,0,12.4,5.49,24.8,.014,seaGlass,Tile.Slab,2,11)
    face(solid,0,11.73,3.08,22.1,.029,ink,Tile.Pipe,4,7)
    face(solid,0,27.39,5.42,5.5,.021,jade,Tile.Stucco,3,3)
    face(solid,0,27.39,4.84,4.84,.046,white,Tile.Clock)
    face(solid,0,30.67,5.57,.65,.03,seaGlass,Tile.Grate,5)
    for (const side of [-1,1]) {
      const u=side*2.32
      face(solid,u,12.68,.46,24.24,.057,pearl,Tile.Stucco,1,8)
      face(solid,u+.31*side,12.68,.105,24.21,.069,copper)
      face(nearby,u,12.67,.081,22.1,.07,brass,lit)
    }
    for (let i=-2;i<=2;i++){
      face(solid,i*.51,11.86,.218,21.04,.07,i===0?brass:jade,Tile.Marble,1,7)
      face(nearby,i*.51+.084,11.84,.038,20.71,.077,i===0?lamp:tealLight,lit)
    }
    for(const y of [1.21,4.56,10.65,17.6,23.5,24.72,30.02,31.02]) {
      face(solid,0,y,5.59,.225,.083,copper)
      face(nearby,0,y+.046,5.58,.065,.098,lamp,lit)
    }
    for(let i=0;i<32;i++){
      const a=i*TAU/32,b=(i+1)*TAU/32
      const q=(t:number,r:number,d:number)=>f.p(r*Math.sin(t),27.39+r*Math.cos(t),d)
      nearby.quad(q(a,2.34,.105),q(b,2.34,.105),q(b,2.47,.105),q(a,2.47,.105),brass)
      nearby.quad(q(a,2.47,.042),q(a,2.47,.105),q(b,2.47,.105),q(b,2.47,.042),copper)
      if(i%4===0)detail.tube(q(a,2.38,.108),q(a,2.58,.108),.049,pearl,5,.048,true,lit)
    }
    face(nearby,0,7.31,2.93,2.61,.107,ink)
    face(nearby,0,7.31,2.52,2.49,.114,white,Tile.Rosette)
    face(solid,0,-1.8,5.59,1.75,.019,0x57665a,Tile.Slab,2,1)
  }
  solid.floor(x,h+.009,z,5.58,5.58,white,Tile.Ceramic,2,2)
  nearby.floor(x,h+.019,z,3.45,3.45,ink,Tile.Grate,4,4)
  for (const s of [-1,1])for(const t of [-1,1])
    nearby.box(x+s*2.53,h+.022,z+t*2.53,.36,.064,.36,red,lit)
}

/** Copper windows, the ticket counter and two departure boards. */
export function booth({solid,nearby,detail}:Layers,x:number,z:number) {
  const y=hall
  solid.box(x,y+1.74,z,4.8,3.48,3.2,ink,Tile.Stucco,2,2)
  for(const [nx,nz] of directions) {
    const f=surface(x+2.4*nx,z+1.6*nz,nx,nz),p=f.panel,w=nx?3.2:4.8
    p(solid,0,y+.52,w,1.04,.012,white,Tile.Ceramic,3,.75)
    p(solid,0,y+1.87,w-.17,1.58,.019,white,Tile.Glass,2)
    p(nearby,0,y+1.04,w,.14,.069,brass,Tile.Marble,3)
    p(nearby,0,y+2.92,w,.54,.014,seaGlass,Tile.Stucco,3)
    p(solid,0,y+3.29,w,.112,.018,lamp,lit)
    for (let i=-2;i<=2;i++)p(nearby,i*(w-.16)/4,y+1.83,.061,1.66,.044,brass)
    if(!nx) {
      title(nearby,f,x<80?'BILHETES':'BARCAS',y+2.91,.326,.035)
      for(const a of [-1,1]){
        const sign=x<80?(a<0?Tile.Poster:Tile.Notices):a>0?Tile.Poster:Tile.Mural
        p(detail,a*1.78,y+1.79,.87,1.24,.064,white,sign)
        p(detail,a*.57,y+1.34,.48,.28,.064,ink)
        p(detail,a*.57,y+1.37,.41,.083,.077,tealLight,lit)
      }
    } else {
      p(nearby,0,y+1.82,1.31,1.71,.053,brass)
      p(nearby,0,y+1.82,1.22,1.6,.062,white,nx>0?Tile.Poster:Tile.Notices)
    }
  }
  nearby.box(x,y+3.3,z,5.02,.15,3.43,pearl,Tile.Wood,4,1,true)
  nearby.floor(x,y+3.489,z,4.67,3.06,white,Tile.Terrace,3,3)
}

/** Rescue equipment is fixed on the water side of the rail, next to the
 * ladder openings. The four woven stripes wrap around the life ring. */
export function rescue({solid,nearby,detail}:Layers) {
  for(const s of [-1,1])for(const x of [59.65,92.35]) {
    const f=surface(x,204+s*7,0,-s)
    const y=hall+.49
    f.panel(solid,0,y,1.13,.898,.01,ink)
    f.panel(nearby,0,y,.981,.783,.021,seaGlass,Tile.Stucco)
    f.panel(nearby,0,y+.411,.724,.044,.026,lamp,lit)
    for(let i=0;i<20;i++) {
      const q=(a:number,r:number,d:number)=>f.p(r*Math.cos(a),y+r*Math.sin(a),d)
      const a=i*TAU/20,b=(i+1)*TAU/20
      nearby.tube(q(a,.304,.092),q(b,.304,.092),.082,i%5===1?pearl:red,6)
      detail.tube(q(a,.421,.098),q(b,.421,.098),.012,pearl,4)
    }
  }
  for(const [x0,x1,z] of [[58.5,72.5,192],[94.5,100.5,192],[52,72.6,220]]) {
    const count=Math.ceil((x1-x0)/4.4)
    // Short swags hanging below the canopy, clear of the wires, the
    // jump pads, the clock lightwell and both faces of the stair.
    for(let i=0;i<count;i++){
      const x=x0+(x1-x0)*(i+.5)/count,w=(x1-x0)/count
      const frame=surface(x,z,0,z<204?1:-1)
      const p=(a:number,b:number)=>frame.p(w*a,10.342+b-.351*(1-4*a*a),.047)
      for(let j=0;j<4;j++) {
        const a=-.5+j*.25,b=a+.25
        nearby.quad(p(a,-.46),p(b,-.46),p(b,0),p(a,0),white,Tile.Pennants)
        nearby.quad(p(b,-.46),p(a,-.46),p(a,0),p(b,0),white,Tile.Pennants)
        detail.tube(p(a,0),p(b,0),.018,copper,4)
      }
      for(const s of [-1,1])nearby.tube(p(.5*s,.064),p(.5*s,-.036),.04,copper,4)
    }
  }
}
