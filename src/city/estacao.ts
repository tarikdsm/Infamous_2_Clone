import { TAU, Tile, type Layers, type Point } from './geometry.ts'
import { surface } from './bridge-steel.ts'
import { booth, brass, clock, copper, dial, ink, jade, lamp, lit, pearl, red, rescue, seaGlass,
  tealLight, white } from './estacao-craft.ts'
import { coils, gallery, hall, low, pieces, roof, sea, type Piece } from './estacao-plan.ts'
import { cladding, shell, support } from './estacao-shell.ts'

function centre({min,max}:Piece) {
  const a=min.y===sea ? sea-.45 : min.y
  return { x:(min.x+max.x)/2,z:(min.z+max.z)/2,y:max.y,w:max.x-min.x,d:max.z-min.z,h:max.y-a }
}

// Small bevels, flush brass nosings and an illuminated pair of edge markers
// share the tread geometry. Full-width bands remain clear at a shallow angle.
function stair({solid,nearby,detail}:Layers,p:Piece) {
  const {x,z,w,d,y,h}=centre(p)
  const s=p.role==='return'?1:-1, lip=z+s*d/2
  const promenade=p.role==='coast'
  solid.box(x,y-h*.5,z,w,h,d,promenade?0xcebf99:0x78938b,Tile.Stucco,w/3,h/1.5,true)
  solid.floor(x,y+.004,z,w,d,promenade?0xe2cfac:0xc6c7af,Tile.Slab,w/2.9,d/2.9)
  const f=surface(x,lip,0,s)
  f.panel(nearby,0,y-.121,w-.014,.131,.009,white,Tile.Ceramic,w/.98,.125)
  nearby.floor(x,y+.016,lip-.064*s,w-.017,.084,brass,Tile.Marble,w,1)
  for (const a of [-1,1]){
    const u=a*(w/2-.42)
    nearby.floor(x+u,y+.012,z,.31,d-.009,ink,Tile.Walk,.51,d*1.06)
    f.panel(nearby,u,y-.118,.26,.07,.022,lamp,lit)
    detail.floor(x+u,y+.022,z,.124,.058,tealLight,lit)
    if(promenade)detail.floor(x+u-a*.32,y+.019,z,.23,d-.022,white,Tile.Walk,.68,1.4)
  }
  if(y-h>0 && !promenade)nearby.box(x,y-h-.049,z,w-.03,.095,.105,ink,Tile.Plain,1,1,true)
}

// Tie the step ends to the landings with continuous stringers, between
// the tread soffit and the metal trim (no supports in the surf channel).
function stringers({solid,nearby}:Layers) {
  for(const [from,to,x0,run,y0,y1] of [
    [174,186,76,8,8*.195-.521,hall-.521],
    [191,217,108,4.6,hall-.447,gallery-.447],
    [191,217,112.6,4.6,roof-.447,gallery-.447],
  ])for(const s of [-1,1]) {
    const x=x0+(s<0?.17:run-.17)
    solid.tube([x,y0,from],[x,y1,to],.169,seaGlass,6)
    nearby.tube([x,y0-.154,from],[x,y1-.154,to],.046,copper,5)
    const edge=x0+(s<0?-.028:run+.028)
    const p=(z:number,y:number):Point=>[edge,y,z]
    if(x0===76 || (x0===108)===(s<0)){
      const a=s<0?from:to,b=s<0?to:from,l=s<0?y0:y1,r=s<0?y1:y0
      nearby.quad(p(a,l-.058),p(b,r-.058),p(b,r+.107),p(a,l+.107),brass)
    }
  }
}

function balustrade({solid,nearby,detail}:Layers,p:Piece) {
  const {x,z,w,d,y,h}=centre(p)
  const dx=w>d?1:0,dz=1-dx,len=Math.max(w,d),step=p.role==='stepRail'
  const bar=(height:number,thickness:number,depth:number,color:number,far=false,light=false)=>{
    const batch=far?solid:nearby
    batch.box(x,y-h+height,z,dx?len:depth,thickness,dz?len:depth,color,light?lit:Tile.Plain,1,1,true)
  }
  bar(.079,.155,.158,seaGlass,true)
  bar(.895,.131,.15,copper,true)
  bar(.807,.041,.074,lamp,false,true)
  bar(.394,.059,.066,jade)
  if(!step)bar(.615,.043,.07,ink)
  const count=step?1:Math.ceil(len/1.785)
  for(let i=0;i<count;i++){
    const u=(i+(step?.5:.13))*len/count-len/2
    solid.box(x+dx*u,y-.47,z+dz*u,.093,.812,.093,ink)
    detail.box(x+dx*u,y-.488,z+dz*u,.11,.092,.11,brass)
    if(!step)for(const a of [.33,.56,.79]) {
      const v=u+a*len/count
      detail.box(x+dx*v,y-.462,z+dz*v,.031,.748,.031,seaGlass)
    }
  }
}

