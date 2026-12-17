import { Group, Mesh, type MeshDepthMaterial, type MeshStandardMaterial, type Vector3 } from 'three'
import type { Quality } from '../contracts.ts'
import { ferryParts, ferryPlan, type FerryPart } from '../ferry/plan.ts'
import { harborLayer } from '../render/mirror.ts'
import { Batch, Tile, type Point } from './geometry.ts'
import { surface } from './bridge-steel.ts'
import { amber, boarding, compass, copper, coral, enamel, glow, green, hullRed, ink,
  lagoon, letters, lifebuoy, mint, navy, portlight, shell, white } from './ferry-signs.ts'

const { halfLength:L, halfWidth:W, rescue, deck, roof, water }=ferryPlan
const name=ferryPlan.name.replace(/^Barca /,'').toUpperCase()
const code='B-12'
const sides=[-1,1]

// A fine chine just above the surface rolls into the dark rubbing strake.
// Most of the rake is submerged, keeping the visible hull against its box.
function contour(y:number,inset:number,r:number):Point[] {
  const points:Point[]=[]
  for(let i=0;i<4;i++){
    const x=(L-inset-r)*(i<2?1:-1),z=(W-inset-r)*(i===0||i===3?1:-1)
    for(let j=0;j<=3;j++) {
      const angle=(1-i-j/3)*Math.PI/2
      points.push([x+r*Math.cos(angle),y,z+r*Math.sin(angle)])
    }
  }
  return points
}

function hullBelow(hull:Batch,detail:Batch) {
  let prev=contour(water-.85,1.11,.76)
  for(const [y,inset,r,col] of [
    [water-.092,.126,.43,hullRed],[-2.21,.079,.315,hullRed],[-2.09,.057,.292,coral],
    [-1.96,.039,.29,shell],[-1.38,.018,.263,navy],[-1.32,-.063,.25,ink],
    [-1.185,-.064,.25,ink],[-1.128,.015,.235,copper],[rescue,0,.192,lagoon],
  ]){
    const edge=contour(y,inset,r)
    for(let i=0;i<edge.length;i++) {
      const j=(i+1)%edge.length
      const n=Math.hypot(edge[i][0]-edge[j][0],edge[i][2]-edge[j][2])
      hull.quad(prev[i],prev[j],edge[j],edge[i],col,Tile.Stucco,n*.42,(y-prev[i][1])*1.25,.81)
    }
    prev=edge
  }
  for(const s of sides) {
    const f=surface(0,s*W,0,s)
    for(let i=-4;i<=4;i++){
      const u=i*2.08
      f.panel(detail,u,-1.65,.55,.13,.004,ink)
      f.panel(hull,u,-1.65,.42,.066,.017,green,glow)
    }
    for(const end of sides){
      const u=end*9.347
      for(let i=0;i<6;i++)f.panel(detail,u,-2.241+i*.134,i%2?.155:.25,.032,
        -.053+.014*i,shell)
      f.panel(detail,u,-1.25,.19,.124,.073,coral)
    }
  }
}

function stair(hull:Batch,detail:Batch,p:FerryPart) {
  const {min,max}=p,y=max.y,h=y-rescue,x=(min.x+max.x)/2,z=(min.z+max.z)/2
  const w=max.x-min.x,d=max.z-min.z
  hull.box(x,y-h/2,z,w,h,d,y>deck?shell:lagoon,Tile.Stucco,w,h*.45)
  hull.floor(x,y+.004,z,w,d,white,Tile.Wood,w*.74,1)
  hull.floor(min.x+.055,y+.011,z,.099,d,amber,Tile.FlightDeck,1,2)
  const f=surface(min.x,z,-1,0)
  f.panel(detail,0,y-.117,d,.179,.011,white,Tile.Ceramic,1,.118)
  for(const s of sides){
    const u=s*(d/2-.142)
    hull.floor(x,y+.016,z+u,w-.013,.158,navy)
    hull.floor(x,y+.021,z+u,.32,.069,s<0?green:amber,glow)
    f.panel(detail,u,y-.123,.183,.099,.027,amber,glow)
  }
  const side=surface(x,W,0,1)
  side.panel(hull,0,y-.167,w,.334,.031,navy)
  side.panel(hull,0,y-.124,w,.109,.046,enamel)
  side.panel(detail,0,y-.273,w-.032,.064,.056,green,glow)
  if(y>deck){
    side.panel(hull,0,(y+deck)/2-.121,w,y-deck+.12,.012,lagoon)
    side.panel(detail,0,(y+deck)/2-.03,.111,y-deck+.018,.02,copper)
  }
}

