import type { Relief } from '../contracts.ts'
import { Tile, type Layers } from './geometry.ts'
import { randomStream, type Site, type Style } from './layout.ts'
import { details, shopWindow, trade } from './shops.ts'
import { awnings, sides } from './facade.ts'
import { facade } from './relief.ts'
import { terraceDetails } from './terraces.ts'

const limestone = 0xf5ddb0, iron = 0x375058, verdigris = 0x288b80, white = 0xffffff
const ochre = 0xe0a147
const coatings = [0xe4c096, 0xe98a52, 0xd7a351, 0x6698a3, 0xe6dcc0, 0xca6b48, 0x53a499,
  0xeee3c5, 0x598884, 0xb56b56, 0xf0c06c, 0xe1b8a1]
const cool = [0xc4d4cd, 0x88a5a7, 0xd5c7b5, 0x89b4b8, 0xf1debf]

export function architecture({ solid, nearby, detail }: Layers, lot: Site<Style>, shopSign=trade(lot)) {
  const { x, z, w, d, h, type, solid: { id, min, max } } = lot
  const modern = type === 'hotel' || type === 'office', mill = type === 'mill'
  const tower = type === 'clock', beacon = type === 'beacon', market = type === 'market'
  const original = type === 'print'
  const rand = randomStream(9356 + id * 661)
  const y = min.y, top = max.y
  const body = beacon || tower ? 0xffe4b8 : modern ? cool[id % cool.length]
    : mill ? 0xb98167 : original ? 0xeabb71 : market ? verdigris : coatings[id % coatings.length]
  const trim = modern ? 0xf5f1dd : beacon ? 0xc95338 : market ? 0xf9c77a : limestone
  const upper = modern ? type === 'hotel' ? Tile.Hotel : id % 2 ? Tile.Modern : Tile.Curtain
    : mill ? Tile.Iron : market ? Tile.Arch : [Tile.Sash, Tile.Shutters, Tile.Arch, Tile.Shutters][id % 4]
  const topTrim = mill ? iron : trim
  const street = y === 0
  const podium = street ? Math.min(h - 1, mill ? 5.1 : 4.15) : 0
  const levels = Math.max(1, Math.round((h - podium - 0.4) / 3.18))
  const storey = (h - podium - 0.4) / levels

  const contacts: Relief[] = []
  lot.solid.relief = contacts
  for (const [nx, nz] of sides) {
    const span = nx ? d : w
    const face = facade(lot, nx, nz, contacts)
    const { p, wall, bar, pipe, lamp, project, fixture, visual } = face

    const bays = Math.max(2, Math.round(span / (mill ? 5.1 : 3.38)))
    const unit = span / bays
    if (tower || beacon) {
      wall(solid, 0, 0, 0, span, h, body, Tile.Stucco, 2, 4, 0.54)
      if (tower) {
        wall(solid, 0, h - 7, 0.04, 5.2, 5.2, white, Tile.Clock)
        const center=h-4.4
        const dial=(i:number,r:number,t:number)=>p(Math.sin(i*Math.PI/24)*r,center+Math.cos(i*Math.PI/24)*r,t)
        nearby.tube(p(0,center,.042),p(0,center,.217),2.574,iron,48)
        for(let i=0;i<48;i++){
          const a=dial(i,2.35,.172),b=dial(i+1,2.35,.172)
          nearby.quad(a,b,dial(i+1,2.574,.217),dial(i,2.574,.217),i%4===0?0xf8c768:0xb77434)
          nearby.quad(dial(i,2.34,.04),dial(i+1,2.34,.04),b,a,iron)
          // Only the raised ring projects, leaving the clock face recessed.
          project(dial(i,2.457,.217),dial(i+1,2.457,.217),.117,.117)
          if(i%4===0){
            const aperture=dial(i,2.48,.211)
            lamp(nearby,aperture,.085,.085,.085,0xffbe59)
          }
        }
        for(const sign of [-1,1]) {
          const u=sign*2.85
          for (const y of [11.1,15.27]) {
            wall(nearby,u,y,.093,.59,.59,white,Tile.Rosette)
            bar(detail,u,y-.117,.115,.63,.098,.21,ochre)
          }
          wall(nearby,u,12.31,.12,.08,2.48,0xffae5b,Tile.Luminaire)
          bar(nearby,u,12.14,.048,.19,2.83,.124,iron)
        }
        // The two perpendicular cornices extend 24 cm around each corner.
        for (const dy of [0.5, 7, 10.1, 16.8])
          bar(solid, 0, dy, 0.1, span + 0.38, 0.36, 0.28, trim, span + 0.48)
        for (const u of [-1.3, 1.3]) {
          wall(solid, u, 1.6, 0.05, 2.1, 5.2, 0xeba34f, Tile.Arch)
          wall(solid, u, 7.9, 0.05, 1.5, 1.45, iron, Tile.Louvre)
          for(const dx of [-.83,.83]) bar(nearby,u+dx,7.73,.086,.13,1.86,.14,ochre)
          bar(nearby,u,9.52,.114,1.84,.12,.17,limestone)
          bar(nearby,u,7.69,.114,1.84,.12,.17,limestone)
        }
        for(const sign of [-1,1]) {
          const edge = sign*(span/2-.42)
          bar(solid,edge,.12,.137,.57,h-.19,.29,0xe2a65a)
          bar(nearby,edge,.37,.26,.29,h-.89,.12,limestone)
          for(const height of [.3,6.88,9.96,16.58]) bar(nearby,edge,height,.22,.95,.38,.43,verdigris)
        }
        for (let j=0;j<9;j++) {
          bar(nearby,(j-4)*.71,16.42,.11,.34,.33,.25,0xdbb775)
        }
        for(const height of [6.86,10,17.36]) {
          wall(solid,0,height,.25,span+.24,.2,verdigris)
          wall(nearby,0,height+.13,.27,span+.25,.069,ochre)
        }
      } else if (!street) {
        wall(solid, 0, h - 4, 0.035, span, 3.5, 0xffce6a, Tile.Windows, 2)
        for (const dy of [1.3, 6.2, 10.6]) bar(solid, 0, dy, 0.06, span + 0.18, 1.15, 0.11, trim)
      } else {
        wall(solid, 0, 0, 0.01, 7, 4.3, body, Tile.Arcade, 2)
      }
    } else {
      if (street) {
        const retail = !mill && (span > 10 || market)
        const arch = !modern && !mill && (market || original || id % 3 === 0)
        const t = arch ? Tile.Arcade : mill || !retail ? Tile.Gate : Tile.Curtain
        const count = Math.max(2, Math.floor(span / (mill ? 7 : 3.7)))
        const spacing = span / count
        wall(solid, 0, 0, 0, span, podium, mill ? white : trim, mill ? Tile.Brick : Tile.Stucco, span / 3, 1, 0.6)
        wall(solid, 0, 0.1, 0.025, span - 0.5, podium - 0.57, arch ? trim : white, t, count, 1, 0.6)
        wall(solid, 0, 0, 0.034, span, 0.21, iron, Tile.Slab, span / 3, 0.4)
        if (mill || market || original || nz > 0 || nx < 0) {
          const signW = Math.min(span * 0.8, market || original ? 10 : 7.6)
          const center = nz===1 && x===-20 && z===-20 ? -5.78 : 0
          fixture(() => {
            bar(nearby, center, podium - 1.08, 0.12, signW + 0.2, 1.14, 0.2, iron)
            wall(nearby, center, podium - 1.02, 0.24, signW, 1.03, white, shopSign)
          })
        }
        for (let i = 1; i < count; i++) {
          const s = (i - count / 2) * spacing
          bar(nearby, s, 0.09, 0.05, 0.35, podium - 0.19, 0.18, market ? verdigris : trim)
          bar(detail, s, 0, 0.11, 0.48, 0.55, 0.22, iron)
          bar(detail, s, 2.85, 0.05, 0.47, 0.18, 0.27, trim)
        }
        if (retail) {
          const door = nx + nz > 0 ? 1 : count-2
          const lobby = door>0 ? door-1 : 1
          for(let i=0;i<count;i++){
            const u = (i+.5-count/2)*spacing
            const wide = spacing * (arch ? .64 : .86)
            const active = market || original || !modern && (i+id)%3!==0 ||
              modern && i===lobby && (nx<0 || nz>0)
            if (door===i) {
              wall(nearby,u,.09,.056,wide,2.44,0xe7d9c0,Tile.Wood)
              for(const side of [-1,1]){
                const v=u+side*wide*.24
                wall(nearby,v,.54,.076,wide*.40,1.84,0xb8b9c2,Tile.Glass)
                bar(detail,v-side*wide*.13,.91,.109,.05,.39,.06,ochre)
                bar(detail,v,.78,.105,wide*.37,.054,.047,iron)
                bar(detail,v,1.92,.105,wide*.37,.054,.047,iron)
              }
              bar(detail,u,.13,.12,.07,2.34,.055,iron)
              if(original || market) wall(detail,u,2.05,.153,.69,.26,white,Tile.Number)
              else wall(detail,u,2.08,.153,.25,.25,white,Tile.Rosette)
            }else if(active) {
              wall(nearby,u,.21,.069,wide,arch?2.04:2.38,white,shopWindow(shopSign,i))
              bar(detail,u,.16,.09,wide+.1,.13,.14,trim)
              bar(detail,u,2.25,.104,wide+.1,.064,.19,iron)
            }else if(modern && i===count-1 && count>3){
              wall(detail,u,.45,.073,wide*.76,1.89,white,type==='hotel'?Tile.Mural:Tile.Poster)
            }else if(!modern && i===count-1){
              wall(nearby,u,.24,.071,wide,2.14,white,market?Tile.Shop:Tile.Graffiti)
            }
          }
        }
        for (const ledge of awnings(lot,span,nz)) {
          const {center:u,width,depth,high,low}=ledge
          const a=u-width/2,b=u+width/2
          const tile = market || original ? Tile.Stripe : Tile.Corrugated
          const tint = market || original ? white : id%3===0 ? 0xb04d39 : verdigris
          // The front lip folds down. A rigid horizontal ridge takes the landing.
          nearby.quad(p(a,high-.06,depth),p(b,high-.06,depth),
            p(b,high+.044,.059),p(a,high+.044,.059),tint,tile,6)
          visual.wall(nearby,u,low,depth,width,high-low-.058,tint,tile,6)
          visual.bar(nearby,u,high-.083,depth-.018,width,.06,.05,trim)
          nearby.quad(p(a,high-.105,.059),p(b,high-.105,.059),
            p(b,high-.105,depth),p(a,high-.105,depth),0x9d866e)
          for(const v of [a,b])
            detail.tube(p(v,2.04,.069),p(v,2.49,depth-.04),.029,iron,4)
        }
        bar(nearby, 0, podium - 0.11, 0.06, span + 0.18, 0.17, 0.2, trim)
        if (!modern) wall(nearby, 0, podium + 0.015, 0.022, span, 0.245, white, Tile.Ceramic, span / 3, 0.25)
        if (mill) {
          wall(nearby, span / 2 - 1, 1.48, 0.11, 0.97, 1.2, white, Tile.Number)
          wall(nearby, 0, 0.18, 0.075, span, 0.35, white, Tile.Warning, 6)
        }
      }
      const facadeH = h - podium - 0.4
      details({solid,nearby,detail},lot,span,nx,nz,unit,bays,podium,levels,storey,face,shopSign)
      wall(solid, 0, podium, 0, span, facadeH, body, upper, bays, levels, street ? 0.7 : 0.84)
      if (modern || market || original) {
        for (let i = 1; i < levels; i++)
          bar(nearby, 0, podium + i * storey - 0.09, 0.08,
            span + 0.08, modern ? 0.19 : 0.13, 0.18, topTrim)
      }
      if (mill || type === 'office' || market) {
        for (let i = 1; i < bays; i++) {
          bar(nearby, i * unit - span / 2, podium, 0.05, mill ? 0.44 : 0.18,
            facadeH, 0.2, mill ? iron : trim)
        }
      }
      // Sills, painted drain pipes, occasional air conditioners and iron balconies.
      if (!mill && !modern) {
        for (let k = 0; k < levels; k++) {
          const base = podium + k * storey + storey * 0.14
          for (let i = 0; i < bays; i++) {
            const s = (i + 0.5 - bays / 2) * unit
            wall(detail, s, base - 0.1, 0.08, unit * 0.61, 0.13, trim)
            detail.quad(p(s - 0.31 * unit, base + 0.035, 0.16), p(s + 0.31 * unit, base + 0.035, 0.16),
              p(s + 0.31 * unit, base + 0.035, 0), p(s - 0.31 * unit, base + 0.035, 0), trim)
            const r = rand()
            if (r < 0.08 && i > 0) {
              fixture(() => {
                bar(detail, s - 0.46 * unit, base + 0.3, 0.14, 0.76, 0.47, 0.25, 0xbcbcac)
                wall(detail, s - 0.46 * unit, base + 0.37, 0.28, 0.62, 0.32, iron, Tile.Grate)
              })
            } else if (r < 0.28) {
              fixture(() => {
                wall(detail, s, base, 0.23, 2.2, 0.74, 0x484948, Tile.Fence)
                bar(detail, s, base + 0.72, 0.21, 2.25, 0.07, 0.07, iron)
              })
            }
          }
        }
      }
    }
    for (const sign of [-1, 1]) {
      const sw = tower ? 0.59 : modern ? 0.22 : 0.35
      bar(nearby, sign * (span / 2 - sw / 2), 0.03, 0.052,
        sw, h - 0.22, 0.13, mill ? iron : trim)
    }
    if (!modern) {
      const u = span / 2 - 0.61
      // The clock tower drain is entirely behind the corner column.
      const drain = tower ? visual.pipe : pipe
      drain(nearby, p(u, 0.12, 0.1), p(u, h - 0.2, 0.1), 0.079, 0x435765, 6)
      for (let k = 1; k < h; k += 4) bar(detail, u, k, 0.09, 0.19, 0.055, 0.2, iron)
      if(street && span>11){
        const edge = span/2-.27
        for(const end of [-edge,edge]) {
          fixture(() => {
            bar(detail,end,h-.92,.131,.092,.44,.33,iron)
            bar(detail,end,h-.89,.299,.093,.29,.066,silverRoof)
          })
        }
        for(const offset of [0,.115]){
          const start = p(-edge,h-.81+offset,.29)
          const mid = p(0,h-1.05+offset,.265)
          const end = p(edge,h-.81+offset,.29)
          detail.tube(start,mid,.021,0x25272a,3)
          detail.tube(mid,end,.021,0x25272a,3)
        }
        wall(detail,-span*.5+.97,1.1,.166,.53,.79,white,Tile.Breaker)
        bar(detail,-span*.5+.89,1.83,.13,.049,h-3.1,.06,iron)
      }
    }
    wall(solid, 0, h - 0.41, 0, span, 0.41, topTrim)
    wall(nearby, 0, h - 0.55, 0.08, span, 0.12, iron)
    if (!modern && !mill && !tower && !beacon) {
      const left = p(-span / 2 - 0.14, h - 0.37, 0.17), right = p(span / 2 + 0.14, h - 0.37, 0.17)
      solid.quad(left, right,
        p(span / 2, h, 0), p(-span / 2, h, 0), white, Tile.Tiles, span / 2)
      project(left, p(span / 2 + 0.14, h - 0.37 * .13 / .17, .13))
    } else {
      wall(solid, 0, h - 0.32, 0.091, span + 0.18, 0.32, topTrim)
    }
  }

  const deck = mill ? Tile.Corrugated : modern ? Tile.Slab : original || id % 3 === 1 ? Tile.DarkRoof : Tile.Terrace
  const flightRoof = x === -100 && z === -100
  const tint = flightRoof ? 0x4493da : mill ? 0x97a4a1 : modern ? 0xb6bbb4 : deck === Tile.DarkRoof ? 0xf3f1d9
    : [0xbfaa90, 0xbda188, 0x949e9d, 0xb5b0a2][id % 4]
  solid.floor(x, top, z, w + 0.19, d + 0.19, trim, Tile.Stucco, w / 4, d / 4)
  solid.floor(x, top + 0.012, z, w - 0.53, d - 0.53,
    tint, deck, w / (mill ? 2 : 5), d / 5)
  terraceDetails({solid,nearby,detail},lot)
  if (flightRoof || (beacon && !street)) {
    const radius=flightRoof?3.41:2.55
    for(let j=0;j<32;j++){
      const angle=j/32*Math.PI*2
      const dx=Math.sin(angle),dz=Math.cos(angle)
      solid.floor(x+dx*radius,top+.047,z+dz*radius,radius*.2,.23,
        j%8===0?ochre:limestone,Tile.Stucco,1,1,angle)
      if(!flightRoof && j%4===0){
        const px=x+dx*radius*.79,pz=z+dz*radius*.79
        nearby.floor(px,top+.049,pz,.11,j%8===0?.48:.27,iron,Tile.Plain,1,1,angle)
      }
    }
    if(flightRoof) solid.floor(x+2.49,top+.055,z-2.77,1.1,1.89,white,Tile.Route,1,1,-Math.PI/4)
    else {
      nearby.floor(x,top+.045,z,2.1,1.86,white,Tile.Studio)
      for(const s of [-1,1]) for(const k of [-1,1]){
        const px=x+s*3.02,pz=z+k*3.02
        solid.tube([px,top-.1,pz],[px,top+.12,pz],.21,iron,8,.2,true)
        solid.tube([px,top+.12,pz],[px,top+.27,pz],.16,0xffdd79,8,.16,true,Tile.Luminaire)
      }
    }
  }
  if (!modern && !mill) {
    for (const sign of [-1, 1]) {
      nearby.floor(x, top + 0.022, z + sign * (d / 2 - 0.47), w - 0.67, 0.26, iron, Tile.Grate, w / 2)
      nearby.floor(x + sign * (w / 2 - 0.47), top + 0.022, z, 0.26, d - 1.26, iron, Tile.Grate, 1, d / 2)
    }
  }
  if (!tower && !beacon && h > 5) {
    // Individual repairs, reinforcing strips and flush maintenance hatches.
    const tint = id%2 ? 0xa8a59b : 0xb8aa8f
    for(let j=0;j<4;j++) {
      const px = x + (rand()-.5) * (w-5), pz = z + (rand()-.5) * (d-5)
      const rw = 0.73 + rand()*2.3, rd = 0.57 + rand()*1.3
      nearby.floor(px,top+.018+j*.002,pz,rw,rd,j%2?tint:0x928a79,
        j%2 ? Tile.Terrace : Tile.DarkRoof,rw,rd)
    }
    const hx=x+w*.19,hz=z+d*.25
    nearby.floor(hx,top+.032,hz,1.86,1.57,0x45494b)
    nearby.floor(hx,top+.039,hz,1.73,1.43,silverRoof,Tile.Grid)
    for(const sign of [-1,1]) detail.box(hx+sign*.48,top+.063,hz-.63,.25,.06,.09,iron)
    if(!original && id%4===1)
      nearby.floor(x,top+.032,z-1,3.4,.73,white,Tile.Letter)
    if(!original && !modern && id%3===0) {
      for(const sign of [-1,1]) {
        const offset = sign * (d/2 - 1.25)
        nearby.floor(x,top+.027,z+offset,w-1.44,1.21,white,Tile.Shingle,Math.round(w/1.3),1,
          sign===1 ? 0 : Math.PI)
      }
    }
  }
  if (original) {
    nearby.floor(-13.3,top+.036,55.7,5.62,5.62,white,Tile.Studio)
    nearby.floor(-14.2,top+.044,51.97,2.7,.56,white,Tile.Letter)
    nearby.floor(-14.2,top+.042,51.57,2.76,.16,white,Tile.Warning,5)
    for (const k of [-1,1]) {
      const px=-14.2+k*1.51
      detail.floor(px,top+.043,50.6,.18,2.1,white,Tile.Warning,1,3)
    }
    for(let k=0;k<3;k++){
      const px=-13.72+k*.13
      const color=k===1?0xb25130:iron
      detail.tube([px,top+.07,50.14],[px,top+.07,49.44-k*.13],.051,color,6)
      detail.tube([px,top+.07,49.44-k*.13],[-10.1+k*.13,top+.07,49.44-k*.13],.051,color,6)
      detail.tube([-10.1+k*.13,top+.07,49.44-k*.13],[-10.1+k*.13,top+.07,48.21],.051,color,6)
    }
    for(const u of [-10.68,-12.5])
      detail.box(u,top+.117,49.31,.08,.05,.54,silverRoof)
    for(let j=0;j<7;j++)detail.floor(-9.57,top+.034,50.58+j*.89,.08,.57,0xde8b34)
    for (const dx of [-0.68, 0.68]) {
      for (let i = 0; i < 12; i++) detail.floor(-8 + dx, top + 0.031, 48.9 + i * 0.7,
        0.1, 0.53, 0xf1af36, Tile.Stucco)
    }
    detail.floor(-8, top + 0.042, 49.41, 1, 1.6, white, Tile.Route)
    for (const dx of [-1.09, 1.09]) {
      detail.floor(-8 + dx, top + 0.045, 48.42, 0.6, 0.38, white, Tile.Warning)
    }
    for (let i = 0; i < 3; i++) {
      const px = -20.7 + i * 0.12
      detail.tube([px, top + 0.05, 66], [px, top + 0.05, 53], 0.041, iron)
      detail.tube([px, top + 0.05, 53], [-24, top + 0.05, 53], 0.041, iron)
    }
  }
}
const silverRoof = 0xa7aaa0
