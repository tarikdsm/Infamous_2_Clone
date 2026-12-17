import type { Pt, Row, Sculpt } from './sculpt.ts'
import type { Rig } from './rig.ts'
import { sides } from './rig.ts'

const edge = 0x141c28, band = 0x353d4d, slate = 0x636c7a, leather = 0x522d27
const warm = 0xb76739, steel = 0xa2a2a1, ink = 0x161c25

// Project painted details onto the actual cross-section of the jacket.
const jacket: Row[] = [
  [5.5, 14, 9.9], [6.3, 15.4, 10.8], [8.2, 15.9, 11], [10, 15, 10.5], [11.4, 15.1, 10.4],
  [13, 16, 10.9], [15.6, 16, 11.35, -.32], [19.5, 16.67, 12.2, -.98], [25, 17.6, 13.48, -1.9],
  [29, 18.1, 13.22, -1.61], [33, 19.4, 12, -.7], [36, 20.6, 10.34, -.2],
  [39, 18.55, 9.26], [41.8, 11, 7.13], [43, 6.87, 6.2],
]

// A shared height field keeps the seams, closure, badge and harness on the folds.
const sat=(x:number)=>Math.max(0,Math.min(1,x))
const rows:Row[]=[jacket[0]]
for(let k=1;k<jacket.length;k++){
  const a=jacket[k-1],b=jacket[k]
  const count=Math.ceil((b[0]-a[0])/1.68)
  for(let i=1;i<=count;i++){
    const t=i/count
    rows.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,
      (a[3]??0)*(1-t)+(b[3]??0)*t])
  }
}

function fold(x:number,y:number,side:number) {
  const flank=sat((Math.abs(x)-7.2)/6),waist=sat((18-y)*.16),shoulder=sat((y-29)*.17)
  const amplitude=sat((y-9)*.4)*sat((42-y)*.33)
  const a=y*.98+x*.31+.52*Math.sin(x*.79)
  const b=y*1.18-Math.abs(x)*.67+Math.sin(x*.41)+side*1.21
  return amplitude*((.36*flank+.31*waist)*Math.sin(a)+(.34*flank+.22*shoulder)*Math.cos(b)
    -.29*flank*Math.cos(2*b))
}

function surface(x: number, y: number, side: number, lift = .16): Pt {
  let k = 1
  while (k < jacket.length-1 && jacket[k][0] < y) k++
  const a = jacket[k-1], b = jacket[k], t = (y-a[0])/(b[0]-a[0])
  const rx = a[1] + (b[1]-a[1])*t, rz = a[2] + (b[2]-a[2])*t
  const z = (a[3] ?? 0)*(1-t) + (b[3] ?? 0)*t
  const r=fold(x,y,side)
  return [x*(1+r/rx),y,z+side*(Math.sqrt(Math.max(0,1-(x/rx)**2))*(rz+r)+lift)]
}

