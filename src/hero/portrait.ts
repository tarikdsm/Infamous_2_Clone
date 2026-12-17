import type { Pt, Sculpt } from './sculpt.ts'
import type { Rig } from './rig.ts'
import { sides } from './rig.ts'

const hair = 0x1a111c, skin = 0x9b4f32, charcoal = 0x222733, copper = 0xcd7442

function face(m: Sculpt, { head, blink, sight, limbs }: Rig) {
  // The nose bridge shares the forehead surface, tapering into the eye sockets.
  const ridge=[0,0,0,0,1.58,1.76,1.43,.91,.37,.08,0,0,0]
  m.on(head).mat('skin').loft(skin, [
    [2.2, 1.6, 2, -5], [3.3, 4, 6, -4], [6.3, 6.1, 8, -2], [9, 7.8, 9.7, -.7],
    [12.8, 8.8, 10.4, -.9], [13.83,8.87,10.52,-.65], [14.8, 8.9, 10.5, -.45],
    [15.9,9.02,10.47,-.57], [17.1, 9.1, 10.6, -.7],[18.7,9.12,10.57,-.67],
    [20.8, 9, 10.4, -.6], [24, 7.5, 9.4], [27, 0, 0],
  ], 44, ([x,y,z],a,i)=>[x,y,z-ridge[i]*Math.exp(-.74*x*x)*Math.max(0,Math.cos(a))],
  [.53,.75,.88,.97,1.03,.97,.78,.75,.96,1,.89,.58,.33])
  m.mat('cloth').loft(hair, [
    [12, 8.8, 8.7, 1.4], [17, 9.7, 9.93, .51], [19.46, 9.53, 11.24, -.3], [20, 9.7, 11.63, -.3],
    [23, 9.4, 11.89, -.2], [25.6, 7.41, 10.4], [27.1, 5.7, 7], [28.1, 0, 0],
  ], 24)
  for (const {s, braid, brow} of limbs) {
    m.on(head).mat('skin').oval(skin, [8.7*s, 11.6, -1], [1.7, 3.1, 1.8])
    m.mat('hard').oval(copper, [9.45*s, 9.45, -2], [.87, .87, .87])
    m.mat('lit').oval(0x87fdff, [9.47*s, 9.48, -2.7], [.46, .46, .25], 8, 5)

    // Curved sclera and iris sit under the lash line instead of protruding through it.
    const eye=(x:number,y:number,offset=0):Pt=>[x*s,y,-.76-10.55*Math.sqrt(Math.max(.01,1-(x/8.91)**2))
      -.16*Math.max(0,1-Math.abs(x-3.66)/2.4)-.14*Math.abs(y)+offset]
    const edge=(i:number,top:boolean,dy=0,depth=0):Pt=>{
      const t=i/12, r=Math.pow(Math.sin(t*Math.PI),.79)
      return eye(1.52+4.42*t,-.261+.394*t+(top ? .639 : -.617)*r+dy,depth)
    }
    m.on(blink).mat('skin')
    for(let i=0;i<12;i++) m.patch(0xd8c5ad,[edge(i,false),edge(i,true),edge(i+1,true),edge(i+1,false)])
    m.on(sight)
    const disk=(color:number,rx:number,ry:number,d:number,n:number)=>{
      m.rings(color,n,3,(i,a)=>{
        const x=3.53+rx*Math.cos(a)*i*.5,y=-.044+ry*Math.sin(a)*i*.5
        return eye(x,y-d*.015,d-.029*(2-i))
      },s===1,(_i,a)=>.9-.31*Math.sin(a))
    }
    disk(0x2e1819,.822,.658,-.113,20)
    disk(0xa64f25,.711,.571,-.166,20)
    disk(0x1e1115,.483,.474,-.235,16)
    m.mat('lit').oval(0xffecd2,eye(3.53+.256*s,.167,-.336),[.132,.136,.056],7,4)
    m.oval(0x78bbe4,eye(3.53-.21*s,-.358,-.284),[.068,.057,.038],6,3)
    m.on(blink).mat('cloth')
    const upper=Array.from({length:13},(_,i)=>edge(i,true,.017,-.133))
    const lower=Array.from({length:13},(_,i)=>edge(i,false,-.023,-.083))
    m.tube(0x1a111a,[...upper,eye(6.26,.282,-.161),eye(6.78,.734,-.11)],
      [.055,.071,.096,.118,.136,.147,.159,.164,.185,.207,.223,.209,.199,.123,.013])
    m.tube(0x43201e,lower,lower.map((_,i)=>.027+.11*i/12))
    for(let i=0;i<3;i++) m.tube(hair,[upper[10+i],eye(5.64+i*.361,.86-i*.06,-.184)],[.086,.003],5)
    m.on(head).mat('skin')
    const point=(x:number,y:number,d=0):Pt=>{
      const p=eye(x,y-14.9,d)
      p[1]=y
      return p
    }
    m.tube(0x653425,[point(1.85,15.56),point(3,15.99),point(4.78,16.24),point(5.83,16.09),point(6.34,15.86)],
      [.02,.064,.087,.063,.018],5)
    m.tube(0xb46240,[point(2.36,13.97,-.015),point(3.82,13.82,-.01),point(5.31,14.04),point(6.27,14.77)],
      [.012,.062,.057,.01],5)
    for(let i=0;i<5;i++) {
      const x=4.16+.45*i,y=13.19+.21*(i%3)+.14*s
      m.oval(0x723923,point(x,y,-.036),[.054+i*.005,.058,.043],5,3)
    }
    m.on(brow).mat('cloth')
    const arch = (x: number, y: number): Pt => [x*s, y+(s===1 ? .09 : 0), -1.13-10.67*Math.sqrt(1-(x/9.11)**2)]
    const shape=[arch(1.13,16.94),arch(1.69,16.96),arch(2.86,17.15),arch(4.15,17.44),
      arch(4.96,17.55),arch(5.82,17.41),arch(6.49,17.09),arch(7.15,16.48)]
    m.tube(hair,shape,[.051,.303,.371,.357,.308,.264,.193,.013],8)
    m.tube(0x3c2224,shape.slice(1,-1).map(([x,y,z])=>[x,y+.116,z-.243]),[.022,.071,.046,.034,.022,.01],5)
    m.on(head)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.43
      const path:Pt[]=[[s*(.99+a),19.67-i*.39,-11.61+i*.74],[s*(1.36+a),20.38-i*.38,-12.14+i*.79],
        [s*(2.13+a),21.31-i*.48,-12.48+i*.87], [s*(2.99+a*.95), 22.83-i*.63, -12.17+i*1.12],
        [s*(3.61+a*.88), 24.36-i*.73, -10+i*1.1], [s*(4+a*.58), 25.77-i*.46, -6.8+i*1.5]]
      m.tube(0x281b20,path,[.19,.68,.86,1.09,1.16,.91],8)
      m.tube(0x493038,path.slice(0,4).map(([x,y,z],j)=>[x-.276*s,y,z-.24*j-.15]),[.021,.093,.072,.019],4)
    }
    m.tube(hair, [[s*6.7, 22.2, -9.6], [s*7.9, 18.7, -8.72], [s*8.25, 15.2, -8.39],
      [s*8.2, 13, -8]], [1.47, 1.31, .93, .88], 10)
    m.tube(0x221824, [[s*5.34,22.84,-6.78],[s*7.08,21.05,-8.34],[s*8.4,18.59,-7.88],
      [s*8.21,15.85,-7.51],[s*8.11,13.43,-8.08]],[2.07,1.71,1.59,1.21,.85],8)
    m.tube(0x332129,[[s*5.62,20.7,-10.11],[s*6.81,19.97,-9.92],[s*7.72,18.27,-9.77],
      [s*7.47,16.58,-9.16],[s*7.04,15.9,-9.03]],[.67,.68,.44,.31,.037])
    m.on(braid)
    const n = s === 1 ? 8 : 6
    for (let i = 0; i < n; i++) {
      const x = (i%2 ? .24 : -.2) + .07*i*s, z = -.24*i
      m.mat('cloth').oval(i%2 ? hair : 0x291c22, [x, -1.28*i, z], [.87, 1.16, .9], 8, 5)
      if (i === 2 || i === n - 1) {
        m.mat('hard').tube(copper, [[x, .24-1.28*i, z], [x, -.64-1.28*i, z]], 1.04, 10)
      }
    }
  }
  m.on(head).mat('cloth').tube(0x36212a, [[1.61,23.18,-9.62],[1, 22, -12.4], [-.5, 20.7, -12.52], [-2.3, 20, -12.2],
    [-3.3, 19.23, -11.9], [-3.1, 18.39, -11.8]], [.98,1.31, 1.03, .58, .36, .02], 10)
}

