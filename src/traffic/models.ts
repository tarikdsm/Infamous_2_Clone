import { cabin, carbon, glass, headlamp, ivory, paint, rubber, Shell, signal, silver, tail, trim, type Point3 } from './shapes.ts'
import { models, type Model } from './drivers.ts'

export function windshield(m:Model) {
  return {
    low:m.bonnet+.068,high:m.roof-.074,
    z0:-m.cabinFront-(m.roof>1.9 ? .381 : .506),z1:-m.cabinFront+.072,
    width:m.width-.312,
  }
}

function tires(s:Shell,m:Model,near:boolean) {
  const w=m.width*.5,r=m.wheel
  for(const a of [-1,1]) for(const end of [-1,1]) {
    const z=m.axle*end, x=(w-.058)*a
    s.wheel=[x,r,z]
    s.rod(rubber,[(w-.163)*a,r,z],[(w+.04)*a,r,z],r,near?14:7)
    if (near) {
      s.rod(trim,[(w+.041)*a,r,z],[(w+.047)*a,r,z],r*.72,12)
      for(let j=0;j<5;j++) {
        const angle=j*Math.PI*.4
        const radial=(k:number,t:number):[number,number,number]=>[(w+.053)*a,r+k*r*Math.cos(t),z+k*r*Math.sin(t)]
        s.face(silver,[radial(.11,angle-.36),radial(.647,angle-.193),radial(.647,angle+.168),radial(.11,angle+.32)])
      }
      s.rod(silver,[(w+.05)*a,r,z],[(w+.066)*a,r,z],r*.24,7)
    }
    s.wheel=[0,0,0]
    if(near) {
      // Wheel arch trim fixed to the chassis, independent of the rim rotation.
      for(let j=0;j<8;j++) {
        const arc=(i:number,k:number):[number,number,number]=>[(w+.048)*a,r+k*Math.sin(i*Math.PI/8),z+k*Math.cos(i*Math.PI/8)]
        s.face(carbon,[arc(j,r-.012),arc(j,r+.048),arc(j+1,r+.048),arc(j+1,r-.012)])
      }
    }
  }
}