// The two ticket halls face each other across the water. Interior and
// exterior paving use different finishes, with a repeated mirrored wave.
function floor({solid,nearby,detail}:Layers,p:Piece) {
  const {x,z,w,d,y,h}=centre(p)
  const landing=p.role==='mezzanine',walk=p.role==='walk',pad=p.role==='pontoon'
  const tile=walk||pad?Tile.Wood:landing?Tile.Terrace:Tile.Slab
  const color=walk||pad?white:landing?0xe3cfad:0xdbc8ac
  solid.box(x,y-h/2,z,w,h,d,pad?red:landing?jade:0x71847d,Tile.Stucco,w/2,h,true)
  solid.floor(x,y+.004,z,w,d,color,tile,w/3.11,d/3.11)
  for(const s of [-1,1]) {
    const trim=surface(x,z+s*d/2,0,s)
    trim.panel(nearby,0,y-.109,w,.155,.016,pearl)
    trim.panel(nearby,0,y-h+.073,w,.105,.028,ink)
    if(landing||pad){
      trim.panel(nearby,0,y-.24,w,.062,.022,pad?lamp:tealLight,lit)
    }
    if(walk||pad) {
      nearby.floor(x+s*(w/2-.247),y+.012,z,.185,d-.015,pad?lamp:pearl,Tile.Stucco)
      nearby.floor(x+s*(w/2-.489),y+.013,z,.136,d-.013,ink)
    }
  }
  if(pad) {
    for(const s of [-1,1]){
      nearby.floor(x,y+.015,z+s*(d/2-.165),w-.12,.21,white,Tile.Warning,6)
      nearby.floor(x+s*1.6,y+.018,z,.225,1.71,lamp,lit)
    }
    nearby.floor(x,y+.014,z,1.76,1.76,white,Tile.Rosette)
  }else {
    const count=Math.ceil(w/4)
    for(let i=0;i<count;i++) {
      const u=p.min.x+(i+.5)*w/count
      nearby.box(u,y-h-.067,z,.173,.143,d-.035,landing?copper:ink,Tile.Plain,1,1,true)
      const n=Math.ceil(d/5.4)
      for(let j=0;j<n;j++){
        const b=p.min.z+(j+.5)*d/n
        detail.box(u,y-h-.154,b,.105,.044,d/n*.48,landing?lamp:tealLight,lit,1,1,true)
      }
    }
    if(landing&&w>3&&d>2) {
      for(const s of [-1,1])nearby.floor(x,y+.013,z+s*(d/2-.21),w-.19,.268,white,Tile.Ceramic,w/1.6,.2)
    }
  }
}

function seat({solid,nearby,detail}:Layers,p:Piece) {
  const {x,z,w,d,y}=centre(p)
  solid.box(x,y-.259,z,w-.061,.462,d-.14,seaGlass,Tile.Ceramic,2,.25,true)
  solid.box(x,y-.059,z,w,.118,d,0xc88451,Tile.Wood,3,1)
  nearby.floor(x,y+.008,z,w,d,white,Tile.Wood,.57,1,Math.PI/2)
  for(const s of [-1,1]){
    nearby.box(x+s*(w/2-.203),y-.29,z,.09,.54,d+.003,ink)
    detail.floor(x+s*(w/2-.203),y+.016,z,.083,d,brass)
    nearby.box(x,y-.161,z+s*(d-.069)/2,w-.24,.043,.112,lamp,lit)
  }
}