function planks(hull:Batch,detail:Batch,p:FerryPart) {
  const {min,max,kind}=p,x=(min.x+max.x)/2,z=(min.z+max.z)/2
  const w=max.x-min.x,d=max.z-min.z,y=max.y
  if(kind==='rescue'){
    hull.floor(x,y,z,w,d,0xd7c7a4,Tile.FlightDeck,2,6)
    for(const s of sides) {
      hull.floor(x,y+.007,z+s*(W-.128),w-.027,.212,white,Tile.Warning,3)
      detail.floor(x,y+.013,z+s*(W-.331),w-.043,.078,green,glow)
    }
    return
  }
  const h=y-rescue
  hull.box(x,y-h/2,z,w,h,d,kind==='roof'?shell:lagoon,Tile.Stucco,w/2,h/1.7)
  // Timber runs fore and aft, with no visual lip across the gangway.
  hull.floor(x,y+.004,z,d,w,kind==='roof'?0xf6d8b3:white,Tile.Wood,d/2.2,w/2.89,Math.PI*.5)
  if(kind==='deck'&&min.x===-8){
    detail.floor(min.x+.061,y+.008,z,.092,d,copper)
    detail.floor(min.x+.142,y+.009,z,.052,d,shell)
  }
}

function solar(hull:Batch,detail:Batch,x:number,z:number,w:number,d:number) {
  const y=roof+.024
  hull.floor(x,y,z,w,d,copper)
  hull.floor(x,y+.004,z,w-.058,d-.057,0x164560,Tile.Glass,w*.41,.61)
  const cells=Math.round(w/.216)
  for(let i=1;i<cells;i++)
    detail.floor(x-w/2+i*w/cells,y+.009,z,i%4?.009:.021,d-.044,i%4?0x467588:mint)
  detail.floor(x,y+.014,z,w-.06,.016,0x568799)
}

function deckFinish(hull:Batch,detail:Batch) {
  boarding(hull,detail,8.46,deck,-3.22,2.687,Math.PI)
  boarding(hull,detail,9.61,roof,1.02,3.95,Math.PI/2)
  boarding(hull,detail,-9.61,rescue,0,4.2,-Math.PI/2)
  compass(hull,detail,-3.76,deck,-.694,1.61)
  compass(hull,detail,7.327,roof,1.034,1.44)
  hull.floor(-.59,deck+.012,-3.519,14.66,.136,navy)
  for(let i=0;i<6;i++)
    detail.floor(-7.46+i*2.43,deck+.017,-3.509,.756,.057,green,glow)
  for(const s of sides) {
    // Edges remain flush. There is no faux railing to cut across a jump.
    hull.floor(3.23,roof+.012,s*1.421,4.36,.134,navy)
    hull.floor(7.665,roof+.012,1.05+s*2.461,4.35,.133,navy)
    solar(hull,detail,3.274,s*.943,3.887,.574)
    solar(hull,detail,7.26,1.045+s*1.9,2.99,.691)
    for(let i=0;i<4;i++) {
      detail.floor(1.68+i*.982,roof+.024,s*1.42,.41,.052,amber,glow)
    }
  }
  for(const x of [-7.68,-5.932,-1.667,.473]) {
    detail.floor(x,deck+.011,-.92,.047,4.79,0x844621)
  }
  for(const x of [-7.08,-.581]){
    hull.floor(x,deck+.013,-.56,1.32,1.63,copper)
    hull.floor(x,deck+.018,-.56,1.21,1.52,white,Tile.FlightDeck)
    for(const s of sides)detail.floor(x+s*.461,deck+.023,-.56,.081,.342,ink)
  }
}