function driver(s:Shell,m:Model,kind:number) {
  const x=-m.width*.223,z=-m.cabinFront+.37,van=kind===2
  const eye=m.roof-(van ? .447 : .295)
  const skin=[0xa96a4f,0xd5976f,0x9f563a,0xbf754f][kind]
  const hair=kind===1 ? 0x53423a : 0x281c20
  const wheel=eye-.306, low=m.bonnet+.064
  s.box(trim,0,wheel-.122,z-.533,m.width*.82,.183,.182)
  s.box(carbon,0,low,z-.602,m.width*.814,.096,.212)
  for (const a of [-1,1]) {
    s.box(trim,x*a,eye-.424,z+.21,.405,.596,.133)
    s.box(carbon,x*a,eye-.021,z+.208,.221,.201,.127)
    s.rod(silver,[x*a,eye-.17,z+.208],[x*a,eye-.072,z+.208],.028,5)
  }
  s.loft(cabin,x,z,[[eye-.717,.133,.122,.044],[eye-.297,.202,.124,.022],
    [eye-.211,.193,.103,.012],[eye-.15,.073,.072,.01]])
  s.rod(skin,[x,eye-.195,z+.007],[x,eye-.048,z],.062,7)
  s.loft(skin,x,z,[[eye-.113,.041,.047,-.039],[eye-.078,.079,.084,-.018],
    [eye,.092,.104,0],[eye+.072,.084,.103,.009],[eye+.093,.058,.061,.011]])
  s.loft(hair,x,z,[[eye-.056,.089,.064,.058],[eye+.039,.099,.113,.008],
    [eye+.093,.092,.111,.007],[eye+.119,.049,.067,.013]])
  if(van) {
    s.loft(0x214359,x,z,[[eye+.037,.105,.122,.008],[eye+.099,.101,.115,.006],
      [eye+.131,.057,.071,.012]])
    s.box(0x146978,x,eye+.041,z-.108,.18,.013,.113)
  }
  s.rod(skin,[x,eye+.012,z-.094],[x,eye-.034,z-.116],.018,5)
  s.box(0x562c28,x,eye-.065,z-.099,.052,.009,.009)
  s.box(carbon,x,eye+.006,z-.101,.063,.011,.013)
  for(const a of [-1,1]) {
    s.box(0x152535,x+.041*a,eye-.002,z-.095,.068,.041,.022)
    s.rod(carbon,[x+.072*a,eye+.009,z-.095],[x+.094*a,eye+.001,z+.013],.007,4)
    s.rod(skin,[x+.093*a,eye-.046,z+.014],[x+.094*a,eye-.003,z+.008],.018,5)
  }
  // Steering column, wheel and arms with a distinct elbow at each side.
  s.rod(trim,[x,wheel-.109,z-.532],[x,wheel,z-.345],.042,6)
  s.box(carbon,x,wheel,z-.348,.29,.044,.041)
  const rim=(i:number):Point3=>{
    const a=i*Math.PI/6
    return [x+.165*Math.cos(a),wheel+.151*Math.sin(a),z-.341-.066*Math.sin(a)]
  }
  for(let i=0;i<12;i++) s.rod(carbon,rim(i),rim(i+1),.016,4,false)
  for(const a of [-1,1]) {
    const elbow:Point3=[x+.221*a,eye-.417,z-.093]
    const hand:Point3=[x+.153*a,wheel+.07,z-.364]
    s.rod(cabin,[x+.143*a,eye-.253,z+.008],elbow,.068,6)
    s.rod(skin,elbow,hand,.042,6)
    s.rod(skin,hand,[hand[0],hand[1]+.009,hand[2]-.051],.047,6)
  }
  s.rod(carbon,[x-.175,eye-.179,z-.041],[x-.091,eye-.271,z-.118],.021,5)
  s.rod(carbon,[x-.091,eye-.271,z-.118],[x+.088,eye-.52,z-.121],.021,5)
}

// Compact hand-drawn lettering, baked directly into the mesh to avoid a font texture.
const glyphs:Record<string,number[]>={
  T:[7,2,2,2,2],A:[2,5,7,5,5],X:[5,5,2,5,5],I:[7,2,2,2,7],P:[7,5,7,4,4],
  0:[7,5,5,5,7],2:[7,1,7,4,7],3:[7,1,7,1,7],4:[5,5,7,1,1],
  6:[7,4,7,5,7],7:[7,1,2,2,2],8:[7,5,7,5,7],
}

function lettering(s:Shell,label:string,c:number,y:number,z:number,size:number,end=Math.sign(z)) {
  const step=end*size
  for(let i=0;i<label.length;i++) {
    const glyph=glyphs[label[i]]
    if(!glyph) continue
    for(let j=0;j<5;j++) {
      const row=glyph[j]
      for(let k=0;k<3;k++) if(row&(4>>k)) {
        const x=(4*i+k-2*label.length+.5)*step
        const y0=y+(1.5-j)*size
        const x1=x+(row===7 ? 3 : 1)*step
        s.face(c,[[x,y0,z],[x1,y0,z],[x1,y0+size,z],[x,y0+size,z]])
        if(row===7) break
      }
    }
  }
}

