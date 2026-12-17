import { TAU, Tile, type Layers } from './geometry.ts'
import type { Fixture, Site } from './layout.ts'
import { chrome, enamel, glass, saloon, sidePort, sideStarboard, windshield } from './vehicle-finish.ts'
import {
  bodyShape, bright, cherry, cream, gold, iron, mix, panel, rubber, seal, seam, sides, teal, white, type Shape,
} from './vehicle-shape.ts'
import { bodywork } from './vehicle-body.ts'
import { flankDetails } from './vehicle-livery.ts'
import { busNumber, fascias } from './vehicle-fascia.ts'

export function parkedVehicle(layers:Layers,site:Site<Fixture>){
  const body=bodyShape(layers,site)
  bodywork(body)
  fascias(body)
  for(const s of sides){
    windows(body,s)
    mirror(body,s)
  }
}

function windows(a:Shape,s:number){
  const {bus,car,van,solid,nearby,detail,glassWidth,cabin,p,top,nose,tail,front,rear,
    bevel,belt,edge,end,model,plate,waist}=a
  const low=s>0?nose:tail, high=s>0?front:rear
  const lower=bus?(s>0?.038:.223):.057
  const upper=bus?.714:.931
  const windshieldAt=(t:number,q:number,lift:number)=>{
    const u=(glassWidth(q)-bevel+.013)*t
    return p(u,mix(belt,top,q),s*(mix(low,high,q)+.012+(bus?.057:.071)*(1-t*t)+lift))
  }
  const wind=(t:number,k:number,inset:number,lift:number)=>{
    const x=s*(t*2-1)*(1-inset)
    const bottom=lower+inset*.31+.018*x*x
    const topEdge=upper-inset*.63-(bus?.009:.051)*x*x
    return windshieldAt(x,mix(bottom,topEdge,k),lift)
  }
  if(van&&s<0){
    // Rear glazing belongs to the two swinging cargo doors. Maintain the
    // continuous centre mullion and match the offset latch below.
    for(const k of sides){
      const u=k===1?.038:.551
      panel(solid,(t,q)=>wind(u+.411*t,.194+.731*q,.014,.008),0x233442,glass,.109,.137,4)
      panel(detail,(t,q)=>wind(u-.009+.429*t,.179+.764*q,.014,.003),seal,0,.111,.138,4)
      seam(detail,(t,q)=>wind(u+.414*t,.172+.013*q,.014,.014),4,iron)
    }
  }else{
    panel(solid,(t,q)=>wind(t,q,.014,.007),0x233442,s>0?windshield:glass,.087,.155,8)
    // A rolled rubber gasket surrounds the clear aperture. Its edges align
    // with the wiper pivot and the beginning of the A pillar.
    panel(detail,(t,q)=>wind(t,q,-.011,0),seal,0,.092,.143,8)
    seam(detail,(t,q)=>wind(t,-.017+.032*q,-.009,.009),8,iron)
  }
  if(s>0){
    for(const k of sides){
      const blade=(t:number,dy:number,lift:number)=>windshieldAt(
        s*(k*.436+mix(.322,-.38,t)),lower+.061+.105*t+dy,lift)
      detail.tube(blade(.017,-.031,.024),blade(.533,.007,.022),.009,iron,4)
      for(let j=0;j<4;j++)detail.tube(blade(j/4,0,.018),blade((j+1)/4,0,.018),.012,seal,5)
    }
  }
  if(s<0 && car&&model===1){
    const at=(t:number)=>windshieldAt((t-.5)*1.042,lower+.067+.105*t,.023)
    detail.tube(at(-.05),at(.54),.013,iron,4)
    for(let j=0;j<4;j++)detail.tube(at(.235+.187*j),at(.422+.187*j),.012,seal,4)
  }
  if(s<0 && car){
    for(let i=0;i<6;i++)seam(detail,(t,q)=>wind(.061+.878*t,.23+i*.107+q*.006,.014,.014),8,iron)
    seam(nearby,(t,q)=>wind(.336+.328*t,.918+q*.051,.014,.015),6,cherry)
    seam(detail,(t,q)=>wind(.369+.262*t,.92+q*.024,.014,.019),6,0xff3618)
  }
  if(bus){
    // The illuminated sign is just outside the visor of the saloon.
    const route=(u:number,q:number)=>windshieldAt(u*s,q,.032)
    solid.quad(route(-.933,.738),route(.933,.738),route(.933,.954),route(-.933,.954),white,Tile.Bus)
    plate(nearby,s,edge+.01,1.059,0,2*(end-a.pad),.045,gold)
    detail.tube(route(-.91,.943),route(.91,.943),.011,bright,4)
  }
  function pane(l:number,r:number,dl=0,dr=0,q0=.067,q1=.924,finish=glass){
    // Higher belt at the tail, crown that drops away from the centre post.
    // The curve is different on each hatch. All door trim follows this frame.
    const at=(t:number,k:number,inset:number,lift:number)=>{
      const u=mix(inset,1-inset,s>0?1-t:t)
      const edge=dl?1-u:u
      const beltLift=car&&dl ? [.302,.061,.165][model]*edge*edge : 0
      const crown=car?[.239,.048,.127][model]*edge*edge*edge:van?.042*edge*edge:0
      const q=mix(q0+inset*.68+beltLift,q1-inset*.48-crown,k)
      return cabin(s,mix(l+q*dl,r+q*dr,u),q,lift)
    }
    const rx=bus?.043:van?.096:.164, ry=bus?.068:van?.116:.204
    const cols=bus?1:4
    panel(solid,(t,q)=>at(t,q,.012,.017),0x263648,finish,rx,ry,cols)
    panel(detail,(t,q)=>at(t,q,-.013,.008),seal,0,rx,ry,cols)
    if(bus)seam(nearby,(t,q)=>at(t,.744+.021*q,.015,.024),1,iron)
    else {
      seam(nearby,(t,q)=>at(t,-.037+.048*q,-.023,.024),6,bright,chrome)
      seam(detail,(t,q)=>at(.131+t*.738,1+.027*q,-.031,.024),5,bright,chrome)
      if(car && dl && model!==0){
        detail.surface(1,5,(i,j)=>at(s>0?.763+.032*i:.204+.032*i,.022+.962*j/5,.009,.027),seal)
      }
    }
  }
  if(bus)busWindows(a,s,pane)
  else {
    const post=van?nose-1.425:model===0?-.602:model===1?-.101:-.268
    pane(post+.014,nose-bevel-.013,0,front-nose,.052,.951,s>0?sidePort:sideStarboard)
    if(car){
      pane(-tail+bevel+.018,post-.029,tail-rear,0,.046,.933,s>0?sidePort:sideStarboard)
      detailLatches(a,s,post)
    }else vanPanels(a,s,post)
    door(a,s,post)
    flankDetails(a,s)
    if(van){
      panel(nearby,(t,q)=>a.side(s,post+.193+s*.178*(.5-t),waist-.197+.053*q,.012),rubber,0,.159,.213)
    }
  }
}