function garden({solid,nearby,detail}:Layers,p:Piece) {
  const {x,z,y,w,d,h}=centre(p)
  const long=w>d
  solid.box(x,y-h/2,z,w,h,d,seaGlass,Tile.Stucco,3,1)
  nearby.box(x,y-.15,z,w+.03,.142,d+.03,white,Tile.Ceramic,3,.19)
  nearby.floor(x,y+.008,z,w,d,pearl,Tile.Marble,2,1)
  nearby.floor(x,y+.014,z,w-.27,d-.27,0x56362e,Tile.Stucco,3)
  for(const s of [-1,1]){
    const a=x+(long?0:s*(w/2+.027)),b=z+(long?s*(d/2+.027):0)
    const f=surface(a,b,long?0:s,long?s:0)
    f.panel(nearby,0,y-.548,(long?w:d)-.17,.055,.006,lamp,lit)
    f.panel(detail,0,y-.375,(long?w:d)-.19,.22,.012,white,Tile.Ceramic,3,.156)
  }
  const count=6
  for(let i=0;i<count;i++){
    const a=(i+.5)/count-.5,t=x+z+i*2.7
    const u=x+(long?a*(w-.36):Math.sin(t)*.21)
    const b=z+(long?Math.cos(t)*.23:a*(d-.36))
    const height=.72+.13*Math.cos(t*.53)
    for(let k=0;k<5;k++){
      const theta=k*TAU/5+t,m=Math.cos(theta),n=Math.sin(theta)
      const leaf=(s:number,h:number):Point=>[u+.468*s*n+h*.141*m,y+.018+h,b-.468*s*m+h*.141*n]
      const g=k===4?detail:nearby
      g.quad(leaf(-1,0),leaf(1,0),leaf(1,height),leaf(-1,height),white,
        i%3===0?(x<70?Tile.Bougainvillea:Tile.Ipe):Tile.Bromeliad,1,1,.51)
    }
  }
}

/** A pair of inlaid suns on the viewing terraces. The lapped brass
 * points are flush with the paving and stay clear of the climbing lips. */
function roofInlay({solid,nearby,detail}:Layers) {
  for(const [z,height] of [[187,roof+28*.195],[221,roof+16*.195]]) {
    const q=(a:number,r:number,h:number):Point=>[80+r*Math.sin(a),height+h,z+r*Math.cos(a)]
    const panel=(i:number,r:number,t:number,y:number,color:number)=>{
      const a=i*TAU/36,b=(i+1)*TAU/36
      nearby.quad(q(a,r,y),q(a,t,y),q(b,t,y),q(b,r,y),color)
    }
    for(let i=0;i<36;i++){
      const a=i*TAU/36,b=(i+1)*TAU/36
      panel(i,.033,4.11,.016,ink)
      panel(i,3.77,3.88,.024,brass)
      panel(i,1.7,3.55,.024,i%2?jade:seaGlass)
      const r=i%3?2.75:3.57
      nearby.quad(q(a+.088,1.31,.035),q(a,r,.035),q(a+.086,r+.087,.035),q(b,r,.035),
        i%3?pearl:brass,Tile.Stucco)
      if(i%3===0)detail.quad(q(a+.088,3.89,.027),q(a+.043,4.033,.027),
        q(a+.088,4.195,.027),q(b-.043,4.033,.027),lamp,lit)
    }
    nearby.floor(80,height+.042,z,2.2,2.2,white,Tile.Rosette,1,1,Math.PI*.25)
    for(const s of [-1,1]){
      const x=80+s*(z===187?5.54:7.48)
      solid.floor(x,height+.013,z,.54,13.6,white,Tile.Ceramic,.375,9)
      nearby.floor(x-.373*s,height+.021,z,.091,13.6,copper)
    }
  }
}

function ladder({solid,nearby,detail}:Layers,p:Piece) {
  const {x,z,y,h}=centre(p),s=z<204?1:-1
  const f=surface(x,z+.095*s,0,s)
  solid.box(x,y-h/2,z,1.36,h,.19,seaGlass,Tile.Stucco,1,3)
  f.panel(solid,0,y-h/2,1.05,h,.011,ink)
  f.panel(solid,0,y-h/2,.87,h,.032,white,Tile.Ladder,1,4.6)
  for(const a of [-1,1]){
    solid.tube(f.p(a*.48,y-h,.044),f.p(a*.48,y,.044),.054,brass,6,.054,true)
    f.panel(nearby,a*.605,y-h/2,.041,h-.13,.025,lamp,lit)
  }
  for(let i=0;i<23;i++) {
    const height=y-.332*i-.279
    detail.tube(f.p(-.45,height,.055),f.p(.45,height,.055),.022,pearl,6)
  }
  for(const a of [-1,1])nearby.box(x+.579*a,y+.022,z,.148,.051,.162,lamp,lit)
  nearby.floor(x,y+.018,z-s*.39,1.22,.361,white,Tile.Warning,2)
}

