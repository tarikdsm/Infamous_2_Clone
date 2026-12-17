import { TAU, Tile } from './geometry.ts'
import { bright, cream, gold, iron, mix, navy, panel, rubber, seal, seam, sides, type Shape } from './vehicle-shape.ts'
import { chrome, enamel, tread, tyre } from './vehicle-finish.ts'

export function bodywork(a: Shape) {
  const {bus,car,solid,nearby,detail,paint,roof,model,h,edge,end,pad,radius,well,axle,sill,belt,peak,top,
    front,rear,nose,tail,bevel,lowW,highW,rows,columns,p,side,plate,face,glassWidth}=a

  for(const s of sides){
    // Front and rear fascia. Strips along the centre doors stop at the wheel
    // wells while the rolled shoulder continues the full length of the body.
    solid.surface(columns.length-1,rows.length-1,(i,j)=>face(s,s*columns[i],rows[j]),paint,enamel,.59)
    const flank=(left:number,right:number,from:number,to:number)=>{
      solid.surface(1,to-from,(i,j)=>side(s,mix(left,right,s>0?1-i:i),rows[from+j]),paint,enamel,from===0?.59:.93)
    }
    const arch=rows.indexOf(peak)
    flank(-end+pad,end-pad,arch,rows.length-1)
    flank(-axle+well,axle-well,0,arch)
    for(const k of sides){
      const v=k*axle
      const l=k*(end-pad),b=v+k*well
      flank(Math.min(l,b),Math.max(l,b),0,arch)
      // Around the crown, a short horizontal chord avoids a pair of
      // zero-area cells exactly where the tyre reaches its maximum height.
      const n=15
      const arc=(i:number,r:number,lift=0,upper=false)=>{
        const t=i*Math.PI/n
        return side(s,v+s*r*Math.cos(t),upper?peak:radius+r*Math.sin(t),lift)
      }
      solid.surface(n,1,(i,j)=>arc(i,well,0,!!j),paint,enamel,.74)
      plate(solid,s,edge-.263,sill,v,well*2+.028,radius+well-sill+.019,seal)
      nearby.surface(n,1,(i,j)=>arc(i,well,j?.003:-.264),rubber,0,.42)
      const flare=a.van?.034:bus?.041:.046
      detail.surface(24,3,(i,j)=>{
        const t=i*n/24
        return arc(t,well+[-.005,.006,flare*.48,flare][j],[.001,.022,.02,.003][j])
      },bus?iron:paint,enamel,.71)
      for(const k2 of sides){
        const zz=v+k2*well
        const l=k2*s>0?-.269:0,r=k2*s>0?0:-.269
        nearby.quad(side(s,zz,sill,l),side(s,zz,sill,r),side(s,zz,radius,r),side(s,zz,radius,l),seal)
        detail.surface(1,2,(i,j)=>{
          const u=k2*s>0?1-i:i
          return side(s,zz+k2*u*flare,mix(sill,radius,j/2),u?.003:.015)
        },bus?iron:paint,enamel)
      }
      wheel(a,s,v)
    }
    const gap=axle-well
    nearby.surface(1,2,(i,j)=>side(s,(1-i*2)*s*gap,sill+.037*j,.002),rubber)
    seam(detail,(t,q)=>side(s,s*mix(gap-.023,-gap+.023,t),sill+.082+.012*q,.007),1,bright,chrome)
  }
  // Belly is inset behind the well returns, preserving the shadow across the
  // gap below the rocker panel without capping the arches themselves.
  const m=edge-.234
  solid.quad(p(-m,sill,-end+.09),p(m,sill,-end+.09),p(m,sill,end-.09),p(-m,sill,end-.09),seal)
  solid.surface(columns.length-1,1,(i,j)=>face(j?-1:1,columns[i],belt),paint,enamel)
  if(!bus){
    // Broad convex hood with two folds pressed into the sheet metal.
    const head=(u:number,t:number,extra=0)=>{
      const f=end-.181
      const v=mix(nose+.044,f,t)
      const y=belt+.003+.024*(1-u*u)*Math.sin(t*Math.PI)+extra
      return p(u*(lowW-.084-.097*t),y,v)
    }
    detail.surface(8,3,(i,j)=>head(i/4-1,1-j/3),paint,enamel)
    for(const s of sides){
      seam(detail,(t,q)=>head(s*.919+q*.013,1-t,.004),4,iron)
      seam(detail,(t,q)=>head(s*(.714+.054*t)+q*.037,1-t,.004),4,paint,enamel)
    }
    panel(detail,(t,q)=>head(1.44*(t-.5),.106*(1-q),.005),iron,0,0,0,6,Tile.Grate)
  }

  // Continuous cabin taper. The side of the greenhouse is convex while the
  // roof curls in through three progressively shallower radii.
  type Section=[y:number,width:number,forward:number,back:number,radius:number]
  function ring([y,u,f,b,r]:Section,i:number) {
    const j=i%16,k=Math.floor(j/4), angle=(k+j%4/3)*Math.PI*.5
    return p((k<2?1:-1)*(u-r)+r*Math.sin(angle),y,(k===0||k===3?f-r:r-b)+r*Math.cos(angle))
  }
  const cabin:Section[]=[0,.36,.68,1].map(q=>[
    mix(belt,top,q),glassWidth(q),mix(nose,front,q),mix(tail,rear,q),bevel,
  ])
  const crown:Section=[h,highW-.127,front-.124,rear-.129,.089]
  const cap:Section[]=[cabin.at(-1)!,[mix(top,h,.58),highW-.023,front-.035,rear-.031,bevel],
    [mix(top,h,.89),highW-.068,front-.071,rear-.075,.112],crown]
  solid.surface(16,cabin.length-1,(i,j)=>ring(cabin[j],i),bus?seal:paint,enamel,.89,true)
  solid.surface(16,cap.length-1,(i,j)=>ring(cap[j],i),roof,enamel,.92,true)
  solid.surface(7,1,(i,j)=>ring(crown,j?11-i:(12+i)%16),roof,enamel)
  if(car) {
    for(const s of sides){
      a.flat(detail,s*(highW-.157),h+.004,(front-rear)*.5,.014,front+rear-.412,iron)
    }
    if(model===0){
      const at=(t:number,q:number)=>p((t-.5)*1.138,h+.007,(front-.236)-(front+rear-.492)*q)
      panel(nearby,at,seal,0,.068,.058,2)
      panel(detail,(t,q)=>p((t-.5)*1.071,h+.011,(front-.258)-(front+rear-.531)*q),navy,chrome,.061,.05,2)
    }
  }
}