function door(a:Shape,s:number,post:number) {
  const {car,detail,nearby,model,waist,axle,well,peak,sill,nose,side,cabin}=a
  const dash=(v:number,y:number)=>side(s,v,y,.018)
  for(const end of [post,axle-well-.041]){
    const at=(t:number,j:number)=>{
      const y=mix(sill+.117,waist+.043,t)
      let v=end
      if(end!==post){
        v-=.119*(1-t)*(1-t)
        v+=Math.max(0,t-.677)**2*(nose-end)*7.91
      }
      return dash(v-s*j*.012,y)
    }
    seam(nearby,(t,j)=>at(1-t,j),7,0x162025)
  }
  const gap=axle-well-.038
  seam(detail,(t,q)=>side(s,s*mix(gap,-gap,t),sill+.114+q*.012,.012),2,iron)
  // Swage line and light-catching lower return in the door stamping.
  const rib=(t:number,j:number)=>{
    const v=s*mix(gap,-gap,t)
    const y=sill+.153+.069*t+.012*Math.sin(t*3.3)
    return side(s,v,y+.044*j,.003+.011*Math.cos(j*Math.PI))
  }
  if(car){
    detail.surface(5,2,(i,j)=>rib(i/5,j*.5-.5),a.paint,enamel,.53)
    seam(nearby,(t,q)=>side(s,s*mix(gap-.119,-gap+.119,t),.431+q*(model===1?.033:.021),.006),3,model===1?iron:bright,chrome)
  }
  nearby.surface(1,5,(i,j)=>cabin(s,post+s*.084*(.5-i),.018+.941*j/5,.024),seal)
  seam(detail,(t,j)=>cabin(s,post-s*j*.012,.938-.871*t,.028),3,iron)
  if(car){
    const span=a.end-a.pad-.021
    detail.surface(6,3,(i,j)=>{
      const t=i/6,y=waist-.038+(.011-.021*t)+.011*j
      return side(s,s*span*(1-t*2),y,[.001,.006,.012,.002][j])
    },a.paint,enamel,.64)
  }
}

