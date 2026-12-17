import { carbon, glass, ivory, paint, Shell, silver, tail, trim, wiper, type Point3 } from './shapes.ts'
import type { Model } from './drivers.ts'

export function windshield(m:Model) {
  const van=m.roof>1.9, pickup=m.cabinRear>-.6
  const z0=-m.cabinFront-(van ? .381 : .506), z1=-m.cabinFront+.072
  return {
    low:m.bonnet+.056,high:m.roof-.095,z0,z1,
    bottom:m.width*.5-.069, top:m.width*.5-(van ? .123 : pickup ? .166 : .193),
    pillar:van ? -.37 : pickup ? .356 : .219,
  }
}

function vanBody(s:Shell,m:Model) {
  const {pillar,low,high,bottom,top}=windshield(m)
  const rear=m.length/2-.113, w=m.width/2,b=m.bonnet,h=m.roof
  s.rounded(paint,[[b-.021,w-.042,pillar-.031,rear+.021,.094],
    [b+.236,w-.043,pillar-.031,rear+.018,.086],[high,w-.089,pillar-.026,rear-.012,.099],
    [h-.046,w-.119,pillar-.02,rear-.052,.138]])
  for(const a of [-1,1]) {
    const x=(y:number)=>a*(w-.039-.064*Math.max(0,y-b-.22))
    const label=(c:number,f:number,k:number,y:number,dy:number,d:number,swirl=0)=>{
      s.surface(c,9,1,(i,j)=>{
        const t=i/9
        const z=f+(k-f)*t
        const v=y+dy*j+swirl*Math.sin(Math.PI*(2*t+.5))
        return [x(v)+a*d,v,z]
      })
    }
    const f=pillar+.12,k=rear-.164
    label(0x105463,f,k,b+.125,.548,.012,.032)
    label(0x1e8188,f,k,b+.206,.293,.013,.076)
    label(0xf2a442,f,k,b+.138,.049,.016,.032)
    // A pair of angular seabirds above the turquoise wave of the delivery livery.
    for(const [z,y,r] of [[.62,b+.397,.341],[1.26,b+.494,.191]]) {
      const path=[[1,.465],[.42,.33],[0,-.047],[-.39,.219],[-1,.232],[-.58,.069],[0,-.353],[.479,.128]]
      const p=([i,j]:number[]):Point3=>[x(y+j*r)+a*.02,y+j*r,z+i*r]
      s.face(ivory,[p(path[0]),p(path[1]),p(path[7])])
      for(let j=1;j<3;j++) s.face(ivory,[p(path[j]),p(path[j+1]),p(path[7-j]),p(path[8-j])])
      s.face(ivory,[p(path[3]),p(path[4]),p(path[5])])
    }
    label(silver,f,k,b+.771,.017,.013)
    for(const z of [f-.012,k+.02]) s.rod(trim,[x(low+.018),low+.018,z],[x(high-.083),high-.083,z],.011,4)
    // Twin rear doors with privacy glass, reflectors and stop strips.
    s.box(trim,a*.337,b+.584,rear+.012,.606,.626,.061)
    s.box(glass,a*.337,b+.592,rear+.045,.571,.553,.019)
    s.box(carbon,a*(w-.15),b+.379,rear+.029,.114,.606,.059)
    s.box(tail,a*(w-.15),b+.454,rear+.061,.087,.408,.009)
    s.box(ivory,a*(w-.15),b+.197,rear+.061,.087,.078,.009)
    s.box(trim,a*.129,b+.145,rear+.04,.143,.037,.032)
    s.rod(paint,[a*bottom,low,pillar],[a*top,high,pillar],.079,7)
  }
  s.box(trim,0,b+.472,rear+.015,.017,.89,.029)
  s.box(tail,0,h-.109,rear+.011,.35,.044,.022)
  for(let i=-2;i<=2;i++) s.rod(ivory,[i*.216,h-.007,pillar+.18],[i*.216,h-.007,rear-.237],.013,5)
}

function bed(s:Shell,m:Model) {
  const l=m.length/2,w=m.width/2,b=m.bonnet,k=-m.cabinRear
  s.box(0x232e35,0,b+.057,(l+k)*.5,2*w-.207,.073,l-k-.173)
  for(const a of [-1,1]) {
    s.rounded(paint,[[b-.022,.078,k+.02,l-.114,.048],[b+.142,.076,k+.02,l-.114,.047],
      [b+.171,.053,k+.031,l-.13,.037]],2,a*(w-.108))
    s.box(trim,a*(w-.112),b+.176,(l+k-.1)*.5,.094,.012,l-k-.168)
  }
  s.box(paint,0,b+.055,l-.157,2*w-.211,.214,.113)
  s.box(trim,0,b+.106,l-.095,.248,.057,.026)
  for(let j=-3;j<=3;j++) s.box(trim,j*.184,b+.096,l-.488,.037,.023,.492)
  for(let j=0;j<3;j++){
    const x=-.411+j*.407
    s.box(j%2 ? 0xbd864a : 0x956340,x,b+.233,k+.484,.386,.294,.53)
    s.box(0x583c2d,x,b+.233,k+.484,.044,.298,.539)
    s.box(0xe8d5b1,x+.1,b+.272,k+.751,.117,.084,.006)
    s.box(0x654735,x,b+.195,k+.751,.384,.012,.006)
  }
}

