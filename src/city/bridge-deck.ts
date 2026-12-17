import { Batch, Tile, type Layers, type Point } from './geometry.ts'
import { axis, dockStart, fall, level, northSteps, onRamp, onSteps, outer,
  refuge, riser, southSteps, stride, tread, type Span } from './bridge-plan.ts'
import { block, brass, bulb, enamel, gold, light, navy, pearl, red, steel, surface, white, word } from './bridge-steel.ts'

function step(layers:Layers,p:Span) {
  const {min,max}=p, {solid,nearby,detail}=layers, alongX=p.role==='approach'
  const cx=(min.x+max.x)*.5,cz=(min.z+max.z)*.5,y=max.y, depth=alongX ? stride : tread
  const i= Math.round(alongX ? y/riser : (level-y)/fall)
  block(solid,p,0x718481,Tile.Stucco,2)
  // A single nosing per tread catches the sunlight. Tile the nosings as well
  // as the walking surface, so the stair reads correctly from below.
  const strip=(batch:Batch,u:number,v:number,w:number,d:number,h:number,c:number,
    tile=Tile.Plain,a=1,b=1) => batch.floor(cx+(alongX?v:u),y+h,cz+(alongX?u:v),
      w,d,c,tile,a,b,alongX?Math.PI*.5:0)
  strip(solid,0,0,6.39,depth-.009,.007,i%5===0 ? 0xe5d6b9 : 0xc5c1b4,Tile.Slab,1.8,.52)
  strip(nearby,0,depth/2-.062,6,.093,.012,i%5===0 ? gold : pearl,Tile.Asphalt,6)
  strip(nearby,0,depth/2-.148,6,.037,.011,steel)
  const face=surface(alongX?max.x:cx,alongX?cz:max.z,alongX?1:0,alongX?0:1)
  face.panel(nearby,0,y-.037,5.956,.04,.022,i%5===0 ? gold : 0xb4bfb0,Tile.Stucco,4)
  for(const s of outer) {
    face.panel(nearby,s*2.71,y-.115,.477,.114,.029,0xeee9e0,Tile.Ceramic,.48,.124)
    if(i%5===0) face.panel(solid,s*1.714,y-.102,1.009,.066,.027,bulb,light)
  }
  if (i%5===0) strip(nearby,0,-.212,5.92,.211,.014,white,Tile.Walk,7,.4)
  for(const side of outer) {
    strip(nearby,side*2.71,0,.476,depth-.027,.018,white,Tile.Ceramic,.479)
    strip(detail,side*2.388,0,.063,depth-.03,.016,brass)
    const x = cx+(alongX?0:side*3.2), z = cz+(alongX?side*3.2:0)
    const {panel}=surface(x,z,alongX?0:side,alongX?side:0)
    panel(solid,0,y-.349,depth-.008,.471,.021,enamel)
    if(i%3===0) panel(solid,0,y-.364,.371,.156,.046,bulb,light)
    if (i%6===0) panel(detail,0,y-.725,.428,.464,.062,white,Tile.Rust)
  }
}

function nameplate(layers:Layers,x:number,y:number,z:number,nx:number,nz:number,wide=false) {
  const {solid,nearby,detail}=layers
  const w=wide ? 4.21 : 1.82,h=wide ? .686 : .407
  solid.box(x,y,z,nx?.088:w,h,nz?.088:w,enamel,Tile.Stucco,2,1,true)
  const frame=surface(x,z,nx,nz)
  for(const s of outer) {
    frame.panel(nearby,0,y+s*h*.424,w-.06,.025,.054,gold)
    frame.panel(detail,s*(w/2-.102),y,.059,.059,.069,steel)
    if (wide) frame.panel(nearby,s*1.54,y,.362,.361,.064,white,Tile.Rosette)
  }
  word(nearby,frame,y,wide ? .38 : .208,.067)
}

/** Woven infill, bronze tube, bolts and amber cat's-eyes inside each collider. */
function balustrade({solid,nearby,detail}:Layers,a:Point,b:Point,n:number,corners:Point[]=[]) {
  // Join perpendicular runs on one corner upright, so the flanges and lamps
  // on otherwise coincident end posts do not compete for depth.
  const snap=(p:Point)=>corners.find(q=>Math.hypot(p[0]-q[0],p[2]-q[2])<.14)
  const start=snap(a),end=snap(b)
  if (start) a=start
  else corners.push(a)
  if (end) b=end
  else corners.push(b)
  const at=(t:number,h:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+h,a[2]+(b[2]-a[2])*t]
  const [dx,dz]=[b[0]-a[0],b[2]-a[2]]
  const length=Math.hypot(dx,dz)
  solid.tube(at(0,.968),at(1,.968),.066,gold,7,.066,true)
  solid.tube(at(0,.216),at(1,.216),.064,enamel,5)
  nearby.tube(at(0,.8),at(1,.8),.026,navy,4)
  for(const [s,t] of [[0,1],[1,0]])
    nearby.quad(at(s,.204),at(t,.204),at(t,.8),at(s,.8),0x8fa19b,Tile.Fence,length/1.37,.59)
  for(let i=0;i<=n;i++) {
    if((i===0 && start) || (i===n && end))continue
    const t=i/n, [x,y,z]=at(t,0)
    solid.box(x,y+.506,z,.094,.971,.094,enamel)
    nearby.box(x,y+.124,z,.17,.277,.17,navy,Tile.FlightDeck)
    detail.box(x,y+.527,z,.127,.133,.127,brass)
    if (i%3===0 || i===n) {
      solid.box(x,y+.845,z,.142,.1,.142,bulb,light)
      detail.box(x,y+.739,z,.149,.049,.149,red)
    }
  }
}

