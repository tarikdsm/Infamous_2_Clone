import { cabin, carbon, glass, headlamp, ivory, paint, rubber, Shell, signal, silver, tail, trim } from './shapes.ts'
import { models, type Model } from './drivers.ts'

export function windshield(m:Model) {
  return {
    low:m.bonnet+.068,high:m.roof-.074,
    z0:-m.cabinFront-(m.roof>1.9?.381:.506),z1:-m.cabinFront+.072,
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
        s.face(carbon,[arc(j,r+.002),arc(j,r+.048),arc(j+1,r+.048),arc(j+1,r+.002)])
      }
    }
  }
}

function driver(s:Shell,m:Model) {
  const seat=m.width*.223, h=m.roof, pos=-m.cabinFront+.37
  const eye=h-.288
  const face=m.roof>1.61 ? 0x7c402e : 0xb57145
  s.box(trim,0,m.bonnet+.036,pos-.65,m.width*.83,.142,.25)
  for (const a of [-1,1]) {
    s.box(carbon,seat*a,eye-.29,pos+.21,.4,.584,.13)
    s.box(trim,seat*a,eye+.012,pos+.207,.233,.187,.13)
  }
  s.rod(cabin,[-seat,m.bonnet-.13,pos],[-seat,eye-.15,pos],.158,8)
  s.rod(face,[-seat,eye-.112,pos],[-seat,eye+.063,pos],.101,8)
  s.rod(0x21191b,[-seat,eye+.042,pos],[-seat,eye+.112,pos],.11,8)
  s.box(carbon,-seat,eye-.002,pos-.088,.179,.036,.037)
  s.box(carbon,-seat,eye-.235,pos-.36,.327,.051,.05)
  for(const a of [-1,1]) s.rod(face,[-seat+a*.157,eye-.239,pos],[-seat+a*.141,eye-.235,pos-.36],.041,5)
}

export function vehicle(kind:number,near:boolean) {
  const m=models[kind], s=new Shell()
  const h=m.roof,b=m.bonnet,w=m.width*.5,l=m.length*.5
  const van=kind===2, pickup=kind===3, hatch=kind===0, taxi=kind===1
  const f=-m.cabinFront,k=-m.cabinRear
  const {z0,z1,low,high}=windshield(m)
  const rear=pickup ? k+.11 : van ? k : hatch ? l-.13 : k+.46
  const rw=w-(van?.066:.115)

  s.hull(paint,[[.214,w-.102,-l+.092,l-.102,.133],[.332,w,-l,l,.108],
    [b-.087,w,-l+.061,l-.059,.134],[b+.042,w-.047,-l+.15,l-.147,.159]])
  s.hull(paint,[[h-.096,rw,f,k,.087],[h-.016,rw-.033,f+.057,k-.05,.101],
    [h,rw-.111,f+.108,k-.114,.088]])
  s.box(trim,0,low-.023,(rear+z0)*.5,2*w-.117,.061,rear-z0+.06)
  s.box(carbon,0,.26,-l-.018,w*1.75,.14,.102)
  s.box(carbon,0,.26,l+.018,w*1.75,.14,.102)
  s.box(trim,0,.539,-l+.019,w*1.01,.243,.119)
  if (near) {
    for(let i=0;i<3;i++) s.box(silver,0,.47+i*.067,-l-.044,w*.86,.019,.012)
    s.box(0xffbf6a,0,.554,-l-.057,.112,.103,.021)
    for(const end of [-1,1]) {
      s.box(ivory,0,.326,end*(l+.078),.394,.134,.019)
      s.box(0x275483,0,.381,end*(l+.089),.394,.025,.008)
      for(let j=0;j<5;j++) s.box(carbon,-.13+j*.064,.32,end*(l+.091),.034,.051,.008)
    }
    driver(s,m)
  }
  // Rear and side glazing. Close windshields use a dedicated translucent pane.
  if(!near) s.face(glass,[[-w+.09,low,z0],[w-.09,low,z0],[rw,high,z1],[-rw,high,z1]])
  if(!van) s.face(glass,[[-rw,high,k],[rw,high,k],[w-.074,low,rear],[-w+.074,low,rear]])
  for(const a of [-1,1]) {
    const x=a*w
    const pillar=pickup || van ? f+.887 : (f+k)*.5-.116
    const endZ=pickup ? rear : pillar
    s.rod(paint,[(w-.063)*a,low-.071,z0-.031],[rw*a,high+.033,f+.037],.067,5)
    s.rod(paint,[(w-.063)*a,low-.067,rear],[rw*a,high+.043,k-.036],.082,5)
    if(!near || (!pickup && !van)) {
      const windowStart=near ? pillar : z0
      s.face(glass,[[(w-.067)*a,low,windowStart],[(w-.067)*a,low,rear],
        [rw*a,high,k],[rw*a,high,near ? pillar : z1]])
    }
    if (!pickup) s.rod(trim,[(w-.067)*a,low,pillar],[rw*a,high,pillar],.057,5)
    s.box(carbon,a*(w-.242),.614,-l+.032,.391,.189,.096)
    s.box(headlamp,a*(w-.237),.619,-l-.023,.286,.121,.033)
    s.box(signal,a*(w-.069),.619,-l-.019,.058,.111,.048)
    s.box(tail,a*(w-.186),b-.224,l+.009,.308,.143,.069)
    s.box(signal,a*(w-.069),b-.217,l+.051,.066,.091,.012)
    s.box(trim,x,.332,0,.047,.095,l-.032)
    if (near) {
      s.box(carbon,x+a*.042,low+.117,z0+.184,.193,.102,.164)
      s.box(silver,x+a*.049,low+.122,z0+.265,.163,.081,.009)
      s.box(trim,x,.606,endZ-.132,.041,.036,.185)
      s.box(silver,x,.631,endZ-.132,.043,.031,.144)
      s.box(trim,x,.553,endZ,.022,.414,.015)
      if(!van && !pickup) s.box(silver,x,.663,rear-.4,.044,.036,.152)
      if(taxi) s.box(0x315981,x,.674,0,.026,.077,l*1.78)
      if(pickup || hatch) {
        s.rod(trim,[.79*x,h+.027,f+.19],[.79*x,h+.027,k-.19],.024,5)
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
    if (near) for(let j=0;j<3;j++) {
      s.box(j%2 ? 0xbd864a : 0x956340,-.411+j*.407,b+.233,k+.484,.386,.294,.53)
      s.box(0x583c2d,-.411+j*.407,b+.233,k+.484,.051,.301,.541)
    }
  } else if (taxi) {
    s.box(0xffca54,0,h+.093,-.24,.536,.185,.195)
    s.box(0x292931,0,h+.096,-.341,.457,.11,.019)
    if(near) for(let j=0;j<5;j++) s.box(ivory,-.161+j*.081,h+.096,-.351,.037,.071,.012)
  }
  tires(s,m,near)
  return s.finish()
}