function wharf({solid,nearby,detail}:Layers) {
  for(const s of [-1,1]){
    const bank=204+s*7, outside=204+s*24
    for(const [a,b] of [[42,51],[57,101],[107,118]]){
      const w=b-a,x=(a+b)/2, f=surface(x,bank,0,-s)
      f.panel(solid,0,hall-.423,w,.49,.013,seaGlass)
      f.panel(nearby,0,hall-.384,w,.344,.032,white,Tile.Ceramic,w/2,.25)
      nearby.floor(x,hall+.009,bank+s*.941,w-.143,.192,ink)
      nearby.floor(x,hall+.013,bank+s*1.32,w-.159,.416,white,Tile.Walk,w*1.46,.64)
      for(let j=1;j<w/2;j++){
        const u=-w/2+j*2
        f.panel(nearby,u,hall-.439,.86,.173,.043,ink)
        f.panel(nearby,u,hall-.432,.682,.114,.056,tealLight,lit)
      }
    }
    const ranges=s<0?[[42,76],[84,118]]:[[42,118]]
    for(const [a,b] of ranges) {
      const w=b-a,x=(a+b)/2
      const f=surface(x,outside,0,s)
      f.panel(solid,0,hall-.413,w,.245,.053,ink)
      f.panel(solid,0,hall-.408,w,.092,.078,lamp,lit)
      for(let i=0;i<w/4;i++){
        const u=i*4+1-w/2
        f.panel(nearby,u,hall-.33,.41,.61,.08,jade)
        f.panel(detail,u,hall-.33,.118,.46,.086,brass)
      }
    }
    // City's signature calçada surrounds the skylight without breaking
    // across a quay joint. Leave the solar clock's inlay uninterrupted.
    for(const [a,b] of s<0?[[43,76],[84,106]]:[[43,89],[99,117]]) {
      const x=(a+b)/2,w=b-a,z=s<0?189.39:219
      solid.floor(x,hall+.012,z,w,2.43,white,Tile.Plaza,w/4.67,.65)
      for(const side of [-1,1]){
        nearby.floor(x,hall+.013,z+side*1.27,w,.096,copper)
        detail.floor(x,hall+.013,z+side*1.388,w,.072,ink)
      }
    }
    for(const x of [42,118]){
      const nx=x===42?-1:1
      const f=surface(x,204+s*15.5,nx,0)
      f.panel(solid,0,hall-.37,17,.52,.022,seaGlass)
      f.panel(solid,0,hall-.37,16.91,.061,.041,lamp,lit)
    }
  }
  for(const s of [-1,1]) {
    nearby.floor(80+s*3.79,hall+.012,191.44,.272,10.87,brass,Tile.Marble,1,5)
    nearby.floor(80+s*3.43,hall+.012,191.44,.105,10.87,ink)
  }
  nearby.floor(80,hall+.012,189.39,5.01,5.01,white,Tile.Rosette)
  // Paired signal lamps over each portal light both directions of travel.
  for(const x of [51,57,101,107]){
    const s=(x===51||x===101)?-1:1
    const f=surface(x,204,s,0)
    f.panel(solid,0,hall-.377,14,.628,.046,ink)
    f.panel(nearby,0,hall-.42,13.94,.157,.061,lamp,lit)
    for(const t of [-1,1]){
      f.panel(nearby,5.66*t,hall-.38,1.8,.44,.07,seaGlass)
      f.panel(nearby,5.66*t,hall-.378,.8,.23,.082,t>0?red:tealLight,lit)
    }
  }
}