function freeboard(hull:Batch,detail:Batch) {
  // Rail and enamel continue around the four sides of the main deck.
  for (const s of sides) {
    const f=surface(0,s*W,0,s),first=s>0?-3:-8
    const length=L-first,u=(L+first)*s*.5
    f.panel(hull,u,.31,length,2.356,.014,lagoon,Tile.Stucco,length/3,1)
    f.panel(hull,u,.98,length,.762,.026,shell)
    f.panel(hull,u,.47,length,.172,.034,copper)
    f.panel(hull,u,1.423,length,.21,.042,navy)
    f.panel(hull,u,1.542,length,.071,.053,amber,glow)
    f.panel(hull,u,-.673,length,.334,.024,coral)
    for(let i=1;i<length/.66;i++){
      const a=s*(first+i*.66)
      for(const b of [-.602,1.233])
        detail.tube(f.p(a,b,.023),f.p(a,b,.059),.027,copper,5,.021,true)
    }
    for (let i=0;i<(s>0?5:7);i++){
      const a=first+.88+i*2.61
      const spot=surface(a,s*(W+.025),0,s)
      portlight(hull,detail,spot,0,-.079,.297)
      for(const j of [-1,1])detail.tube(spot.p(.391*j,-.447,.014),spot.p(.391*j,.29,.014),.018,copper,4)
    }
    for(const a of s<0?[-7.841,-5.523,-.38,4.89,9.53]:[-2.27,3.265,7.27,9.53]){
      const g=surface(a,s*W,0,s)
      g.panel(hull,0,.237,.329,2.27,.075,ink)
      g.panel(detail,0,.231,.245,2.198,.085,0x5a6967,Tile.Grate)
      for(const y of [-.606,1.1])g.panel(detail,0,y,.33,.14,.102,coral)
    }
    const mark=surface(s<0?-3.119:1.035,s*W,0,s)
    letters(hull,mark,name,0,.957,.331,.061,navy,false)
    const number=surface(s<0?7.053:8.57,s*W,0,s)
    letters(detail,number,code,0,.948,.304,.073,navy,false)
  }
}

/** The nautical sunrise badge repeats the wave cutout on the station.
 * The enamel follows the uneven freeboard below the low rescue stair. */
function badge(hull:Batch,detail:Batch) {
  const f=surface(0,W,0,1)
  const y=-.219,x=-4.27
  const point=(a:number,r:number,d:number)=>f.p(x+r*Math.cos(a),y+r*Math.sin(a),d)
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/24,b=(i+1)*Math.PI/24
    hull.quad(point(a,.008,.029),point(a,.322,.029),point(b,.322,.029),point(b,.008,.029),enamel,glow)
    hull.quad(point(a,.363,.029),point(a,.481,.029),point(b,.481,.029),point(b,.363,.029),coral)
    if(i%2===0)
      detail.quad(point(a,.526,.03),point(a,.699,.03),point(b,.699,.03),point(b,.526,.03),enamel)
  }
  for(let k=0;k<3;k++){
    const h=y-.135-k*.164
    for(let i=0;i<22;i++){
      const a=-6.58+i*.16,b=a+.16
      const v=(u:number,r:number)=>f.p(u,h+.081*Math.sin((u-x)*4.89)+r,.023)
      hull.quad(v(a,-.035),v(b,-.035),v(b,.035),v(a,.035),k===1?enamel:shell)
    }
  }
  // Follow the actual rise from the dark hull up to the inner deck.
  const p=(x:number,t:number)=>f.p(x,rescue+(deck-rescue)*(x+8)/5.5-.24+t,.061)
  hull.quad(p(-7.79,-.078),p(-3.025,-.078),p(-3.025,.077),p(-7.79,.077),enamel)
  for (const a of [-7.98,9.844]){
    const finish=surface(a,-W,0,-1)
    finish.panel(hull,0,.227,.183,2.347,.065,navy)
    finish.panel(detail,0,.226,.06,2.181,.077,copper)
  }
}

