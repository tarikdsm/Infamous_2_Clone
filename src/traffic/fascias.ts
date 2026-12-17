import { amber, carbon, daytime, gunmetal, headlamp, ivory, lens, paint, piano, plate,
  Shell, signal, silver, tail, trim, type Point3 } from './shapes.ts'
import { patch } from './surface.ts'
import type { Profile } from './profile.ts'

/** Light and grille pieces follow the bumper shell. The local x coordinate
 * is measured outward from the centre, so a pair is always mirrored. */
class Apron {
  constructor(readonly s:Shell,readonly p:Profile,readonly end:number,readonly a:number,readonly detail:boolean){}
  at(x:number,y:number,d:number) { return this.p.endAt(this.end,this.a*x,y,d) }

  bar(c:number,x:number,b:number,w:number,h:number,d:number,
      slope=0,skew=0,round=.08,n=0) {
    const count=n||Math.ceil(w*(this.detail?19:8))+1
    const point=(u:number,v:number):Point3=>{
      const z=x+u*w+skew*(v-.5)*(x===0?u:1)
      return this.at(z,b+v*h+slope*u,d)
    }
    if(!this.detail||!round||x===0) {
      const steps=this.detail?Math.min(7,Math.ceil(h/.035)):Math.ceil(h/.109)
      this.s.surface(c,count,steps,(i,j)=>point(i/count,j/steps),false,this.a!==this.end)
    } else patch(this.s,c,point,count,round,this.a!==this.end)
  }

  projector(x:number,y:number,r:number,lift:number,lit=true) {
    const {s,detail}=this,n=detail?16:8
    const ray=(i:number,rho:number,d:number):Point3=>{
      const angle=2*Math.PI*i/n
      return this.at(x+Math.cos(angle)*r*rho,y+Math.sin(angle)*r*rho,d+lift)
    }
    const ring=(c:number,lo:number,hi:number,back:number,front:number)=>
      s.surface(c,n,1,(i,j)=>ray(i,j?lo:hi,j?front:back),true,this.a!==this.end)
    if(detail){
      ring(gunmetal,.83,1,0,.008)
      ring(silver,.74,.83,.008,.012)
      ring(0x16212c,.66,.74,.012,.007)
      ring(lens,.5,.66,.007,.014)
    }
    s.face(lit?headlamp:ivory,Array.from({length:n},(_,i)=>ray(i,detail?.5:.78,.015)))
    if(detail && lit) {
      ring(0xb6d3d7,.38,.47,.017,.018)
      // A raised specular glint on each convex cover.
      this.bar(daytime,x-.29*r,y+.21*r,.37*r,.11*r,.018+lift,.003,0,.11,3)
    }
  }

  badge(x:number,y:number,r:number,d:number) {
    const {s}=this
    // The harbour's two offset wave crests form a split sail.
    const crest=(u:number,v:number)=>this.at(x+u*r,y+v*r,d+.012*(1-u))
    s.face(silver,[crest(.025,.83),crest(.947,-.25),crest(.476,-.129),crest(.025,.178)])
    s.face(gunmetal,[crest(.025,.178),crest(.476,-.129),crest(.064,-.66)])
    s.face(silver,[crest(.025,-.09),crest(.343,-.327),crest(.048,-.81)])
  }

  /** A reflector inset backed by a dark bezel and a metallic lower lip. */
  light(x:number,y:number,w:number,h:number,bend=0,skew=0) {
    this.bar(carbon,x-.012,y-.013,w+.024,h+.026,.012,bend,skew,.092)
    this.bar(gunmetal,x,y,w,h,.016,bend,skew,.096)
    this.bar(lens,x+.004,y+.01,w-.008,h-.014,.02,bend,skew,.105)
    this.bar(0x121c28,x+.013,y+.018,w-.026,h-.031,.024,bend,skew,.109)
  }

  fog(x:number,y:number,w:number,h:number) {
    this.bar(piano,x,y,w,h,.014,.013,.008,.15)
    if(!this.detail) {
      this.bar(headlamp,x+.045,y+h*.47,w-.089,.018,.028,.009)
      return
    }
    this.bar(gunmetal,x+.014,y+.016,w-.028,h-.03,.019,.015,.008,.12)
    this.bar(carbon,x+.022,y+.027,w-.044,h-.047,.022,.012,.008,.13)
    this.bar(headlamp,x+.045,y+h*.47,w-.089,.018,.028,.009)
  }
}

