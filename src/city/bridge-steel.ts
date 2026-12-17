import { Batch, Tile, type Point, type Layers } from './geometry.ts'
import { axis, outer, level, water, type Span } from './bridge-plan.ts'

export const navy=0x193542, enamel=0x136368, pearl=0xefe2c7, gold=0xf1af46, red=0xce5132
export const brass=0xbf8243, steel=0x607277, bulb=0xffbd69, white=0xffffff
export const light=Tile.Luminaire

/** A face-local frame with U along the observer's right, V pointing up. */
export function surface(x:number,z:number,nx:number,nz:number) {
  const p = (u:number,y:number,d:number):Point=>[x+nx*d+nz*u,y,z+nz*d-nx*u]
  function panel(batch:Batch,u:number,y:number,width:number,height:number,d:number,color:number,
    tile=Tile.Plain,repeat=1,v=1,ao=1) {
    const l=u-width/2,r=u+width/2,b=y-height/2,t=y+height/2
    batch.quad(p(l,b,d),p(r,b,d),p(r,t,d),p(l,t,d),color,tile,repeat,v,ao)
  }
  return { p,panel }
}

// Strokes for the bridge's civic monogram. Individual strokes project slightly
// at corners to keep diagonal joints closed without coincident surfaces.
const letters = [
  [[0,1,.43,0],[.43,0,.86,1]],
  [[0,1,0,0],[.02,0,.74,0],[.02,.5,.54,.5],[.02,1,.74,1]],
  [[0,1,0,0],[.02,0,.7,0]],
  [[0,0,.41,1],[.41,1,.82,0],[.17,.36,.65,.36]],
  [[.76,1,0,1],[0,.98,0,.5],[0,.5,.76,.5],[.76,.5,.76,0],[.76,0,0,0]],
]
export function word(batch:Batch,frame:ReturnType<typeof surface>,y:number,size:number,d:number,vertical=false) {
  const { p }=frame
  for (const [i,glyph] of letters.entries()) {
    const x=(vertical ? -.39 : (i-2)*1.23-.39)*size
    const b=y+(vertical ? (2-i)*1.54-.5 : -.5)*size
    for(const [k,[x0,y0,x1,y1]] of glyph.entries()) {
      const r=.081/Math.hypot(x1-x0,y1-y0)
      const u=(x1-x0)*r,v=(y1-y0)*r
      const stroke=(a:number,h:number)=>p(x+a*size,b+h*size,d+.003*k)
      batch.quad(stroke(x0-u+v,y0-v-u),stroke(x1+u+v,y1+v-u),
        stroke(x1+u-v,y1+v+u),stroke(x0-u-v,y0-v+u),0xeec687,light)
    }
  }
}

function lifeRing({nearby,detail}:Layers,frame:ReturnType<typeof surface>,y:number) {
  const {p,panel}=frame
  panel(nearby,0,y+.296,.237,.441,.064,navy)
  panel(nearby,0,y+.437,.156,.091,.076,brass)
  const point=(i:number)=>p(Math.cos(i*Math.PI/8)*.391,y+Math.sin(i*Math.PI/8)*.391,.099)
  for(let i=0;i<16;i++) nearby.tube(point(i),point(i+1),.069,i%4===1?pearl:0xf35c32,6)
  for (const s of outer) detail.tube(p(0,y+.415,.141),p(s*.064,y+.276,.151),.014,navy,4)
}

/** Both the deck and the sea side of the rescue ladders are visible. Keep the
 * underside of the span closed and mark the outward climbing face in amber. */
