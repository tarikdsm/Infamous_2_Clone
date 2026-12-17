import type { Pt, Row, Sculpt } from './sculpt.ts'
import type { Rig } from './rig.ts'
import { sides } from './rig.ts'
import type { Drape } from './drape.ts'

const edge = 0x141c28, band = 0x353d4d, slate = 0x636c7a, leather = 0x522d27
const warm = 0xb76739, steel = 0xa2a2a1, ink = 0x161c25

// Project painted details onto the actual cross-section of the jacket.
const jacket: Row[] = [
  [4.9,13.86,9.68],[6.3,15.1,10.6],[8.2,15.47,10.94],[9.37,15.11,10.65],[9.9,15.46,10.78],
  [10.47,16.81,11.28],[11.57,16.98,11.72],[12.72,16.08,11.22],[14.6,15.52,11.08,-.24],
  [17.6,15.83,11.79,-.62],[20.2,16.39,12.35,-1.18],[24.6,17.6,13.46,-1.96],
  [27.6,18.21,13.5,-1.91],[30.4,19.16,13.04,-1.41],[33,20.85,12.07,-.68],[36,21.4,10.34,-.2],
  [39, 18.88, 9.26], [41.8, 12.74, 7.13], [43, 6.87, 6.2],
]

// A shared height field keeps the seams, closure, badge and harness on the folds.
const sat=(x:number)=>Math.max(0,Math.min(1,x))
const rows:Row[]=[jacket[0]]
for(let k=1;k<jacket.length;k++){
  const a=jacket[k-1],b=jacket[k]
  const count=Math.ceil((b[0]-a[0])/1.06)
  for(let i=1;i<=count;i++){
    const t=i/count
    rows.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,
      (a[3]??0)*(1-t)+(b[3]??0)*t])
  }
}

// Bias-cut creases start at the armpit, webbing and waistband. Each ridge
// has a softer lit side and a short recess in the lee of the fold.
const tuck=(x:number)=>Math.exp(-x*x)-.84*Math.exp(-2.16*(x-1.04)**2)
function fold(x:number,y:number,side:number) {
  const a=Math.abs(x),flank=sat((a-(side>0?9:5.2))/6),waist=sat((18-y)*.21)
  const amplitude=sat((y-9)*.56)*sat((42-y)*.32)
  const hem=y+.89*Math.sin(.76*x)+.31*Math.sin(1.71*x)+.11*x
  const diagonal=y-.61*a+.096*x+.4*Math.sin(x*.93)
  const bunch=waist*(.62*Math.sin(hem*1.09)+.32*Math.cos(hem*1.48+.83*x))
  const shoulder=.58*tuck((y+.36*a-36)*.54)+.67*tuck((y+.71*a-37)*.74)
  const ribs=.96*tuck((diagonal-11.82)*.48)+.81*tuck((diagonal-16.44)*.66)
    +.59*tuck((diagonal-20.4)*.82)
  const recess=side<0 ? -.53*Math.exp(-.21*(y-19.86)**2)*sat(1.36-a*.103) : 0
  return amplitude*(bunch+recess+flank*(shoulder+ribs-.33*Math.cos(1.34*hem+1.61*a)))
}

const hemWave=(x:number,y:number,side:number)=>
  sat((15-y)*.171)*(.66*Math.sin(.219*x+.41*side)-.54*side+.24*Math.sin(.417*x))

function surface(x: number, y: number, side: number, lift = .16): Pt {
  let k = 1
  while (k < jacket.length-1 && jacket[k][0] < y) k++
  const a = jacket[k-1], b = jacket[k], t = (y-a[0])/(b[0]-a[0])
  const rx = a[1] + (b[1]-a[1])*t, rz = a[2] + (b[2]-a[2])*t
  const z = (a[3] ?? 0)*(1-t) + (b[3] ?? 0)*t
  const r=fold(x,y,side)
  return [x*(1+r/rx),y+hemWave(x,y,side),z+side*(Math.sqrt(Math.max(0,1-(x/rx)**2))*(rz+r)+lift)]
}

