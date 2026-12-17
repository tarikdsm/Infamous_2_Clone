import { carbon, paint, Shell, signal, silver, trim, type Point3 } from './shapes.ts'
import { bead, ease, lerp, mix, patch } from './surface.ts'
import { profiles, type Profile } from './profile.ts'
import { fascias } from './fascias.ts'

/** Rolled fender root and wheel well. The quads at the foot of the arch
 * continue behind the bumper rather than closing across the spinning tyre. */
function fender(s:Shell,p:Profile,a:number,axle:number,detail:boolean) {
  const {w,m,arch:R,pickup,van,hatch}=p
  const n=detail?28:12,r=m.wheel
  const width=pickup?.041:van?.028:.017
  const inner=R-(pickup?.035:.023)
  const rolled=pickup||hatch?trim:paint
  const contour=(i:number,radial:number,inset:number):Point3=>{
    const t=i*Math.PI/n
    return [a*(w+inset),r+radial*Math.sin(t),axle-radial*Math.cos(t)]
  }
  const recess=pickup?.057:.035
  s.surface(rolled,n,3,(i,j)=>contour(i,[R+width,R+.007,inner+.007,inner][j],
    [recess-.014,recess+.008,recess+.004,recess-.004][j]),false,a<0)
  s.surface(0x10141b,n,1,(i,j)=>contour(i,inner,j?recess-.004:-.231),false,a<0)
  const shadow=Array.from({length:n+1},(_,i)=>contour(i,inner,-.231))
  s.face(0x0a0e15,shadow)
  if(detail){
    s.surface(0x171c24,n,1,(i,j)=>contour(i,inner+j*.006,recess+.006),false,a<0)
    if(pickup) for(let i=2;i<n;i+=4) {
      const c=contour(i,R-.015,recess+.011)
      s.rod(0xabb5b7,c,[c[0]+a*.006,c[1],c[2]],.009,6)
    }
  }
  for(const side of [-1,1]) {
    const z=axle+side*R, bottom=p.sill(z)
    const low=(u:number,depth:number):Point3=>[a*(w+depth),bottom,z+side*u]
    const j=side>0?n:0
    s.face(rolled,[contour(j,R+width,recess-.014),contour(j,inner,recess-.004),
      low(inner-R,recess-.015),low(width,-.018)])
    s.face(carbon,[contour(j,inner,recess-.004),contour(j,inner,-.231),low(inner-R,-.231),low(inner-R,recess-.015)])
    if(detail && side===1 && (pickup||van)) {
      const x=a*(w-.072)
      s.box(carbon,x,bottom-.006,z+.007,.166,.135,.018)
      s.box(0x394047,x,bottom-.043,z+.018,.139,.009,.008)
    }
  }
}