/** Compressed fenders hung by two short strops. Their section is flatter
 * than a free tire so a climber can stay close to the supporting plate. */
function mooring(hull:Batch,detail:Batch) {
  for (const [x,side,y] of [[-5.523,-1,-.118],[4.89,-1,-.118],[-7.04,1,-1.633],[8.658,1,-1.639]]) {
    const f=surface(x,W*side,0,side)
    const p=(i:number,r:number,d:number)=>f.p(Math.cos(i*Math.PI/8)*r,y+Math.sin(i*Math.PI/8)*r,d)
    for(let i=0;i<16;i++){
      const j=i+1
      hull.quad(p(i,.323,.069),p(i,.413,.069),p(j,.413,.069),p(j,.323,.069),ink)
      hull.quad(p(i,.254,.146),p(i,.343,.146),p(j,.343,.146),p(j,.254,.146),0x22333c)
      hull.quad(p(i,.343,.146),p(i,.413,.069),p(j,.413,.069),p(j,.343,.146),0x39414a)
      detail.quad(p(i,.219,.073),p(i,.254,.146),p(j,.254,.146),p(j,.219,.073),ink)
      if(!(i%2))detail.quad(p(i,.339,.149),p(i,.398,.089),p(i+.21,.398,.089),p(i+.21,.339,.149),ink)
    }
    for(const s of sides){
      hull.tube(f.p(.195*s,y+.308,.125),f.p(.132*s,y+.727,.093),.024,0xb08057,5)
      const a=f.p(0,y+.757,.097)
      detail.tube(a,f.p(.184*s,y+.757,.097),.039,copper,5,.039,true)
      detail.tube(f.p(.084*s,y+.743,.102),f.p(.084*s,y+.702,.027),.036,ink,5)
    }
  }
  for (const s of sides) {
    // Flush folding cleats outboard of the rescue arrows.
    const z=s*3.013
    hull.floor(-9.185,rescue+.019,z,.678,.287,ink,Tile.Grate)
    hull.tube([-9.471,rescue+.103,z],[-8.9,rescue+.103,z],.039,copper,7,.039,true)
    for(const sign of sides){
      const a=-9.185+sign*.146
      hull.tube([a,rescue+.017,z],[a,rescue+.103,z],.057,ink,6,.043)
    }
  }
}

function bows(hull:Batch,detail:Batch) {
  for(const s of sides){
    const f=surface(L*s,0,s,0)
    for(const a of sides){
      f.panel(hull,a*2.612,-1.577,1.19,.322,.01,ink)
      f.panel(hull,a*2.612,-1.577,.551,.141,.024,a>0?green:coral,glow)
      f.panel(detail,a*2.612,-1.577,.123,.151,.042,shell)
      f.panel(detail,a*3.169,-1.665,.139,1.191,.049,copper)
    }
    if(s<0) {
      f.panel(hull,0,-1.611,3.88,.417,.019,white,Tile.Warning,4)
      for(const a of [-1,1]) {
        const u=a*1.22
        f.panel(hull,u,-1.79,.709,1.686,.054,ink)
        f.panel(detail,u,-1.79,.647,1.583,.062,white,Tile.Ladder)
        for(const side of sides)
          hull.tube(f.p(u+.337*side,-2.54,.071),f.p(u+.337*side,-.911,.071),.033,enamel,5,.033,true)
      }
    } else {
      f.panel(hull,0,.241,7.2,2.247,.018,lagoon,Tile.Stucco,3,1)
      f.panel(hull,0,1.436,7.2,.35,.022,navy)
      f.panel(hull,0,-.734,7.2,.277,.034,coral)
      f.panel(hull,0,.391,4.63,.918,.03,navy)
      letters(hull,f,name,0,.373,.344,.048,shell)
      for (const u of [-2.773,2.773]){
        portlight(hull,detail,f,u,.304,.376)
        f.panel(detail,u,1.431,.791,.098,.083,green,glow)
      }
    }
  }
}