function shell(m:Sculpt) {
  m.rings('jacket',60,rows.length,(i,a)=>{
    const [y,rx,rz,z=0]=rows[i]
    const r=fold(rx*Math.sin(a),y,Math.cos(a)>0?-1:1)
    return [(rx+r)*Math.sin(a),y+hemWave(rx*Math.sin(a),y,Math.cos(a)>0?-1:1),z-(rz+r)*Math.cos(a)]
  },false,(i,a)=>{
    const [y,rx]=rows[i],x=rx*Math.sin(a)
    const r=fold(x,y,Math.cos(a)>0?-1:1)
    const strap=sat(1-Math.abs(Math.abs(x)-13)/3.3)
    const underarm=sat((Math.abs(x)-14)/5)
    const underScarf=sat((y-31.52)*.129)*sat(1.21-Math.abs(x)*.042)
    return (.46+.54*sat((y-9.4)*.53))*(1-.73*underScarf)*
      Math.max(.23,1-.38*strap-.39*underarm+.32*r)
  })
  m.loft(band,[[5.81,8.61,6.28],[4.61,12.31,8.81],[4.88,14.84,10.77],[5.37,15.5,11.16],
    [6.04,15.57,11.28],[7.91,15.79,11.13],[8.64,15.92,11.29],
    [9.34,16.11,11.31],[9.68,15.44,10.92]],40,
    ([x,y,z],a)=>[x,y+hemWave(x,y,Math.cos(a)>0?-1:1),z],[.19,.22,.56,.93,1,.94,.88,.64,.45])
  const seam=(y:number)=>Array.from({length:41},(_,i):Pt=>{
    const a=i*Math.PI/20,x=(y>7?16:15.66)*Math.sin(a)
    return [x,y+hemWave(x,y,Math.cos(a)>0?-1:1),-11.36*Math.cos(a)]
  })
  m.tube(edge,seam(8.68),.126,5)
  m.tube(edge,seam(5.49),.129,5)
  m.stitch(slate,seam(8.09),1.29,.067)
  emblem(m)
}

function closure(m:Sculpt) {
  const center=(y:number,x:number,d:number)=>surface((y-6)*.098+x,y,-1,d+sat((11-y)*.41)*.48)
  const zip=rows.slice(1,-1).map(([y])=>center(y,0,.22))
  m.mat('cloth').strap(edge,zip,[0,0,-1],1.71,.53)
  m.tube(band,zip.map(([x,y,z])=>[x-.57,y,z-.26]),.18,5)
  m.mat('hard')
  for(let j=0;j<57;j++){
    const y=6.56+j*.563,d=.58+.138*sat((j-35)*.17)
    m.patch(steel,[center(y,-.31,d),center(y+.34,-.31,d),center(y+.42,.29,d),center(y+.08,.29,d)])
  }
  m.strap(slate,[center(29.31,0,.64),center(30.68,0,.64)],[0,0,-1],1.49,.58)
  m.tube(steel,[center(30.23,-.46,1.08),center(28.07,.21,1.27),center(28.24,.94,1.27),center(30.23,.42,1.08)],.19)
  m.mat('cloth').strap('fold',[center(28.19,.67,1.09),center(25.9,1.48,.82)],[0,0,-1],.76,.28)
}