function rescue(layers:Layers,p:Span) {
  const {solid,nearby,detail}=layers,{min,max}=p
  const x=(min.x+max.x)/2,z=(min.z+max.z)/2,h=max.y,sign=Math.sign(x-axis)
  block(solid,p,red)
  const {panel}=surface(x+sign*.115,z,sign,0)
  const y=(water+h)/2
  panel(solid,0,y,1.238,h-water,.019,navy,Tile.Stucco)
  panel(solid,0,y,.836,h-water,.043,white,Tile.Ladder,1,6)
  for(const s of outer) {
    solid.box(x+sign*.142,y-.009,z+s*.428,.086,h-water-.018,.084,gold)
    for (let i=0;i<3;i++) {
      const b=-.79+3.76*i
      nearby.box(x+sign*.131,b,z+s*.586,.081,.872,.212,steel)
      nearby.box(x+sign*.18,b,z+s*.586,.069,.515,.119,bulb,light)
    }
  }
  // Raised rungs follow the atlas spacing and meet the two handrails.
  for(let i=1;i<30;i++){
    const b=h-i*(h-water)/30
    detail.tube([x+sign*.174,b,z-.43],[x+sign*.174,b,z+.43],.022,0xc7c3ad,5)
  }
  nearby.floor(x,h+.01,z,.227,1.322,white,Tile.Warning,.5,2)
  const back=surface(x-sign*.115,z,-sign,0)
  back.panel(solid,0,1.949,1.18,8.752,.024,navy,Tile.Pipe,1,3)
  back.panel(nearby,0,1.92,.902,8.51,.041,enamel,Tile.Stucco,1,5)
  back.panel(nearby,0,-1.921,1.332,1.198,.054,0x577061,Tile.Slab,1,.5,.41)
  for (const band of [-.76,4.52,6.03])back.panel(solid,0,band,1.416,.296,.073,white,Tile.Warning,3)
  back.panel(nearby,0,5.233,.742,.236,.058,bulb,light)
  lifeRing(layers,back,1.774)
}

function stepside(layers:Layers,p:Span) {
  const {solid,nearby,detail}=layers,{min,max}=p
  const x=(min.x+max.x)/2,z=(min.z+max.z)/2,y=max.y,dx=max.x-min.x,dz=max.z-min.z
  const nx=dx<dz?Math.sign(x-axis):0,nz=dx>dz?Math.sign(z+112):0
  const front=surface(x+nx*dx/2,z+nz*dz/2,nx,nz)
  const back=surface(x-nx*dx/2,z-nz*dz/2,-nx,-nz)
  const h=y-water, count=Math.round(h/.327)
  block(solid,p,enamel)
  front.panel(solid,0,y-h/2,.889,h,.028,navy)
  front.panel(solid,0,y-h/2,.718,h,.047,white,Tile.Ladder,1,count/5)
  for(const s of outer){
    const u=s*.387
    solid.tube(front.p(u,water,.068),front.p(u,y,.068),.059,gold,6,.059,true)
  }
  for(let i=1;i<count;i++) {
    const b=y-i*h/count
    detail.tube(front.p(-.393,b,.073),front.p(.393,b,.073),.023,pearl,5)
  }
  nearby.floor(x,y+.009,z,dx-.012,dz-.012,white,Tile.Warning,2)
  back.panel(nearby,0,-1.583,.81,1.64,.028,0x678777,Tile.Slab)
  back.panel(nearby,0,-.53,.97,.275,.04,white,Tile.Warning)
}

export function block(batch:Batch,{min,max}:Span,color:number, tile=Tile.Stucco, u=1,v=1) {
  const base=min.y===water ? water-.42 : min.y
  batch.box((min.x+max.x)*.5,(base+max.y)*.5,(min.z+max.z)*.5,max.x-min.x,max.y-base,
    max.z-min.z,color,tile,u,v,true,.55)
}

function landing({solid,nearby,detail}:Layers,x:number,z:number,h:number) {
  const top=surface(x,z+2.8,0,1), back=surface(x,z+.57,0,-1)
  for(const frame of [top,back]) {
    const {panel}=frame
    panel(solid,0,h-1.11,7.55,1.69,.029,navy,Tile.Stucco,4)
    for(const s of outer) {
      panel(solid,0,h-1.11+.799*s,7.58,.083,.053,gold)
      panel(nearby,3.02*s,h-1.11,.938,.938,.063,white,Tile.Rosette)
      for(const j of [-1,1]) panel(detail,3.58*s,h-1.11+.55*j,.094,.094,.056,steel)
    }
    word(solid,frame,h-1.11,.824,.061)
  }
  nearby.floor(x,h+.008,z+1.685,7.99,2.18,0xebd9c1,Tile.FlightDeck,6,2)
  nearby.floor(x,h+.021,z+1.685,1.92,1.92,white,Tile.Compass)
  for (const s of outer) {
    solid.box(x,h-.082,z+1.685+1.09*s,7.98,.116,.11,red)
    nearby.floor(x,h+.018,z+1.685+.916*s,7.94,.121,white,Tile.Warning,18)
    nearby.floor(x+3.646*s,h+.018,z+1.685,.217,1.707,white,Tile.Grate)
    solid.box(x+2.74*s,h-2.266,z+1.693,1.35,.084,.466,steel,Tile.Plain,1,1,true)
    solid.box(x+2.74*s,h-2.311,z+1.693,1.08,.036,.32,bulb,light,1,1,true)
  }
}