function skin(s:Shell,p:Profile,a:number,detail:boolean) {
  const {edge,m,arch:R}=p
  const rows=detail?p.rows:[0,.14,.38,.68,.87,.966,1]
  const points:[number,number][]=[]
  const n=detail?28:12
  // Share the aperture's exact circle. Preserve a horizontal swage line
  // between arches instead of dragging it up over the wheel centres.
  const xs=(from:number,to:number,count:number)=>{
    for(let i=0;i<=count;i++){
      const z=mix(from,to,i/count)
      points.push([z,p.sill(z)])
    }
  }
  xs(-edge,-m.axle-R-.009,detail?4:1)
  for(const axle of [-m.axle,m.axle]) {
    for(let i=0;i<=n;i++){
      const t=i*Math.PI/n
      points.push([axle-R*Math.cos(t),m.wheel+R*Math.sin(t)])
    }
    if(axle<0)xs(axle+R+.009,-axle-R-.009,detail?20:6)
    fender(s,p,a,axle,detail)
  }
  xs(m.axle+R+.009,edge,detail?4:1)
  s.surface(paint,points.length-1,rows.length-1,(i,j)=>{
    const [z,low]=points[i]
    return p.side(a,z,mix(low,p.belt(z),rows[j]))
  },false,a>0)
  const mid=m.axle-R-.035
  s.surface(carbon,detail?16:3,2,(i,j)=>{
    const z=mix(-mid,mid,i/(detail?16:3))
    return p.side(a,z,p.base+[.001,.049,.086][j],j===1?.013:.006)
  },false,a>0)
  if(p.taxi){
    const count=detail?26:20
    const step=(2*mid-.139)/count
    for(let i=0;i<count;i++)for(let j=0;j<2;j++){
      s.surface((i+j)%2?0xf4d285:0x152f44,1,1,(u,v)=>{
        const z=-mid+.069+(i+u)*step
        return p.side(a,z,p.belt(z)-.318+(j+v)*.048,detail?.009:.019)
      },false,a>0)
    }
  }
  if(!detail)return
  const side=(z:number,y:number,d=.009)=>p.side(a,z,y,d)
  bead(s,p.pickup?trim:silver,16,t=>side(mix(-mid+.04,mid-.03,t),p.base+.063,.016),.007,[a,0,0],5)
  const inset=p.pickup?.024:.014
  const start=-mid+.078
  const line=(c:number,from:number,to:number,z:(t:number)=>number,depth:number,width:number)=>{
    s.surface(c,1,22,(i,j)=>{
      const u=j/22,f=z(u)+width*i
      return side(f,mix(from,p.belt(f)-to,u),depth)
    },false,a>0)
  }
  // Front shut line wraps around the over-axle return. Rear shut lines
  // follow the B/C posts; the van uses a full-height sliding-door track.
  const seam=0x161f27
  const leading=(t:number)=>start+.043*Math.cos(Math.PI*t)-.112*ease(.76,1,t)
  line(seam,p.base+.079,.003,leading,.013,.009)
  line(seam,p.base+.082,.004,t=>p.glass.post-.037*(1-t)+.023*Math.sin(t*3.14),.013,.011)
  if(!p.pickup) {
    const trailing=(t:number)=>mid-.138+.025*Math.sin(4*t)+.291*ease(.48,1,t)
    line(seam,p.base+.081,.009,trailing,.014,.011)
  }
  // Pressed relief below the door and a sharp shoulder picked up by the light.
  const sill=(i:number)=>mix(start+.08,mid-.124,i/20)
  s.surface(paint,20,3,(i,j)=>{
    const z=sill(i)
    const u=i/20, y=p.base+.119+.035*u*u
    const d=(j===1?.011:.001)*Math.sin(Math.PI*u)
    return side(z,y+[0,.022,.036,.061][j],d+inset*.24)
  },false,a>0)
  const left=p.glass.post
  for(const anchor of p.pickup?[left]:[left,p.van?.266:mid-.047]) {
    const z=anchor-.143, y=p.belt(z)-(p.van?.153:.114)
    patch(s,0x273038,(u,v)=>side(z+.208*(u-.5),y+.051*(v-.5),.009),6,.14,a>0)
    patch(s,p.pickup?trim:silver,(u,v)=>side(z+.185*(u-.5),y+.026*(v-.5)+.004,
      .014+.018*(1-(2*u-1)**2)+.004*Math.sin(v*Math.PI)),8,.08,a>0)
    patch(s,carbon,(u,v)=>side(z-.066+u*.013,y-.006+v*.012,.036),2,.19,a>0)
  }
  if(p.pickup){
    const len=m.axle-R
    s.rounded(carbon,[[.163,.076,-len+.132,.493,.049],[.201,.081,-len+.076,.517,.059],
      [.231,.068,-len+.115,.49,.048]],3,a*(p.w+.024))
    for(let j=0;j<3;j++)s.box(silver,a*(p.w+.019+.021*j),.236,-.195,.008,.008,1.23)
  }
  if(a>0 && !p.van) {
    const z=m.axle+.247,y=p.belt(z)-.131
    patch(s,trim,(u,v)=>side(z+.151*(u-.5),y+.124*(v-.5),.011),8,.2,true)
    patch(s,paint,(u,v)=>side(z+.137*(u-.5),y+.11*(v-.5),.016),8,.2,true)
  }
  if(p.van||p.pickup){
    const z=-m.axle+.058, y=p.belt(z)-.16
    patch(s,trim,(u,v)=>side(z+.125*(u-.5),y+.05*(v-.5),.009),5,.21,a>0)
    patch(s,signal,(u,v)=>side(z+.106*(u-.5),y+.032*(v-.5),.017),5,.21,a>0)
  }
}

