import { Tile } from './geometry.ts'
import { bright, iron, mix, panel, rubber, seal, seam, sides, type Shape } from './vehicle-shape.ts'
import { chrome, enamel } from './vehicle-finish.ts'
import { roofDetails } from './vehicle-livery.ts'
import { wheel } from './vehicle-wheel.ts'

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
      const clad=car&&model===1
      const flare=a.van?.034:bus?.041:clad?.062:.046
      detail.surface(20,3,(i,j)=>{
        const t=i*n/20
        return arc(t,well+[-.005,.006,flare*.48,flare][j],[.001,.022,.02,.003][j])
      },bus?iron:clad?rubber:paint,enamel,.71)
      for(const k2 of sides){
        const zz=v+k2*well
        const l=k2*s>0?-.269:0,r=k2*s>0?0:-.269
        nearby.quad(side(s,zz,sill,l),side(s,zz,sill,r),side(s,zz,radius,r),side(s,zz,radius,l),seal)
        detail.surface(1,2,(i,j)=>{
          const u=k2*s>0?1-i:i
          return side(s,zz+k2*u*flare,mix(sill,radius,j/2),u?.003:.015)
        },bus?iron:clad?rubber:paint,enamel)
      }
      wheel(a,s,v)
    }
    const gap=axle-well
    nearby.surface(1,2,(i,j)=>side(s,(1-i*2)*s*gap,sill+.037*j,.002),rubber)
    if(!car||model===2)seam(detail,(t,q)=>side(s,s*mix(gap-.023,-gap+.023,t),sill+.082+.012*q,.007),1,bright,chrome)
  }
  // Belly is inset behind the well returns, preserving the shadow across the
  // gap below the rocker panel without capping the arches themselves.
  const m=edge-.234
  solid.quad(p(-m,sill,-end+.09),p(m,sill,-end+.09),p(m,sill,end-.09),p(-m,sill,end-.09),seal)
  solid.surface(columns.length-1,1,(i,j)=>face(j?-1:1,columns[i],belt),paint,enamel)
  if(!bus){
    // Broad convex hood with two folds pressed into the sheet metal.
    const head=(u:number,t:number,extra=0)=>{
      const f=end-(car&&model===0?.221:.181)-.062*u*u
      const v=mix(nose+.044,f,t)
      const y=belt+.003+.024*(1-u*u)*Math.sin(t*Math.PI)+extra
      return p(u*(lowW-.084-.097*t),y,v)
    }
    detail.surface(8,3,(i,j)=>head(i/4-1,1-j/3),paint,enamel)
    seam(detail,(t,q)=>head((t-.5)*1.845,.972-.017*q,.004),8,iron)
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
  roofDetails(a)
}
