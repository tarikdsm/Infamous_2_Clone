import { carbon, glass, gunmetal, ivory, paint, piano, Shell, signal, silver, tail, trim, type Point3 } from './shapes.ts'
import type { Profile } from './profile.ts'
import { bead, mix, patch, section } from './surface.ts'

/** A pair of painted sea birds on the courier's side. Both faces read
 * correctly from the pavement. */
function seaBird(s:Shell,path:(u:number,v:number)=>Point3) {
  const feather=(a:number,reach:number,tilt:number)=>{
    const top=path(a*reach,.419+tilt), root=path(0,-.22)
    s.face(ivory,[top,path(a*reach*.49,.296+tilt),root,path(a*reach*.54,.087+tilt)])
    s.face(ivory,[path(a*reach*.49,.296+tilt),path(0,-.009),root])
  }
  feather(1,1,.072)
  feather(-1,.89,-.119)
}

export function cargoBody(s:Shell,p:Profile,detail:boolean) {
  const {w,l,m,glass:g}=p
  const start=g.back-.041,rear=l-.073,b=m.bonnet,h=m.roof
  const y=[b-.042,b+.048,b+.228,h-.205,h-.103,h-.061,h-.036,h-.023]
  const widths=[w-.051,w-.028,w-.032,w-.075,w-.094,w-.121,w-.174,w-.248]
  const corners=[.103,.091,.081,.094,.116,.158,.176,.192]
  const taper=[.009,.003,.001,.005,.016,.036,.082,.149]
  // One-piece rounded aluminium canopy. The upper corner stations are
  // repeated for the rails and the sliding door decal projection.
  s.rounded(paint,y.map((v,i)=>[v,widths[i],start+.15*taper[i],rear-taper[i],corners[i]]),detail?6:2)
  // Padded steel bulkhead and headlining behind the driver.
  s.rounded(trim,[[b-.022,w-.091,start-.046,start+.02,.021],
    [h-.216,w-.128,start-.033,start+.047,.025],[h-.102,w-.181,start-.014,start+.036,.02]],2)
  for(const a of [-1,1]){
    const at=(z:number,height:number,d:number):Point3=>[a*(section(y,widths,height)+d),height,z]
    const front=start+.107,end=rear-.142
    const mural=(color:number,from:number,to:number,level:number,size:number,rise:number,depth:number)=>{
      const n=detail?24:9
      s.surface(color,n,2,(i,j)=>{
        const t=i/n,curve=Math.sin((t-.3)*Math.PI*1.36)
        const z=mix(from,to,t)
        return at(z,level+.5*j*size+rise*curve,depth)
      },false,a>0)
    }
    mural(0x0e4559,front,end,b+.104,.544,.049,.006)
    mural(0x087a80,front,end,b+.115,.301,.06,.009)
    mural(0xf6a039,front,end,b+.136,.038,.06,.013)
    for(const [z,height,r] of [[.711,b+.391,.509],[1.459,b+.477,.224]]) {
      seaBird(s,(u,v)=>at(z+a*u*r,height+v*r,.018))
    }
    if(detail){
      mural(0x59c3b3,front,end,b+.224,.015,.068,.014)
      // Side panel returns meet a sliding track, a rubber stop and two
      // recessed steel pull handles. Leave clearance around the rear tyre.
      for(const z of [front-.028,end+.014]){
        bead(s,carbon,5,t=>at(z,b+.046+t*.765,.004),.008,[a,0,0],4)
      }
      for(const h of [b+.075,b+.748]) {
        bead(s,trim,5,t=>at(mix(front-.032,end+.033,t),h,.007),.009,[a,0,0],4)
      }
      const stops=[front+.017,end-.012]
      for(const z of stops){
        s.box(gunmetal,...at(z,b+.07,.013),.013,.038,.087)
      }
      for(let i=0;i<4;i++){
        const z=1.263+i*.209
        s.box(i===3?signal:ivory,...p.side(a,z,.829,.017),.016,.039,.143)
      }
      patch(s,trim,(u,v)=>p.side(a,.02+.735*u,.92+.058*v,.014),9,.046,a>0)
      patch(s,gunmetal,(u,v)=>p.side(a,.031+.709*u,.934+.023*v,.023),9,.046,a>0)
      // Small flush vents by the roof lip.
      for(let i=0;i<6;i++){
        const z=end-.35+.049*i
        patch(s,trim,(u,v)=>at(z+u*.016+v*.014,b+.786+v*.058,.007),2,.11,a>0)
      }
    }
    const door=(x:number,height:number,d:number):Point3=>[a*x,height,rear-section(y,taper,height)+d]
    const rearPanel=(color:number,x:number,level:number,width:number,size:number,d:number,r=.064)=>{
      patch(s,color,(u,v)=>door(x+u*width,level+v*size,d),detail?9:3,r,a<0)
    }
    rearPanel(carbon,.007,b+.243,.622,.553,.009,.087)
    rearPanel(glass,.023,b+.267,.592,.505,.016,.081)
    rearPanel(piano,w-.203,b+.017,.121,.761,.027,.165)
    rearPanel(tail,w-.191,b+.264,.094,.481,.032,.088)
    rearPanel(signal,w-.19,b+.141,.092,.115,.033)
    rearPanel(ivory,w-.19,b+.053,.092,.075,.033)
    rearPanel(trim,.057,b+.096,.161,.061,.011,.12)
    if(detail){
      rearPanel(silver,.068,b+.115,.136,.023,.02,.093)
      rearPanel(0x124a5c,.113,b+.021,.469,.041,.021)
      for(let i=0;i<7;i++)rearPanel(0x981d28,w-.195,b+.302+i*.063,.111,.008,.036,.01)
      for(const v of [b+.114,h-.293]) {
        s.box(0x455461,...door(.627,v,.024),.083,.068,.029)
        s.rod(silver,door(.641,v-.052,.049),door(.641,v+.052,.049),.017,7)
        s.box(gunmetal,...door(.591,v,.038),.085,.043,.021)
      }
      for(let j=0;j<5;j++)rearPanel(0x4f5b5c,.041,b+.338+.073*j,.552,.005,.02,.002)
      if(a>0)seaBird(s,(u,v)=>door(.35+u*.153,b+.584+v*.161,.029))
      // Raised reinforcement ribs reflect as the roof passes under a wire.
      for(let i=1;i<=3;i++){
        const x=a*(i-.5)*.197
        s.rounded(paint,[[h-.032,.036,start+.16,rear-.287,.026],
          [h-.017,.031,start+.183,rear-.311,.028],[h-.008,.017,start+.206,rear-.339,.016]],3,x)
      }
    }
  }
  s.box(0x293341,0,b+.42,rear,.011,.806,.032)
  s.box(tail,0,h-.16,rear+.007,.418,.037,.023)
  s.box(trim,0,h-.137,rear+.009,.45,.015,.044)
  if(detail) {
    for(const a of [-1,1]) {
      s.box(trim,a*.417,b-.037,l-.075,.449,.037,.07)
      for(let i=0;i<5;i++)s.box(silver,a*(.264+i*.074),b-.017,l-.062,.027,.009,.034)
    }
  }
}

