import { Tile, type Layers, type Point, type Batch } from './geometry.ts'
import { canopy } from './facade.ts'
import type { Site, Style } from './layout.ts'

const iron=0x253c42, white=0xffffff, ivory=0xf4dbab, ochre=0xf39831
const sea=[Tile.FishSign,Tile.MarinaSign,Tile.Cafe,Tile.Bakery,Tile.Pharmacy,Tile.FishSign]
const garden=[Tile.FloristSign,Tile.BookSign,Tile.Stationers,Tile.Bakery,Tile.FloristSign,Tile.Cafe]
const downtown=[Tile.Pharmacy,Tile.Bakery,Tile.BookSign,Tile.FloristSign,Tile.Cafe,Tile.Stationers]

/** Landmarks have their own trades. Waterfront shops sell fish and nautical
 * supplies, the garden district has florists, stationery and books. */
function fixed({x,z,type}: Site<Style>): Tile|undefined {
  if(type==='market') return Tile.Market
  if(type==='print') return Tile.Print
  if(type==='mill') return Tile.Pier
  if(type==='office') return Tile.TowerSign
  if(type==='hotel') return x===20 ? Tile.HotelSign : z>80 ? Tile.GardenSign : Tile.CoastSign
  if(x===-20 && z===-20) return Tile.Cafe
  if(x===20 && z===60) return Tile.Bakery
  if(x===-60 && z===-20) return Tile.FloristSign
  if(x===20 && z===-60) return Tile.BookSign
}

function stock({x,z}:Site<Style>) {
  return z<-100 || x>100 ? sea : x<-75 || z>80 ? garden : downtown
}

export function trade(lot:Site<Style>): Tile {
  const {x,z,solid:{id}}=lot,set=stock(lot)
  return fixed(lot) ?? set[(Math.abs(Math.floor(x*.3+z*.23))+id)%set.length]
}

/** Lay out the street signs once. Neighbouring storefronts compete for the
 * same district palette. Reserve landmarks first, then leave the largest
 * possible distance to the last business of the same type. */
export function shopPlan(lots:readonly Site<Style>[]) {
  const result=new Map<Site<Style>,Tile>()
  const stores=lots.filter(b=>b.solid.min.y===0 && b.type!=='beacon' && b.type!=='clock')
  for (const lot of stores) {
    const sign=fixed(lot)
    if(sign!==undefined) result.set(lot,sign)
  }
  for (const lot of stores) {
    if(result.has(lot)) continue
    const options=stock(lot)
    let choice=trade(lot),best=-1
    for(const sign of [choice,...options]){
      let near=100**2
      for(const [other,tile] of result) if(sign===tile)
        near=Math.min(near,(lot.x-other.x)**2+(lot.z-other.z)**2)
      if(near>best) { best=near; choice=sign }
    }
    result.set(lot,choice)
  }
  return result
}

export function shopWindow(sign: Tile,i: number): Tile {
  switch(sign) {
    case Tile.Market: return [Tile.Fruit,Tile.Fish,Tile.Bread,Tile.Fruit,Tile.Shop][i%5]
    case Tile.FishSign: return Tile.Fish
    case Tile.FloristSign: return Tile.Florist
    case Tile.Print: return i%2 ? Tile.Poster : Tile.Bookshop
    case Tile.Stationers: case Tile.BookSign: return Tile.Bookshop
    case Tile.Bakery: return i%3===2?Tile.Coffee:Tile.Bread
    case Tile.Cafe: return i%3===1?Tile.Bread:Tile.Coffee
    case Tile.Pharmacy: return Tile.PharmacyWindow
    case Tile.MarinaSign: return i%2?Tile.Mural:Tile.Shop
    default: return Tile.Lobby
  }
}

interface Wall {
  p(s: number, y: number, offset: number): Point
  wall(batch: Batch,u: number,bottom: number,offset: number,width: number,height: number,
    color: number,tile?: Tile,repeat?: number,rows?: number,ao?: number): void
  bar(batch: Batch,u: number,bottom: number,offset: number,width: number,height: number,
    thickness: number,color: number): void
}