function lighthouse(layers:Layers,span:Span) {
  const {solid,nearby,detail}=layers
  const {min,max}=span, x=(min.x+max.x)/2,z=(min.z+max.z)/2,h=max.y
  const mast=span.role==='mast', exterior=Math.sign(x-axis), top=h-2.86
  const w=max.x-min.x,d=max.z-min.z
  const foot=mast?level+1.49:4.1
  // White ceramic ribs frame a recessed blue sail on both broad elevations.
  for(const direction of outer) {
    const outerFace = direction===exterior
    const frame=surface(x+direction*w/2,z,direction,0)
    const {panel,p}=frame
    const width=d-.49
    const start=foot+1.27, end=top-1.06
    panel(solid,0,(start+end)/2,width,end-start,.032,enamel,Tile.Stucco,2,(end-start)/4,.6)
    for(const s of outer) {
      const u=s*(width/2-.142)
      solid.box(x+direction*(w/2+.058),(start+end)/2,z+u,.085,end-start,.152,pearl)
      panel(solid,u*.87,(start+end)/2,.052,end-start,.088,0xd39050,light)
      panel(nearby,u*.78,(start+end)/2,.13,end-start-.15,.057,navy,Tile.Corrugated,1,(end-start)/6)
    }
    if (mast) {
      const sail=width*.311, y=top-12.7
      // Twin asymmetric lateen sails picked out against the darker inlay.
      solid.quad(p(-sail,start+.94,.061),p(-.18,start+.94,.061),p(.745,y,.061),
        p(.583,y,.061),pearl,Tile.Stucco,1,8,.58)
      solid.quad(p(.043,start+1.22,.061),p(sail,start+1.22,.061),p(.868,y-3.58,.061),
        p(.793,y-3.58,.061),gold,Tile.Stucco,1,7,.57)
      panel(solid,0,start+.455,2.8,.39,.072,red)
      panel(solid,0,top-6.85,2.743,10.99,.051,navy,Tile.Stucco,1,5)
      if(outerFace) word(solid,frame,top-6.85,1.319,.083,true)
      else {
        for (let i=0;i<4;i++)
          panel(nearby,0,top-3.06-i*2.53,2.42,2.32,.073,white,i%2?Tile.Ceramic:Tile.Rosette)
      }
      panel(nearby,0,level+1.61,2.26,2.33,.114,white,Tile.Mural)
      for(const s of outer) {
        const u=s*1.684
        panel(nearby,u,level+1.82,.64,1.13,.094,navy)
        panel(nearby,u,level+1.937,.547,.547,.112,white,Tile.Rosette)
        panel(detail,u,level+1.503,.437,.167,.112,0xffd9c1,Tile.Grate)
        for(let i=0;i<6;i++) {
          const b=start+(i+.53)*(end-start)/6
          panel(detail,u,b,.414,.273,.126,brass)
          for(const sign of outer)panel(detail,u+sign*.124,b,.052,.075,.141,navy)
        }
      }
    } else {
      panel(solid,0,(start+end)/2,.853,end-start-.51,.071,pearl,Tile.Ladder,1,6)
      panel(nearby,0,2.28,1.47,1.44,.067,white,Tile.Mural)
    }
    panel(solid,0,-2.104,d,1.171,.042,0x5b7166,Tile.Slab,1,.5,.33)
    panel(nearby,.31,-1.254,.824,.94,.064,white,Tile.Rust)
    panel(solid,0,-.132,d,.235,.036,white,Tile.Warning,d)
    if(mast) {
      // Fender bars wrap the splash zone on both sides of the bearing.
      for (const s of outer) {
        const b=z+1.807*s
        nearby.box(x+direction*(w/2+.055),.785,b,.122,5.76,.363,navy,Tile.Stucco)
        nearby.box(x+direction*(w/2+.124),.785,b,.062,5.28,.181,steel)
        for (const y of [-1.23,1.43,3.185])panel(detail,s*1.807,y,.322,.152,.164,gold)
      }
      panel(nearby,0,4.86,2.69,1.076,.027,navy,Tile.Stucco)
      panel(nearby,0,4.88,2.38,.83,.042,0xdeb696,Tile.Grate)
      panel(solid,0,5.64,1.126,.168,.085,bulb,light)
      lifeRing(layers,frame,1.52)
    }
    panel(nearby,0,h-1.19,d*.71,.843,.053,white,Tile.Ceramic)
    for (let i=0;i<3;i++)
      panel(solid,0,h-1.913-.29*i,d*.61,.13,.073,i===2?bulb:red,i===2?light:Tile.Plain)
  }
  for (const dir of outer) {
    const { panel }=surface(x,z+dir*d/2,0,dir)
    panel(solid,0,h*.5,1.18,h-.73,.035,red,Tile.Stucco,1,h/3,.5)
    panel(solid,0,h*.5,.802,h-.81,.059,navy,Tile.Stucco,1,h/2)
    panel(nearby,0,(h-2.814)/2,.72,h+1.27,.086,white,Tile.Ladder,1,(h+1.27)/1.67)
    for (const s of outer) {
      panel(solid,s*.789,h/2,.139,h-.34,.052,brass)
      for(let j=0;j<h-1;j+=6.8) {
        const y=j+.997
        panel(solid,s*.767,y,.348,.755,.084,navy)
        panel(solid,s*.767,y,.243,.521,.118,bulb,light)
        for (const edge of outer)
          panel(detail,s*.767,y+.18*edge,.265,.03,.134,brass)
      }
    }
    panel(solid,0,-2.104,w,1.171,.033,0x526457,Tile.Slab,1,.65,.47)
    panel(solid,0,-.226,w,.245,.093,white,Tile.Warning,3)
    panel(solid,0,h-.47,1.94,.28,.094,white,Tile.Warning,3)
    panel(nearby,0,h-1.153,.893,.886,.109,white,Tile.Rosette)
  }
  for (const s of outer) {
    const u=x+s*(w/2-.095)
    for(const dir of outer) {
      const v=z+dir*(d/2-.088)
      solid.box(u,(h-1.032)/2,v,.235,h+.968,.216,0xddd1b3,Tile.Stucco,1,h/4)
      nearby.box(u,h-1.74,v,.27,2.6,.27,brass)
      for(const band of [h-.48,foot-1.49,.422])
        nearby.box(u,band,v,.28,.147,.296,navy)
    }
    nearby.floor(x+s*.714,h+.008,z,.252,d-.129,white,Tile.Warning,1,6)
    nearby.floor(x,h+.008,z+s*(d/2-.229),.855,.328,0xbed4d0,Tile.FlightDeck)
  }
}