function compact(f:Apron) {
  const w=f.p.w
  // Black nose bridge, outward-swept daytime running blades and a second
  // slender strip beneath the projector.
  f.bar(piano,0,.523,.47,.097,.009,.013,0,0)
  f.light(.311,.49,w-.366,.125,.054,.039)
  f.projector(.499,.58,.056,.029)
  f.bar(daytime,.344,.589,.35,.016,.045,.049,.007,.037)
  f.bar(daytime,.549,.547,.151,.011,.041,.016,.006)
  f.bar(signal,w-.133,.597,.05,.036,.041,.003,.013)
  f.bar(carbon,0,.246,.453,.173,.016,0,-.116,0)
  if(f.detail){
    for(let i=0;i<3;i++)f.bar(gunmetal,0,.271+.048*i,.398-.026*i,.009,.021,0,0,0)
    for(let i=0;i<9;i++){
      const x=.038+i*.042
      f.bar(0x303a44,x,.252,.008,i<7?.143:.107,.022,0,-.02,0,1)
    }
    f.bar(silver,0,.232,.404,.017,.026,0,0,0)
    f.badge(0,.573,.069,.03)
  }
  f.fog(w-.295,.267,.204,.162)
  f.bar(trim,w-.358,.214,.279,.039,.019,.032,.029)
}

function saloon(f:Apron) {
  const w=f.p.w
  // The taxi's bright, full-width grille steps down into the bumper.
  f.bar(silver,0,.403,.372,.222,.015,.01,.138,0)
  f.bar(piano,0,.417,.358,.197,.022,.01,.139,0)
  if(f.detail){
    for(let i=0;i<5;i++)f.bar(i%2?gunmetal:silver,0,.43+i*.041,.288+i*.022,.012,.029,.008,.007,0)
    f.badge(0,.537,.081,.039)
  }
  f.light(.412,.498,w-.467,.117,.045,-.002)
  for(let j=0;j<2;j++)f.projector(.484+.126*j,.564+.015*j,.052,.026)
  f.bar(daytime,.447,.51,.273,.011,.044,.035)
  f.bar(daytime,.698,.553,.016,.076,.043,.017,.033)
  f.bar(signal,w-.108,.556,.034,.083,.039,.007,.018)
  f.bar(piano,0,.23,.609,.102,.015,.004,-.013,0)
  f.bar(silver,0,.216,.659,.019,.021,.001,-.022,0)
  f.fog(w-.269,.239,.191,.115)
  if(f.detail)f.bar(gunmetal,0,.26,.497,.011,.024,0,0,0)
}

function delivery(f:Apron) {
  const w=f.p.w
  f.bar(0x115566,0,.79,w-.076,.075,.007,.018,0,0)
  f.bar(0xffad30,0,.766,w-.083,.019,.009,.017,0,0)
  f.light(.417,.49,w-.464,.209,.056,.021)
  f.projector(.512,.598,.073,.027)
  f.projector(.669,.655,.054,.028,false)
  f.bar(daytime,.455,.67,.318,.019,.044,.048)
  f.bar(signal,w-.148,.577,.061,.101,.04,.012,.016)
  f.bar(piano,0,.407,.366,.277,.016,.005,.059,0)
  if(f.detail){
    for(let j=0;j<5;j++)f.bar(j===4?silver:gunmetal,0,.436+j*.054,.317+j*.009,.015,.024,.003,.006,0)
    f.badge(0,.603,.093,.036)
    f.bar(gunmetal,0,.335,.476,.016,.029,0,0,0)
  }
  f.bar(trim,0,.24,w-.047,.15,.011,.024,0,0)
  f.bar(carbon,0,.273,.416,.105,.017,.016,.036,0)
  f.fog(w-.326,.289,.248,.117)
}

function utility(f:Apron) {
  const w=f.p.w
  f.bar(trim,0,.469,.464,.305,.015,.009,.076,0)
  f.bar(piano,0,.481,.449,.271,.021,.016,.077,0)
  f.bar(gunmetal,0,.674,.483,.073,.03,.01,0,0)
  if(f.detail){
    for(let k=0;k<5;k++){
      f.bar(0x485763,.044+k*.08,.493,.018,.172,.024,.007,.017,.024,2)
      f.bar(silver,.05+k*.08,.494,.006,.165,.027,.002,.016,0,2)
    }
    for(let j=0;j<3;j++)f.bar(amber,.033+j*.137,.795,.042,.021,.026)
    f.badge(0,.662,.119,.04)
  }
  f.light(w-.356,.513,.316,.217,.025,.015)
  f.bar(daytime,w-.329,.701,.236,.021,.042,.013)
  f.bar(daytime,w-.334,.523,.246,.019,.041,.013)
  f.bar(daytime,w-.099,.548,.024,.168,.044,.002,.017)
  f.bar(signal,w-.068,.565,.021,.13,.039,.011,.009,0)
  for(let j=0;j<2;j++)f.projector(w-.272+j*.118,.617+j*.01,.049,.031)
  f.bar(trim,0,.313,w-.072,.146,.014,.011,0,0)
  f.bar(silver,0,.265,.468,.135,.023,.025,.085,0)
  if(f.detail)for(let i=0;i<3;i++)f.bar(trim,.082+i*.119,.29+i*.005,.058,.057,.03,0,.014)
  f.fog(w-.293,.334,.213,.107)
}

