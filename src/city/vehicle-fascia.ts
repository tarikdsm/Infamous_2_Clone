import { TAU, Tile } from './geometry.ts'
import { bright, cherry, cream, gold, iron, mix, panel, rubber, seal, sides, white, type Shape } from './vehicle-shape.ts'
import { chrome, enamel } from './vehicle-finish.ts'

// Three stamped numerals. The municipal PA prefix and the blue Porto header
// are kept from the atlas. Each physical bay has its own registration.
export const registration=(id:number)=>100+(id*73+41)%900
const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
function license(a:Shape,s:number,z:number,y:number){
  const plate=(x:number,v:number,w:number,h:number,color:number,d:number)=>
    a.plate(a.detail,s,z+d,y+v,s*x,w,h,color,Tile.Plain,0,false)
  plate(.09,.014,.292,.098,0xf4dca7,.002)
  const number=registration(a.id)
  for(let i=0;i<3;i++){
    const mask=digits[Math.floor(number/10**(2-i))%10]
    const x=.003+i*.082
    for(let j=0;j<7;j++){
      if(!(mask&(1<<j)))continue
      const horizontal=j%3===0
      const dx=horizontal?0:(j<3?.026:-.026)
      const dy=[.089,.057,.026,.024,.026,.057,.056][j]
      plate(x+dx,dy,horizontal?.062:.014,horizontal?.012:.037,0x122431,.004)
    }
  }
}

/** All appliqués sample the underlying curved nose, even the small ones at
 * the outboard end of a lamp. They remain seated around the bumper in plan. */