export function vehicle(kind:number,near:boolean) {
  const m=models[kind], s=new Shell()
  const h=m.roof,b=m.bonnet,w=m.width*.5,l=m.length*.5
  const van=kind===2, pickup=kind===3, hatch=kind===0, taxi=kind===1
  const f=-m.cabinFront,k=-m.cabinRear
  const {z0,z1,low,high}=windshield(m)
  const lift=van ? .187 : pickup ? .082 : 0
  const rear=pickup ? k+.11 : van ? k : hatch ? l-.13 : k+.46
  const rw=w-(van ? .066 : .115)

  s.hull(paint,[[.214,w-.102,-l+.092,l-.102,.133],[.332,w,-l,l,.108],
    [b-.087,w,-l+.061,l-.059,.134],[b+.042,w-.047,-l+.15,l-.147,.159]])
  s.hull(paint,[[h-.096,rw,f,k,.087],[h-.016,rw-.033,f+.057,k-.05,.101],
    [h,rw-.111,f+.108,k-.114,.088]])
  s.box(trim,0,low-.023,(rear+z0)*.5,2*w-.117,.061,rear-z0+.06)
  s.box(carbon,0,.26,-l-.018,w*1.75,.14,.102)
  s.box(carbon,0,.26,l+.018,w*1.75,.14,.102)
  s.box(trim,0,.539+lift,-l+.019,w*1.01,.243,.119)
  s.box(trim,0,b-.216,l-.023,w*1.77,.165,.093)
  if (near) {
    s.box(silver,0,b-.227,l+.027,w*1.12,.043,.016)
    s.box(0xe8ad53,0,b-.213,l+.041,.101,.079,.023)
    for(let i=0;i<3;i++) s.box(silver,0,.47+lift+i*.067,-l-.044,w*.86,.019,.012)
    s.box(0xffbf6a,0,.554+lift,-l-.057,.112,.103,.021)
    if(van || pickup) s.box(carbon,0,.418,-l+.021,w*1.31,.086,.092)
    for(const end of [-1,1]) {
      s.box(ivory,0,.326,end*(l+.078),.394,.134,.019)
      s.box(0x275483,0,.381,end*(l+.089),.394,.025,.008)
      lettering(s,['PA 07','PA 42','PA 63','PA 88'][kind],carbon,.312,end*(l+.089),.016)
    }
    for(const side of [-1,1]) {
      const pt=(x:number,t:number):Point3=>[x,low+t*(high-low)+.003,z0+t*(z1-z0)-.012]
      const a=w*side*.41
      s.rod(carbon,pt(a+.134,.01),pt(a-.105,.086),.012,4)
      s.rod(trim,pt(a-.298,.124),pt(a+.208,.032),.014,4)
    }
    driver(s,m,kind)
  }
  // Rear and side glazing. Close windshields use a dedicated translucent pane.
  if(!near) s.face(glass,[[-w+.09,low,z0],[w-.09,low,z0],[rw,high,z1],[-rw,high,z1]])
  if(!van) s.face(glass,[[-rw,high,k],[rw,high,k],[w-.074,low,rear],[-w+.074,low,rear]])
  for(const a of [-1,1]) {
    const x=a*w
    const pillar=pickup || van ? f+.887 : (f+k)*.5-.116
    const endZ=pickup ? rear : pillar
    s.rod(paint,[(w-.063)*a,low-.071,z0-.031],[(rw-.025)*a,high+.018,f+.058],.063,7)
    s.rod(paint,[(w-.063)*a,low-.067,rear],[(rw-.028)*a,high+.018,k-.058],.081,7)
    if(!near || (!pickup && !van)) {
      const windowStart=near ? pillar : z0
      s.face(glass,[[(w-.067)*a,low,windowStart],[(w-.067)*a,low,rear],
        [rw*a,high,k],[rw*a,high,near ? pillar : z1]])
    }
    if (!pickup) s.rod(trim,[(w-.067)*a,low,pillar],[(rw-.026)*a,high,pillar],.057,5)
    s.box(carbon,a*(w-.242),.614+lift,-l+.061,.391,.189,.151)
    s.box(headlamp,a*(w-.237),.619+lift,-l-.023,.286,.121,.033)
    s.box(signal,a*(w-.069),.619+lift,-l-.019,.058,.111,.048)
    s.box(tail,a*(w-.192),b-.224,l,.303,.127,.089)
    s.box(signal,a*(w-.069),b-.217,l+.051,.066,.091,.012)
    s.box(trim,x,.332,0,.047,.095,l-.032)
    if (near) {
      s.box(carbon,x+a*.042,low+.117,z0+.184,.193,.102,.164)
      s.box(paint,x+a*.042,low+.142,z0+.149,.198,.067,.115)
      s.rod(carbon,[(w-.086)*a,low+.027,z0+.199],[x+a*.04,low+.091,z0+.184],.033,5)
      s.box(silver,x+a*.049,low+.122,z0+.265,.163,.081,.009)
      s.box(trim,x,b-.184,endZ-.132,.041,.036,.185)
      s.box(silver,x,b-.159,endZ-.132,.043,.031,.144)
      s.box(trim,x,(.354+b-.082)*.5,endZ,.022,b-.436,.015)
      if(!van && !pickup) s.box(silver,x,.663,rear-.4,.044,.036,.152)
      if(taxi) s.box(0x315981,x,.674,0,.026,.077,l*1.78)
      else s.box(silver,x,.402,0,.019,.018,(m.axle-m.wheel-.047)*2)
      if(pickup || hatch) {
        s.rod(trim,[.79*x,h+.027,f+.19],[.79*x,h+.027,k-.19],.024,5)
        for(const z of [f+.253,k-.253]) s.box(carbon,.79*x,h+.003,z,.057,.039,.125)
      }
    }
  }
  if (van) {
    const front=f+.89, back=l-.071, size=back-front, center=(front+back)*.5
    s.hull(paint,[[b-.02,w-.041,front,back,.074],[h-.124,w-.078,front,back-.04,.079],
      [h-.03,w-.111,front+.01,back-.074,.074]])
    for(const a of [-1,1]) {
      s.box(0x166874,a*(w-.035),b+.46,center,.042,.593,size*.9)
      s.box(0xffb144,a*(w-.014),b+.27,center,.021,.063,size*.9)
      if(near) {
        for(let j=0;j<3;j++) {
          const z=center-.57+j*.31
          s.face(ivory,[[a*(w+.004),b+.358,z],[a*(w+.004),b+.358,z+.16],
            [a*(w+.004),b+.671,z+.39],[a*(w+.004),b+.671,z+.23]])
        }
        s.box(silver,a*(w-.069),b+.856,center,.049,.028,size*.81)
        s.box(glass,a*.355,b+.634,back-.016,.566,.614,.041)
        s.box(tail,a*(w-.15),b+.348,back,.103,.537,.044)
      }
    }
    s.box(trim,0,1.422,back+.013,.032,1.04,.038)
  } else if (pickup) {
    s.box(0x232e35,0,b+.057,(l+k)*.5,2*w-.22,.074,l-k-.184)
    for(const a of [-1,1]) s.box(paint,(w-.083)*a,b+.105,(l+k)*.5,.152,.154,l-k-.154)
    s.box(paint,0,b+.049,l-.138,2*w-.159,.24,.125)
    if(near) {
      s.box(trim,0,b+.056,l-.067,.249,.071,.025)
      for(let j=-3;j<=3;j++) s.box(trim,j*.184,b+.096,l-.439,.047,.023,.437)
    }
    if (near) for(let j=0;j<3;j++) {
      s.box(j%2 ? 0xbd864a : 0x956340,-.411+j*.407,b+.233,k+.484,.386,.294,.53)
      s.box(0x583c2d,-.411+j*.407,b+.233,k+.484,.051,.301,.541)
    }
  } else if (taxi) {
    s.box(0xffca54,0,h+.093,-.24,.536,.185,.195)
    for(const end of [-1,1]) {
      s.box(0x292931,0,h+.096,-.24+end*.101,.457,.119,.014)
      if(near) lettering(s,'TAXI',ivory,h+.096,-.24+end*.111,.019,end)
    }
  }
  tires(s,m,near)
  return s.finish()
}
