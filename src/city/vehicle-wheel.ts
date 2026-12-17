import { TAU } from './geometry.ts'
import { bright, cream, gold, iron, mix, rubber, seal, type Shape } from './vehicle-shape.ts'
import { chrome, enamel, rotor, tread, tyre } from './vehicle-finish.ts'

const spokeEdge=[-1,-.84,.32,1],spokeDepth=[-.018,.014,.017,.003]

/** Axial dimensions use the edge of the bay as the zero plane. Radial
 * dimensions are fractions of the tyre radius, even on the municipal fleet. */
export function wheel(a:Shape,s:number,v:number) {
  const {edge,radius,model,fleet,bus,van,solid,nearby,detail,p}=a
  const point=(angle:number,r:number,u:number)=>p(s*(edge+u),radius*(1+r*Math.cos(angle)),v+s*radius*r*Math.sin(angle))
  const roll=(g:typeof solid,n:number,profile:[number,number][],color:number,finish=0)=>{
    g.surface(n,profile.length-1,(i,j)=>point(i*TAU/n,profile[j][0],profile[j][1]),color,finish,.86,true)
  }
  const steel=bus||van
  const rim=bus?.606:van?.597:[.705,.618,.674][model]
  const cap=bus?.268:van?.22:.183
  const hub=steel?0x73828a:model===1?0x253346:iron
  const oxide=0x38404a
  const accent=bus?gold:van?cream:model===1?0xffb829:0xdd3721
  // Keep the barrel open behind the spokes. The rotor sits in front of
  // the backing plate, recessed behind both the flange and the caliper.
  roll(solid,24,[[1,-.233],[1,-.071]],0x22272e,tread)
  roll(nearby,20,[[1,-.071],[rim-.053,-.011]],rubber)
  // The distance ring is buried behind the lip at close range. Its
  // polygonal inside edge must never show through the machined barrel.
  roll(nearby,16,[[rim,-.014],[rim-.046,-.026]],bright,chrome)
  const disc=(i:number)=>point(i*TAU/14,rim-.041,-.071)
  for(let i=0;i<6;i++)nearby.quad(disc(i),disc(i+1),disc(12-i),disc(13-i),seal)
  roll(detail,28,[[.995,-.061],[.94,-.016],[.812,.005],[rim-.03,-.007]],0x292f35,tyre)
  roll(detail,32,[[rim+.017,-.006],[rim-.011,.008],[rim-.063,-.001]],bright,chrome)
  roll(detail,24,[[rim-.061,-.002],[rim-.112,-.064]],oxide)

  if(!steel) {
    const brake=rim-.168
    roll(detail,18,[[brake,-.047],[.184,-.048]],0x677077,rotor)
    const fixed=(v>0?-1:1)*s*1.28
    detail.surface(3,2,(i,j)=>point(fixed+(i-1.5)*.189,brake+.033-j*.084,-.035+.014*(j%2)),accent,enamel,.6)
    detail.surface(2,1,(i,j)=>point(fixed+(i-1)*.131,brake-.022-j*.046,-.019),iron)
    // Offset the machining cuts from one wheel to the next. Both sides
    // keep the same sweep with respect to the direction of travel.
    const spokes=model===0?5:model===1?6:fleet%2?9:7
    for(let i=0;i<spokes;i++) {
      const t=TAU*i/spokes+(a.id+Math.sign(v))*2.117
      const sweep=s*(model===0?.207:model===1?-.113:.048)
      const wide=model===0?.238:model===1?.278:.144
      // The two machined faces share a sharp longitudinal crease.
      const face=(j:number,k:number)=>{
        const q=j*.5
        const angle=t+sweep*q+spokeEdge[k]*wide*(1-q*.592)
        return point(angle,mix(cap-.033,rim-.037,q),spokeDepth[k]-.015*q)
      }
      detail.surface(2,2,face,model===1?0x67767f:bright,chrome,.29)
      detail.surface(2,1,(j,k)=>face(j,k+2),model===0?oxide:bright,chrome,.81)
    }
  } else {
    // Pressed-steel cooling slots and a dished hub, with a deeper rear
    // axle cover on the bus. Shorter ventilation webs on the vans.
    const spokes=bus?10:8
    for(let i=0;i<spokes;i++) {
      const t=TAU*(i+.24)/spokes
      detail.surface(2,2,(j,k)=>{
        const q=j*.5
        return point(t+(k-1)*[.342,.146,.196][j],mix(cap-.062,rim-.039,q),
          [v<0&&bus?.024:.008,-.024,-.004][j]+.004*(k%2))
      },bright,chrome,.68)
    }
  }
  const lift=bus&&v<0?.032:.018
  const axle=(u:number)=>p(s*(edge+u),radius,v)
  detail.tube(axle(-.05),axle(lift),radius*cap,hub,10,radius*(cap-.021),true)
  detail.tube(axle(lift-.003),axle(lift+.004),radius*.077,steel?gold:cream,6,radius*.064,true)
  const bolts=bus?8:5
  for(let i=0;i<bolts;i++){
    const ang=i*TAU/bolts
    detail.surface(2,1,(j,k)=>point(ang+(2*k-1)*(j===1?.148:.08),
      cap*.67+(j-1)*.021,lift+.0015),steel?seal:bright)
  }
}
