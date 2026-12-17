import { carbon, glass, gunmetal, piano, Shell, silver, trim, type Point3 } from './shapes.ts'
import type { Profile } from './profile.ts'
import { bead, lerp, mix } from './surface.ts'
import { uniform, upholstery } from './shapes.ts'
import { head, skin, hair } from './motorist.ts'

const clothes=[0x3c8196,0xe6d0a8,0xdee8ea,0x68413d].map(color=>uniform+color)

// Sweep one continuous surface from the elbow across the wrist into the
// palm. Tangents blend across that joint rather than intersecting two cones.
function limb(s:Shell,c:number,a:Point3,b:Point3,stations:[number,number,number?][],n=12,hand?:Point3) {
  const centers=stations.map(([f])=>hand&&f>1?lerp(b,hand,f-1):lerp(a,b,f))
  const frame=centers.map((p,i)=>{
    const l=centers[i-1]??p,r=centers[i+1]??p
    const x=r[0]-l[0],y=r[1]-l[1],z=r[2]-l[2]
    const d=Math.hypot(x,y,z),k=Math.hypot(y,z)
    return [[0,z/k,-y/k],[-k/d,x*y/(k*d),x*z/(k*d)]]
  })
  s.surface(c,n,stations.length-1,(i,j)=>{
    const [,r,scale=1]=stations[j],t=2*Math.PI*i/n
    const [u,v]=frame[j],p:Point3=[...centers[j]]
    for(let h=0;h<3;h++)p[h]+=r*(u[h]*Math.cos(t)*scale+v[h]*Math.sin(t))
    return p
  },true)
}

function grip(s:Shell,c:number,side:number,wheel:(t:number)=>Point3,elbow:Point3,wrist:Point3) {
  const phase=(u:number)=>side>0?u:.5-u
  const [x,y,z]=wheel(phase(.069))
  limb(s,c,elbow,wrist,[[-.164,.015],[-.075,.042],[.079,.054],[.26,.054,.93],
    [.49,.045],[.76,.033,1.06],[.922,.03,1.1],[1,.029,1.13],[1.21,.029,1.19],
    [1.58,.031,1.31],[1.86,.027,1.29],[2.072,.013]],12,[x+side*.018,y+.016,z+.009])
  // Fingers wrap around the actual inclined rim. Their bases follow its
  // arc, and the index finger and thumb oppose each other across the grip.
  for(let i=0;i<4;i++){
    const u=phase(.044+i*.0164)
    const [px,py,pz]=wheel(u)
    const dx=Math.cos(2*Math.PI*u),dy=Math.sin(2*Math.PI*u)
    const tangent:Point3=[-dy,.916*dx,-.402*dx]
    bead(s,c,7,t=>{
      const a=mix(.69,4.54+.088*i,t)
      const r=.0214*Math.sin(a),d=.022*Math.cos(a)
      return [px+dx*r,py+.916*dy*r+.402*d,pz-.402*dy*r+.916*d]
    },i===0?.0082:.0091,tangent,6,1,true)
  }
  const root:Point3=[x-side*.009,y+.002,z+.024]
  limb(s,c,root,[x-side*.032,y+.037,z-.014],
    [[-.13,.012],[.22,.015],[.64,.012],[.94,.01],[1.06,.004]],8)
}

function seats(s:Shell,p:Profile,x:number,e:number,z:number) {
  const {taxi,hatch}=p
  for(const a of [-1,1]){
    const u=x*a
    const fabric=upholstery+(taxi?0x635447:hatch?0x2e414a:0x35444c)
    s.loft(fabric,u,z+.201,[[e-.653,.217,.107,-.059],[e-.315,.209,.113,.018],
      [e-.179,.19,.093,.034],[e-.132,.133,.079,.046]],12)
    s.loft(trim,u,z+.233,[[e-.116,.069,.041,0],[e-.104,.101,.058,0],
      [e-.08,.117,.069,.003],[e+.021,.116,.066,.01],[e+.053,.102,.061,.014],
      [e+.068,.071,.045,.016]],12)
    for(const side of [-1,1]){
      s.rod(silver,[u+side*.049,e-.18,z+.242],[u+side*.049,e-.09,z+.239],.009,5)
      s.rod(0x697174,[u+side*.125,e-.182,z+.165],[u+side*.141,e-.388,z+.113],.006,5)
    }
    if(!hatch&&!taxi)continue
    const row=taxi?.835:.977
    s.loft(fabric,u,row,[[e-.576,.289,.144,.01],[e-.217,.248,.123,.045],
      [e-.172,.201,.089,.066]],9)
    s.loft(trim,u,row+.087,[[e-.149,.088,.051,0],[e-.091,.112,.063,.011],
      [e-.043,.091,.051,.018]],9)
  }
  if(hatch||taxi)s.box(trim,0,p.belt(.9)+.021,hatch?1.259:1.243,1.303,.064,hatch?.486:.754)
}