function detailLatches(a:Shape,s:number,post:number){
  const {nearby,detail,tail,side,waist,model,axle,well,radius}=a
  const offset=-axle+well+.041
  if(model!==0){
    // Keep the panel gap continuous around the wheel lip. The rear
    // handle sits ahead of that cut, away from the quarter marker.
    const r=well+(model===1?.089:.079)
    nearby.surface(1,10,(i,j)=>{
      const t=(j-1)*Math.PI/12
      const y=j===0?a.sill+.113:j===8?waist:j===9?waist+.04:j===10?a.belt:radius+r*Math.sin(t)
      const v=j===0?r-axle:j>7?mix(-axle,-tail+.238,(j-7)/3):-axle+r*Math.cos(t)
      return side(s,v-s*(i-.5)*.012,y,j===7||j===8?.016:.011)
    },iron)
  }
  for(const v of model===0?[post+.204]:[post+.204,offset+.035]){
    const at=(t:number,k:number,lift:number)=>side(s,v+s*.207*(.5-t),waist-.108+.063*k,lift)
    panel(nearby,(t,k)=>at(t,k,.009),rubber,0,.144,.286)
    panel(detail,(t,k)=>at(.065+.814*t,.36+.51*k,.019),model===2?bright:a.paint,chrome,.087,.213,2)
  }
  if(s>0){
    detail.surface(14,1,(i,j)=>{
      const angle=i*TAU/14,r=j?.035:.042
      return side(s,-axle-.334+r*Math.sin(angle),waist-.088+r*Math.cos(angle),.006)
    },iron,0,1,true)
  }
}

function mirror(a:Shape,s:number){
  const {bus,van,nearby,detail,p,edge,paint,nose,end}=a
  const y=bus?2.147:van?1.344:1.048
  const v=bus?end-.391:nose-.329
  const u=edge+(bus?.102:.098)
  const rw=bus?.087:.102,rh=bus?.222:van?.116:.076
  const center=p(s*u,y,v)
  const shell=bus||a.car&&a.model===0?iron:a.car&&a.model===1?a.roof:paint
  const curve=(t:number)=>Math.sign(t)*Math.pow(Math.abs(t),.63)
  const at=(theta:number,scale:number,d:number)=>p(s*u+rw*curve(Math.cos(theta))*scale,y+rh*curve(Math.sin(theta))*scale,v+d)
  nearby.tube(p(s*(edge-.103),y+(bus?.495:-.098),v+.026),center,bus?.033:.025,iron,6)
  nearby.surface(12,3,(i,j)=>at(i*TAU/12,[.87,1,.923,.043][j],[-.055,.016,.048,.084][j]),
    shell,enamel,.87,true)
  const window=(t:number,q:number,r:number,d:number)=>p(s*u+rw*(1-2*t)*r,y+rh*(2*q-1)*r,v+d)
  panel(nearby,(t,q)=>window(t,q,.889,-.056),seal,0,.297,.246)
  panel(detail,(t,q)=>window(t,q,.754,-.059),bright,chrome,.258,.209,2)
  panel(detail,(t,q)=>window(1-t,q,.045,.085),shell,enamel)
  if(bus){
    nearby.tube(p(s*(edge-.053),y+.445,v-.173),p(s*(edge+.148),y+.286,v),.026,iron,5)
    nearby.tube(p(s*(edge+.148),y+.286,v),p(s*(edge+.148),y+.108,v),.027,iron,5)
  }
  const arc=(t:number,q:number)=>at((s>0?0:Math.PI)-s*t*.577,1.013,q*.045-.023)
  seam(detail,arc,4,bus?gold:cream)
}