function mask(m: Sculpt) {
  m.mat('cloth').loft(charcoal, [
    [1.9, .1, .1, -5], [2.1, 3.1, 4.7, -4.6], [4.6, 6.6, 8.3, -3.1],
    [8.5, 8.38, 10.1, -2.3], [12, 9.36, 11.8, -1.74],
  ], 28, ([x, y, z], a, i) => [x, y + (i === 4 ? 1.22*Math.cos(a*4)*Math.cos(a)**2 : 0), z],
  [.39, .47, 1, .83, .56])
  for (const s of sides) {
    m.tube(0x101828, [[0, 13.23, -13.54], [2.2*s, 12.65, -13.22], [4.05*s, 11.8, -12.4],
      [6.3*s, 11.46, -10.6], [8.5*s, 11.9, -6.65], [9.4*s, 12.3, -2.4]], .29)
    m.tube(0x454453, [[0,5,-11.96],[2.6*s,5.82,-11.48],[4.9*s,6.7,-10.7],[7.15*s,8.6,-7.83]], .136)
    m.tube(0x354051, [[0,13.15,-13.62],[.18*s,10.86,-13.28],[.23*s,8.42,-12.52],[0,5,-11.96]],.084)
    m.stitch(0x837873,[[.58*s,12.81,-13.62],[2.31*s,12.18,-13.29],[4.31*s,11.48,-12.23],
      [6.62*s,11.12,-10.44]],.67,.063)
    m.mat('hard').patch(0x353b45, [[6.5*s, 10.8, -10.62], [8.45*s, 11.2, -7.05],
      [8.26*s, 8.5, -6.21], [6*s, 7.9, -10.46]])
    for (let i = 0; i < 3; i++) {
      const x = 6.68+i*.63, z = -10.59+i*.99
      m.mat('cloth').tube(0x0c1220, [[x*s, 10.2, z], [(x-.29)*s, 8.67, z+.3]], .17)
    }
    m.mat('hard').strap(0x515966,[[5.92*s,9.97,-10.92],[5.34*s,7.84,-11.13]],[s*.69,0,-.72],1.39,.53)
    m.mat('lit').tube(0x2effff, [[5.86*s, 9.51, -11.25], [5.59*s, 8.36, -11.47]], .14)
    m.mat('cloth')
  }
}

