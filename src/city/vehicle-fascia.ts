import { TAU, Tile } from './geometry.ts'
import { bright, cherry, cream, gold, iron, mix, panel, rubber, seal, sides, white, type Shape } from './vehicle-shape.ts'
import { chrome, enamel } from './vehicle-finish.ts'

// Three stamped numerals. The municipal PA prefix and the blue Porto header
// are kept from the atlas. Each physical bay has its own registration.
export const registration=(id:number)=>100+(id*73+41)%900
const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
function numberStamp(number:number,mark:(x:number,y:number,w:number,h:number)=>void){
  for(let i=0;i<3;i++){
    const mask=digits[Math.floor(number/10**(2-i))%10]
    const x=.003+i*.082
    for(let j=0;j<7;j++){
      if(!(mask&(1<<j)))continue
      const horizontal=j%3===0
      const dx=horizontal?0:(j<3?.026:-.026)
      const dy=[.089,.057,.026,.024,.026,.057,.056][j]
      mark(x+dx,dy,horizontal?.062:.014,horizontal?.012:.037)
    }
  }
}

function license(a:Shape,s:number,z:number,y:number){
  a.plate(a.detail,s,z+.002,y+.014,s*.09,.292,.098,0xf4dca7,Tile.Plain,0,false)
  numberStamp(registration(a.id),(x,v,w,h)=>
    a.plate(a.detail,s,z+.004,y+v,s*x,w,h,0x122431,Tile.Plain,0,false))
}

export function busNumber(a:Shape,s:number,center:number){
  a.plate(a.nearby,s,a.edge+.009,.672,center,.438,.173,0x112c42)
  numberStamp(registration(a.id),(x,v,w,h)=>
    a.plate(a.detail,s,a.edge+.014,.684+v*1.21,center+s*(.083-x)*1.55,w*1.55,h*1.21,cream))
}

/** All appliqués sample the underlying curved nose, even the small ones at
 * the outboard end of a lamp. They remain seated around the bumper in plan. */