export function cabin(s:Shell,m:Model,kind:number) {
  const {low,high,z0,z1,top,bottom,pillar}=windshield(m)
  const van=kind===2,pickup=kind===3,hatch=kind===0
  const h=m.roof,w=m.width/2,k=-m.cabinRear
  const rear=pickup ? k+.112 : hatch ? k+.299 : k+.521
  const floorEnd=van ? pillar : rear
  s.box(trim,0,low+.007,(z0+floorEnd)*.5,2*bottom,.034,floorEnd-z0+.051)
  // Roll the panel over the cant rails, cap with a shallow crown and recess the drip rails.
  s.rounded(paint,[[high-.024,top+.05,z1-.092,k,.087],
    [h-.059,top+.027,z1-.08,k-.012,.11],[h-.024,top-.017,z1-.049,k-.047,.128],
    [h-.004,top-.129,z1+.032,k-.126,.146]],4)
  s.rounded(carbon,[[high-.038,top+.009,z1-.056,k-.023,.109],[high-.023,top+.023,z1-.061,k-.013,.109]],2)
  for(const a of [-1,1]) {
    const p=(x:number,y:number,z:number):Point3=>[a*x,y,z]
    const from=p(bottom+.015,low-.012,z0-.009),to=p(top+.012,high+.006,z1+.016)
    s.rod(trim,p(bottom-.031,low,z0),p(top-.031,high,z1),.044,7)
    s.rod(paint,from,to,.054,11)
    s.rod(carbon,p(bottom,low,pillar),p(top,high-.019,pillar),.055,8)
    s.rod(trim,p(bottom,low,z0+.014),p(bottom,low,van ? pillar : rear),.024,6)
    s.rod(silver,p(bottom+.021,low+.004,z0+.052),p(bottom+.021,low+.004,van ? pillar : rear-.037),.008,4)
    if(!van) {
      s.surface(glass,4,3,(i,j)=>{
        const v=j/3
        return p(bottom+(top-bottom)*v+.043*v*(1-v),low+(high-low)*v,
          pillar+(rear+(k-rear)*v-pillar)*i/4)
      },false,a>0)
      s.rod(paint,p(bottom-.018,low-.032,rear),p(top-.014,high,k-.062),.092,9)
      s.surface(paint,1,2,(i,j)=>{
        const v=j*.5
        return p(bottom+(top-bottom)*v+.062*v*(1-v)+.007,low+(high-low)*v,rear+(k-rear)*v-i*(hatch ? .253 : .146))
      })
    }
    // Adjustable body-coloured mirrors with a narrow amber repeater on the shell.
    const x=a*(w+.027),y=low+.108,z=z0+.231
    s.rod(trim,p(bottom-.011,low+.034,z),[x,y,z],.031,6)
    s.rounded(trim,[[y-.047,.076,z-.02,z+.038,.023],[y+.028,.108,z-.058,z+.07,.042],
      [y+.074,.094,z-.039,z+.062,.041]],2,x)
    s.rounded(paint,[[y+.016,.114,z-.072,z+.033,.043],[y+.069,.109,z-.059,z+.038,.039],
      [y+.09,.079,z-.026,z+.019,.021]],2,x)
    s.box(silver,x,y+.023,z+.072,.156,.062,.009)
    s.box(0xd69850,x,y+.025,z-.072,.113,.011,.009)
    if(pickup || hatch){
      s.rod(trim,p(top-.035,h+.027,z1+.137),p(top-.035,h+.027,k-.189),.022,6)
      for(const z of [z1+.206,k-.251]) s.box(carbon,a*(top-.035),h+.003,z,.054,.049,.147)
    }
    if(pickup) {
      const x=a*(w+.021)
      s.rod(trim,[x,.214,-.967],[x,.214,.519],.047,7)
      s.box(silver,x,.243,-.221,.057,.023,1.233)
    }
  }
  if(van) vanBody(s,m)
  else {
    s.surface(glass,7,3,(i,j)=>{
      const u=i/3.5-1,v=j/3
      return [(bottom+(top-bottom)*v)*u,low+(high-low)*v,rear+(k-rear)*v+.061*(1-u*u)]
    })
    s.rod(trim,[-bottom,low,rear-.012],[bottom,low,rear-.012],.032,6)
    s.box(tail,0,high-.046,k+.063,.285,.021,.033)
    if(pickup) bed(s,m)
  }
  // Linked wiper axes lie in the windscreen plane. Pivot data goes to the vertex shader.
  const slope=Math.atan2(z1-z0,high-low)
  for(const x of [-bottom*.346,bottom*.646]) {
    const point=(dx:number,dy:number,depth:number):Point3=>[
      x+dx,low+dy*Math.cos(slope),z0+dy*Math.sin(slope)-.064-depth,
    ]
    s.joint=4
    s.pivot=point(0,.021,0)
    s.rod(wiper,s.pivot,point(-.241,.072,.004),.011,5)
    s.rod(wiper,point(-.497,.104,.006),point(.014,.041,.006),.013,5)
  }
  s.fixed()
}