type Frame=ReturnType<typeof surface>
function windshield(hull:Batch,detail:Batch,f:Frame,u:number,y:number,w:number,h:number,wiper:boolean) {
  // Trapezoidal windows with rounded gaskets and a warm strip under the visor.
  const a=w/2,b=h/2,c=.091,s=u<0?1:-1
  const outline=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
  const pt=(i:number,t:number,d:number)=>f.p(u+t*outline[i][0]-s*.116*outline[i][1],y+t*outline[i][1],d)
  f.panel(hull,u,y,w*.94,h*.94,.034,0xa5d8d7,Tile.Glass)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    hull.quad(pt(i,.864,.046),pt(i,1,.087),pt(j,1,.087),pt(j,.864,.046),ink)
    detail.quad(pt(i,.955,.089),pt(i,1,.089),pt(j,1,.089),pt(j,.955,.089),i<4?copper:shell)
  }
  f.panel(hull,u-s*.067,y+b*.752,w*.65,.038,.052,amber,glow)
  // The window reveals a second frame and a row of low instrument consoles.
  // Keep these lights under the canopy, behind the wipers.
  f.panel(detail,u,y+.023,w*.736,h*.614,.042,wiper?0x234453:0x615340,glow)
  f.panel(detail,u,y+.038,w*.557,h*.601,.044,0x263c4e,Tile.Glass)
  f.panel(detail,u+.085,y+.041,.022,h*.598,.05,0x3f5151)
  f.panel(detail,u,y+.039,w*.74,.025,.049,0x3c4d53)
  for(const side of sides){
    const k=u+side*w*.172
    f.panel(detail,k,y-.293,w*.275,.169,.052,navy)
    f.panel(detail,k,y-.248,w*.201,.028,.058,side<0?amber:green,glow)
  }
  f.panel(detail,u,y-b*.687,w*.702,.046,.055,0x568492)
  for(const sign of sides){
    const m=u+sign*w*.26
    detail.quad(f.p(m-.104,y-b*.574,.062),f.p(m-.033,y-b*.574,.062),
      f.p(m+.193,y+b*.592,.062),f.p(m+.122,y+b*.592,.062),0x345867)
  }
  if(wiper){
    const rod=(a:number,b:number,c:number,d:number,r:number)=>
      detail.tube(f.p(u+a,y+b,.091),f.p(u+c,y+d,.091),r,ink,5,r,true)
    rod(s*w*.16,-b*.86,-s*w*.19,.082,.016)
    rod(-s*w*.217,-.169,-s*w*.143,.328,.023)
  }
}