function instruments(s:Shell,p:Profile,x:number,e:number,z:number) {
  const {m,taxi,van}=p
  const low=m.bonnet+.062
  const w=p.w-.114
  s.rounded(0x27333c,[[low-.023,w,z-.792,z-.426,.071],[low+.066,w-.014,z-.771,z-.451,.093],
    [low+.092,w-.082,z-.693,z-.504,.087]],4)
  const panelZ=z-.57
  s.loft(piano,x,panelZ,[[low,.209,.133,0],[low+.119,.174,.11,.013],
    [low+.133,.132,.071,.024]],10)
  for(const a of [-1,1]) {
    const u=x+a*.066
    s.rod(gunmetal,[u,low+.081,panelZ+.104],[u,low+.081,panelZ+.13],.054,12)
    s.rod(carbon,[u,low+.081,panelZ+.129],[u,low+.081,panelZ+.134],.043,12)
    for(let tick=0;tick<9;tick++) {
      const t=tick*.553-2.212
      const mark=(angle:number,r:number):Point3=>[u+r*Math.sin(angle),low+.081+r*Math.cos(angle),panelZ+.136]
      s.face(tick>6?0xf08354:0xb9cec8,[mark(t-.051,.04),mark(t+.051,.04),
        mark(t+.067,.031),mark(t-.067,.031)])
    }
    s.rod(0xcd6e3c,[u,low+.079,panelZ+.138],[u+a*.017,low+.103,panelZ+.138],.003,4)
  }
  s.box(trim,.012,low+.102,z-.547,.221,.132,.045)
  s.box(0x13627b,.012,low+.107,z-.521,.199,.094,.009)
  const ui=(u:number,v:number):Point3=>[.012+u,low+.107+v,z-.514]
  s.face(0x83d5d2,[ui(-.092,-.034),ui(-.041,-.034),ui(-.041,-.028),ui(-.092,-.028)])
  for(let j=0;j<3;j++){
    const v=.014*j-.015,w=[.076,.053,.065][j]
    s.face(0x82cccd,[ui(-.092,v),ui(-.092+w,v),ui(-.092+w,v+.006),ui(-.092,v+.006)])
  }
  s.face(0xffb863,[ui(.043,.034),ui(.072,-.021),ui(.043,-.01)])
  s.face(0xc8822e,[ui(.043,.034),ui(.043,-.01),ui(.013,-.021)])
  for(let i=0;i<5;i++)s.box(gunmetal,.171+i*.062,low+.089,z-.583,.022,.019,.074)
  if(taxi){
    s.rounded(carbon,[[low+.086,.127,z-.64,z-.528,.024],
      [low+.158,.112,z-.616,z-.539,.012]],2,.312)
    s.box(0x25ae87,.314,low+.124,z-.629,.152,.027,.013)
    s.box(0x102d2c,.304,low+.114,z-.526,.119,.027,.021)
    for(let i=0;i<5;i++){
      const u=.27+i*.018
      const digit=(x:number,y:number):Point3=>[u+.011*x,low+.105+.018*y,z-.514]
      for(const [a,b,h,k] of [[0,0,1,.13],[0,.88,1,1],[.793,0,1,1],[0,0,.205,1]]){
        if(i===0&&a<.1)continue
        s.face(0x57e8aa,[digit(a,b),digit(h,b),digit(h,k),digit(a,k)])
      }
    }
    s.box(0xfc9247,.395,low+.112,z-.531,.024,.021,.012)
  }
  const rearview=m.roof-(van?.239:.188)
  s.rod(carbon,[0,m.roof-.084,z-.244],[0,rearview,z-.271],.012,6)
  s.rounded(trim,[[rearview-.039,.095,z-.303,z-.258,.018],
    [rearview+.028,.111,z-.302,z-.25,.022]],2)
  s.box(carbon,0,rearview,z-.303,.19,.048,.014)
  s.box(glass,0,rearview,z-.254,.185,.053,.012)
}

