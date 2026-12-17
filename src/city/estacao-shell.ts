import { Batch, Tile, type Layers, type Point } from './geometry.ts'
import { surface } from './bridge-steel.ts'
import { eaves, hall, sea, type Piece } from './estacao-plan.ts'
import { brass, copper, directions, ink, jade, lamp, lit, pearl, seaGlass, tealLight, title, white } from './estacao-craft.ts'

// Two scalloped eaves read as continuous curves from the quay. Each landing
// on top follows one physical step. The folds are below the walkable top.
function lip({solid,nearby,detail}:Layers,north:boolean,inside:boolean) {
  const edge=eaves.filter(s=>s.north===north)
  const dir=(north?-1:1)*(inside?-1:1)
  const z=north?(inside?194:180):(inside?214:228)
  const rib=(g:Batch,a:Point,b:Point,c:Point,d:Point,col:number,tile=Tile.Plain,u=1,w=1,shade=1)=>{
    if(dir>0)g.quad(a,b,c,d,col,tile,u,w,shade)
    else g.quad(b,a,d,c,col,tile,u,w,shade)
  }
  for(let i=0;i<edge.length;i++){
    const {left,right,y,base}=edge[i]
    const l=inside?Math.max(left,66):left,r=inside?Math.min(right,94):right
    if(l>=r)continue
    const prev=edge[i-1],next=edge[i+1]
    const low0=Math.min(base,prev?.base??base),low1=Math.min(base,next?.base??base)
    const high0=Math.min(y,prev?.y??y),high1=Math.min(y,next?.y??y)
    const count=Math.max(1,Math.round((r-l)/1.8))
    for(let j=0;j<count;j++){
      const x0=l+j*(r-l)/count,x1=l+(j+1)*(r-l)/count
      const height=(t:number,p:number,q:number)=>p+(q-p)*t/count
      const a=height(j,low0,low1),b=height(j+1,low0,low1)
      const h=height(j,high0,high1),k=height(j+1,high0,high1)
      const u=(x1-x0)*.66
      const p=(x:number,y:number,d:number):Point=>[x,y,z+d*dir]
      const band=(g:Batch,y0:number,y1:number,y2:number,y3:number,d0:number,d1:number,col:number,
        tile=Tile.Plain,repeat=1,v=1,shade=1)=>rib(g,p(x0,y0,d0),p(x1,y1,d0),p(x1,y2,d1),p(x0,y3,d1),col,tile,repeat,v,shade)
      const centre=left<80&&right>80
      const ombre=(a+b)-(h+k)<-4.6
      band(solid,a,b,k-.19,h-.19,.034,.034,centre?ink:ombre?seaGlass:jade,Tile.Stucco,u,1,.48)
      band(solid,h-.19,k-.19,k-.038,h-.038,.074,.091,pearl)
      band(solid,a-.009,b-.009,b+.23,a+.23,.061,.131,pearl,Tile.Stucco,u)
      // Return the rolled fascia under the soffit.
      band(nearby,a+.009,b+.009,b-.009,a-.009,-.071,.061,copper)
      band(nearby,a+.23,b+.23,b+.247,a+.247,.131,.038,brass)
      band(nearby,h-.331,k-.331,k-.277,h-.277,.051,.05,inside?tealLight:lamp,lit)
      if(centre)continue
      const r0=y-base
      if(r0>1.87){
        // Folded copper brise-soleil at the deep haunches.
        const q=(x:number,h:number,d:number)=>p(x,h,d)
        rib(nearby,q(x0,a+.24,.039),q(x0+.091,a+.24,.173),
          q(x0+.091,h-.37,.173),q(x0,h-.37,.039),brass)
        rib(nearby,q(x0+.091,a+.24,.173),q(x1,b+.24,.039),
          q(x1,k-.37,.039),q(x0+.091,h-.37,.173),copper,Tile.Wood,1,1,.51)
        rib(detail,q(x0+.13,a+.54,.185),q(x0+.198,a+.54,.178),
          q(x0+.198,h-.46,.178),q(x0+.13,h-.46,.185),lamp,lit)
      }else {
        band(nearby,a+.285,b+.285,b+.341,a+.341,.053,.053,brass)
        band(detail,a+.348,b+.348,k-.385,h-.385,.044,.044,white,Tile.Ceramic,u,.26)
      }
    }
  }
  const f=surface(80,z,0,dir),top=edge.find(i=>i.right>80&&i.left<80)!
  const y=(top.base+top.y)/2-.052
  title(solid,f,inside?(north?'CAIS 1':'CAIS 2'):'MARÉS',y,inside?.97:1.012,.076,pearl)
  for(const side of [-1,1]) {
    const m=side*(north?4.37:5.17)
    for(let i=0;i<3;i++){
      const y0=y+i*.274-.26
      for(let k=0;k<10;k++){
        const a=m+(k-5)*.22,b=a+.22
        const h=(x:number)=>y0+.135*Math.sin((x-m)*Math.PI)
        nearby.quad(f.p(a,h(a),.069),f.p(b,h(b),.069),f.p(b,h(b)+.087,.069),
          f.p(a,h(a)+.087,.069),i===1?tealLight:brass,lit)
      }
    }
  }
}