function rear(f:Apron) {
  const {w,m,van,pickup,hatch,taxi,kind}=f.p
  const y=m.bonnet-.155
  const x=pickup?w-.249:van?w-.209:w-.482
  const b=pickup?y-.294:van?.457:y-.084
  const width=w-x-.037
  const h=pickup?.368:van?.231:taxi?.126:.15
  const slope=pickup||van?.002:taxi?.041:.067
  f.bar(piano,x-.013,b-.009,width+.028,h+.021,.011,slope,.004,.113)
  f.bar(0x761b2b,x,b,width,h,.017,slope,.005,.113)
  if(van||pickup){
    f.bar(tail,x+.015,b+.016,.021,h-.031,.025,.002,.007)
    f.bar(tail,x+.037,b+h-.055,width-.062,.031,.024,.003)
    f.bar(tail,x+.025,b+.028,width-.059,.027,.024,.007)
    f.bar(signal,w-.084,b+.051,.024,h-.111,.027,.009,.005)
    if(f.detail){
      f.bar(ivory,x+.047,b+.078,width-.112,.041,.024)
      for(let j=0;j<3;j++)f.bar(tail,x+.046,b+h-.131+.024*j,width-.102,.011,.026)
    }
  } else {
    f.bar(tail,x+.019,b+.023,width-.088,.026,.026,slope,.018)
    f.bar(tail,x+.028,b+h-.046,width-.109,.023,.024,slope,-.014)
    f.bar(signal,w-.116,b+slope+.034,.042,h-.062,.028,.013,.007)
    f.bar(piano,0,b+.047,x+.018,.078,.013,0,0,0)
    if(hatch)f.bar(tail,0,b+.082,x+.049,.012,.021,0,0,0)
    if(taxi)f.bar(silver,0,b+.067,x+.04,.014,.022,0,0,0)
    if(f.detail){
      f.bar(ivory,x+.044,b+.064,.116,.014,.025,.017)
      for(let j=0;j<(hatch?3:5);j++){
        const k=x+.198+.032*j
        f.bar(tail,k,b+.075+j*.004,.015,.029,.025,.009,.011)
      }
    }
  }
  // Tailgate relief and central latch.
  const latch=[.823,.764,1.007,.872][kind]
  if(f.detail) {
    f.bar(piano,0,latch-.054,.158,.047,.012,.004,-.017,0)
    f.bar(silver,0,latch-.024,.131,.014,.018,.003,0,0)
    if(!van) f.badge(0,pickup?.708:b+.083,.056,.027)
    const z=pickup?w-.271:van?w-.224:w-.513
    const start=pickup||van?.386:.427
    f.bar(0x39414b,z,start,.008,latch-start,.009,.005,.011,0,1)
    f.bar(gunmetal,0,start,z,.009,.015,0,0,0)
    if(pickup) {
      for(let i=0;i<4;i++) f.bar(0x323b42,.13+i*.075,.552,.039,.07,.012,0,.012)
    }
  }
  const base=f.p.sill(f.p.edge)
  f.bar(trim,0,base+.006,w-.074,van||pickup?.137:.096,.023,.017,.036,0)
  f.bar(tail,w-.246,base+.107,.159,.027,.022,.007)
  if(f.detail){
    f.bar(gunmetal,0,base+.06,w-.119,.014,.024,.006,.004,0)
    if(!van)for(let i=0;i<3;i++)f.bar(carbon,.103+i*.148,base-.036,.026,.088,.016,.006,.019)
    if(hatch||taxi){
      f.bar(silver,w-.331,.217,.166,.061,.029,.004,.023,.15)
      f.bar(0x101a20,w-.315,.226,.134,.042,.035,.004,.023,.15)
    }
  }
}

function registration(s:Shell,p:Profile,end:number) {
  const y=end<0?[.334,.361,.387,.42][p.kind]:[.437,.437,.473,.469][p.kind]
  const z=p.endAt(end,0,y,.014)[2]
  s.box(carbon,0,y,z,.455,.154,.055)
  s.box(gunmetal,0,y,z+end*.029,.426,.143,.009)
  const point=(x:number,dy:number,d=.038):Point3=>[x,y+dy,z+end*d]
  // Local plate centre, outward normal and per-car registration are passed
  // separately, so two cars sharing a mesh never need the same number.
  s.pivot=[0,y,end]
  s.face(plate,[point(-.206,-.063),point(.206,-.063),point(.206,.063),point(-.206,.063)])
  s.fixed()
  for(const a of [-1,1]) {
    const x=a*.186
    s.rod(silver,point(x,.011),point(x,.011,.043),.005,6)
    s.box(0x1c252f,x*.763,y+.078,z+end*.018,.053,.016,.032)
    if(end>0)s.box(ivory,x*.763,y+.071,z+end*.036,.044,.006,.009)
  }
}

export function fascias(s:Shell,p:Profile,detail:boolean) {
  const nose=[compact,saloon,delivery,utility][p.kind]
  for(const a of [-1,1]){
    nose(new Apron(s,p,-1,a,detail))
    rear(new Apron(s,p,1,a,detail))
  }
  for(const end of [-1,1]) {
    if(detail)registration(s,p,end)
    else s.box(ivory,0,.412,p.endAt(end,0,.412,.025)[2],.414,.131,.032)
  }
}