function straps(m:Sculpt) {
  for(const s of sides){
    for(const face of sides) {
      const at=(y:number,w=0,depth=0):Pt=>{
        // The webbing stays under tension, spanning the valleys of the jacket.
        const width=(face>0 ? 13.33 : 12.77)+.102*(y-23)-1.49*sat((y-34)*.266)
        const p=surface(width*s,y,face,.51)
        const lift=.43-.58*fold(width*s,y,face)
        return [s*(width+.33+.84*w+.54*depth),y,p[2]+face*(lift-.54*w+.84*depth)]
      }
      const normal:Pt=[.54*s,0,.84*face]
      const h=[7.56,9.31,10.28,12,14.5,16,19,22,24.5,27,29,30.8,33,35.7,37.6]
      const path=h.map(y=>at(y))
      m.mat('cloth').strap(edge,path,normal,2.52,.98)
      m.stitch(slate,h.map(y=>at(y,-.86,.59)),1.57,.086)
      const top=face>0 ? 33.36 : 29.14
      m.mat('hard').strap(face>0 ? slate : warm,[at(top-1.6),at(top+1.6)],normal,3.33,1.38)
      m.mat('cloth').strap(band,[at(top-1.06,0,.68),at(top+1.06,0,.68)],normal,2.37,.43)
      m.mat('hard').strap(steel,[at(top-.21,0,.89),at(top+.21,0,.89)],normal,2.86,.27)
      m.strap(warm,[at(12.64),at(13.43)],normal,2.94,1.33)
      m.strap(band,[at(7.31),at(9.02)],normal,2.87,1.19)
      m.oval(steel,at(15.34,0,.53),[.351,.351,.351],6,4)
      m.mat('cloth').tube('fold',[surface(6*s,36,face),surface(8*s,35.8,face),surface(10*s,34.9,face),
        surface(13.54*s,32,face)],[.02,.16,.17,.11],5)
    }
    m.strap(edge,[[13.37*s,37.12,-8.93],[12.73*s,39.7,-6.38],[12.23*s,41.76,.11],
      [13.06*s,39.69,6.13],[13.77*s,37.19,8.59]],[.39*s,1,0],2.45,.92)
    const seam=Array.from({length:6},(_,i)=>surface(s*(2.64+i*1.58),13.54+i*.54,-1,.21))
    m.tube('fold',seam,.162,5)
    m.stitch('trim',seam.map(([x,y,z])=>[x,y+.39,z-.12]),.83,.068)
    const pocket=[surface(5.1*s,20.56,-1,.34),surface(7.24*s,21.13,-1,.39),surface(10.42*s,21.87,-1,.41)]
    m.strap('fold',pocket,[s*.24,0,-1],1.06,.48)
    m.strap(edge,pocket.map(([x,y,z])=>[x,y+.19,z-.26]),[s*.24,0,-1],.43,.24)
    const [a,b,c]=pocket[2]
    m.mat('hard').tube(steel,[[a,b,c-.56],[a-.52*s,b-1.31,c-.92]],.204,6,true)
    m.mat('cloth')
  }
  const badge=(x:number,h:number):Pt=>surface(x,31.57-(x+4)*.18,-1,h)
  m.mat('hard').strap(band,[badge(-10,.51),badge(-7,.61),badge(-4,.51)],[-.27,.23,-.91],3.26,1.04)
  m.strap(edge,[badge(-9.71,1.04),badge(-7,1.14),badge(-4.34,1.04)],[-.27,.23,-.91],2.41,.4)
  m.mat('lit').tube(0x48edff,[badge(-8.96,1.34),badge(-7,1.45),badge(-5.16,1.34)],.217)
}
function emblem(m: Sculpt) {
  const logo = (x: number, y: number): Pt => surface(x, 25+y, 1, .26)
  const polar = (r: number, a: number) => logo(r*Math.cos(a), r*Math.sin(a))
  for (const s of sides) {
    const phase = s===1 ? -.65 : Math.PI-.65
    for (let i = 0; i < 24; i++) {
      const a = phase+.16+i*.118, b = a+.118
      m.patch(ink, [polar(9,a), polar(9,b), polar(7.04,b), polar(7.04,a)])
    }
    m.tube(ink, [logo(6.32*s,0), logo(10.58*s,0)], .29)
  }
  // Subdivide the lightning bolt so the print follows the convex panel.
  for (const s of sides) {
    for (let i=0;i<9;i++) {
      const a = i/9, b = (i+1)/9
      const point = (x: number,t: number) => logo(s*(x*(1-t)+7.3*t),s*(1.1+t*10.6))
      m.patch(ink,[point(-2.8,a),point(-.23,a),point(-.23,b),point(-2.8,b)])
    }
  }
  for (let i=0;i<6;i++) {
    const x = -4.9+i*7.7/6
    m.patch(ink,[logo(x,-1.1),logo(x+1.29,-1.1),logo(x+3.39,1.1),logo(x+2.1,1.1)])
  }
}