function vanPanels(a:Shape,s:number,post:number){
  const {detail,nearby,tail,rear,h,bevel,cabin,side,belt,top,waist,axle,well,p,face,box,flat,paint,fleet}=a
  const l=-tail+bevel+.125,r=post-.124,c=(l+r)*.5
  const patch=(t:number,q:number,d:number)=>cabin(s,mix(l,r,s>0?1-t:t),mix(.157,.865,q),d)
  panel(nearby,(t,q)=>patch(t,q,.007),iron,0,.045,.129,2)
  panel(nearby,(t,q)=>patch(.008+.984*t,.024+.952*q,.013),paint,enamel,.044,.124,2)
  const art=[Tile.Market,Tile.FloristSign,Tile.Print,Tile.Cafe][fleet]
  panel(nearby,(t,q)=>cabin(s,c+1.965*s*(.5-t),.224+.556*q,.024),white,0,0,0,1,art)
  panel(nearby,(t,q)=>patch(t,-.143+.094*q,.017),fleet%2?teal:cherry)
  const gap=axle-well-.023
  panel(nearby,(t,q)=>side(s,s*gap*(1-2*t),.566+.131*q,.011),fleet%2?teal:cherry)
  panel(detail,(t,q)=>side(s,s*gap*(1-2*t),.713+.022*q,.013),gold)
  panel(detail,(t,q)=>side(s,post-.224+s*.133*(.5-t),.742+.055*q,.01),rubber,0,.211,.245)
  if(s<0){
    seam(detail,(t,q)=>face(-1,q*.018,mix(.608,waist,t),.049),5,seal)
    nearby.tube(p(0,belt,-tail-.012),p(0,top,-rear-.012),.018,iron,6)
    panel(detail,(t,q)=>p(.237-.195*t,1.199+.074*q,-tail-.018),seal,0,.076,.123)
    panel(detail,(t,q)=>p(.216-.156*t,1.243+.018*q,-tail-.022),bright,chrome)
  }
  // Sliding cargo leaf behind the passenger door. The track meets the
  // rear skin before the wheel arch, with a pair of offset hinge straps.
  const slide=s<0?post-.095:-axle+.432
  seam(detail,(t,q)=>cabin(s,slide+s*q*.018,.037+t*.895,.016),4,iron)
  if(s<0)seam(detail,(t,q)=>side(s,slide+s*q*.013,.306+t*.594,.017),4,seal)
  for(const q of [.133,.893]){
    const u=s*(a.glassWidth(q)-.114),y=mix(belt,top,q),v=-mix(tail,rear,q)
    box(detail,u,y,v,.122,.064,.046,iron)
    detail.tube(p(u,y-.048,v-.019),p(u,y+.048,v-.019),.018,bright,6)
  }
  for(let i=0;i<3;i++){
    const u=s*(.135+i*.213)
    flat(detail,u,h+.008,-.498,.044,3.24,bright)
    flat(detail,u-s*.023,h+.01,-.498,.012,3.24,iron)
  }
}

