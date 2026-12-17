import { Batch, Tile, type Layers, type Point } from './geometry.ts'
import { randomStream } from './layout.ts'

// In walking order around the island. Concrete, exposed aggregate, paint and lamp.
const finishes = [
  [0xc0b4a6, 0x616c5c, 0xa44c34, 0xffbf64], // North, cargo
  [0xbab4a3, 0x526f62, 0x276776, 0xffd495], // West, fishing
  [0xd4bfa3, 0x5d7962, 0x297e7d, 0xffda90], // South, promenade
  [0xa9b5b2, 0x506564, 0xa7532e, 0xffac53], // East, workshops
]
const steel = 0x394849, dark = 0x17262a, cream = 0xffefd1, yellow = 0xf4ac32
const digits = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f]

/** Exterior faces use metres along the wall, elevation and distance out to sea. */
function face({ solid, nearby, detail }: Layers, centre: number, side: number, nx: number, nz: number) {
  const [stone, weed, paint, amber] = finishes[side]
  const left = centre === -140 ? -168 : centre - 20
  const right = centre === 140 ? 168 : centre + 20
  function p(s: number, y: number, out: number): Point {
    // Mitre the continuous strips where the two outward normals meet.
    if (Math.abs(s) === 168) s += Math.sign(s) * out
    return [nx * (168 + out) + nz * s, y, nz * (168 + out) - nx * s]
  }
  function panel(batch: Batch, s: number, bottom: number, top: number, width: number, out: number,
    color: number, tile = Tile.Plain, u = 1, v = 1, ao = 1) {
    const a = s - width / 2, b = s + width / 2
    batch.quad(p(a,bottom,out),p(b,bottom,out),p(b,top,out),p(a,top,out),color,tile,u,v,ao)
  }
  function marking(s: number, width: number, depth: number, color: number, tile = Tile.Plain, u = 1) {
    const a = s - width / 2, b = s + width / 2
    nearby.quad(p(a,.009,-.045),p(b,.009,-.045),p(b,.009,-depth),p(a,.009,-depth),color,tile,u)
  }
  function plate(batch: Batch, s: number, y: number, width: number, height: number,
    back: number, front: number, color: number) {
    const [x, , z] = p(s,y,(front+back)/2), d = front-back
    batch.box(x,y,z,nx ? d : width,height,nz ? d : width,color,Tile.Plain,1,1,true)
  }

  // Continuous coping bridges the gap between the promenade and its foundation.
  const lip = (y: number, out: number, h: number, end: number, color: number) =>
    solid.quad(p(left,y,out),p(right,y,out),p(right,h,end),p(left,h,end),color,Tile.Stucco,(right-left)/2)
  lip(-.34,.035,-.266,.076,0x665e54)
  lip(-.266,.076,-.039,.076,0xd5c6ad)
  lip(-.039,.076,0,.037,0xe2d6bd)
  lip(0,.037,0,0,0xcdb8a0)

  // Tide height and salt crust are sampled on a single perimeter coordinate,
  // including at sector boundaries and at the last corner of the island.
  const tide = (s: number) => {
    const distance = (side*336 + s+168) % 1344
    const rng = randomStream(Math.imul(distance, 2654435761))
    const y = -1.86 + .079*Math.sin(distance*.34) + (rng()-.5)*.16
    return [y,y+.044+rng()*.112]
  }
  function concrete(a: number, color: number) {
    const b = a+4
    const [wetA,saltA] = tide(a), [wetB,saltB] = tide(b)
    const strip = (h: number,k: number,l: number,m: number,c: number,t: Tile,ao: number) =>
      solid.quad(p(a,h,.035),p(b,k,.035),p(b,l,.035),p(a,m,.035),c,t,2,1,ao)
    strip(-2.66,-2.66,wetB,wetA,weed,Tile.Slab,.29)
    strip(wetA,wetB,saltB,saltA,0xd2c49e,Tile.Asphalt,.43)
    strip(saltA,saltB,-.34,-.34,color,Tile.Stucco,.53)
  }

  function deposits(s: number, rng: () => number) {
    // Break the high water mark into shorter shelves. Pin both ends to the
    // linear interpolation used by the underlying concrete's four-metre span.
    const start = s+.16+rng()*.7, width = 1.57+rng()*1.32
    const [,a] = tide(s), [,b] = tide(s+4)
    const h = (x: number) => a+(b-a)*(x-s)*.25
    const crust = rng()>.6 ? 0xc6b596 : 0xadb497
    let x = start, y = h(x)
    for (let i=1; i<=6; i++) {
      const u = start + width*i/6, v = h(u) + (i===6 ? 0 : .028+rng()**2*.137)
      const left = i===1 ? .012 : .081, right = i===6 ? .012 : .081
      detail.quad(p(x,h(x)-left,.045),p(u,h(u)-right,.045),p(u,v,.045),p(x,y,.045),
        crust,Tile.Asphalt,1,1,.24)
      x = u
      y = v
    }
  }

  function number(s: number, value: number) {
    // Painted stencil with separate bars, so all berths have their own address.
    const mask = digits[value]
    for (let i=0; i<7; i++) if (mask & (1 << i)) {
      const horizontal = i%3 === 0
      const x = horizontal ? s : s + (i<3 ? .136 : -.136)
      const y = -1.12 + [2,1,-1,-2,-1,1,0][i]*.139
      const h = horizontal ? .026 : .113
      const gap = !horizontal && !(mask & 0x40) ? .026 : 0
      panel(solid,x,y-h-(y>-1.12 ? gap : 0),y+h+(y<-1.12 ? gap : 0),
        horizontal ? .324 : .052,.091,0xc9b495,Tile.Luminaire)
    }
  }
  function beacon(s: number, id: number) {
    // Housing and lens go in the same reflected batch as the skyline.
    plate(solid,s,-.466,1.2,.2,.03,.124,steel)
    panel(solid,s,-.512,-.421,.92,.139,amber,Tile.Luminaire)
    plate(solid,s,-1.06,1.18,1.02,.031,.057,dark)
    panel(solid,s,-1.523,-.595,1.10,.072,paint,Tile.Stucco)
    number(s-.215,Math.floor(id/10))
    number(s+.215,id%10)
    for (const sign of [-1,1]) {
      for (const y of [-.694,-1.442])
        panel(detail,s+.48*sign,y-.023,y+.023,.05,.086,0xd4c6a4)
      panel(detail,s+.325*sign,-.515,-.419,.018,.149,steel)
    }
    panel(detail,s,-.755,-.722,.61,.085,yellow)
    marking(s,1.2,.23,paint,Tile.Stucco)
  }
  function ladder(s: number) {
    panel(solid,s,-2.65,-.34,.91,.066,dark,Tile.Grate,1,1,.54)
    panel(solid,s,-.24,-.066,1.67,.091,0xffffff,Tile.Warning,3)
    marking(s,1.67,.495,0xffffff,Tile.Warning,3)
    for (const sign of [-1,1]) {
      const x = s+sign*.337
      for (const y of [-.441,-1.46,-2.342]) plate(nearby,x,y,.137,.113,.051,.115,steel)
      nearby.tube(p(x,-2.62,.125),p(x,-.062,.125),.035,yellow,7,.035,true)
      nearby.tube(p(x,-.062,.125),p(x,-.062,.049),.035,yellow,7)
      panel(detail,s+sign*.409,-2.51,-.365,.044,.078,paint)
    }
    for (let i=0; i<9; i++) {
      const y = -.193-i*.281
      nearby.tube(p(s-.34,y,.125),p(s+.34,y,.125),.026,i<2 ? yellow : 0xe1d4bc,6)
    }
  }
  function gauge(s: number) {
    panel(nearby,s,-2.66,-.34,.329,.065,dark)
    panel(nearby,s,-2.66,-.39,.247,.08,cream)
    for (let i=0; i<11; i++) {
      const y = -2.6+i*.2
      panel(nearby,s-(i%5 ? .05 : 0),y,y+.085,i%5 ? .15 : .247,.095,i%5 ? dark : 0xad3821)
    }
  }
  function tyre(s: number, y: number) {
    // A hollow, bevelled annulus rather than a disk painted onto the wall.
    const arc = (i: number, r: number, d: number) =>
      p(s+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8),d)
    for (let i=0; i<16; i++) {
      const ring = (r: number, d: number, r2: number, d2: number, c: number) =>
        nearby.quad(arc(i,r,d),arc(i+1,r,d),arc(i+1,r2,d2),arc(i,r2,d2),c)
      ring(.55,.031,.507,.133,0x3a4044)
      ring(.507,.133,.46,.161,0x474e4e)
      ring(.46,.161,.354,.147,0x333b3d)
      ring(.354,.147,.286,.032,0x182428)
    }
    for (const sign of [-1,1]) {
      const x = s+.26*sign
      nearby.tube(p(x,-.225,.09),p(s+.125*sign,y+.476,.098),.025,0x8a7358,5)
      plate(nearby,x,-.211,.12,.094,.065,.115,steel)
      panel(detail,x,-.233,-.193,.042,.126,cream)
    }
    marking(s,1.32,.18,paint,Tile.Stucco)
  }
  function fender(s: number, y: number) {
    plate(solid,s,(y-2.52)/2,.71,y+2.52,.03,.062,steel)
    plate(nearby,s,(y-.016-2.48)/2,.47,y-.016+2.48,.055,.137,0x202529)
    for (const sign of [-1,1]) {
      plate(nearby,s+.143*sign,(y-2.48)/2,.074,y+2.42,.132,.164,0x393d3d)
      for (const v of [y-.16,-1.4,-2.3])
        panel(detail,s+.301*sign,v-.028,v+.028,.057,.075,0xb5aa92)
    }
    panel(nearby,s,y-.26,y-.16,.201,.15,0xe8bb64,Tile.Asphalt)
    panel(nearby,s,-.246,-.055,.92,.092,0xffffff,Tile.Warning,2)
    marking(s,.92,.336,0xffffff,Tile.Warning,2)
  }

  for (let a = left; a<right; a+=8) {
    const bay = (a+168)/8, s = a+4
    const rng = randomStream(4211+side*461+bay*97)
    const tone = rng()>.73 ? 0xb8b2a5 : stone
    concrete(a,tone)
    concrete(a+4,tone)
    panel(nearby,a+.032,-2.63,-.34,.051,.05,0x514e44)
    panel(nearby,a+.032,-.266,-.039,.051,.09,0x675e4f)
    const patina = randomStream((bay+42*side+1)*2039)
    const bolt = a+(patina()<.5 ? .242 : 7.779)
    panel(detail,bolt,-.569,-.434,.143,.065,steel,Tile.Stucco)
    panel(detail,bolt,-.528,-.473,.058,.076,0xc8b18f)
    if (patina()<.72)
      panel(detail,bolt,-.796-patina()*.74,-.51,.153+patina()*.286,.052,0xf9ecd1,Tile.Rust)
    if (patina()<.77) deposits(a+(patina()>.5 ? 4 : 0),patina)
    panel(detail,s+(rng()-.5)*4.5,-2.44,-1.76,.51+patina()*1.94,.054,0x98b5ac,Tile.Oil)
    if (bay%3 === 0) {
      const berth = bay/3
      beacon(s+.89,side*14+berth+1)
      if (berth%2) ladder(s-1.07)
      else gauge(s-1.07)
    } else if (bay%3 === 1) {
      if (side === 1 || side === 2) {
        tyre(s-.72,-1.32-rng()*.43)
        if (rng()>.45) tyre(s+.88,-1.23-rng()*.28)
      } else {
        fender(s-.91,-.405)
        if (rng()>.3) fender(s+.91,-.453)
      }
    } else {
      const x = s+1.66*rng()-.83
      plate(nearby,x,-.673,1.34,.522,.031,.084,0x6d726b)
      panel(nearby,x,-.878,-.468,1.22,.096,0xfff7e5,Tile.Grate)
      for (const offset of [-.35,0,.35]) panel(detail,x+offset,-.896,-.45,.03,.11,0x96958c)
      panel(detail,x+patina()*.65-.325,-1.34-patina()*.66,-.857,.38+patina()*.82,.05,0xf3daba,Tile.Rust)
      marking(x,1.07,.19,0xe6c072,Tile.Asphalt)
    }
  }
}

export function seawall(layers: Layers, x: number, z: number) {
  if (z === -140) face(layers,-x,0,0,-1)
  if (x === -140) face(layers,z,1,-1,0)
  if (z === 140) face(layers,x,2,0,1)
  if (x === 140) face(layers,-z,3,1,0)
}