function torso(m: Sculpt, rig: Rig, cloth:Drape) {
  // Keep the lower two rings inside the belt even at a deep hip bend.
  m.on(rig.hip, rig.back, y => (y-11.25)/11.36).mat('skin').loft(0x905038, [
    [8.06,14.71,9.94],[10.42,14.18,9.76],[12.69,13.36,9.29],
    [14.16,13.08,9.13],[15.92,12.76,9.27],[17.16,12.97,9.28],
    [19.41,13.68,9.28],[22.31,13.28,8.61],[31,11.41,7.3],
  ],20,([x,y,z],a)=>{
    const bias=.32*Math.cos(5*a)*sat((y-8)*.23)
    return [x+bias*Math.sin(a),y,z-bias*Math.cos(a)]
  },[.58,.72,.94,1,.87,.79,.64,.52,.1])
  // Lower panels gather at the hem. Above the armhole the same weights
  // carry the shoulder panel, the strap and its stitching together.
  const [left,right]=rig.limbs
  m.on(rig.back,(y,x)=>y<24?cloth.hem:x>0?right.clavicle:left.clavicle,(y,x,z)=>{
    if(y>=24) {
      const shoulder=sat((Math.abs(x)-6.2)/10.2)
      const height=sat((y-25.41+.086*z)/12.3)
      return (.71+.052*sat((z+7)/11))*height*shoulder
    }
    const t=sat((23.8-y)/18.9)
    return t*(.6+.4*t*(3-2*t))
  }).mat('cloth')
  shell(m)
  closure(m)
  straps(m)
  m.on(rig.hip).mat('cloth','denim').loft(0x424959, [
    [-6.6, 11, 5.4, .2], [-4.2, 16.15, 9.64, .3], [.3, 17.97, 11.5, .81],
    [5, 17.6, 11.53, .8], [10.29, 15.9, 10.61, .28], [11.2, 15.53, 10.59, .2], [11.36, 12.63, 8],
  ], 32, undefined, [.64,.91,.91,.75,.66,.51,.41])
  m.tube(slate,[[1.45,5.6,-10.99],[1.52,.24,-10.62],[1.37,-2.96,-9.92],[.13,-4.07,-9.54]],.18)
  m.tube(edge,[[0,5.6,-11.01],[0,.24,-10.81],[0,-2.96,-10.16],[0,-4.07,-9.42]],.19)
  m.mat('cloth','leather').loft(leather,[
    [5.16,17.74,11.93,.7],[5.59,18.07,12.07,.7],[6.31,18.06,12.04,.69],
    [9.64,16.97,11.41,.39],[10.4,16.74,11.27,.31],[10.91,15.91,10.66,.3],
  ],32,undefined,[.51,1.11,.91,.93,1.14,.56])
  for(const top of [true,false]) {
    const y=top?9.77:6.36
    const line=Array.from({length:33},(_,i):Pt=>{
      const a=i*Math.PI/16
      return [(top?17.06:18.22)*Math.sin(a),y,(top ? .42 : .71)-(top?11.53:12.13)*Math.cos(a)]
    })
    m.stitch(0x947052,line,1.34,.058)
  }
  for (const s of sides) {
    m.strap(edge, [[8*s,4.74,11.4],[8*s,10.87,10]], [.47*s,0,.87],2.36,1.11)
    m.strap(edge, [[10*s,4.74,-9.74],[10*s,10.91,-8.64]], [.59*s,0,-.81],2.24,1.18)
    m.tube(edge,[[12*s,4.9,-8.54],[14.81*s,2.51,-6.79],[17.71*s,-1.12,-4.66]], [.57,.45,.18])
    m.mat('hard').oval(warm,[12.62*s,7.78,-7.64],[.55,.55,.51],8,5)
    m.mat('hard').tube(warm,[[0,6.29,-11.61],[3.27*s,6.29,-11.51],
      [3.72*s,6.47,-11.49],[3.89*s,6.94,-11.46],[3.89*s,9.37,-11.37],
      [3.71*s,9.91,-11.32],[3.19*s,10.11,-11.31],[0,10.11,-11.37]],.44,7)
    m.strap(steel, [[1.36*s,8.19,-11.56],[4.38*s,8.19,-11.51]], [0,0,-1],.53,.54)
    m.mat('cloth')
  }
  equipment(m,rig,cloth)
}