function walkDeck({solid,nearby,detail}:Layers,span:Span) {
  const length=dockStart+116, z=(dockStart-116)/2
  block(solid,span,navy,Tile.Stucco,11,1)
  // Dark centre inlaid with the traditional alternating waves of the promenade.
  solid.floor(axis,level+.006,z,7.992,length-.004,0xe4dcc6,Tile.Slab,3,59)
  solid.floor(axis,level+.017,z,2.71,length-.024,white,Tile.Wood,1,34)
  for(const side of outer) {
    solid.floor(axis+side*1.421,level+.017,z,.124,length-.024,brass,Tile.Stucco,1,55)
    nearby.floor(axis+side*2.93,level+.018,z,.964,length-.024,white,Tile.Plaza,.49,61)
    nearby.floor(axis+side*3.568,level+.023,z,.181,length-.024,white,Tile.Grate,.256,50)
    const edge=axis+side*4
    for (const [h,d,c] of [[.16,.278,enamel],[1.323,.26,red]]) {
      solid.box(edge,level-h,z,.093,d,length-.03,c,Tile.Stucco,41,.31)
    }
    const sections=48, bay=length/sections
    for(let j=0;j<sections;j++) {
      const start=-116+j*bay, end=start+bay
      const x=edge+side*.041
      const h=level-(j%2 ? .297 : 1.19)
      solid.tube([x,h,start],[x,2*level-h-1.487,end],.078,pearl,5)
      if (j%2) {
        nearby.box(x,level-.72,start,.155,1.03,.125,brass)
        nearby.box(x,level-.274,start,.157,.284,.328,steel)
        detail.box(x+side*.086,level-.274,start,.032,.154,.167,pearl)
      }
      if (j%3===0) {
        solid.box(x,level-.655,start,.175,.3,.89,enamel)
        solid.box(x+.085*side,level-.655,start,.057,.151,.66,bulb,light)
      }
      detail.floor(axis+side*1.675,level+.02,start+.693,.218,.542,white,Tile.FlightDeck)
    }
    const q=refuge(side)
    nearby.floor(edge-.311*side,level+.037,q,.62,2.57,white,Tile.Warning,1,4)
    nearby.floor(edge-.908*side,level+.029,q,.57,1.533,red,Tile.Stucco)
    nearby.floor(edge-.916*side,level+.041,q,.37,1.283,white,Tile.Ladder)
  }
  // Cross-girders and maintenance lamps are visible from the surf route.
  for(let j=0;j<31;j++) {
    const at=-115.5+j*4.9
    nearby.floor(axis,level+.028,at,7.38,.061,steel)
    solid.box(axis,level-1.536,at,7.93,.185,.249,steel,Tile.Stucco,3,1,true)
    if (!(j%2)) {
      for (const s of outer)
        nearby.box(axis+s*2.8,level-1.636,at,1.056,.032,.181,bulb,light,1,1,true)
    }
  }
  for (const pos of [-112,-72,-31,10]) {
    const size=pos===-112 ? 5.323 : 3.314
    solid.floor(axis,level+.038,pos,size,size,enamel,Tile.Stucco,3,3)
    solid.floor(axis,level+.051,pos,size*.962,size*.962,white,Tile.Compass)
    for (const s of outer)nearby.floor(axis,level+.045,pos+s*size*.494,size,.07,gold)
  }
}

export function bridgeDeck(layers:Layers,spans:Span[]) {
  const corners:Point[]=[]
  for (const p of spans) {
    const {role,min,max}=p
    if (role==='approach'||role==='descent') step(layers,p)
    if (role==='deck') walkDeck(layers,p)
    if (role==='guard') {
      const x=(min.x+max.x)/2,z=(min.z+max.z)/2
      const along=max.x-min.x>max.z-min.z
      balustrade(layers,[along?min.x:x,level,along?z:min.z],[along?max.x:x,level,along?z:max.z],
        Math.ceil(Math.max(max.x-min.x,max.z-min.z)/2),corners)
    }
  }
  // The 18 cm tread guards use one continuous sloped handrail per flight.
  for(const s of outer) {
    const x=axis+3.11*s,z=-112+3.11*s
    balustrade(layers,[-168,riser*.5,z],[axis+4,level+riser*.5,z],northSteps/2)
    balustrade(layers,[x,level-fall*.5,dockStart],[x,.373-fall*.5,72.8],southSteps/2)
    nameplate(layers,-169.235,.834,z-s*.102,0,-s)
    nameplate(layers,x-s*.102,1.092,71.636,-s,0)
  }
  nameplate(layers,axis-3.811,level+.529,-112,1,0,true)
  // A ceramic pad marks the actual first live centimetres of each take-off.
  for(const start of [onRamp,onSteps]) {
    const {x,y,z}=start,approach=start===onRamp, h=y-.114
    layers.nearby.box(x,h+.04,z,.592,.071,.623,navy,Tile.Stucco)
    layers.nearby.floor(x,h+.081,z,.554,.562,white,Tile.Warning)
    const ang=approach ? Math.PI*.5 : Math.PI
    const stepHeight=approach ? h-riser-.001 : h+fall
    for(let i=0;i<2;i++) {
      layers.nearby.floor(x+(approach ? (1+i)*stride : 0), stepHeight+.042-i*(approach ? riser : -fall),
        z-(approach ? 0 : (1+i)*tread),.715,.741,white,Tile.Route,1,1,ang)
    }
  }
}