function shell(m:Sculpt) {
  m.rings('jacket',44,rows.length,(i,a)=>{
    const [y,rx,rz,z=0]=rows[i]
    const r=fold(rx*Math.sin(a),y,Math.cos(a)>0?-1:1)
    return [(rx+r)*Math.sin(a),y,z-(rz+r)*Math.cos(a)]
  },false,(i,a)=>{
    const [y,rx]=rows[i],x=rx*Math.sin(a)
    const r=fold(x,y,Math.cos(a)>0?-1:1)
    const strap=sat(1-Math.abs(Math.abs(x)-13)/3.3)
    const underarm=sat((Math.abs(x)-14)/5)
    return (.59+.41*sat((y-8.84)*.52))*(1-.52*sat((y-32)*.112))*(1-.32*strap-.33*underarm+.21*r)
  })
  m.loft(band, [[4.8, 13.3, 9.1], [5.42, 15.3, 10.9], [6.24, 15.8, 11.11],
    [8.91, 16.11, 11.22], [9.6, 16.1, 11.24], [9.95, 15.4, 10.95]], 28,
    ([x,y,z],a)=>[x,y+.54*Math.sin(a*2+.4),z], [.34,.62,1,.96,1.3,.9])
  const seam=(y:number)=>Array.from({length:29},(_,i):Pt=>{
    const a=i*Math.PI/14
    return [16.13*Math.sin(a),y+.54*Math.sin(a*2+.4),-11.36*Math.cos(a)]
  })
  m.tube(edge,seam(9.1),.147,5)
  m.stitch(slate,seam(8.55),1.65,.079)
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
      const h=[10.28,12,14.5,16,19,22,24.5,27,29,30.8,33,35.7,37.6]
      const path=h.map(y=>at(y))
      m.mat('cloth').strap(edge,path,normal,2.52,.98)
      m.stitch(slate,h.map(y=>at(y,-.86,.59)),1.57,.086)
      const top=face>0 ? 33.36 : 29.14
      m.mat('hard').strap(face>0 ? slate : warm,[at(top-1.6),at(top+1.6)],normal,3.33,1.38)
      m.mat('cloth').strap(band,[at(top-1.06,0,.68),at(top+1.06,0,.68)],normal,2.37,.43)
      m.mat('hard').strap(steel,[at(top-.21,0,.89),at(top+.21,0,.89)],normal,2.86,.27)
      m.strap(warm,[at(12.64),at(13.43)],normal,2.94,1.33)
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
  const logo = (x: number, y: number): Pt => surface(x, 25+y, 1, .22)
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

function torso(m: Sculpt, rig: Rig) {
  m.on(rig.hip, rig.back, y => (y-6)/11).mat('skin').loft(0x874529, [
    [0, 15, 10], [8, 14, 9], [12, 12.73, 8.89], [15, 12.67, 9.1], [20, 13.68, 9.4], [24, 14, 9.69],
  ], 24, undefined, [.3,.68,1,.96,.57,.38])
  m.on(rig.back).mat('cloth')
  shell(m)
  closure(m)
  straps(m)
  m.on(rig.hip).mat('cloth').loft(0x414958, [
    [-6.6, 11, 5.4, .2], [-4.2, 16.15, 9.64, .3], [.3, 17.97, 11.5, .81],
    [5, 17.6, 11.53, .8], [10.29, 15.9, 10.61, .28], [11.2, 15.53, 10.59, .2], [11.36, 12.63, 8],
  ], 26, undefined, [.64,.79,.91,.83,.74,.57,.41])
  m.tube(slate,[[1.45,5.6,-10.99],[1.52,.24,-10.62],[1.37,-2.96,-9.92],[.13,-4.07,-9.54]],.18)
  m.tube(edge,[[0,5.6,-11.01],[0,.24,-10.81],[0,-2.96,-10.16],[0,-4.07,-9.42]],.19)
  m.loft(leather, [[5.16,17.74,11.93,.7],[5.9,18.14,12.08,.7],[10.4,16.59,11.2,.3],[10.91,15.91,10.66,.3]], 28)
  for (const s of sides) {
    m.strap(edge, [[8*s,4.74,11.4],[8*s,10.87,10]], [.47*s,0,.87],2.36,1.11)
    m.strap(edge, [[10*s,4.74,-9.74],[10*s,10.91,-8.64]], [.59*s,0,-.81],2.24,1.18)
    m.tube(edge,[[12*s,4.9,-8.54],[14.81*s,2.51,-6.79],[17.71*s,-1.12,-4.66]], [.57,.45,.18])
    m.mat('hard').oval(warm,[12.62*s,7.78,-7.64],[.55,.55,.51],8,5)
    m.mat('hard').tube(warm, [[3.8*s,6.29,-11.47],[3.8*s,10.11,-11.12],[0,10.11,-11.12]], .53)
    m.tube(warm, [[0,6.29,-11.47],[3.8*s,6.29,-11.47]], .53)
    m.strap(steel, [[1.36*s,8.19,-11.42],[4.38*s,8.19,-11.38]], [0,0,-1],.53,.54)
    m.mat('cloth')
  }
  equipment(m)
}

function equipment(m: Sculpt) {
  // Field battery, folding pliers and a detachable cable loop on the service belt.
  m.mat('hard').loft(slate, [[1.2,4.4,1.7,12.47,2],[2,5.7,2.83,12.4,2],
    [10.11,5.14,2.72,11.79,2],[10.83,4.89,2.17,11.67,2],[10.93,0,0,11.58,2]], 8)
  m.loft(edge, [[3.17,5.51,2.87,12.42,2],[4.16,5.66,2.93,12.45,2],
    [8.3,5.59,2.92,12.2,2],[8.71,5.41,2.8,12.15,2]], 8)
  m.tube(warm, [[-.81,2.17,14.81],[4.61,2.17,14.81]], .47)
  for (let i=0;i<3;i++) {
    const x = .38+i*1.43
    m.mat('lit').tube(0x2ae8fe, [[x,5.1,15.36],[x+.32,7.4,15.32]], .39)
  }
  m.mat('cloth').loft(0x504042, [[-1.2,2.51,2.21,10,-10.71],[.4,4.18,3.81,9.85,-10.68],
    [7.76,4.25,4.25,9.55,-10.31],[8.44,3.96,3.76,9.39,-10.12]],10)
  m.loft(leather, [[5.14,4.11,4.27,9.87,-10.66],[6.13,4.57,4.38,9.86,-10.6],
    [7.1,4.44,4.29,9.63,-10.47]],10)
  m.mat('hard').oval(steel,[-10.43,6.17,14.31],[.68,.68,.41],8,6)
  for (const s of sides) {
    m.tube(edge,[[-10.43,6.21,10.92],[-10.43+s*1.45,9.22,11.33],[-10.43+s*1.84,13.61,11.37]],[1.21,1.13,1.02],8)
    m.tube(warm,[[-10.43+s*1.45,9.17,11.33],[-10.43+s*1.84,12.81,11.37]],1.21,8)
  }
  const wire: Pt[] = [[12.39,8.38,9.45],[15.76,6.12,10.27],[16.61,3.01,10.52],
    [15.77,-2.82,11.41],[13.73,-5.41,11.92],[11.32,-5.61,12.31],[9.61,-3.45,12.68],
    [9.29,3.26,12.91],[10.48,6.31,12.29],[12.39,8.38,9.45]]
  m.mat('cloth').tube(edge,wire,.81)
  m.tube('scarf',wire.map(([x,y,z])=>[x-.4,y-.91,z+.73]),.49)
  m.mat('hard').tube(steel,[[10.74,6.74,10.61],[12.59,8.29,9.87],[14.36,7.31,9.92]],1.36)
}

function scarf(m: Sculpt, rig: Rig) {
  m.on(rig.back).mat('skin').loft(0x844022, [[38,7.5,7.4], [42,5.86,6.71,-1], [50,5.7,6.35,-1]], 18)
  m.mat('cloth').loft('scarf', [
    [36.3,8.21,7.2], [38.67,15,11.5], [40.27,16.8,13.8], [41.25,16.83,13.94], [42.2,15.98,13],
    [43.18,16.46,14.25], [44.2,16.47,14], [45.2,15.69,13.18], [46.8,14.97,12.7], [47.36,13.7,11.57],
    [46.62,9,8],
  ], 32, ([x,y,z],a,i)=>[x,y+Math.sin(a*2+i*.27)*1.34+Math.sin(a+.3)*1.53, z-.72],
  [.42,.69,1,.87,.5,.93,1,.55,1,.87,.44])
  m.oval('hem',[-11.86,43.2,10.73],[3.54,2.78,3.4])
  for (let i = 0; i < rig.scarf.length; i++) {
    const joint = rig.scarf[i], next = rig.scarf[i+1]
    m.on(joint,next, zBlend)
    function zBlend(_y: number,_x: number,z: number) { return next ? z/9 : 0 }
    const section = (j: number, a: number, tip: number): Pt => {
      const u = Math.cos(a), t = (i+j/3)/rig.scarf.length
      const w = 4.1+.58*Math.sin(t*6)+.8*t
      return [w*u,.31*Math.sin(a)+.83*Math.sin(4*u+t*6),
        3*j + (tip && !next && j===3 ? .91*Math.sin(13*u)+u*3 : 0)]
    }
    m.rings('scarf', 14, 4, (j,a)=>section(j,a,1), true)
    m.tube('hem',Array.from({length:4},(_,j)=>section(j,0,1)),.19)
    m.tube('hem',Array.from({length:4},(_,j)=>section(j,Math.PI,1)),.138,5)
    if (!next) {
      for(let j=0;j<=12;j++){
        const [x,y,z]=section(3,Math.PI*j/12,1)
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

export function outfit(m: Sculpt, rig: Rig) {
  torso(m,rig)
  scarf(m,rig)
}