export function fascias(a:Shape){
  const {bus,car,van,model,edge,nearby,detail,face,paint,plate,end,sill,lowW,p,tail,rear,belt,top,front,nose}=a
  const tour=car && model===0, utility=car && model===1, saloon=car && model===2
  const lampLow=bus?.686:van?.589:tour?.628:utility?.517:.56
  const lampHigh=bus?.968:van?.871:tour?.758:utility?.778:.742
  const inner=bus?.584:van?.448:tour?.342:utility?.477:.391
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
      const span=bus?.691:van?.566:tour?.686:utility?.425:.527
      const u=(t*2-1)*span*(1-q*.175)
      return face(s,u,sill+.077+.178*q+.031*u*u,z)
    }
    if(leading){
      panel(detail,(t,q)=>grille(t,q,tour?.021:.012),seal,0,.043,.247,6)
      if(tour){
        for(const k of sides)for(let i=0;i<5;i++)panel(detail,(t,q)=>grille(
          .5+k*(.26+i*.042+.04*q)+t*.012,.089+.822*q,.026),iron,chrome,0,0,1)
      }else for(let i=0;i<2;i++)panel(detail,(t,q)=>grille(t,.252+.315*i+.055*q,.017),0x455158,chrome,0,0,6)
    }else {
      strip(detail,0,sill+.049,1.112,.096,.018,rubber,0,0,0,6)
      for(const k of sides)strip(detail,k*.388,sill+.089,.213,.018,.024,bright,chrome)
    }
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
      const x=k*(edge-(tour?.302:.222))
      const fog=(t:number,q:number,lift:number)=>face(s,
        x+s*(t-.5)*(tour?.194:.273)*(1-.23*q)+(saloon?k*.059*q:0),
        sill+.116+q*(tour?.23:.149),lift)
      const bezel=tour?.023:van?.018:.012
      panel(detail,(t,q)=>fog(t,q,bezel),seal,0,.113,.193,3)
      panel(detail,(t,q)=>fog(.159+t*.71,.154+.189*q,bezel+.009),bright,chrome,0,0,4)
      if(saloon && leading){
        for(const bar of [.449,.701]){
          panel(nearby,(t,q)=>fog(.166+t*.663,bar+.106*q,.026),0xf0f6ff,0,0,0,4,Tile.Luminaire)
        }
      }else panel(nearby,(t,q)=>fog(.208+t*.612,.426+.347*q,tour?.042:van?.031:.023),leading?cream:cherry,0,0,0,4,Tile.Luminaire)
      if(!leading && !bus){
        const target=k*.63
        detail.tube(p(target,sill+.016,-end+.132),p(target,sill+.016,-end+.021),.048,iron,10,.048,true)
      }

      // The lamp tapers into the grille and lifts up over the fender.
      const point=(t:number,q:number,lift:number)=>{
        const outerT=s*k>0?t:1-t
        const rise=bus?.011:!leading?(utility?.073:.038):tour?.097:utility?.008:.064
        const y=mix(lampLow,lampHigh,q)+rise*outerT*outerT
        const x=inner+lamps*outerT+(tour?.092:utility?0:.027)*(1-q)*(1-outerT)
        return face(s,k*x,y,lift)
      }
      panel(nearby,(t,q)=>point(t,q,.017),seal,0,.098,.206,6)
      panel(detail,(t,q)=>point(.035+.935*t,.071+.858*q,.028),leading?tour?iron:0x283642:0x981713,chrome,.067,.147,5)
      // Running light with a short amber return at the outboard end.
      const light=leading?0xeaffff:0xf22e14
      panel(nearby,(t,q)=>point(.057+.886*t,.726+.147*q,.035),light,0,0,0,7,Tile.Luminaire)
      const edgeMark=s*k>0?.845:.077
      panel(detail,(t,q)=>point(edgeMark+.071*t,.25+.441*q,.036),0xff8b16,0,0,0,2,Tile.Luminaire)
      if(leading) {
        if(tour){
          // A swept blade with three staggered, deeply seated daytime
          // running lights. The vertical return faces the inside corner.
          for(let i=0;i<3;i++){
            const off=(q:number)=>.121+i*.21+.073*q
            const led=(t:number,q:number,h:number)=>point(k>0?off(q)+.152*t:1-off(q)-.152*(1-t),.151+q*.457,h)
            panel(detail,(t,q)=>led(t,q,.033),0x758792,chrome,0,0,2)
            panel(detail,(t,q)=>led(.122+.792*t,.19+.695*q,.037),0xd1f4ff,0,0,0,2,Tile.Luminaire)
          }
        }else if(utility||van){
          // Single square projector and narrow return in a dark well.
          const at=(t:number,q:number,h:number)=>point((k>0?.128:.318)+.554*t,.124+.555*q,h)
          panel(detail,(t,q)=>at(t,q,.038),bright,chrome,.169,.234,3)
          panel(detail,(t,q)=>at(.064+.861*t,.069+.866*q,.041),seal,0,.189,.218,2)
          panel(detail,(t,q)=>at(.163+.695*t,.156+.714*q,.044),cream,0,.171,.233,2,Tile.Luminaire)
          panel(detail,(t,q)=>point((k>0?.733:.167)+.104*t,.134+.482*q,.036),light,0,0,0,2,Tile.Luminaire)
        } else {
          // Staggered projector wells. The luminous lens shares its
          // twelve perimeter samples with the recess of the reflector.
          for(let lamp=0;lamp<(car?3:2);lamp++){
            const off=car?.195+lamp*.233:.246+lamp*.319
            const center=k>0?off:1-off
            const rx=car?.089:.134, ry=car?.238:.278
            detail.surface(12,2,(i,j)=>{
              const ang=TAU*(i+.5)/12,scale=[1,.842,.604][j]
              return point(center+Math.cos(ang)*rx*scale,.42+Math.sin(ang)*ry*scale,[.029,.046,.039][j])
            },bright,chrome,.6,true)
            detail.surface(5,1,(i,j)=>{
              const a=Math.PI*(i+.5)/6
              return point(center-Math.cos(a)*rx*.604,.42+(2*j-1)*Math.sin(a)*ry*.604,.039)
            },car?cream:white,0,.86,false,Tile.Luminaire)
          }
        }
      } else {
        panel(nearby,(t,q)=>point(.084+.832*t,.162+.179*q,.038),cherry,0,0,0,6,Tile.Luminaire)
        panel(detail,(t,q)=>point((s*k>0?.085:.636)+t*.267,.428+.153*q,.034),cream,0,0,0,3)
      }
      const quarter=!leading&&car
      const extension=(t:number,q:number)=>a.side(k,s*(end-a.pad-(quarter?.054:.103))-k*(quarter?.086:.147)*(t-.5),
        quarter?.657+.033*q:lampHigh-.052+.045*q,.01)
      panel(detail,(t,q)=>extension(t,q),leading?0xfa9829:cherry,0,.144,.244)
    }

    // Different cooling needs give the three classes a different face.
    const gap=inner-.014
    const height=lampHigh-lampLow
    if(leading){
      const inset=bus?.092:van?.063:tour?.062:utility?.003:.029
      const inlet=(t:number,q:number,depth:number)=>{
        const u=(2*t-1)*gap*(1-(bus?.066:tour?.141:utility?.033:car?.309:.147)*(1-q))
        const y=lampLow-inset+q*(height+inset)-.021*(1-4*(t-.5)**2)
        return face(1,u,y,depth)
      }
      panel(nearby,(t,q)=>inlet(t,q,.011),seal,0,.079,.156,5)
      if(utility){
        for(let i=0;i<11;i++){
          const start=.041+i*.089
          panel(detail,(t,q)=>inlet(start+.026*t,.124+.682*q,.024),bright,chrome,0,0,1)
        }
        panel(detail,(t,q)=>inlet(t,.066+q*.067,.028),iron,chrome,0,0,6)
      }else {
        const count=tour?1:car?3:van?5:6
        for(let i=0;i<count;i++){
          const q=(i+(tour?.489:.294))/count
          panel(detail,(t,k)=>inlet(.028+t*.944,q+(tour?.089:.17)*k/count,.021),tour?bright:0x49565b,chrome,0,0,5)
        }
      }
      panel(nearby,(t,q)=>inlet(t,.886+q*.096,.028),bright,chrome,0,0,8)
      if(saloon)for(const k of sides){
        const border=(t:number,q:number)=>inlet(.5+k*(.479+q*.022),.082+.814*(k>0?1-t:t),.027)
        panel(detail,border,bright,chrome,0,0,4)
      }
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
      if(tour)strip(nearby,0,lampLow+.101,2*gap+.056,.024,.023,cherry,0,0,0,6,Tile.Luminaire)
      else strip(detail,0,lampLow+.141,2*gap,.024,.022,bright,chrome,0,0,6)
      strip(detail,0,lampLow+.056,.13,.041,.022,gold)
      if(bus)strip(detail,0,.582,2*gap-.124,.248,.022,0x454e52,0,0,0,6,Tile.Louvre)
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