function busWindows(shape:Shape,s:number,pane:(l:number,r:number,dl?:number,dr?:number,q0?:number,q1?:number,finish?:number)=>void) {
  const {nearby,detail,edge,sill,plate,lowW,highW,belt,top,p,flat,box,h,axle}=shape
  const spans=[-4.434,-3.676,-2.286,-1.119,.156,1.38,2.45,3.528,4.346]
  for(let i=1;i<spans.length;i++){
    const l=spans[i-1],r=spans[i],c=(l+r)*.5
    if(s<0 && (i===3||i===8)){
      // The folding doors never overlap an axle. Full-height black rubber
      // surrounds the lower glass and the two narrow yellow grab rails.
      plate(nearby,s,edge+.011,sill+.063,c,r-l,.904,seal)
      for(const k of sides) {
        const v=c+k*(r-l)*.24,b=(r-l)*.413
        plate(nearby,s,edge+.015,.474,v,b,.619,iron,Tile.Plain,glass)
        pane(v-b*.5,v+b*.5,0,0,.016,.883,glass)
        plate(detail,s,edge+.024,.529,c+k*.064,.017,.712,gold)
        plate(detail,s,edge+.024,.812,c+k*.064,.039,.264,bright,Tile.Plain,chrome)
      }
      plate(nearby,s,edge+.02,.326,c,r-l-.081,.052,gold)
      plate(nearby,s,edge+.022,.403,c,r-l-.081,.027,bright,Tile.Plain,chrome)
    } else pane(l+.033,r-.033,0,0,.036,.933,saloon)
    if(i===7){
      plate(nearby,s,lowW+.029,2.304,c,.916,.23,white,Tile.Bus)
    }
  }
  // Porto Âmbar's sun-and-wave livery between the wheel housings.
  const a=s>0?-2.35:.248,b=s>0?2.35:2.32
  const center=(a+b)*.5
  plate(nearby,s,edge+.009,.386,center,b-a,.479,cream)
  const wave=(pass:number,c:number)=>detail.surface(16,1,(i,j)=>{
    const t=i/16,v=mix(a,b,s>0?1-t:t)
    return p(s*(edge+.014+pass*.004),.491+pass*.074+.054*j+.062*Math.sin(t*8),v)
  },c)
  wave(0,teal)
  wave(1,gold)
  plate(detail,s,edge+.029,.462,center,.898,.347,white,Tile.Pier)
  // Continuous golden brow and three service lights above the passenger bays.
  const brow=(v:number,q:number)=>p(s*(mix(lowW,highW,q)+.014),mix(belt+.001,top,q),v)
  const a0=s*4.358
  nearby.quad(brow(a0,.964),brow(-a0,.964),brow(-a0,.983),brow(a0,.983),gold)
  for(const v of [-4.38,-.314,4.33]){
    plate(detail,s,highW+.019,top-.093,v,.108,.037,0xffa432,Tile.Luminaire)
  }
  for(const v of [-2.28,-1.119,.16,1.38,2.45]){
    plate(detail,s,edge+.004,.872,v,.011,.12,iron)
  }
  for(const k of sides){
    plate(detail,s,edge+.015,.336,k*3.951,.157,.057,0xff7f27,Tile.Luminaire)
    plate(nearby,s,edge+.011,1.016,k*axle,.529,.027,cream)
  }
  plate(detail,s,edge+.01,.452,-4.008,.673,.415,iron,Tile.Louvre)
  plate(detail,s,edge+.015,.924,-4.008,.592,.027,bright,Tile.Plain,chrome)
  busNumber(shape,s,s>0?3.96:-.011)
  if(s<0){
    // Ramp marker on the lower glass of the forward folding door.
    const v=4.126
    plate(nearby,s,edge+.025,.574,v,.23,.23,0x225397)
    const sign=(u:number,y:number)=>p(s*(edge+.029),.684+y,v+u)
    detail.surface(10,1,(i,j)=>sign(-.017+Math.cos(i*TAU/10)*(.058-j*.014),
      -.02+Math.sin(i*TAU/10)*(.058-j*.014)),white,0,1,true)
    detail.tube(sign(-.017,.018),sign(-.014,.079),.012,white,5)
    detail.tube(sign(-.012,.014),sign(.052,.014),.009,white,5)
    detail.tube(sign(.048,.013),sign(.076,-.048),.009,white,5)
  }
  flat(detail,s*.82,h+.01,0,.035,8.796,iron)
  for(const k of sides)box(detail,s*.753,h+.029,k*2.28,.079,.049,3.746,bright)
  if(s<0)return
  box(nearby,0,h+.026,-.39,1.279,.052,2.276,bright)
  flat(nearby,0,h+.055,-.39,1.193,2.184,iron,Tile.Grate)
  for(const k of sides){
    const v=k*.531-.39
    detail.tube(p(0,h+.056,v),p(0,h+.067,v),.469,0x182027,16,.462,true)
    for(let i=0;i<7;i++){
      const at=(t:number,r:number)=>p(Math.cos(t+i*TAU/7)*r,h+.071,v+Math.sin(t+i*TAU/7)*r)
      detail.quad(at(.44,.092),at(.88,.399),at(.43,.422),at(.14,.104),0x758582)
    }
    detail.tube(p(0,h+.072,v),p(0,h+.079,v),.113,bright,8,.111,true)
    flat(detail,0,h+.082,v,.937,.935,bright,Tile.Fence)
    box(nearby,0,h+.017,k*3.335,.84,.034,.86,iron)
    flat(nearby,0,h+.038,k*3.335,.752,.769,bright,Tile.Louvre)
  }
}