function hood(m: Sculpt) {
  // Each section runs around the opening. The visor projects above the brow and folds toward the collar.
  const rows = [
    [-7.4, 9.7, 12.4, 13], [-9.1, 10.35, 13.7, 13.55], [-9.76, 11.21, 14.48, 13.88],
    [-9.5, 11.88, 14.76, 13.98], [-8.8, 12.14, 14.86, 14.02], [-6.9, 12.28, 15.06, 14],
    [-6.45, 12.01, 14.96, 14.1], [-5.97, 12.37, 15.25, 14], [-3, 12.75, 15.8, 14],
    [1, 13.49, 16.28, 14.1], [5, 13.7, 16.1, 14.43], [9, 12.8, 15.71, 14.15],
    [13.6, 10.25, 13.63, 14], [16.68, 7.36, 10.4, 14.1], [17.96, 4.1, 7.32, 15.5], [18.37, .01, .01, 16.5],
  ]
  function at(i: number, a: number, d = 0): Pt {
    const [z, rx, ry, y] = rows[i], u = Math.sin(a), v = Math.cos(a)
    const brim = Math.max(0, (7 - i) / 5)
    const fold = Math.min(1, rx / 9) * (Math.sin(a*6 + i*.63) * .56 + Math.cos(a*9 - i*.42) * .37)
    const creases = (.54-.41*v)*Math.min(1,(rx/8)**2)*Math.min(1,i/8)
    const bulge = d + fold * (.78-v*.49) + creases*Math.sin(8*a-i*.86)
    const wrinkle = creases*(Math.sin(7*a+i*.4)+.43*Math.cos(12*a+i*.63))
    const nape=1.74*Math.max(0,-v)**4*Math.max(0,Math.min(1,(i-8)/3,(15-i)/2))
    return [(rx+bulge+.68*brim)*u, y+(ry+bulge)*v+nape, z - brim*(2.13 + 3.41*v) - 1.02*u*v + wrinkle]
  }
  const shades = [.32,.51,.79,1,1.07,.97,.54,.98,1,1,.96,.92,.9,.83,.76,.74]
  m.mat('cloth').rings('jacket', 48, rows.length, (i,a) => at(i,a), false,
    (i,a) => shades[i]*(1+Math.min(1,rows[i][1]/8)*(.13*Math.cos(a)+.13*Math.sin(7*a+i*.4))))
  m.rings(0x36232a, 48, 4, (i,a) => {
    const [x,y,z] = at(0,a,-.01)
    return [x*(1-i*.29), 14+(y-14)*(1-i*.23), z+i*3.06]
  }, true)
  const circle = (i: number, r: number) => Array.from({length: 49}, (_, j) => at(i, j*Math.PI/24, r))
  m.tube('fold', circle(3,.02), .19)
  m.stitch('trim',circle(4,.15),1.11,.081)
  m.tube('fold', circle(5,.04), .108)
  const rear=(i:number,a:number):Pt=>{
    const [x,y,z]=at(i,a,.09)
    return [x,y,z+.116]
  }
  m.tube('fold', [rear(15,0),rear(14,Math.PI),rear(13,Math.PI),rear(12,Math.PI)], [.21,.24,.22,.09])
  for (const s of sides) {
    const seam = [0,0,0,0,.7,.7,.7,.7,.7,.7,.7,.7,.65,Math.PI/6,Math.PI/12,0]
    m.tube('fold', rows.slice(4).map((_,i)=>i>=9 ? rear(i+4,s*seam[i+4]) : at(i+4,s*seam[i+4],.085)), .16)
    m.stitch('trim',rows.slice(4).map((_,i)=>at(i+4,s*(seam[i+4]-.06),.17)),.96,.091)
    m.tube('fold', [at(4,s*2.44,.08),at(5,s*2.31,.16),at(6,s*2.19,.18),at(7,s*2.11,.17),
      at(8,s*2.09,.17),at(9,s*2.06,.12),at(10,s*1.96,.08),at(11,s*1.83,.09)],
      [.04,.14,.17,.21,.21,.18,.09,.02])
  }
}

export function portrait(m: Sculpt, rig: Rig) {
  face(m, rig)
  m.on(rig.head)
  mask(m)
}

export function capuz(m:Sculpt,rig:Rig) {
  m.on(rig.head,rig.hood,(y,_x,z)=>Math.min(.92,Math.max(0,(z+9)/24))*Math.min(1,Math.max(0,(y-3)/9)))
  hood(m)
}