export function fascias(a:Shape){
  const {bus,car,van,model,edge,nearby,detail,face,paint,plate,end,sill,lowW,p,tail,rear,belt,top,front,nose}=a
  const lampLow=bus?.686:van?.614:model===0?.591:.544
  const lampHigh=bus?.968:van?.846:model===0?.751:.739
  const inner=bus?.584:van?.419:model===2?.378:.415
  const outer=edge-.047
  const lamps=outer-inner

  for(const s of sides) {
    const leading=s===1
    const strip=(g:typeof detail,x:number,y:number,w:number,h:number,layer:number,col:number,coat=0,
      rx=0,ry=0,n=2,tile=Tile.Plain)=>{
      panel(g,(t,q)=>face(s,x+s*w*(t-.5),y+q*h,layer),col,coat,rx,ry,n,tile)
    }
    // The dark lower lip wraps underneath the bumper. Upper trim follows the
    // curve, leaving a painted, body-coloured band across the centre.
    // Reuse the exact transverse stations of the bumper. A uniform strip
    // here would cut through the rapidly receding lip at the corners.
    nearby.surface(a.columns.length-1,2,(i,j)=>face(s,s*a.columns[i],sill+[.009,.071,.103][j],.009),rubber)
    detail.surface(a.columns.length-1,1,(i,j)=>face(s,s*a.columns[i],sill+.071+.019*j,.017),bright,chrome)
    const grille=(t:number,q:number,z:number)=>{
      const span=bus?.691:van?.566:model===0?.646:.527
      const u=(t*2-1)*span*(1-q*.175)
      return face(s,u,sill+.077+.178*q+.031*u*u,z)
    }
    panel(detail,(t,q)=>grille(t,q,.012),seal,0,.043,.247,6)
    for(let i=0;i<3;i++)panel(detail,(t,q)=>grille(t,.162+.264*i+.042*q,.017),0x455158,chrome,0,0,7)
    const plateY=leading?.33:.398
    strip(detail,0,plateY-.022,.588,.214,.019,seal,0,.067,.162,4)
    const support=face(s,0,plateY+.086,.037)
    const at=a.p(0,0,0)
    const z=Math.max(Math.abs(support[0]-at[0]),Math.abs(support[2]-at[2]))
    plate(detail,s,z,plateY,0,.512,.156,white,Tile.Taxi,0,false)
    license(a,s,z,plateY)
    strip(detail,0,plateY+.169,.466,.018,.036,bright,chrome)
    for(const k of sides){
      // Lower fog lamps and rear reflectors, with painted bumper guards.
      const x=k*(edge-.222)
      const fog=(t:number,q:number,lift:number)=>face(s,x+s*(t-.5)*.273*(1-.23*q),sill+.116+q*.149,lift)
      panel(detail,(t,q)=>fog(t,q,.012),seal,0,.113,.193,4)
      panel(detail,(t,q)=>fog(.159+t*.71,.154+.189*q,.019),bright,chrome,0,0,4)
      panel(nearby,(t,q)=>fog(.208+t*.612,.426+.347*q,.023),leading?cream:cherry,0,0,0,4,Tile.Luminaire)
      if(!leading && !bus){
        const target=k*.63
        detail.tube(p(target,sill+.016,-end+.132),p(target,sill+.016,-end+.021),.048,iron,10,.048,true)
      }

      // The lamp tapers into the grille and lifts up over the fender.
      const point=(t:number,q:number,lift:number)=>{
        const outerT=s*k>0?t:1-t
        const rise=bus?.011:!leading?.043:model===0?.086:model===1?.023:.064
        const y=mix(lampLow,lampHigh,q)+rise*outerT*outerT
        const x=inner+lamps*outerT+.027*(1-q)*(1-outerT)
        return face(s,k*x,y,lift)
      }
      panel(nearby,(t,q)=>point(t,q,.017),seal,0,.098,.206,6)
      panel(detail,(t,q)=>point(.035+.935*t,.071+.858*q,.028),leading?0x45535c:0x981713,chrome,.067,.147,6)
      // Running light with a short amber return at the outboard end.
      const light=leading?0xeaffff:0xf22e14
      panel(nearby,(t,q)=>point(.057+.886*t,.726+.147*q,.035),light,0,0,0,7,Tile.Luminaire)
      const edgeMark=s*k>0?.845:.077
      panel(detail,(t,q)=>point(edgeMark+.071*t,.25+.441*q,.036),0xff8b16,0,0,0,2,Tile.Luminaire)
      if(leading) {
        if(car && model===2){
          for(let i=0;i<3;i++) {
            const dx=(s*k>0?.104:.216)+.233*i
            detail.surface(10,2,(i,j)=>{
              const theta=i*TAU/10,r=[1,.786,.555][j]
              return point(dx+.091+Math.cos(theta)*.089*r,.41+Math.sin(theta)*.231*r,[.027,.044,.037][j])
            },bright,chrome,.423,true)
            panel(detail,(t,q)=>point(dx+.037+t*.11,.292+.232*q,.038),cream,0,.21,.22,2,Tile.Luminaire)
          }
        } else {
          for(let lamp=0;lamp<2;lamp++){
            const center=(s*k>0?.246:.754)+s*k*lamp*.319
            const ri=van?.127:.134
            detail.surface(12,2,(i,j)=>{
              const ang=TAU*i/12,scale=[1,.857,.597][j]
              return point(center+Math.cos(ang)*ri*scale,.422+Math.sin(ang)*.278*scale,[.03,.047,.041][j])
            },bright,chrome,.796,true)
            panel(detail,(t,q)=>point(center+.163*(t-.5),.422+.336*(q-.5),.041),white,0,.273,.211,2,Tile.Luminaire)
          }
        }
      } else {
        panel(nearby,(t,q)=>point(.084+.832*t,.162+.179*q,.038),cherry,0,0,0,6,Tile.Luminaire)
        panel(detail,(t,q)=>point((s*k>0?.085:.636)+t*.267,.428+.153*q,.034),cream,0,0,0,3)
      }
      const extension=(t:number,q:number)=>a.side(k,s*(end-a.pad-.103)-k*.147*(t-.5),
        lampHigh-.052+.045*q,.01)
      panel(detail,(t,q)=>extension(t,q),leading?0xfa9829:cherry,0,.144,.244)
    }

    // Different cooling needs give the three classes a different face.
    const gap=inner-.014
    const height=lampHigh-lampLow
    if(leading){
      const inset=bus?.092:van?.083:.029
      const inlet=(t:number,q:number,depth:number)=>{
        const u=(2*t-1)*gap*(1-(bus?.066:car && model===2?.309:.147)*(1-q))
        const y=lampLow-inset+q*(height+inset)-.021*(1-4*(t-.5)**2)
        return face(1,u,y,depth)
      }
      panel(nearby,(t,q)=>inlet(t,q,.011),seal,0,.079,.156,5)
      const count=car?3:van?5:6
      for(let i=0;i<count;i++){
        const q=(i+.294)/count
        panel(detail,(t,k)=>inlet(.028+t*.944,q+.17*k/count,.021),0x49565b,chrome,0,0,6)
      }
      panel(nearby,(t,q)=>inlet(t,.886+q*.096,.028),bright,chrome,0,0,8)
      panel(detail,(t,q)=>inlet(.39+.22*t,.272+.584*q,.033),seal,0,.161,.168)
      const center=lampLow-inset+(height+inset)*.582-.021
      const at=(u:number,v:number)=>face(1,u,v+center,.041)
      detail.quad(at(.009,-.043),at(.064,-.043),at(-.005,.058),at(-.003,.018),gold)
      detail.quad(at(-.056,-.043),at(-.009,-.043),at(-.018,.024),at(-.054,-.01),cream)
      if(bus){
        strip(nearby,0,.997,2*(edge-.056),.053,.017,cream,0,0,0,15)
        strip(nearby,0,1.064,2*(edge-.052),.022,.018,gold,0,0,0,15)
        for(const k of sides){
          strip(detail,k*.813,.536,.257,.096,.008,iron,0,0,0,5)
          strip(detail,k*.813,.559,.209,.039,.019,cream,0,0,0,5,Tile.Luminaire)
        }
      }
    } else {
      strip(nearby,0,lampLow+.054,2*gap+.056,.123,.013,bus?iron:paint,enamel,0,0,6)
      strip(detail,0,lampLow+.141,2*gap,.024,.022,bright,chrome,0,0,6)
      strip(detail,0,lampLow+.056,.13,.041,.022,gold)
      if(bus)strip(detail,0,.582,2*gap-.124,.248,.022,0x454e52,0,0,0,6,Tile.Louvre)
      else if(car){
        for(const k of sides){
          const v=(t:number,q:number)=>face(-1,(k*.61-t*.008)*(1+.072*q),.303+.239*q,.015)
          panel(detail,v,iron)
        }
      }
    }
    if(bus||(!leading&&van))for(const k of sides){
      // Vertical marker clusters sit on the painted D pillars.
      const corner=(t:number,q:number)=>{
        const kq=.133+.457*q
        const u=k*(a.glassWidth(kq)-a.bevel+.032)+s*.054*(t-.5)
        const v=mix(leading?nose:tail,leading?front:rear,kq)
        return p(u,mix(belt,top,kq),s*(v+.003))
      }
      panel(nearby,corner,leading?gold:cherry,0,.166,.031,1,Tile.Luminaire)
      if(bus) {
        const at=(t:number,q:number)=>p(k*(lowW-.341)+s*(t-.5)*.126,top-.087+.045*q,s*((leading?front:rear)+.018))
        panel(detail,at,leading?gold:cherry,0,0,0,1,Tile.Luminaire)
      }
    }
  }
}