export function details({detail,nearby}: Layers,b: Site<Style>, span: number, nx: number,nz: number,
    unit:number, bays:number, podium:number, levels:number, storey:number, {p,wall,bar}: Wall, sign=trade(b)) {
  const {type,h,solid:{id,min}}=b
  const street=min.y===0
  const market=type==='market', mill=type==='mill', office=type==='office', hotel=type==='hotel'
  const main=nx<0 || nz>0, historic=market || type==='print' || b.x===-20 && b.z===-20
  const edge=span*.5-.76

  if(street && (main || historic)) {
    // A ceramic trade plaque stays inside the shallow cornice line. The
    // climber can now move laterally past the shops at the height of the sign.
    if(!mill && (span>=11 || historic)) {
      const u=edge-.29
      bar(detail,u,3.038,.102,.925,.91,.149,iron)
      bar(detail,u,3.881,.157,.973,.046,.09,ochre)
      const panel=market?Tile.Rosette:hotel?Tile.Wreath:office?Tile.TowerSign:
        sign===Tile.MarinaSign || sign===Tile.FishSign ? Tile.Mural :
        sign===Tile.Print?Tile.Studio:sign===Tile.FloristSign?Tile.Bougainvillea:shopWindow(sign,0)
      wall(detail,u,3.09,.191,.793,.76,white,panel)
    }
    if(span>12) {
      const axis=-edge+.58
      bar(detail,axis,.59,.146,.64,.98,.078,0x5f412d)
      wall(detail,axis,.635,.191,.56,.89,white,id%2?Tile.Poster:Tile.Notices)
    }
    if(!mill){
      for(const s of [-1,1]){
        // A brass wall sconce, with a warm diffuser visible from the square.
        bar(nearby,edge*s,2.06,.11,.23,.69,.19,iron)
        bar(detail,edge*s,2.645,.26,.37,.079,.29,0x936239)
        bar(detail,edge*s,2.09,.26,.31,.064,.23,0x936239)
        nearby.box(...p(edge*s,2.41,.254),.203,.49,.209,0xffc577,Tile.Luminaire)
      }
    }
  }

  if(mill) {
    const signW=Math.min(4.36,span*.3)
    if (main && id%2===1)
      wall(nearby,-edge+signW*.53,h-2.89,.183,signW,1.91,white,Tile.MarinaSign)
    for(const s of [-1,1]){
      const u=s*(edge-.46)
      detail.tube(p(u,.07,.27),p(u,h-.82,.27),.12,0xa44529,6)
      detail.tube(p(u,h-.81,.27),p(u,h-.81,.03),.118,0xcf7b45,6)
      for(const t of [.09,.47,.69,.93]) bar(detail,u,h*t,.221,.32,.144,.39,iron)
      wall(detail,u,h-.97,.121,1.06,.93,white,Tile.Rust)
      nearby.box(...p(u,podium-.01,.257),.47,.15,.47,0xffb538,Tile.Luminaire)
    }
    if(main){
      wall(detail,0,.53,.076,2.16,2,white,Tile.Mural)
      wall(detail,span*.33,.31,.079,1.16,1.74,white,Tile.Notices)
      for(const v of [0,.29,.52])
        detail.tube(p(-edge,podium+v,.236),p(edge,podium+v,.236),.077,v===.29?iron:0x9d4c24,5)
    }
    return
  }

  if(hotel || office){
    // Colour-blocked vertical sun shields give the office and hotel façades
    // a distinct rhythm behind the older centre's narrower façades.
    for(let j=1;j<bays;j+=2) {
      const u=(j-bays*.5)*unit
      const height=h-podium-.37
      if(height<.35)continue
      bar(nearby,u,podium,.13,.174,height,.32,office?0xb0ccc4:0xcd9656)
      bar(detail,u,podium,.304,.088,height,.05,office?0x358888:0xa44434)
      if(main && j%4===1){
        wall(nearby,u,h-2.26,.338,.064,1.66,office?0x73cbbf:0xeba244,Tile.Luminaire)
      }
    }
    if(street){
      const {center:u,low,depth,width,high}=canopy(b,span,nx,nz)!
      bar(nearby,u,low,depth/2,width,high-low,depth,iron)
      wall(nearby,u,low+.038,depth+.006,width-.048,.071,hotel?0xffc15b:0x81c7e4,Tile.Luminaire)
    }
    return
  }

  if (historic && street) {
    // The carved cornices and decorative tile panels of the market district.
    for(const s of [-1,1]) {
      const u=s*(span*.5-.338)
      for(const y of [podium-.19,h-.62]){
        bar(nearby,u,y-.31,.133,.662,.31,.236,ivory)
        bar(nearby,u,y-.084,.184,.78,.11,.317,ochre)
        wall(detail,u,y-.271,.266,.159,.159,white,Tile.Rosette)
      }
    }
    for(let i=1;i<bays;i++){
      const u=(i-bays*.5)*unit
      wall(nearby,u,podium+.54,.13,.34,.34,white,Tile.Rosette)
      if(i%2) wall(nearby,u,h-1.4,.169,.114,.64,0xffbd6b,Tile.Luminaire)
    }
  }
  if(historic && street && main) {
    const w=2*edge
    const n=Math.ceil(w/3)
    const start=podium+Math.min(1.36,storey*.4)
    const point=(j:number,lower:number)=>p((j/n-.5)*w,start-.63*Math.sin(Math.PI*j/n)-lower,.378)
    for(let j=0;j<n;j++) {
      const front=point(j,0),end=point(j+1,0)
      nearby.quad(point(j,.436),point(j+1,.436),end,front,white,Tile.Pennants,2)
      detail.tube(front,end,.019,iron,3)
      detail.box(...front,.072,.126,.074,0xffcb66,Tile.Luminaire)
    }
    for(const s of [-1,1]) bar(detail,s*edge,start-.05,.23,.09,.1,.48,iron)
  }
  if(!main && !historic && id%2===0) return
  for(let row=0;row<levels;row++){
    const y=podium+row*storey+storey*.14
    for(let j=0;j<bays;j++){
      const seed=Math.abs(j*11+row*19+id*37+nx*3+nz*17)
      const u=(j+.5-bays*.5)*unit
      if(seed%13>= (historic?5:3) && seed%9!==1)continue
      const w=unit*(.38+.042*(seed%3))
      const depth=seed%3===1?.221:.197
      bar(detail,u,y-.052,depth,w+.046,.22,.255,0x94533c)
      bar(detail,u,y+.087,depth,w+.11,.117,.346,0xdb8961)
      const flowers=seed%4!==0
      for(const s of [-1,1]){
        const off=u+s*w*.231
        wall(nearby,off,y-.09,.319,w*.81,.79,white,
          flowers?Tile.Bougainvillea:Tile.Bromeliad)
      }
      if(flowers) {
        const side=seed%2?1:-1
        wall(detail,u+side*w*.42,y-.36,.371,w*.37,.68,white,Tile.Bougainvillea)
      }
    }
  }
}