function equipment(m: Sculpt,rig:Rig,cloth:Drape) {
  // Field battery, folding pliers and a detachable cable loop on the service belt.
  m.mat('hard').loft(slate, [[1.2,4.4,1.7,12.47,2],[2,5.7,2.83,12.4,2],
    [10.11,5.14,2.72,11.79,2],[10.83,4.89,2.17,11.67,2],[10.93,0,0,11.58,2]],12,
    undefined,[.51,.93,.95,1.11,.74])
  m.loft(edge, [[3.17,5.51,2.87,12.42,2],[4.16,5.66,2.93,12.45,2],
    [8.3,5.59,2.92,12.2,2],[8.71,5.41,2.8,12.15,2]],12,undefined,[.49,.89,.91,.53])
  m.strap(0x0e1924,[[-1.72,6.21,14.57],[2,6.21,15.4],[5.72,6.21,14.57]],
    [0,0,1],4.04,.43)
  m.tube(warm, [[-.81,2.17,14.81],[4.61,2.17,14.81]], .47)
  for (let i=0;i<3;i++) {
    const x = .38+i*1.43
    const z=15.68-.061*(x-1.84)**2
    m.mat('lit').tube(0x2ae8fe,[[x,5.1,z],[x+.32,7.4,z]],.361,6,true)
  }
  m.mat('cloth').loft(0x504042, [[-1.2,2.51,2.21,10,-10.71],[.4,4.18,3.81,9.85,-10.68],
    [7.76,4.25,4.25,9.55,-10.31],[8.44,3.96,3.76,9.39,-10.12]],10)
  m.loft(leather, [[5.14,4.11,4.27,9.87,-10.66],[6.13,4.57,4.38,9.86,-10.6],
    [7.1,4.44,4.29,9.63,-10.47]],10)
  m.mat('hard').oval(steel,[-10.43,6.17,14.31],[.68,.68,.41],8,6)
  for (const s of sides) {
    m.tube(edge,[[-10.43,6.21,10.92],[-10.43+s*1.45,9.22,11.33],[-10.43+s*1.84,13.19,11.37],
      [-10.43+s*1.81,13.67,11.36]],[1.21,1.13,1.07,.82],8,true)
    m.tube(warm,[[-10.43+s*1.45,9.17,11.33],[-10.43+s*1.84,12.81,11.37]],1.21,8)
  }
  const wire=Array.from({length:22},(_,i):Pt=>{
    const a=2*Math.PI*i/21,u=Math.sin(a),v=Math.cos(a)
    return [12.76+3.89*u,1.21+6.71*v,11.59-1.24*u-1.48*v]
  })
  m.on(rig.hip,cloth.lead,y=>sat((7.88-y)/5.1)).mat('cloth').tube(edge,wire,.74)
  m.tube('scarf',wire.map(([x,y,z])=>[x-.4,y-.91,z+.73]),.441)
  m.on(rig.hip).mat('hard').tube(steel,[[10.74,6.74,10.61],[12.59,8.29,9.87],[14.36,7.31,9.92]],1.36)
}