function parcel(s:Shell,center:number,front:number,back:number,lo:number,top:number,i:number) {
  const steel=i===1,w=.191
  const boxColor=steel?0x507580:i===0?0x956343:0xb08352
  const binding=steel?0x2d4149:0x815035
  const z=(back+front)*.5,depth=back-front
  s.rounded(boxColor,[[lo,w-.011,front+.008,back-.013,.018],[lo+.015,w,front,back,.014],
    [top-.018,w,front,back,.014],[top-.009,w-.008,front+.006,back-.008,.017]],2,center)
  for(const a of [-1,1]){
    const x=center+a*.116
    s.box(binding,x,top-.002,z,.027,.018,depth+.008)
    for(const end of [front-.001,back+.002]) s.box(binding,x,(top+lo)*.5,end,.027,top-lo,.01)
    if(steel) {
      s.box(gunmetal,x,top-.059,back+.008,.044,.074,.018)
      s.box(silver,x,top-.071,back+.017,.038,.023,.01)
    }
  }
  s.box(binding,center,top-.063,back+.007,w*2-.015,.012,.008)
  if(!steel) {
    s.box(0xe4d1a2,center,top-.129,back+.005,.132,.077,.006)
    for(let k=0;k<8;k++)s.box(trim,center-.043+k*.011,top-.132,back+.01,.003+.002*(k%3),.037,.007)
    s.box(0xc8ab72,center,top-.003,z,.044,.012,depth-.009)
  } else {
    s.box(carbon,center,top-.112,back+.011,.127,.063,.013)
    s.box(silver,center,top-.101,back+.028,.102,.021,.026)
    for(let j=-2;j<=2;j++)s.box(trim,center+j*.033,top-.004,z,.012,.021,depth-.091)
  }
}