function wheelhouse(hull:Batch,detail:Batch) {
  for(const [x,z,nx,nz,w,bays] of [
    [5.5,-1.5,0,-1,9,6],[7.75,W,0,1,4.5,3],[L,1.05,1,0,5.1,3],[1,0,-1,0,3,0],
  ]){
    const f=surface(x,z,nx,nz),p=f.panel
    p(hull,0,3.15,w,3.048,.003,shell,Tile.Stucco,w/2,2)
    p(hull,0,4.293,w,.598,.012,navy)
    p(hull,0,4.553,w,.086,.061,copper)
    p(hull,0,4.619,w,.054,.059,shell)
    p(hull,0,4.002,w,.104,.107,enamel)
    p(hull,0,2.271,w,.129,.067,copper)
    p(hull,0,1.937,w,.495,.019,lagoon,Tile.Stucco,w/2,1)
    p(hull,0,1.685,w,.078,.032,coral)
    p(detail,0,1.84,w-.116,.062,.041,green,glow)
    p(detail,0,2.359,w-.303,.053,.044,navy)
    // Return the brow to the face above and below the glazing.
    hull.quad(f.p(-w/2,3.946,.017),f.p(w/2,3.946,.017),
      f.p(w/2,3.946,.102),f.p(-w/2,3.946,.102),navy)
    hull.quad(f.p(-w/2,4.055,.105),f.p(w/2,4.055,.105),
      f.p(w/2,4.055,.018),f.p(-w/2,4.055,.018),shell)
    for(const s of sides) {
      const u=s*(w/2-.071)
      p(hull,u,3.189,.102,1.81,.038,lagoon)
      p(detail,u,3.027,.034,1.183,.064,amber,glow)
      p(detail,u,4.312,.102,.398,.056,s<0?green:coral,glow)
    }
    if (bays) {
      p(hull,0,3.181,w-.322,1.508,.024,navy)
      const span=(w-.456)/bays
      for(let i=0;i<bays;i++)windshield(hull,detail,f,(i-(bays-1)/2)*span,3.185,span-.122,1.388,nx>0)
      const h=nz<0?.275:.258
      letters(hull,f,name,0,4.287,h,.042,shell)
      if(nz<0) {
        for(const s of sides){
          const u=s*3.093
          p(detail,u,4.27,1.237,.405,.034,lagoon)
          letters(detail,f,code,u,4.272,.191,.058,white)
          const g=surface(x-u,z-.023,nx,nz)
          lifebuoy(hull,detail,g,0,2.331,.255)
        }
        p(detail,0,2.08,2.321,.326,.023,navy)
        p(detail,0,2.078,2.18,.243,.069,white,Tile.Pennants,2)
        p(detail,0,2.214,2.322,.042,.096,copper)
      }else if(nx>0) {
        for(const s of sides) {
          p(hull,s*2.05,4.296,.476,.177,.046,amber,glow)
          p(detail,s*1.987,2.139,.576,.176,.084,ink)
          p(detail,s*1.987,2.139,.494,.108,.095,green,glow)
        }
      }
    }else{
      letters(hull,f,code,0,4.286,.262,.039)
      p(hull,0,2.772,1.341,2.302,.079,copper)
      p(hull,0,2.772,1.25,2.207,.086,lagoon,Tile.Stucco)
      p(detail,0,2.011,.991,.31,.087,white,Tile.Louvre,2)
      portlight(hull,detail,surface(x-.091,z,nx,nz),0,3.234,.33)
      detail.tube(f.p(.199,2.646,.126),f.p(.46,2.646,.126),.031,enamel,7,.031,true)
      p(detail,-1.032,3.06,.475,.682,.036,white,Tile.Breaker)
      for(let i=0;i<3;i++)p(detail,.582,2.063+i*.723,.175,.11,.103,ink,Tile.Grate)
      for(const u of [-.48,.48])for(const y of [2.986,3.293,3.59])
        detail.tube(f.p(u,y,.081),f.p(u,y,.114),.035,enamel,5,.032,true)
      for(const s of sides) {
        const u=s*.781
        detail.tube(f.p(u,2.173,.079),f.p(u,3.603,.079),.027,copper,6)
        for(const b of [2.173,3.603])detail.tube(f.p(u,b,.079),f.p(u,b,.006),.028,copper,6)
      }
    }
  }
  // The exposed cabin wall follows the second stair, one height per tread.
  const f=surface(0,1.5,0,1)
  for(const p of ferryParts) {
    if(p.kind!=='step'||p.min.x<1||p.max.y>4.23)continue
    const x=p.min.x+.25
    f.panel(hull,x,p.max.y+.192,.493,.311,.027,lagoon)
    f.panel(detail,x,p.max.y+.192,.376,.055,.053,amber,glow)
  }
  const g=surface(2.41,1.5,0,1)
  g.panel(hull,0,4.355,2.741,.371,.024,navy)
  g.panel(detail,0,4.314,2.62,.258,.063,white,Tile.Pennants,2)
  g.panel(hull,0,4.569,2.796,.061,.082,copper)
  g.panel(hull,-.816,3.705,.992,.669,.019,white,Tile.Grate)
}

