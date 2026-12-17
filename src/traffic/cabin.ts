import { twoTone, amber, carbon, glass, gunmetal, paint, piano, Shell, signal, silver, tail, trim, wiper, type Point3 } from './shapes.ts'
import type { Model } from './catalog.ts'
import { profiles, type Profile } from './profile.ts'
import { bead, lerp, mix, patch } from './surface.ts'
import { cargoBody, cargoBed } from './cargo.ts'

export function windshield(m:Model) {
  const p=profiles.find(p=>p.m===m)!,g=p.glass
  const [bottom,low,z0]=p.screen(-1,1,0)
  const [top,high,z1]=p.screen(-1,1,1)
  return {low,high,z0,z1,bottom,top,pillar:g.post}
}

function pillars(s:Shell,p:Profile,a:number,detail:boolean) {
  const {hatch,taxi,van,pickup,glass:g}=p
  const n=detail?14:6, steps=detail?7:3
  for(const end of [-1,1]) {
    const front=end<0
    const start=front?0:1
    const post=front?p.hatch?piano:paint:hatch?piano:paint
    const width=front?.064:van?.088:pickup?.135:hatch?.147:.113
    const spread=front?.061:van?.075:pickup?.092:hatch?.142:.128
    // A rounded extrusion bridging both glass planes. The wider C posts
    // taper towards the lower edge of the quarter light.
    const strut=(u:number,v:number,d:number):Point3=>{
      const low=p.screen(end,a*(1-width),v)
      const high=p.sideGlass(a,start-end*spread*(front?1:.75+.25*v),v)
      const elbow=p.sideGlass(a,start,v)
      const h=lerp(lerp(low,elbow,u),lerp(elbow,high,u),u)
      const radius=(front?.047:.068)*(1-(2*u-1)**2)
      const bend=front?.113*v*(1-v):0
      h[0]+=a*(d+.004+radius*.83)
      h[1]+=v*.006-.008*(1-v)
      h[2]+=end*(d+.005+radius*.65+bend*.18)
      return h
    }
    s.surface(post,steps,n,(i,j)=>strut(i/steps,j/n,.004),false,a===end)
    if(detail){
      bead(s,carbon,n,t=>strut(.025,t,.001),.009,[a,0,0],5)
      bead(s,piano,n,t=>strut(.978,t,.003),.012,[a,0,0],5)
    }
  }
  if(!van && !pickup){
    const b=(u:number,v:number,d:number):Point3=>{
      const pos=mix(g.post,g.post+(hatch?.104:.19),v)
      const left=p.glassEnd(-1,v),right=p.glassEnd(1,v)
      const t=(pos-left+(u-.5)*.114)/(right-left)
      return p.sideGlass(a,t,v,d+.01*Math.sin(Math.PI*u))
    }
    s.surface(piano,4,n,(i,j)=>b(i*.25,j/n,.005),false,a>0)
    if(detail)s.surface(carbon,1,n,(i,j)=>b(.49+i*.041,j/n,.011),false,a>0)
    if(hatch) {
      // Floating rear rail and rising quarter-window kick.
      s.surface(piano,n,2,(i,j)=>{
        const t=.666+.328*i/n
        const height=.29*(i/n)**2
        return p.sideGlass(a,t,.018+(height+.073)*j*.5,.009)
      },false,a>0)
      if(detail)s.surface(gunmetal,n,1,(i,j)=>p.sideGlass(a,.679+.291*i/n,.082+.226*(i/n)**2+.017*j,.011),false,a>0)
    }
  }
  // Rolled roof edge, black seals and bright lower waist moulding.
  const count=detail?24:8
  s.surface(hatch?piano:paint,count,3,(i,j)=>{
    const t=i/count
    const h=p.sideGlass(a,t,1-j*.019,[.001,.021,.023,.01][j])
    h[1]+=[.002,.009,.004,0][j]
    return h
  },false,a<0)
  s.surface(carbon,count,1,(i,j)=>p.sideGlass(a,i/count,j*.048,.004),false,a>0)
  if(detail){
    bead(s,van||pickup?trim:silver,count,t=>p.sideGlass(a,t,.014,.009),.009,[a,0,0],6)
    bead(s,taxi?silver:trim,count,t=>p.sideGlass(a,t,.928,.009),.007,[a,0,0],5)
    if(!van&&!pickup)bead(s,carbon,8,v=>p.sideGlass(a,.756+.045*v,v,.003),.012,[a,0,0],5)
  }
}

function mirrors(s:Shell,p:Profile,a:number,detail:boolean) {
  const {w,van,pickup}=p
  const base=p.sideGlass(a,.171,.184)
  const x=a*(w+.018),y=base[1]+(van?.031:.008),z=base[2]-.055
  const outer=van||pickup?trim:paint
  const r=van?.103:.082
  s.rod(carbon,[base[0]-a*.027,base[1]-.045,base[2]],[x-a*.016,y-.033,z],.031,detail?9:5)
  s.rounded(outer,[[y-r*.71,.067,z-.014,z+.051,.023],[y-r*.43,.103,z-.049,z+.072,.035],
    [y+r*.27,.119,z-.087,z+.074,.049],[y+r,.098,z-.063,z+.062,.051],
    [y+r*1.12,.062,z-.018,z+.046,.025]],detail?4:1,x)
  if(!detail)return
  const h=r*.98
  patch(s,carbon,(u,v)=>[x+.203*(u-.5),y+h*(v-.227),z+.076],8,.173)
  patch(s,glass,(u,v)=>[x+.179*(u-.5),y+h*.78*(v-.13),z+.079+.002*Math.sin(u*Math.PI)],8,.145)
  patch(s,signal,(u,v)=>[x+a*(u-.397)*.167,y+v*.012,z-.083+.029*(u-.24)**2],8,.058,a>0)
  if(van)patch(s,gunmetal,(u,v)=>[x+.162*(u-.5),y+h*(v*.183-.505),z+.071],6,.1)
}