function scarf(m:Sculpt,rig:Rig,cloth:Drape) {
  // The upper neck follows the jaw, keeping the sternomastoid line
  // continuous under the ear as the front of the collar folds down.
  m.on(rig.back,rig.head,y=>sat((y-41.15)/8.35)).mat('skin').loft(0x904933, [
    [37.2,8.52,7.4],[40.5,7.13,7.16,-.24],[42.77,6.48,6.82,-.19],
    [44.8,5.82,6.52,-.27],[46.71,5.53,6.43,-.66],[49,5.88,6.37,-.83],
    [51.3,6.2,6.41,-.77]],
    20,undefined,[.24,.41,.52,.63,.72,.65,.43])
  // A bias-cut wrap rises across one collarbone and rolls over itself on
  // the other. Its valleys share both their depth and occlusion function.
  const wrap=[
    [36.71,8.64,7.86,.29],[37.61,13.83,10.32,.49],[38.47,15.36,12.19,.77],
    [39.42,16.46,13.51,.92],[40.19,16.87,13.97,1],[40.93,16.54,13.94,.92],
    [41.48,15.81,13.48,.64],[42.06,15.41,13.07,.62],[42.82,16.28,13.94,.99],
    [43.56,16.83,14.38,1.04],[44.46,16.56,13.91,.89],[44.93,15.68,13.36,.65],
    [45.36,14.89,12.97,.82],[45.81,14.62,12.98,.94],[46.46,14.09,12.54,1],
    [47.14,13.12,11.29,.91],[46.74,10.83,9.17,.57],[45.66,8.13,7.61,.21],
  ]
  let value=1
  const foldAt=(i:number,a:number,d=0):Pt=>{
    const [y,xr,zr,shade]=wrap[i],t=i/17
    const shift=Math.sin(2*a+3*t)+Math.sin(a+.26)
    const pleat=.51*Math.cos(4*a+2.44*t)+.28*Math.sin(6*a-7*t)+.27*Math.cos(9*a+6*t)
    const bias=1.38*Math.sin(a-.93+1.18*t)+1.22*shift+.24*Math.cos(3*a+6*t)
    const r=d+pleat+.24*Math.sin(i*1.83+3*a)
    value=shade*(.89+pleat*.17-.11*Math.cos(4*a+i*.32)-.23*sat((3.2-y+43)*-2))
    return [(xr+r)*Math.sin(a),y+bias,-.72-(zr+r)*Math.cos(a)]
  }
  // The upper lip compresses below the chin, fading out towards the
  // knot and the rolled hood. Leave enough fullness in the lower pleat.
  m.on(rig.back,cloth.collar,(y,_x,z)=>sat((y-34)/12.2)*sat((9-z)/15))
    .mat('cloth').rings('scarf',44,wrap.length,(i,a)=>foldAt(i,a),false,()=>value)
  const edgeLine=Array.from({length:45},(_,j)=>foldAt(10,j*Math.PI/22,.095))
  m.tube('hem',edgeLine,.112,5)
  m.stitch('scarf',edgeLine.map(([x,y,z])=>[x*1.005,y+.057,z*1.005]),.78,.058)
  m.on(rig.back).loft('hem',[[38.46,1.86,1.66,10.47,-10.89],[39.19,3.01,2.53,11.01,-11.31],
    [40.44,3.29,2.84,11.24,-11.54],[42.71,3.73,3.16,11.18,-11.88],
    [44.24,3.61,3.06,11.22,-11.95],[45.87,3.12,2.63,10.88,-11.93],
    [46.01,.1,.1,10.71,-11.77]],14,([x,y,z],a,i)=>[x,y+.71*Math.sin(a+i*.37),z],
    [.36,.62,.71,.97,1.04,.77,.43])
  m.strap('scarf',[[-12.96,44.13,11.26],[-13.49,44.19,13.48],[-12.86,43.43,14.37],
    [-11.83,41.31,14.36],[-10.31,39.59,13.31],[-9.84,39.01,11.41],[-9.67,40.48,10.96]],
    [-.28,-.067,1],3.08,.54)
  for (let i = 0; i < rig.scarf.length; i++) {
    const joint = rig.scarf[i], next = rig.scarf[i+1]
    m.on(joint,next, zBlend)
    function zBlend(_y: number,_x: number,z: number) { return next ? z/9 : 0 }
    const section = (j: number, a: number, tip: number): Pt => {
      const u = Math.cos(a), t = (i+j/4)/rig.scarf.length
      const w = 3.87+.78*Math.sin(t*5.31)+1.39*t
      return [w*u,.22*Math.sin(a)+.76*Math.sin(4*u+t*6)+.29*Math.cos(6*u-t*5.23),
        2.25*j + (tip && !next && j===4 ? .91*Math.sin(13*u)+u*3 : 0)]
    }
    m.rings('scarf',18,5,(j,a)=>section(j,a,1),true,
      (j,a)=>.86+.114*Math.sin(4*Math.cos(a)+(4*i+j)/4)+.072*Math.sin(a))
    m.tube('hem',Array.from({length:5},(_,j)=>section(j,0,1)),.19)
    m.tube('hem',Array.from({length:5},(_,j)=>section(j,Math.PI,1)),.138,5)
    if (!next) {
      for(let j=0;j<=12;j++){
        const [x,y,z]=section(4,Math.PI*j/12,1)
        const curl=.33*Math.sin(j*1.47)
        m.tube(j%2 ? 'scarf' : 'hem',[[x,y,z-.92],[x+.17,y+curl,z+.39],[x+.6*curl,y+2*curl,z+1.54+curl*2]],
          [.163,.127,.036],4)
      }
      for (const z of [2.47,4.37]) m.tube('trim',Array.from({length:11},(_,j)=>{
        const [x,y] = section(1,Math.PI*j/10,0)
        return [x,y+.03,z+x*.47]
      }), .23)
    }
  }
}

export function outfit(m: Sculpt, rig: Rig, cloth:Drape) {
  torso(m,rig,cloth)
  scarf(m,rig,cloth)
}
