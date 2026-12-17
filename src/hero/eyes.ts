import type { Limb, Rig, Side } from './rig.ts'
import type { Pt, Sculpt } from './sculpt.ts'

const skin=0x9d573c
const pi=Math.PI
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const sq=(x:number)=>x*x
const soft=(x:number,y:number)=>Math.exp(-(x*x+y*y))
const sat=(x:number)=>Math.max(0,Math.min(1,x))

// Separate profile, relief and colour. The lids, freckles, brows and lashes
// can then meet the same curved surface in the rig's centimetre coordinates.
export const profile=[
  // height, width, depth, centre, nose bridge, occlusion
  [2.2,1.6,2,-5,0,.38],[3.3,4,6,-4,0,.63],[6.3,6.1,8,-2,0,.7],[9,7.8,9.7,-.7,.7,.73],
  [11.6,8.45,10.2,-.92,1.68,.78],[12.52,8.7,10.36,-.93,1.82,.96],
  [13.13,8.81,10.42,-.87,1.74,1.03],[13.75,8.86,10.49,-.66,1.57,.99],
  [14.32,8.85,10.51,-.52,1.39,.95],[14.86,8.86,10.47,-.48,1.17,.94],
  [15.42,8.91,10.44,-.51,.89,.96],[15.94,8.97,10.42,-.54,.62,.97],
  [16.34,9,10.48,-.62,.42,.98],[16.76,9.03,10.51,-.67,.29,1],
  [17.36,9.07,10.58,-.7,.15,1],[18.24,9.05,10.62,-.73,.07,.96],
  [19.13,9.05,10.59,-.67,0,.88],[20.62,8.98,10.4,-.58,0,.61],
  [23.97,7.5,9.4,0,0,.47],[27,0,0,0,0,.23],
]

export function relief(x:number,y:number,c:number,nose:number) {
  if(c<=0 || y<8)return 0
  const t=Math.abs(x)
  const socket=soft((t-3.81)*.51,(y-15.04)*.82)
  const cheek=soft((t-5.11)*.44,(y-12.92)*.81)
  const brow=soft((t-3.42)*.34,(y-16.87)*1.37)
  const bridge=nose*Math.exp(-sq(x/(1.26+.031*(16-y))))
  return c*(.36*socket-.43*cheek-.26*brow-bridge)
}

function surface(x:number,y:number) {
  let i=1
  while(i<profile.length-1 && y>profile[i][0])i++
  const a=profile[i-1],b=profile[i],t=(y-a[0])/(b[0]-a[0])
  const c=Math.sqrt(Math.max(.01,1-sq(x/mix(a[1],b[1],t))))
  return mix(a[3],b[3],t)-c*mix(a[2],b[2],t)+relief(x,y,c,mix(a[4],b[4],t))
}

export function skinTone(x:number,y:number,c:number,ambient:number) {
  x=Math.abs(x)
  return ambient*(c<0 ? .74 : 1-.33*soft((x-3.55)*.4,(y-15.52)*.68)
    -.32*soft((x-7.19)*.57,(y-17.28)*.24)-.31*soft(x*.32,(y-12)*1.42)
    +.106*soft((x-4.7)*.54,(y-12.78)*1.37))
}

export function skull(m:Sculpt,{head}:Rig) {
  // Keep the sampling dense between the temples. No additional bones are
  // needed for cheek volume or shadow in the orbital and nasal recesses.
  const angle=(a:number)=>a-.537*Math.sin(a)
  m.on(head).mat('skin').rings(skin,60,profile.length,(i,a)=>{
    const [y,w,d,z,n]=profile[i]
    const u=angle(a),x=w*Math.sin(u),c=Math.cos(u)
    return [x,y,z-c*d+relief(x,y,c,n)]
  },false,(i,a)=>{
    const [y,w,,,,ambient]=profile[i],u=angle(a),x=Math.abs(w*Math.sin(u))
    return skinTone(x,y,Math.cos(u),ambient)
  })
}

// A tucked helix, warm concha, raised antihelix, and the small conductor
// on the lobe. Each tangent sits on an oblique plane facing the viewer.
function ear(m:Sculpt,{head}:Rig,s:Side) {
  const local=(u:number,y:number,d:number):Pt=>[s*(8.86+.31*u+.95*d),11.61+y,-.84+.95*u-.31*d]
  const ring=[[0,-1.19],[.69,-.92],[.95,-.27],[1,.53],[.963,1.1],
    [.914,1.24],[.861,1.32],[.803,1.31],[.745,1.225],[.681,1.051],
    [.606,.901],[.53,.8],[.216,.58],[0,.52]]
  const shade=[.21,.48,.63,.81,.94,1.02,1.05,.94,.81,.69,.58,.49,.41,.29]
  m.on(head).mat('skin').rings(0x995239,25,ring.length,(i,a)=>{
    const [r,d]=ring[i],k=Math.cos(a),l=Math.sin(a)
    const y=3.05*r*l
    return local(1.79*r*k*(1+.24*l)+.16*y,y,d+.28*Math.max(0,-l)**3)
  },s>0,i=>shade[i])
  m.tube(0x995038,[local(-.74,-1.57,.96),local(-.21,-1.53,.99),local(.28,-1.25,.91),
    local(.65,-.92,.97),local(.9,-.34,.95),local(.84,.41,1.03),local(.56,.93,1.03),
    local(.33,1.3,1.11),local(.44,1.68,1.19),local(.83,1.93,1.19)],
    [.08,.141,.18,.211,.226,.183,.174,.153,.112,.034],7)
  m.tube(0x9e5037,[local(.37,1.21,1.11),local(.09,1.144,1.1),local(-.29,1.16,1.07),
    local(-.67,1.31,1.03),local(-.91,1.63,.99)],[.148,.134,.116,.091,.026],6)
  m.oval(0x9e5437,local(-.84,-.43,.991),[.36,.59,.51],9,5)
  m.mat('hard').oval(0x843f23,local(-.64,-2.23,1.39),[.68,.68,.65],10,6)
  m.oval(0xe79e59,local(-.71,-2.24,1.58),[.587,.587,.603],10,6)
  m.mat('lit').oval(0x7ae8f7,local(-.86,-2.24,2.01),[.305,.323,.316],8,5)
}