export function cargoBed(s:Shell,p:Profile,detail:boolean) {
  const {w,l,m}=p,b=m.bonnet,k=-m.cabinRear
  const rear=l-.091,front=k+.114,inside=w-.071,h=b+.134
  // Ribbed, dark-lined bed with an actual stepped tailgate and aluminium cap.
  s.box(0x242e36,0,b+.067,(rear+front)*.5,2*w-.197,.068,rear-front)
  s.box(trim,0,b+.075,front-.03,2*w-.138,.116,.094)
  s.rounded(paint,[[b-.059,inside, rear-.113,rear+.027,.037],
    [h-.014,inside, rear-.097,rear+.057,.043],[h,inside-.021,rear-.087,rear+.016,.034]],2)
  s.box(trim,0,h-.023,rear-.019,2*w-.237,.06,.08)
  s.box(carbon,0,h-.078,rear+.051,.288,.067,.022)
  s.box(silver,0,h-.071,rear+.066,.181,.019,.014)
  if(detail)for(let i=-6;i<=6;i++) {
    const z=rear-.399
    s.box(0x39444a,i*.107,b+.104,z,.042,.015,.572)
    s.box(0x1f2931,i*.107+.018,b+.114,z,.009,.006,.522)
  }
  for(const a of [-1,1]){
    const rail=a*(w-.098)
    s.rounded(paint,[[b-.081,.082,front-.042,rear-.082,.043],
      [h-.023,.082,front-.051,rear-.026,.057],[h-.008,.061,front-.037,rear-.059,.053]],3,rail)
    s.box(trim,rail,h,(front+rear)*.5-.045,.117,.021,rear-front-.026)
    if(!detail)continue
    for(const z of [front+.061,rear-.161])s.box(gunmetal,rail,h+.014,z,.067,.015,.098)
    s.box(0x313a41,rail,h+.01,(front+rear)*.5,.069,.013,.649)
    s.rod(silver,[rail,h+.012,front+.201],[rail,h+.012,rear-.288],.009,5)
  }
  const height=b+.349
  if(detail){
    for(let i=0;i<3;i++)parcel(s,(i-1)*.397,k+.226,k+.745,b+.08,height,i)
    // Straps are routed over the cargo and return to visible tie-downs.
    for(const offset of [.314,.646]) {
      const z=k+offset
      s.box(0xca5d24,0,height+.009,z,1.22,.012,.037)
      for(const a of [-1,1]){
        s.face(0xe87b35,[[a*.604,height+.015,z-.019],[a*.604,height+.015,z+.019],
          [a*.747,h+.029,z+.019],[a*.747,h+.029,z-.019]])
        s.box(gunmetal,a*.747,h+.021,z,.049,.031,.051)
      }
    }
  } else s.box(0x956340,0,b+.228,k+.484,1.207,.253,.518)
}