function top(s:Shell,p:Profile,detail:boolean) {
  const {m,hatch,taxi,pickup,van,glass:g}=p
  const color=hatch||pickup?twoTone:paint
  const n=detail?16:6,r=detail?22:7
  s.surface(color,n,r,(i,j)=>p.roof(2*i/n-1,j/r),false,true)
  s.surface(carbon,n,2,(i,j)=>{
    const a=p.roof(2*i/n-1,j*.5)
    a[1]-=.047
    return a
  })
  for(const end of [-1,1]){
    const front=end<0
    s.surface(color,n,3,(i,j)=>{
      const point=p.screen(end,2*i/n-1,1-j*.021,[.001,.014,.015,.006][j])
      point[1]+=[.001,.007,.003,.001][j]
      return point
    },false,end>0)
    if(detail) {
      bead(s,carbon,n,u=>p.screen(end,u*2-1,.932,.008),.008,[0,0,end],5)
      bead(s,trim,n,u=>p.screen(end,u*2-1,.022,.012),.017,[0,0,end],7)
    }
    if(!front&&!van) {
      s.surface(tail,6,1,(i,j)=>p.screen(end,.274*(i/3-1),.857+j*.048,.005))
    }
  }
  if(!detail)return
  for(const a of [-1,1]){
    if(hatch) {
      bead(s,silver,24,t=>p.roof(a*.867,.04+.92*t),.008,[0,1,0],5)
    } else if(taxi) {
      bead(s,trim,14,t=>p.roof(a*.811,.087+.811*t),.007,[0,1,0],4)
    } else if(pickup){
      const edge=(t:number)=>{
        const point=p.roof(a*.844,.12+.74*t)
        point[1]+=.062
        return point
      }
      bead(s,trim,12,edge,.025,[0,1,0],8)
      for(const t of [0,1]){
        const [x,y,z]=edge(t)
        s.rounded(carbon,[[y-.075,.043,z-.099,z+.099,.033],[y+.015,.032,z-.051,z+.051,.031]],2,x)
      }
    }
  }
  if(hatch) {
    // Compact's short overhang, black contrast roof and roof-edge stop lamp.
    const spoiler=(u:number,v:number,d:number):Point3=>{
      const [x,y,z]=p.roof(u,1)
      return [1.087*x,y+.057+.015*Math.sin(v*Math.PI)+d,z-.103+.283*v]
    }
    s.surface(twoTone,18,4,(i,j)=>spoiler(i/9-1,j*.25,0),false,true)
    s.surface(trim,18,1,(i,j)=>spoiler(i/9-1,1,-.036*j))
    s.surface(tail,10,1,(i,j)=>spoiler(i/16-.3125,1.015,-.029+.016*j))
    for(const a of [-1,1]){
      s.box(trim,a*.41,m.roof-.099,g.rail-.02,.051,.081,.123)
    }
  } else if(pickup) {
    for(const x of [-.44,-.22,0,.22,.44]) {
      const point=p.roof(x,.088)
      s.box(trim,point[0],point[1]+.007,point[2],.087,.036,.076)
      s.box(amber,point[0],point[1]+.013,point[2]-.039,.056,.016,.023)
    }
  }
  if(!van) {
    const z=g.rail-.472
    s.loft(hatch?trim:paint,0,z,[[m.roof-.071,.039,.114,0],[m.roof-.014,.033,.084,.024],
      [m.roof+.035,.016,.028,.072],[m.roof+.043,.009,.01,.08]],10)
  }
}

function wipers(s:Shell,p:Profile) {
  const m=p.m
  const {low,z0}=windshield(m)
  const {left,right,tilt:slope,reach}=p.wash(-1)
  for(const x of [left,right]) {
    const point=(dx:number,dy:number,depth:number):Point3=>[
      x+dx,low+dy*Math.cos(slope)-.013,z0+dy*Math.sin(slope)-.098-depth,
    ]
    s.joint=4
    s.pivot=point(0,.021,0)
    s.rod(wiper,s.pivot,point(-.49*reach,.072,.013),.009,6)
    bead(s,wiper,8,t=>point(mix(-reach,.017,t),mix(.104,.041,t),.007),
      .009,[0,Math.sin(slope),-Math.cos(slope)],6,.74)
    s.rod(wiper,point(-.54*reach,.074,.008),point(-.48*reach,.069,.009),.016,6)
  }
  s.fixed()
  if(p.hatch){
    const [x,y,z]=p.screen(1,0,.087)
    const {tilt}=p.wash(1)
    const point=(u:number,v:number,d:number):Point3=>[x+u,y+v*Math.cos(tilt),z+v*Math.sin(tilt)+d]
    s.joint=4
    s.pivot=[x,y,z]
    s.rod(wiper,point(0,0,-.003),point(0,0,.048),.025,10)
    s.rod(wiper,point(0,0,.033),point(.244,.069,.024),.011,6)
    bead(s,wiper,10,t=>point(.067+t*.341,.031+.048*t,.007),.009,
      [0,-Math.sin(tilt),Math.cos(tilt)],6)
    s.fixed()
  }
}

export function cabin(s:Shell,kind:number,detail:boolean) {
  const p=profiles[kind]
  top(s,p,detail)
  for(const a of [-1,1]){
    pillars(s,p,a,detail)
    mirrors(s,p,a,detail)
  }
  if(detail)wipers(s,p)
  if(p.van)cargoBody(s,p,detail)
  if(p.pickup)cargoBed(s,p,detail)
}