function feeder({solid,nearby,detail}:Layers) {
  for(const p of low.slice(1,-1)) {
    const {x,z}=p,s=z>204?1:-1
    const u=x+(x<80?-.473:s>0?.473:0)
    nearby.floor(u,gallery+.028,z+s*.692,.92,1.19,ink,Tile.Grate)
    nearby.floor(u,gallery+.034,z+s*1.034,.83,.249,white,Tile.Warning,2)
    solid.box(x,gallery+.039,z,.536,.072,.425,copper)
    for(const side of [-1,1]){
      nearby.box(x+side*.226,gallery+.057,z,.078,.097,.368,tealLight,lit)
      detail.box(u+side*.427,gallery+.046,z+s*.63,.036,.049,1.216,brass)
    }
  }
}

// The sea coil sits below water. Only its field breaks the surface.
// A flush enamel disk and copper windings make the hall coils readable
// independently of transient bloom and particle settings.
function induction({solid,nearby,detail}:Layers) {
  for (const {x,y,z} of coils) if(y!==sea){
    const p=(a:number,r:number,h:number):Point=>[x+Math.sin(a)*r,y+h,z+Math.cos(a)*r]
    for(let i=0;i<40;i++){
      const a=i*TAU/40,b=a+TAU/40
      solid.quad(p(a,.01,.033),p(a,.941,.033),p(b,.941,.033),p(b,.01,.033),ink)
      nearby.quad(p(a,.84,.04),p(a,.95,.04),p(b,.95,.04),p(b,.84,.04),brass)
      if(i%5)nearby.quad(p(a,.69,.042),p(a,.783,.042),p(b,.783,.042),p(b,.69,.042),tealLight,lit)
      for (const r of [.55,.604])detail.quad(p(a,r,.039),p(a,r+.035,.039),p(b,r+.035,.039),p(b,r,.039),copper)
    }
    // Paired chevrons point towards the skylight.
    for(const dz of [-.22,.02])for(const s of [-1,1]){
      const sign=(u:number,v:number):Point=>[x+u*s,y+.045,z+dz+v]
      const a=sign(0,.1),b=sign(.339,-.07),c=sign(.339,.074),d=sign(0,.26)
      if(s===1)nearby.quad(d,c,b,a,tealLight,lit)
      else nearby.quad(a,b,c,d,tealLight,lit)
    }
  }
}

export function drawStation(layers:Layers) {
  for(const p of pieces){
    switch(p.role) {
      case 'quay': case 'walk': case 'mezzanine': case 'pontoon': floor(layers,p);break
      case 'coast': case 'climb': case 'return': stair(layers,p);break
      case 'stepRail': case 'rail': balustrade(layers,p);break
      case 'shell': case 'veranda': cladding(layers,p);break
      case 'pile': case 'column': support(layers,p);break
      case 'tower': clock(layers);break
      case 'ladder': ladder(layers,p);break
      case 'seat': seat(layers,p);break
      case 'garden': garden(layers,p);break
      case 'tie': {
        const {x,y,z,h}=centre(p)
        layers.solid.box(x,y-h/2,z,.294,h,.294,ink,Tile.Pipe,2,h/2)
        for(const edge of [y-.089,y-h+.089]){
          layers.solid.box(x,edge,z,.61,.168,.61,brass,Tile.Stucco,1,1,true)
          layers.nearby.box(x,edge,z,.622,.055,.622,red)
        }
        for(const sign of [-1,1]) {
          const f=surface(x+sign*.15,z,sign,0)
          f.panel(layers.solid,0,y-h/2,.127,h-.36,.008,brass)
          f.panel(layers.nearby,0,y-h/2,.057,h-.55,.016,lamp,lit)
        }
        break
      }
      case 'booth': {
        const {x,z}=centre(p)
        booth(layers,x,z)
        break
      }
      case 'fin': {
        const {x,y,z,w,d,h}=centre(p)
        layers.solid.box(x,y-h/2,z,w,h,d,seaGlass,Tile.Stucco,1,2,true)
        const f=surface(x-w/2,z,-1,0)
        f.panel(layers.nearby,0,y-h/2,d*.85,h*.89,.034,ink,Tile.Grate,2,4)
        f.panel(layers.nearby,0,y-h/2,.126,h*.68,.049,lamp,lit)
        break
      }
    }
  }
  shell(layers)
  stringers(layers)
  rescue(layers)
  wharf(layers)
  dial(layers)
  feeder(layers)
  induction(layers)
  roofInlay(layers)
}