export function features(m:Sculpt,rig:Rig,{s,brow}:Limb) {
  const {head,blink}=rig
  ear(m,rig,s)
  // A shallow corneal dome. Upper and lower lids share this contour. The
  // lash line travels with blink, while the fold stays anchored to the brow.
  const xAt=(u:number)=>1.51+3.96*u
  const arch=(u:number)=>Math.pow(Math.max(0,Math.sin(u*pi)),.84)
  const height=(u:number,v:number)=>-.218+.316*u+arch(u)*mix(-.603,.628,v)
  const eye=(u:number,v:number,d=0):Pt=>{
    const x=xAt(u), y=height(u,v)
    return [s*x,y,surface(x,14.9)-.123-.314*arch(u)+.119*y*y+d]
  }
  m.on(blink).mat('skin','eye')
  m.sheet(0xe2d2bd,24,6,(u,v)=>eye(u,v),(u,v)=>
    (.32+.64*arch(u))*(.78+.22*Math.sin(v*3.27)-.16*v),s<0)

  for(const up of [0,1]) {
    let weight=1
    m.on(head,blink,()=>weight).mat('skin')
    const fold=(u:number,t:number):Pt=>{
      const edge=eye(u,up),r=arch(u)
      const x=xAt(u)+t*mix(-.13,.22,u)
      const y=14.9+edge[1]+t*(up?1:-1)*(.18+(up?1.32:1.14)*r)
      const d=surface(x,y)
      const depth=edge[2]-.022-surface(xAt(u),14.9+edge[1])
      const crease=up ? .105*r*Math.exp(-sq((t-.43)*8.7)) : .035*r*Math.exp(-sq((t-.36)*9))
      weight=(1-t)**(up ? 2 : 3)
      return [x*s,y,d+depth*weight+crease+.141*t*t-(up ? .087 : .018)*Math.sin(pi*t)*r]
    }
    m.sheet(up?0x934d32:skin,24,8,fold,(u,t)=>{
      const r=arch(u)
      return .67+.28*t+.146*Math.sin(pi*t)*r
        -(up ? .29 : .09)*r*Math.exp(-sq((t-(up ? .41 : .35))*9))
    },s===(up ? -1 : 1))
  }

  m.on(blink).mat('cloth','hair')
  const edge=(u:number,d=0)=>eye(u,1,d)
  const upper=Array.from({length:21},(_,j)=>edge(j/20,-.098))
  const wing:Pt[]=[[5.91*s,.247,surface(5.91,15.05)-.175],[6.38*s,.592,surface(6.38,15.28)-.178]]
  m.tube(0x211319,[...upper,...wing],[...upper.map((_,i)=>.028+.078*arch(i/20)+.091*(i/20)**2),.085,.009],7)
  m.tube(0x562520,Array.from({length:21},(_,i)=>eye(i/20,0,-.042)),
    Array.from({length:21},(_,i)=>.018+.052*(i/20)**1.4),5)
  for(let i=0;i<8;i++) {
    const t=.573+.057*i
    const [x,y,z]=edge(t,-.09)
    m.tube(0x1d1017,[[x,y,z],[x+.17*s,y+.119,z-.27],
      [x+s*(.23+.044*i),y+.35+.117*Math.cos(i*1.7),z-.38+.034*i]],
      [.047,.04,.003],4)
  }
  m.mat('skin').oval(0xa75542,eye(.019,.46,-.044),[.13,.09,.083],7,4)
  m.on(head)
  for(let i=0;i<12;i++) {
    const x=3.89+2.51*Math.abs(Math.sin(i*1.34+s*.63)), y=13.27+.37*Math.cos(i*9.17)+.18*s
    const r=.025+.031*Math.abs(Math.cos(i*2.12))
    m.oval(0x733822,[x*s,y,surface(x,y)-.038],[r,r*.82,r],5,3)
  }
  // A swept, slightly broken silhouette, fuller on the inner brow.
  m.on(brow).mat('cloth','hair')
  const archAt=(u:number,q:number):Pt=>{
    u=sat(u)
    const x=1.27+5.58*u
    const width=(.123+.3*sat(5*u))*(1-.94*u**1.5)
    const y=16.78+(s===1 ? .08 : 0)+.609*Math.sin((u**1.34)*pi)+q*width-.44*u**6
    return [x*s,y,surface(x,y)-.133-.14*(1-q*q)]
  }
  m.sheet(0x25171b,21,4,(u,v)=>archAt(u,v*2-1),
    (u,v)=>.6+.22*Math.sin(94*u)+.44*v,s<0)
  for(let i=0;i<18;i++) {
    const u=(i+.2)/19
    const r=.06+.095*u
    const path=[archAt(u-.022,-.89),archAt(u+r*.22,-.12),archAt(u+r*.55,.64),
      archAt(Math.min(1.02,u+r),1.16+.168*Math.sin(i*2.35))]
    for(const p of path)p[2]-=.05
    m.sheet(i%3 ? 0x2e1b1e:0x3a2424,1,3,(t,k)=>{
      const [x,y,z]=path[Math.round(k*3)]
      return [x+s*(t-.5)*(.031+.056*Math.sin(Math.PI*k)),y,z]
    })
  }
}