function wheel(a:Shape,s:number,v:number){
  const {edge,radius,model,bus,van,solid,nearby,detail,p}=a
  const point=(angle:number,r:number,u:number)=>p(s*(edge+u),radius*(1+r*Math.cos(angle)),v+s*radius*r*Math.sin(angle))
  const roll=(g:typeof solid,n:number,profile:[number,number][],color:number,finish=0)=>{
    g.surface(n,profile.length-1,(i,j)=>point(i*TAU/n,profile[j][0],profile[j][1]),color,finish,.86,true)
  }
  roll(solid,24,[[1,-.233],[1,-.071]],0x22272e,tread)
  roll(nearby,24,[[1,-.071],[.534,-.011]],rubber)
  const rim=bus?.585:van?.573:.619
  roll(nearby,12,[[rim,-.008],[rim-.087,-.007]],bright,chrome)
  const disc=(i:number)=>point(i*TAU/16,rim-.057,-.009)
  for(let i=0;i<7;i++)nearby.quad(disc(i),disc(i+1),disc(14-i),disc(15-i),iron)
  // Curved sidewall, machined lip and recessed wheel disk. The extra rings
  // are near-field geometry and are never submitted to the shadow pass.
  roll(detail,32,[[.995,-.061],[.946,-.018],[.822,.003],[rim-.03,-.007]],0x292f35,tyre)
  roll(detail,32,[[rim+.017,-.006],[rim-.011,.005],[rim-.063,-.001]],bright,chrome)
  const count=bus?8:van?6:model===1?7:5
  for(let i=0;i<count;i++){
    const angle=i*TAU/count
    const wide=bus?.246:van?.181:.156
    const oval=(j:number,k:number)=>point(angle+mix(-wide,wide,j/2)*(1-.33*k)+.091*k,.144+k*(rim-.155),.011+.003*(j%2)-.009*k)
    detail.surface(1,2,(j,k)=>oval(k,j),bright,chrome,.57)
  }
  const cap=bus?.254:.201
  detail.tube(p(s*(edge-.009),radius,v),p(s*(edge+.018),radius,v),radius*cap,iron,12,radius*(cap-.028),true)
  detail.tube(p(s*(edge+.016),radius,v),p(s*(edge+.022),radius,v),radius*.089,bus?gold:cream,8,radius*.072,true)
  for(let i=0;i<5;i++){
    const ang=i*TAU/5
    const screw=(u:number,y:number)=>p(s*(edge+.019),radius*(1+.135*Math.cos(ang))+y,v+s*(radius*.135*Math.sin(ang)+u))
    detail.quad(screw(-.007,-.007),screw(-.007,.007),screw(.007,.007),screw(.007,-.007),bright)
  }
}