/** Fill the shoulder gap around the glazing and meet the very same
 * station used by the doors, front apron, rear quarter and lower sill. */
function top(s:Shell,p:Profile,detail:boolean) {
  const {m,edge,w,glass:g}=p
  for(const a of [-1,1]){
    const n=detail?27:8
    s.surface(paint,n,2,(i,j)=>{
      const t=i/n,z=mix(g.nose,g.back,t)
      const outer=p.side(a,z,p.belt(z))
      const inner=p.sideGlass(a,t,0)
      const v=lerp(outer,inner,j*.5)
      v[1]+=j===1?.006:0
      return v
    },false,a>0)
  }
  const hood=(sign:number,u:number,v:number,d=0):Point3=>{
    const end=p.end(sign,u,1)
    const glass=p.screen(sign,u,0)
    const out=lerp(end,glass,v)
    const fall=1-u*u
    const rise=Math.sin(v*Math.PI)
    const ridge=Math.exp(-(((Math.abs(u)-mix(.84,.719,v))/.091)**2))
    const dome=p.pickup?.039:p.van?.024:.027
    out[1]+=rise*(fall*dome+ridge*(p.pickup?.037:.022))+d
    if(sign===1 && p.van) out[1]-=.031*fall
    return out
  }
  for(const end of [-1,1]) {
    const n=detail?32:12,r=detail?10:4
    s.surface(paint,n,r,(i,j)=>hood(end,Math.sin((i/n-.5)*Math.PI),j/r),false,end<0)
    for(const a of [-1,1]){
      const shoulder=(t:number,v:number)=>{
        const z=mix(end*edge,end<0?g.nose:g.back,t)
        const outer=p.side(a,z,p.belt(z))
        return lerp(outer,hood(end,a,t),v)
      }
      s.surface(paint,r-1,1,(i,j)=>shoulder((i+1)/r,j),false,a!==end)
      s.face(paint,[p.end(end,a,1),shoulder(1/r,0),shoulder(1/r,1)])
      if(!detail || end>0 && (p.pickup||p.van))continue
      const n=16
      s.surface(0x17252a,1,n,(i,j)=>hood(end,a*(mix(.772,.654,j/n)+i*.011),j/n,.003),false,a===end)
      if(end<0 && p.pickup){
        for(let k=0;k<4;k++){
          const v=.423+k*.072
          patch(s,carbon,(u,t)=>hood(end,a*(.357+.214*u),v+t*.037,.006),5,.07)
        }
      }
    }
  }
  s.box(carbon,0,m.bonnet-.028,(g.nose+g.back)*.5,2*w-.183,.052,g.back-g.nose)
}

export function chassis(s:Shell,kind:number,detail:boolean) {
  const p=profiles[kind],{w,l}=p
  for(const a of [-1,1]){
    skin(s,p,a,detail)
    const n=detail?36:14
    s.surface(paint,n,p.rows.length-1,(i,j)=>p.end(a,Math.sin((i/n-.5)*Math.PI),p.rows[j]),false,a<0)
  }
  s.box(0x131821,0,p.base+.043,0,2*w-.42,.105,2*l-.533)
  top(s,p,detail)
  fascias(s,p,detail)
}