export function bridgeSteel(layers:Layers,p:Span) {
  const {solid,nearby}=layers
  const {min,max,role}=p,x=(min.x+max.x)/2,z=(min.z+max.z)/2,h=max.y
  if (role==='beam') {
    block(solid,p,pearl)
    landing(layers,axis,z-1.685,h)
  } else if(role==='mast'||role==='terminal') {
    block(solid,p,pearl,Tile.Stucco,1.5,h/4)
    lighthouse(layers,p)
  } else if(role==='saddle') {
    block(solid,p,red)
    for(const y of [min.y+.3,h-.124]) solid.box(x,y,z,.758,.197,.752,navy)
    if (h-min.y>1) for(const s of outer) nearby.box(x+s*.354,h-1.14,z,.088,1.477,.18,bulb,light)
  } else if(role==='rescue') {
    rescue(layers,p)
  } else if(role==='stepside') {
    stepside(layers,p)
  } else if(role==='foot'||role==='strut') {
    const w=max.x-min.x,d=max.z-min.z
    block(solid,p,0xc2bea7,Tile.Slab,1,(h-water)/3)
    solid.box(x,h-.244,z,w+.24,.427,d+.24,enamel,Tile.Stucco)
    solid.box(x,-2.23,z,w+.057,1.219,d+.057,0x56695b,Tile.Slab)
    solid.box(x,-.857,z,w+.106,.227,d+.106,white,Tile.Warning,5)
    for(const s of outer) {
      const {panel}=surface(x+w*.5*s,z,s,0)
      panel(nearby,0,-.12,d*.73,.25,.069,bulb,light)
      if (role==='foot') panel(nearby,0,2.87,4.86,4.76,.027,white,Tile.Mural)
    }
  }
}