function steering(s:Shell,p:Profile,x:number,eye:number,z:number) {
  const y=eye-.298,h=z-.367,skinColor=skin[p.kind]
  s.rod(trim,[x,y-.099,h-.181],[x,y,h],.044,9)
  const wheel=(u:number):Point3=>{
    const a=u*2*Math.PI,t=.156*Math.sin(a)
    return [x+.163*Math.cos(a),y+t,h-.44*t]
  }
  s.pivot=[x,y,h]
  s.joint=3
  bead(s,carbon,32,wheel,.016,[0,.402,.916],7)
  s.box(trim,x,y,h,.278,.039,.034)
  s.rod(gunmetal,[x,y,h],[x,y-.151,h+.066],.019,6)
  s.rod(carbon,[x,y-.009,h-.021],[x,y+.01,h+.023],.061,9)
  s.box(silver,x,y+.014,h+.026,.039,.021,.008)
  s.fixed()
  for(const a of [-1,1]){
    const shoulder:Point3=[x+.158*a,eye-.221,z+.022]
    const elbow:Point3=[x+.211*a,eye-.397,z-.111]
    const hand=wheel(a>0?.067:.433)
    const wrist:Point3=[hand[0]+a*.018,hand[1]-.025,hand[2]+.071]
    limb(s,clothes[p.kind],shoulder,elbow,[[-.23,.026],[-.11,.059,.91],[.11,.076,.94],
      [.33,.077],[.55,.069],[.639,.065],[.677,.068],[.728,.067],[.731,.052]])
    limb(s,skinColor,shoulder,elbow,[[.62,.057],[.81,.059],[.99,.051],[1.109,.037],[1.17,.009]])
    s.pivot=[x,y,h]
    s.joint=3
    grip(s,skinColor,a,wheel,elbow,wrist)
    s.fixed()
  }
}

export function cockpit(s:Shell,p:Profile,detail:boolean) {
  const {m,kind,van}=p
  const x=-m.width*.223,z=-m.cabinFront+.338
  const eye=m.roof-(van?.445:.281)
  const cloth=clothes[kind]
  if(!detail){
    s.box(trim,0,m.bonnet+.073,z-.586,m.width*.804,.108,.282)
    for(const a of [-1,1]){
      s.box(trim,x*a,eye-.264,z+.231,.39,.367,.133)
      s.box(trim,x*a,eye-.031,z+.242,.225,.169,.103)
    }
    s.loft(cloth,x,z,[[eye-.393,.174,.129,.011],[eye-.204,.196,.103,.023],
      [eye-.132,.076,.071,.019]],7)
    s.loft(skin[kind],x,z,[[eye-.134,.071,.083,.003],[eye+.056,.093,.09,.012]],7)
    s.loft(hair[kind],x,z,[[eye+.031,.09,.112,.011],[eye+.096,.063,.078,.012]],7)
    return
  }
  instruments(s,p,x,eye,z)
  seats(s,p,x,eye,z)
  s.loft(cloth,x,z,[[eye-.646,.147,.112,.034],[eye-.315,.182,.13,.018],
    [eye-.229,.208,.114,.014],[eye-.171,.129,.094,.008],[eye-.157,.076,.071,.018]],12)
  s.loft(cloth,x,z,[[eye-.202,.103,.103,.007],[eye-.134,.073,.079,.006]],10)
  for(const a of [-1,1]) {
    s.face(p.hatch?0xf4e1bf:0x425c65,[[x+a*.057,eye-.143,z-.054],[x+a*.089,eye-.192,z-.076],
      [x+a*.039,eye-.239,z-.101],[x,eye-.192,z-.091]])
  }
  head(s,p,x,eye,z)
  steering(s,p,x,eye,z)
  // The diagonal belt bends over the shoulder and collarbone.
  const points=[[x-.199,eye-.153,z+.059],[x-.168,eye-.183,z-.068],
    [x-.091,eye-.269,z-.119],[x+.112,eye-.489,z-.108]]
  s.surface(carbon,1,3,(i,j)=>[points[j][0]+i*.038,points[j][1]+i*.018,points[j][2]])
}