// The principal plate, the warm undercroft and the copper seams are
// independent so the inscription and silhouette remain legible at distance.
export function cladding({solid,nearby,detail}:Layers,{min,max,role}:Piece) {
  const x=(min.x+max.x)/2,z=(min.z+max.z)/2
  const y=max.y,h=y-min.y,w=max.x-min.x,d=max.z-min.z
  const front=min.z,back=max.z
  solid.box(x,y-h/2,z,w,h,d,seaGlass,Tile.Stucco,w/3,h*.61,false,.47)
  solid.quad([min.x,min.y,front],[max.x,min.y,front],[max.x,min.y,back],[min.x,min.y,back],
    0xfddca8,Tile.Wood,w*.39,d*.29,.73)
  solid.floor(x,y+.005,z,w,d,role==='shell'?0xd9c2a5:0xd2d7c4,Tile.Terrace,w*.38,d*.35)
  const n=Math.ceil(w/1.825)
  for(let i=0;i<n;i++) {
    const a=min.x+(i+.5)*w/n
    const t=i===0?.093:.056
    const isRib=w<1.45 || i%2===0
    nearby.box(a,min.y-.058,z,t,.126,d-.011,isRib?ink:brass,Tile.Plain,1,1,true)
    if(isRib) {
      // Tubular light inset in the seam. End sockets give a visible break.
      for(const s of [-1,1]) {
        const len=Math.min(d*.4,3.14)
        const b=z+s*(d*.27)
        const h=min.y-.129
        const strip=(g:Batch,w:number,p:number,q:number,c:number,tile:Tile)=>{
          g.quad([a-w,h,p],[a+w,h,p],[a+w,h,q],[a-w,h,q],c,tile)
        }
        strip(nearby,.026,b-len/2,b+len/2,lamp,lit)
        for(const k of [-1,1]){
          const end=b+k*(len/2+.037)
          strip(detail,.056,end-.037,end+.037,copper,Tile.Plain)
        }
      }
    }
  }
  const stepped=w<1.31&&role==='shell'
  if(stepped) {
    // Recessed seams and occasional inlaid route markers on the terraced roof.
    const edge=x<80?min.x+.061:max.x-.061
    nearby.floor(edge,y+.016,z,.092,d-.12,brass,Tile.Marble,.2,d/2)
    nearby.floor(x,y+.014,z,w*.72,.22,jade,Tile.Stucco)
    for(const s of [-1,1]){
      const b=z+s*(d/2-.33)
      nearby.floor(x,y+.015,b,w-.023,.25,ink)
      detail.floor(x,y+.024,b,w*.64,.064,tealLight,lit)
    }
  }else {
    if(w>4 && d>3 && x!==80)for(const s of [-1,1]){
      nearby.floor(x+s*(w/2-.25),y+.013,z,.34,d-.14,white,Tile.Ceramic,.19,d/2)
    }
  }
}

export function shell(layers:Layers) {
  const {solid,nearby}=layers
  for(const north of [true,false]) {
    lip(layers,north,false)
    lip(layers,north,true)
  }
  // Luminous rolled ends along the two sides of the skylight and the
  // two open elevations. These repeat the horizontal eave trim.
  for(const [x,nx,z,d] of [[42,-1,204,48],[118,1,185.5,11],[118,1,222.5,11],[66,1,204,20],[94,-1,204,20],
    [112.6,1,204,26]]) {
    const f=surface(x,z,nx,0)
    f.panel(solid,0,16.16,d,.22,.061,pearl)
    f.panel(solid,0,17.03,d,.18,.063,pearl)
    f.panel(nearby,0,16.48,d,.292,.032,white,Tile.Ceramic,d*.64,.2)
    f.panel(nearby,0,16.795,d,.068,.052,tealLight,lit)
    for(let j=1;j<d/2;j++)f.panel(nearby,2*j-d/2,16.574,.093,.96,.074,brass)
  }
}

export function support({solid,nearby,detail}:Layers,p:Piece) {
  const {min,max}=p,w=max.x-min.x,z=(min.z+max.z)/2,x=(min.x+max.x)/2
  const wet=p.role==='pile',base=wet?sea-.42:min.y,top=max.y,h=top-base,y=base+h/2
  solid.box(x,y,z,w,h,w,wet?0x897e70:pearl,Tile.Stucco,1,h/2)
  for(const [nx,nz] of directions) {
    const f=surface(x+w/2*nx,z+w/2*nz,nx,nz)
    if(wet) {
      f.panel(solid,0,-1.86,w,1.85,.009,0x445c58,Tile.Slab,1,1,.42)
      f.panel(nearby,0,-.811,w,.205,.023,0x577065,Tile.Cobble)
      f.panel(nearby,0,-.252,w,.69,.033,white,Tile.Stripe,2)
      f.panel(nearby,0,1.91,w*.42,3.27,.051,ink,Tile.Grate,1,3)
      f.panel(detail,0,.43,w*.48,.136,.063,lamp,lit)
      f.panel(detail,0,3.33,w*.48,.136,.063,copper)
    }else {
      f.panel(solid,0,y,w*.707,h-.27,.015,seaGlass,Tile.Stucco,1,h/3,.61)
      f.panel(solid,0,y,w*.421,h-.57,.028,white,Tile.Ceramic,.4,h/2)
      for (const s of [-1,1]){
        f.panel(nearby,s*w*.337,y,.064,h-.63,.044,copper)
        f.panel(detail,s*w*.251,y-.12,.027,h-.88,.039,brass)
      }
      f.panel(nearby,0,top-.44,w,.085,.048,lamp,lit)
      if(min.y===hall) {
        f.panel(nearby,0,hall+1.52,w*.53,.436,.042,ink)
        f.panel(detail,0,hall+1.52,w*.48,.36,.052,white,Tile.Way)
      }
    }
  }
  for(const [b,trim] of [[base+.144,.267],[top-.183,.352]]){
    solid.box(x,b,z,w+.15,trim,w+.15,wet?ink:jade,Tile.Stucco,1,1,true)
    nearby.box(x,b,z,w+.169,.071,w+.169,brass)
  }
}
