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

function surface(x: number, y: number, side: number, lift = .16): Pt {
  let k = 1
  while (k < jacket.length-1 && jacket[k][0] < y) k++
  const a = jacket[k-1], b = jacket[k], t = (y-a[0])/(b[0]-a[0])
  const rx = a[1] + (b[1]-a[1])*t, rz = a[2] + (b[2]-a[2])*t
  const z = (a[3] ?? 0)*(1-t) + (b[3] ?? 0)*t
  return [x, y, z+side*(Math.sqrt(Math.max(0,1-(x/rx)**2))*rz+lift)]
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
  m.on(rig.back).mat('cloth').loft('jacket', jacket, 40, ([x,y,z],a,i)=>{
    const k = Math.min(1, Math.max(0,(Math.abs(x)-9)/5)) * Math.min(1,Math.max(0,(i-3)/2))
    const fold = k * (.5*Math.cos(6*a+i*1.26)+.46*Math.sin(9*a-i*.83))
    return [x+fold*Math.sin(a),y+.86*k*Math.sin(4*a+i*.87),z-fold*Math.cos(a)]
  }, [.33,.72,.87,.44,.74,1.08,.82,1,1,.96,.92,.73,.46,.31,.26])
  m.loft(band, [[4.8, 13.3, 9.1], [5.42, 15.3, 10.9], [6.24, 15.8, 11.11],
    [8.91, 16.11, 11.22], [9.6, 16.1, 11.24], [9.95, 15.4, 10.95]], 28,
    ([x,y,z],a)=>[x,y+.54*Math.sin(a*2+.4),z], [.34,.62,1,.96,1.3,.9])
  emblem(m)
  const zip = jacket.slice(1,-1).map(([y]) => surface((y-6)*.098, y, -1))
  m.tube(edge,zip, .89, 8)
  m.mat('hard').tube(steel, zip.map(([x,y,z])=>[x,y,z-.94]), .22)
  m.tube(steel, [[2.39,31,-14.55], [2.68,28,-15.32]], .57)
  for (const s of sides) {
    const path: Pt[] = [surface(13.33*s,12,-1), surface(11.7*s,16,-1),
      surface(12.8*s,20,-1), surface(13.24*s,25,-1), surface(13.56*s,29,-1),
      surface(14.42*s,33,-1), surface(14.54*s,36,-1), [14.45*s,39.6,-5.57],
      [14.41*s,40.21,1], [14.5*s,39,6.02], surface(14.35*s,36,1),
      surface(13.8*s,31,1),surface(13.8*s,27,1),surface(13*s,22,1),surface(12.7*s,17,1),surface(11.3*s,10,1)]
    m.mat('cloth').tube(edge, path, 1.29, 8)
    m.tube(slate, path.map(([x,y,z])=>[x+1.1*s,y,z]), .42)
    m.mat('hard').tube(warm, path.slice(3,6), [1.79,1.73,1.7], 6)
    m.tube(edge, [path[3],path[4]], 1.81, 6)
    m.tube(warm, [path[14],path[15]], 1.54)
    m.tube(slate, [path[10],path[11]], [1.71,1.58])
    for (const k of [11,13]) {
      const [x,y,z] = path[k]
      m.oval(steel,[x+s*.83,y,z+1.04],[.44,.44,.44],8,5)
    }
    m.mat('cloth').tube('fold', [surface(2*s,12,-1),surface(5*s,13,-1),
      surface(8*s,14.25,-1),surface(10.96*s,15.52,-1)], .29)
    m.tube('fold', [surface(6*s,36,1),surface(8*s,35.8,1),surface(10*s,34.9,1),surface(14*s,32,1)], [.02,.19,.19,.19])
    const l = s === -1
    m.mat('hard').tube(l?slate:edge, [surface(10*s,21,-1),surface(6.2*s,21.65,-1)], .42)
    if (l) {
      m.tube(edge, [surface(-9,33,-1,.6),surface(-6.2,32,-1,.6),surface(-3,31.5,-1,.6)], 1.9, 6)
      m.mat('lit').tube(0x48edff, [surface(-8,32.57,-1,2.58),surface(-6.2,32,-1,2.58),surface(-4.6,31.88,-1,2.58)], .26)
    }
  }
  m.on(rig.hip).mat('cloth').loft(0x414958, [
    [-6.6, 11, 5.4, .2], [-4.2, 16.15, 9.64, .3], [.3, 17.97, 11.5, .81],
    [5, 17.6, 11.53, .8], [10.29, 15.9, 10.61, .28], [11.2, 15.53, 10.59, .2], [11.36, 12.63, 8],
  ], 26, undefined, [.64,.79,.91,.83,.74,.57,.41])
  m.tube(slate,[[1.45,5.6,-10.99],[1.52,.24,-10.62],[1.37,-2.96,-9.92],[.13,-4.07,-9.54]],.18)
  m.tube(edge,[[0,5.6,-11.01],[0,.24,-10.81],[0,-2.96,-10.16],[0,-4.07,-9.42]],.19)
  m.loft(leather, [[5.16,17.74,11.93,.7],[5.9,18.14,12.08,.7],[10.4,16.59,11.2,.3],[10.91,15.91,10.66,.3]], 28)
  for (const s of sides) {
    m.tube(edge, [[8*s,4,11.4],[8*s,11,10]], 1.4)
    m.tube(edge, [[10*s,4,-9],[10*s,11,-8.7]], 1.27)
    m.tube(edge,[[12*s,4.9,-8.54],[14.81*s,2.51,-6.79],[17.71*s,-1.12,-4.66]], [.57,.45,.18])
    m.mat('hard').oval(warm,[12.62*s,7.78,-7.64],[.55,.55,.51],8,5)
    m.mat('hard').tube(warm, [[3.8*s,6.29,-11.47],[3.8*s,10.11,-11.12],[0,10.11,-11.12]], .53)
    m.tube(warm, [[0,6.29,-11.47],[3.8*s,6.29,-11.47]], .53)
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
    if (!next) {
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
