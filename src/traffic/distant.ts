import { carbon, glass, headlamp, ivory, paint, piano, Shell, signal, tail, trim, type Point3 } from './shapes.ts'
import type { Profile } from './profile.ts'
import { mix } from './surface.ts'

// The distant mesh keeps the exact four roof corners and windscreen rake.
// Clip lamps to the same corner stations so they remain flush in silhouette.
function cap(s:Shell,p:Profile,end:number) {
  const across=[-1,-.924,-.711,-.432,0,.432,.711,.924,1]
  const station=(i:number,j:number)=>p.end(end,across[i],[0,.236,.697,1][j])
  s.surface(paint,8,3,station,false,end<0)
  s.surface(paint,8,1,(i,j)=>j?p.screen(end,across[i],0):station(i,3),false,end<0)
  // The panel van's cargo bulkhead closes the back of the cab.
  if(end<0||!p.van)s.surface(glass,4,2,(i,j)=>p.screen(end,across[i*2],j*.5),false,end<0)
  const band=(c:number,u0:number,u1:number,y:number,h:number,d:number,n=1)=>{
    s.surface(c,n,1,(i,j)=>p.end(end,mix(u0,u1,i/n),y+h*j,d),false,end<0)
  }
  if(end<0) {
    const height=p.pickup?.22:.255
    band(p.taxi?0x586872:trim,-.43,.43,.396,height,.034,2)
    band(carbon,-.903,.903,.082,.126,.061,6)
    if(p.van)band(0x104261,-.96,.96,.856,.101,.031,6)
  }else band(trim,-.924,.924,.016,.136,.057,6)
  band(ivory,-.231,.231,end<0?.182:.282,.148,.072)
  for(const a of [-1,1]){
    const y=end<0?.452:p.pickup?.379:.551
    const tall=end>0&&(p.van||p.pickup)
    const from=tall?.689:.43
    const h=tall?.42:.271
    band(carbon,a*from,a*.948,y,h,.025,3)
    band(end<0?headlamp:tail,a*(from+.039),a*.827,y+.075,h-.137,.039,2)
    band(signal,a*.843,a*.934,y+.061,h-.122,.035)
  }
}

function flank(s:Shell,p:Profile,a:number) {
  const {m,glass:g,edge,hatch,van,pickup}=p
  const z=[-edge,g.nose,mix(g.nose,g.back,.5),g.back,edge]
  s.surface(paint,4,2,(i,j)=>{
    const u=z[i]
    const y=mix(p.sill(u),p.belt(u),[0,.599,1][j])
    if(i===0||i===4)return p.side(a,u,y)
    return [a*(p.w-[.052,.012,.044][j]),y,u]
  },false,a>0)
  s.surface(paint,2,1,(i,j)=>j?p.sideGlass(a,i*.5,0):
    [a*(p.w-.044),p.belt(z[i+1]),z[i+1]],false,a<0)
  for(const end of [-1,1]){
    const u=end<0?0:1
    const side=(v:number,t:number)=>p.sideGlass(a,u-end*t,v,.005)
    const at=end*edge
    s.face(paint,[p.side(a,at,p.belt(at)),p.sideGlass(a,u,0),
      [a*(p.w-.044),p.belt(z[1+u*2]),z[1+u*2]]])
    s.surface(hatch?piano:paint,2,2,(i,j)=>{
      if(i===0)return p.screen(end,.908*a,j*.5,.008)
      if(i===1)return side(j*.5,0)
      return side(j*.5,end<0?.064:.121)
    },false,a===end)
    // A dark return behind the wheel avoids thin rays of daylight.
    const rim:Point3[]=Array.from({length:7},(_,i)=>[
      a*(p.w+.011),m.wheel+p.arch*Math.sin(i*Math.PI/6),end*m.axle-p.arch*Math.cos(i*Math.PI/6),
    ])
    s.face(carbon,rim)
  }
  s.surface(glass,4,2,(i,j)=>p.sideGlass(a,i/4,j/2),false,a>0)
  if(!van&&!pickup)s.surface(carbon,1,2,(i,j)=>p.sideGlass(a,.476+.052*i,.5*j,.018),false,a>0)
  if(p.taxi)s.surface(0x493a2b,3,1,(i,j)=>{
    const u=-.95+.631*i
    return [a*(p.w+.009),p.belt(u)-.309+j*.095,u]
  },false,a>0)
  const [x,y,q]=p.sideGlass(a,.185,.153)
  const mirror=van||pickup?trim:paint
  s.face(carbon,[[x,y,q],[a*(p.w+.041),y+.039,q-.019],[x-a*.011,y-.063,q+.008]])
  s.face(mirror,[[x,y,q],[a*(p.w+.112),y,q-.038],[a*(p.w+.123),y+.129,q],
    [a*(p.w-.048),y+.136,q]])
}

function freight(s:Shell,p:Profile) {
  const {w,l,m,glass:g}=p
  const start=g.back-.037,end=l-.075,b=m.bonnet,h=m.roof
  s.hull(paint,[[b-.061,w-.033,start,end,.109],[h-.117,w-.086,start-.021,end,.114],
    [h-.028,w-.165,start,end-.058,.149]])
  for(const a of [-1,1]){
    const mural=(c:number,y:number,height:number,d:number)=>{
      s.surface(c,2,1,(i,j)=>{
        const y0=b+y+.047*Math.sin(1.81*(i-.59))+height*j
        return [a*(w-.025-.054*(y0-b)+d),y0,mix(start+.101,end-.161,i/2)]
      },false,a>0)
    }
    mural(0x144a5e,.115,.56,.008)
    mural(0x087a80,.13,.26,.015)
    mural(0xffb144,.15,.043,.019)
    s.surface(glass,1,1,(i,j)=>[a*(.054+i*.611),b+.199+j*.579,end+.013])
  }
}

export function distant(s:Shell,p:Profile) {
  for(const a of [-1,1]){
    cap(s,p,a)
    flank(s,p,a)
  }
  s.surface(p.hatch?piano:paint,4,4,(i,j)=>p.roof([-1,-.711,0,.711,1][i],j*.25),false,true)
  const w=p.w-.081,z=p.edge
  s.face(carbon,[[-w,p.base,-z],[w,p.base,-z],[w,p.base,z],[-w,p.base,z]])
  if(p.van)freight(s,p)
  if(p.pickup) {
    const b=p.m.bonnet,k=p.glass.back
    s.box(0x232e35,0,b+.078,(p.l+k)*.5,2*w,.057,p.l-k-.174)
    s.box(0x98623d,0,b+.229,k+.485,1.207,.294,.53)
  }
}