function swimPlatform(hull:Batch,detail:Batch) {
  const f=surface(-8,0,-1,0)
  f.panel(hull,-1.05,.35,5.021,2.423,.009,shell,Tile.Stucco,4,2)
  f.panel(hull,-1.05,1.379,5.09,.324,.023,navy)
  f.panel(hull,-1.05,-.676,5.08,.305,.023,coral)
  f.panel(hull,-.91,.249,1.038,2.318,.029,lagoon)
  f.panel(hull,-.91,.249,.743,2.281,.055,white,Tile.Ladder,1,1.46)
  for(const s of sides){
    const u=-.91+s*.42
    hull.tube(f.p(u,-.824,.065),f.p(u,1.533,.065),.046,copper,6,.046,true)
    detail.tube(f.p(u,-.713,.092),f.p(u,1.432,.092),.022,amber,6,.022,true,glow)
  }
  for(let j=0;j<7;j++){
    const y=-.577+.315*j
    detail.tube(f.p(-1.31,y,.089),f.p(-.51,y,.089),.022,shell,6)
  }
  lifebuoy(hull,detail,f,-2.51,.311,.37)
  f.panel(hull,.63,.427,1.156,1.165,.029,lagoon)
  f.panel(detail,.63,.427,1.039,1.041,.043,white,Tile.Rosette)
  letters(hull,f,code,.632,1.362,.204,.049)
  letters(detail,f,'RESGATE',-2.481,1.349,.161,.038,shell)
  // Recessed handhold beside the two low treads. End fittings do not
  // protrude past the grip envelope on the deck wall.
  const rail=surface(0,1.5,0,1)
  const at=(x:number,h:number,d:number)=>rail.p(x,rescue+(x+8)*(deck-rescue)/5.5+h,d)
  hull.tube(at(-7.94,.773,.098),at(-4.37,.773,.098),.042,enamel,7,.042,true)
  for(let i=0;i<5;i++){
    const x=-7.82+i*.83
    detail.tube(at(x,.773,.092),at(x,.773,.008),.044,ink,6)
  }
  for(const p of ferryParts) {
    if(p.kind!=='step'||p.min.x>=-2.5)continue
    const x=p.min.x+.25
    if(p.max.y<deck-.27) {
      const q=surface(x,1.5,0,1)
      q.panel(hull,0,p.max.y+.119,.464,.133,.019,copper)
      q.panel(detail,0,p.max.y+.119,.28,.062,.027,amber,glow)
    }
  }
}

/** Local x,z, absolute y. Translating the two immutable streams to the
 * shipping lane once, before rendering, keeps the city's road and lamp
 * masks off the vessel while retaining the local grain on the timber. */
export function drawFerry(hull:Batch,detail:Batch) {
  hullBelow(hull,detail)
  for(const p of ferryParts){
    if(p.kind==='step')stair(hull,detail,p)
    else planks(hull,detail,p)
  }
  deckFinish(hull,detail)
  freeboard(hull,detail)
  badge(hull,detail)
  mooring(hull,detail)
  bows(hull,detail)
  wheelhouse(hull,detail)
  swimPlatform(hull,detail)
}

const reach:Record<Quality,number>={low:35,medium:52,high:76,ultra:96}
export function createFerryView(material:MeshStandardMaterial,depth:MeshDepthMaterial) {
  const root=new Group()
  root.name=ferryPlan.name
  const hull=new Batch(),details=new Batch()
  drawFerry(hull,details)
  function mesh(batch:Batch,label:string) {
    const g=batch.finish()!.translate(0,0,ferryPlan.z)
    const o=new Mesh(g,material)
    o.name=label
    o.receiveShadow=true
    o.customDepthMaterial=depth
    o.matrixAutoUpdate=false
    root.add(o)
    return o
  }
  const body=mesh(hull,'Casco e convés B-12')
  const trim=mesh(details,'Equipamentos da barca')
  body.castShadow=true
  body.layers.enable(harborLayer)
  root.position.x=ferryPlan.east
  function present(x:number,eye:Vector3,quality:Quality) {
    root.position.x=x
    const dx=eye.x-x,dz=eye.z-ferryPlan.z
    const distance=reach[quality]+(trim.visible?5:0)
    trim.visible=dx*dx+dz*dz<distance*distance
  }
  return {root,present,dispose(){
    body.geometry.dispose()
    trim.geometry.dispose()
    root.clear()
  }}
}
