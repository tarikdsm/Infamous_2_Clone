import { cabin, carbon, glass, headlamp, ivory, paint, Shell, signal, silver, tail, trim, type Point3 } from './shapes.ts'
import { models, type Model } from './drivers.ts'

import { chassis } from './body.ts'
import { cabin as coachwork, windshield } from './cabin.ts'
import { wheels } from './wheels.ts'

function driver(s:Shell,m:Model,kind:number) {
  const x=-m.width*.223,z=-m.cabinFront+.37,van=kind===2
  const eye=m.roof-(van ? .447 : .295)
  const skin=[0xa96a4f,0xd5976f,0x9f563a,0xbf754f][kind]
  const hair=kind===1 ? 0x53423a : 0x281c20
  const wheel=eye-.306, low=m.bonnet+.064
  s.box(trim,0,low+.027,z-.638,m.width*.793,.068,.248)
  s.rounded(carbon,[[low+.039,.653,z-.788,z-.501,.053],[low+.076,.625,z-.769,z-.531,.071],
    [low+.095,.501,z-.711,z-.555,.061]],2)
  s.rod(carbon,[0,m.roof-.094,z-.233],[0,m.roof-.197,z-.269],.014,5)
  s.box(trim,0,m.roof-.198,z-.269,.204,.067,.061)
  s.box(carbon,0,m.roof-.194,z-.303,.185,.049,.012)
  for (const a of [-1,1]) {
    s.loft(0x35424b,x*a,z+.21,[[eye-.723,.209,.093,-.059],[eye-.298,.206,.107,0],
      [eye-.173,.176,.084,.012],[eye-.143,.122,.056,.024]])
    s.loft(trim,x*a,z+.23,[[eye-.101,.077,.041,0],[eye-.065,.119,.079,0],
      [eye+.043,.113,.069,.01],[eye+.088,.076,.051,.02]])
    for(const side of [-1,1]) s.rod(silver,[x*a+side*.046,eye-.17,z+.231],[x*a+side*.046,eye-.072,z+.231],.009,4)
  }
  s.loft(cabin,x,z,[[eye-.717,.133,.122,.044],[eye-.297,.202,.124,.022],
    [eye-.211,.193,.103,.012],[eye-.15,.073,.072,.01]])
  s.rod(skin,[x,eye-.195,z+.007],[x,eye-.048,z],.062,7)
  s.pivot=[x,eye-.073,z+.008]
  s.joint=2
  s.loft(skin,x,z,[[eye-.113,.041,.047,-.039],[eye-.078,.079,.084,-.018],
    [eye,.092,.104,0],[eye+.072,.084,.103,.009],[eye+.093,.058,.061,.011]])
  s.loft(hair,x,z,[[eye-.056,.089,.064,.058],[eye+.039,.099,.113,.008],
    [eye+.093,.092,.111,.007],[eye+.119,.049,.067,.013]])
  if(kind===0) {
    s.loft(hair,x,z+.117,[[eye-.013,.028,.029,0],[eye+.041,.061,.051,.011],
      [eye+.092,.054,.043,.006],[eye+.117,.026,.029,0]])
  } else if(kind===3) {
    s.rod(hair,[x-.032,eye-.052,z-.102],[x+.032,eye-.052,z-.102],.01,5)
  }
  if(van) {
    s.loft(0x214359,x,z,[[eye+.037,.105,.122,.008],[eye+.099,.101,.115,.006],
      [eye+.131,.057,.071,.012]])
    s.box(0x146978,x,eye+.041,z-.108,.18,.013,.113)
  }
  s.rod(skin,[x,eye+.012,z-.094],[x,eye-.034,z-.116],.018,5)
  s.box(0x562c28,x,eye-.065,z-.099,.052,.009,.009)
  s.box(carbon,x,eye+.006,z-.101,.063,.011,.013)
  for(const a of [-1,1]) {
    s.box(glass,x+.041*a,eye-.002,z-.095,.068,.041,.022)
    s.rod(carbon,[x+.072*a,eye+.009,z-.095],[x+.094*a,eye+.001,z+.013],.007,4)
    s.rod(skin,[x+.093*a,eye-.046,z+.014],[x+.094*a,eye-.003,z+.008],.018,5)
  }
  s.fixed()
  // Steering column, wheel and arms with a distinct elbow at each side.
  s.rod(trim,[x,wheel-.109,z-.532],[x,wheel,z-.345],.042,6)
  s.pivot=[x,wheel,z-.341]
  s.joint=3
  s.box(carbon,x,wheel,z-.348,.29,.044,.041)
  const rim=(i:number):Point3=>{
    const a=i*Math.PI/6
    return [x+.165*Math.cos(a),wheel+.151*Math.sin(a),z-.341-.066*Math.sin(a)]
  }
  for(let i=0;i<12;i++) s.rod(carbon,rim(i),rim(i+1),.016,4,false)
  s.fixed()
  for(const a of [-1,1]) {
    const elbow:Point3=[x+.221*a,eye-.417,z-.093]
    const hand:Point3=[x+.153*a,wheel+.07,z-.364]
    s.rod(cabin,[x+.143*a,eye-.253,z+.008],elbow,.068,6)
    s.pivot=[x,wheel,z-.341]
    s.joint=3
    s.rod(skin,elbow,hand,.042,6)
    s.rod(skin,hand,[hand[0],hand[1]+.009,hand[2]-.051],.047,6)
    s.fixed()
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

function far(s:Shell,m:Model,kind:number) {
  const h=m.roof,b=m.bonnet,w=m.width*.5,l=m.length*.5
  const {z0,z1,low,high,top}=windshield(m)
  const k=-m.cabinRear,van=kind===2,pickup=kind===3
  const rear=pickup ? k+.112 : kind===0 ? k+.299 : van ? k : k+.521
  const lift=van ? .187 : pickup ? .082 : 0
  s.hull(paint,[[.214,w-.102,-l+.092,l-.102,.133],[.332,w,-l,l,.158],
    [b-.087,w,-l+.061,l-.059,.201],[low,w-.047,-l+.15,l-.147,.207]])
  s.hull(paint,[[high-.026,top+.025,z1-.087,k,.118],[h,top-.048,z1+.045,k-.078,.146]])
  s.box(trim,0,.281,-l+.047,1.64*w,.089,.119)
  s.box(trim,0,.563+lift,-l+.019,.79*w,.192,.119)
  s.face(glass,[[-w+.069,low,z0],[w-.069,low,z0],[top,high,z1],[-top,high,z1]])
  if(!van) s.face(glass,[[-top,high,k],[top,high,k],[w-.069,low,rear],[-w+.069,low,rear]])
  for(const a of [-1,1]) {
    const x=(w-.069)*a
    s.rod(paint,[x,low-.035,z0-.021],[top*a,high+.01,z1],.063,5)
    s.rod(paint,[x,low-.033,rear],[top*a,high,k-.046],.089,5)
    s.face(glass,[[x,low,z0],[x,low,rear],[top*a,high,k],[top*a,high,z1]])
    s.box(headlamp,a*(w-.244),.614+lift,-l+.014,.329,.103,.088)
    s.box(signal,a*(w-.093),.62+lift,-l+.014,.061,.096,.09)
    s.box(tail,a*(w-.227),b-.224,l-.027,.297,.119,.124)
  }
  if(van) {
    s.box(paint,0,(low+h)*.5,-.37+(k+.37)*.5,w*2-.127,h-low-.009,k+.37)
    for(const a of [-1,1]) {
      s.box(0x166874,a*(w-.056),b+.46,.94,.024,.593,2.34)
      s.box(0xffb144,a*(w-.053),b+.27,.94,.024,.063,2.34)
      s.box(glass,a*.337,b+.584,k,.606,.626,.044)
    }
  } else if(pickup) {
    s.box(0x232e35,0,b+.078,(l+k)*.5,2*w-.14,.057,l-k-.174)
    s.box(0x956340,0,b+.233,k+.484,1.207,.294,.53)
  }
}

export function vehicle(kind:number,near:boolean) {
  const m=models[kind],s=new Shell()
  if(near) {
    chassis(s,m,kind)
    coachwork(s,m,kind)
    driver(s,m,kind)
    for(const end of [-1,1]) {
      const z=(d:number)=>end*(m.length*.5+d)
      s.box(trim,0,.355,z(.023),.424,.151,.053)
      s.box(ivory,0,.355,z(.052),.397,.134,.009)
      s.box(0x275483,0,.41,z(.058),.397,.025,.007)
      lettering(s,['PA 07','PA 42','PA 63','PA 88'][kind],carbon,.341,z(.06),.016)
    }
  } else far(s,m,kind)
  if(kind===1) {
    const h=m.roof
    if(near) {
      s.rounded(0xffca54,[[h,.268,-.338,-.142,.031],[h+.137,.257,-.338,-.142,.035],
        [h+.186,.214,-.313,-.167,.045]],2)
    } else s.box(0xffca54,0,h+.093,-.24,.536,.185,.195)
    for(const end of [-1,1]) {
      s.box(0x292931,0,h+.096,-.24+end*.101,.457,.119,.014)
      if(near) lettering(s,'TAXI',ivory,h+.096,-.24+end*.111,.019,end)
    }
  }
  wheels(s,m,kind,near)
  return s.finish()
}
