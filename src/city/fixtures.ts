import { TAU, Tile, type Layers, type Point } from './geometry.ts'
import { randomStream, type Fixture, type Site } from './layout.ts'

const silver = 0xbac6c2, iron = 0x374750, dark = 0x172229, cream = 0xf7dfb4, white = 0xffffff
const paints = [0xeac99b, 0xe8b53e, 0x439c99, 0xc75738, 0x84a7b1, 0xdae1db, 0x406483, 0x6b364a]

function foliage({ solid, nearby, detail }: Layers, s: Site<Fixture>) {
  const { x, z, h, type, w } = s
  const palm = type === 'palm', rand = randomStream(s.solid.id * 47)
  const gallery = x>-35 && x<10 && z>-9 && z<35
  const garden = x<-75 && z>75
  const bloom = !palm && (gallery || garden || s.solid.id%4===0)
  solid.tube([x,0,z], [x,h,z], w * 0.62, palm ? 0xe7bb95 : 0x896856, 9, w * 0.34, false,
    palm ? Tile.Bark : Tile.Wood)
  nearby.floor(x,.046,z,1.5,1.5,0x666a67,Tile.Grid)
  nearby.tube([x,.016,z],[x,.063,z],.62,0x53412d,10,.6,true)
  nearby.tube([x,.063,z],[x,.11,z],.44,0x655533,10,.42,true)
  if(gallery || garden || s.solid.id%3===0){
    // Botanical cutouts stay close to the existing trunk. The surrounding
    // pavement remains an open path for civilians and combat.
    for(let i=0;i<8;i++){
      const a=i*TAU/8,cos=Math.cos(a),sin=Math.sin(a)
      const px=x+.42*cos,pz=z+.42*sin
      const high=(garden?.83:.49)+.13*Math.cos(s.solid.id+i*3.6)
      const v=(side:number,y:number): Point => [px+.325*side*sin+.08*y*cos,y,pz-.325*side*cos+.08*y*sin]
      detail.quad(v(-1,.059),v(1,.059),v(1,high),v(-1,high),white,
        i%3===0 && !bloom ? Tile.Canopy : Tile.Bromeliad,1,1,.7)
    }
  }
  detail.floor(x+.48,.057,z+.71,1.7,2.1,bloom?0xfbc555:0xc0ab69,Tile.Leaves,1,1,s.solid.id)
  detail.floor(x-.54,.055,z-.5,2.31,1.47,bloom?0xffcf63:0xc6925b,Tile.Leaves,1,1,s.solid.id+.3)
  if (palm) {
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996 + s.solid.id, cx = Math.cos(a), cz = Math.sin(a)
      const length = 2.38 + rand() * 1.25
      const rise = i < 8 ? -1.51 + rand() : rand() * 1.83
      const color = [0xdec774, 0xfffebe, 0xd8f79d, 0xdce59d, 0xf7ffd8][i % 5]
      function leaf(t: number, side: number): Point {
        const u = t * length, v = side * (0.19 + 0.65 * Math.sin(t * Math.PI))
        const lean=.136*Math.cos(a)*side*Math.sin(t*Math.PI)
        return [x + cx * u + cz * v, h + 4.4 * t * (1 - t) + t * rise+lean, z + cz * u - cx * v]
      }
      for (let j = 0; j < 5; j++) {
        const t = j / 5, end = (j + 1) / 5
        const a = leaf(t, -1), b = leaf(t, 1), c = leaf(end, 1), d = leaf(end, -1)
        solid.quad(a, b, c, d, color, Tile.Palm, 1, .2, 0.88, t)
        solid.quad(b, a, d, c, color, Tile.Palm, 1, .2, 0.69, t)
        if(j<3)nearby.tube(leaf(t, 0), leaf(end, 0), 0.046 * (1 - t), 0x728344, 3, 0.046 * (1 - end))
      }
    }
    nearby.tube([x,h - 0.65,z], [x,h + 0.13,z], 0.28, 0x656b30, 6, 0.18, true)
    for(let i=0;i<6;i++){
      const a=(s.solid.id+i)*TAU/6,u=x+.28*Math.cos(a),v=z+.28*Math.sin(a)
      const y=h-.34+.1*Math.sin(a*3.54)
      detail.tube([u,y-.13,v],[u,y+.11,v],.109,i%2?0xa99941:0xb68234,5,.141,true)
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996, cx = Math.cos(a), cz = Math.sin(a)
      const px = x + cx * 1.48, pz = z + cz * 1.48, py = h + rand() * 2.11 - 0.65
      const orchard=bloom && i%3!==0
      const tile=orchard?Tile.Ipe:Tile.Canopy
      nearby.tube([x,h - 2,z], [px,py,pz], 0.12, 0x685048, 5, 0.048)
      for (const angle of [a, a + TAU * 0.25, a + TAU * 0.5, a + TAU * 0.75]) {
        const dx = Math.cos(angle) * 1.86, dz = Math.sin(angle) * 1.86
        const color = orchard ? white : [0xded991, 0xffd67e, 0xabdf99, 0xedebc6][i % 4]
        solid.quad([px-dx,py-1.45,pz-dz], [px+dx,py-1.45,pz+dz],
          [px+dx+dz*0.52,py+1.52,pz+dz-dx*0.52], [px-dx+dz*0.52,py+1.52,pz-dz-dx*0.52],
          color, tile, 1, 1, 0.61)
      }
      const l=1.98
      solid.quad([px-l,py,pz+l],[px+l,py+.37,pz+l],[px+l,py+1.76,pz-l],[px-l,py+1.58,pz-l],
        orchard?white:0xd9f2b8,tile)
      solid.quad([px+l,py,pz-l],[px-l,py+.7,pz-l],[px-l,py+1.5,pz+l],[px+l,py+1.81,pz+l],
        orchard?white:0xd9f2b8,tile)
      const k=1.08,tx=px+cx*.7,tz=pz+cz*.7
      if(i%3) {
        for(const side of [-1,1]) {
          const f=k*side
          nearby.quad([tx-f*cz,py-.71,tz+f*cx],[tx+f*cz,py-.71,tz-f*cx],
            [tx+f*cz+.45*cx,py+.94,tz-f*cx+.45*cz],[tx-f*cz+.45*cx,py+.94,tz+f*cx+.45*cz],
            white,tile,1,1,.69)
        }
      }
    }
  }
}

function vehicle({ solid, nearby, detail }: Layers, s: Site<Fixture>) {
  const { x, z, d, w, h } = s
  const length = Math.max(d, w), width = Math.min(d, w)
  const paint = paints[s.solid.id % paints.length]
  const bus = s.type === 'bus', van = s.type === 'van'
  function p(u: number, y: number, v: number): Point {
    return d > w ? [x + u, y, z + v] : [x + v, y, z - u]
  }
  function block(u: number, y: number, v: number, dx: number, dy: number, dz: number, color: number, tile = Tile.Plain) {
    nearby.box(...p(u,y,v), d > w ? dx : dz, dy, d > w ? dz : dx, color, tile)
  }
  function side(sign: number, center: number, y: number, l: number, h: number,
    at: number, tint: number, tile = Tile.Plain) {
    const a = center + sign * l/2, b = center - sign * l/2, u = sign * at
    nearby.quad(p(u,y,a),p(u,y,b),p(u,y+h,b),p(u,y+h,a),tint,tile)
  }
  const base = bus ? 1.12 : 0.83
  const end = length / 2, edge = width / 2, cut = bus ? 0.1 : van ? 0.3 : 0.79
  const front = bus ? end - 0.08 : end - 1.07, back = -end + (bus || van ? 0.1 : 0.58)
  const glass = h - 0.14
  solid.box(x, (base + 0.2) / 2, z, w, base - 0.2, d, paint)
  for (const sign of [1, -1]) {
    const a = sign * (edge - 0.045), b = sign * (edge - 0.13)
    solid.quad(p(a,base,sign > 0 ? front : back), p(a,base,sign > 0 ? back : front),
      p(b,glass,sign > 0 ? back + cut * 0.43 : front - cut),
      p(b,glass,sign > 0 ? front - cut : back + cut * 0.43), van ? paint : white, van ? Tile.Stucco : Tile.Windows, bus ? 3 : 1)
    const low = sign > 0 ? front : back, high = sign > 0 ? front - cut : back + cut * 0.43
    solid.quad(p(-a,base,low), p(a,base,low), p(b,glass,high), p(-b,glass,high), white, Tile.Glass)
    block(0, 0.3, sign * end, width + 0.06, 0.17, 0.12, iron)
    block(0, 0.57, sign * end, width * 0.44, 0.22, 0.06, dark)
    block(0, 0.77, sign * end, width * 0.58, 0.052, 0.079, silver)
    const plate = (end + .075)*sign, pw = sign * .245
    detail.quad(p(-pw,.26,plate),p(pw,.26,plate),p(pw,.404,plate),p(-pw,.404,plate),white,Tile.Taxi)
    side(sign,0,.23,length-.07,.086,edge+.006,dark)
    side(sign,0,.69,length-.26,.061,edge+.007,silver)
    side(sign,0,.48,length-.34,.054,edge+.006,iron)
    const cab = (front+back)/2
    const pillar = bus ? 5 : 2
    for(let i=0;i<=pillar;i++) {
      const baseZ=back+(front-back)*i/pillar
      const roofZ=back+cut*.43+(front-back-cut*1.43)*i/pillar
      nearby.tube(p(a,base,baseZ),p(b,glass,roofZ),bus?.071:.057,paint,4)
    }
    const mirrorZ = front - cut*.46
    const mirrorY = base + (bus ? 1.05 : .21)
    block((edge+.047)*sign,mirrorY,mirrorZ,.27,.065,.08,iron)
    block((edge+.166)*sign,mirrorY+.03,mirrorZ,.11,bus?.36:.106,.15,dark)
    if(!bus) {
      side(sign,cab,.32,.021,.48,edge+.021,iron)
      side(sign,cab+.24,.734,.18,.043,edge+.029,silver)
      side(sign,cab-.92,.734,.18,.043,edge+.029,silver)
    }
    if(van) {
      side(sign,front-.61,base+.08,.88,.94,edge-.047,white,Tile.Glass)
      side(sign,back+1.05,base+.14,1.76,.87,edge-.041,white,s.solid.id%2?Tile.Market:Tile.Print)
      side(sign,back+1.04,base+1.127,1.84,.09,edge-.052,0xaf5542)
      block(a,1.38,back+.14,.081,.92,.04,silver)
      if(sign<0) block(0,1.37,back,.04,1.06,.06,iron)
    }
    for (const k of [-1, 1]) {
      const dz = sign * (end - (bus ? 1.8 : 0.77))
      const r = bus ? 0.47 : 0.33
      nearby.tube(p(k * (edge - 0.2),r,dz), p(k * (edge + 0.041),r,dz), r, dark, 10, r, true)
      detail.tube(p(k * (edge + 0.04),r,dz), p(k * (edge + 0.064),r,dz), r * 0.57, silver, 8, r * 0.57, true)
      detail.tube(p(k * (edge + 0.066),r,dz), p(k * (edge + 0.076),r,dz), r * 0.28, iron, 7, r * 0.28, true)
      block(k * (edge - 0.28), 0.61, sign * end, 0.39, 0.19, 0.065, sign > 0 ? cream : 0xe6432a, Tile.Luminaire)
    }
    if (bus) {
      block(a * 1.018,0.92,0,0.044,0.17,length - 0.3,cream)
      side(sign,.24,.32,4.5,.48,edge+.024,white,Tile.Pier)
      side(sign,front-2.3,1.88,1.68,.4,edge-.076,white,Tile.Bus)
      if(sign>0) {
        block(0,h+.048,0,width*.75,.096,2.28,silver)
        block(0,h+.108,0,width*.63,.04,1.97,iron)
      }
      solid.quad(p(-b,glass - 0.46,high + sign * 0.1), p(b,glass - 0.46,high + sign * 0.1),
        p(b,glass,high + sign * 0.1), p(-b,glass,high + sign * 0.1), white, Tile.Bus)
    }
  }
  const roofLength = front - back - cut * 1.43
  solid.box(...p(0,h - 0.07,(front + back - cut * 0.57) / 2), d > w ? width - 0.23 : roofLength,
    0.14, d > w ? roofLength : width - 0.23, bus ? cream : paint)
}

export function dress(layers: Layers, f: Site<Fixture>) {
  const { solid, nearby, detail } = layers
  const { x, z, h, w, d, type, solid: { id, min: { y } } } = f
  if (type === 'tree' || type === 'palm') return foliage(layers, f)
  if (type === 'bus' || type === 'van' || type === 'car') return vehicle(layers, f)
  const top = y + h
  if (y > 0) nearby.floor(x, y + 0.049, z, w + 0.37, d + 0.37, 0x504c46, Tile.Terrace)
  if (type === 'access') {
    solid.box(x, y + h / 2, z, w, h, d, 0xd3c39a, Tile.Stucco)
    nearby.box(x,top - 0.06,z,w + 0.17,0.12,d + 0.17,iron)
    nearby.box(x,y + 1.1,z + d / 2,1.24,2.2,0.12,0x286266)
    const px = x + 0.5, pz = z + d / 2 + 0.08
    detail.quad([x - 0.5,y + 0.27,pz], [px,y + 0.27,pz], [px,y + 1.87,pz], [x - 0.5,y + 1.87,pz],
      white, Tile.Breaker)
    nearby.box(x,y + 2.19,z - d / 2,2,0.42,0.08,iron,Tile.Louvre)
    nearby.box(x + w/2 - .22,y+h/2,z-d/2-.04,.15,h,.13,iron)
    const back=z-d/2-.08
    nearby.quad([x - .45,y,back],[x - 1.25,y,back],[x - 1.25,top,back],[x - .45,top,back],silver,Tile.Ladder,1,2)
    nearby.box(x,top-.37,z+d/2,1.77,.11,.74,0x25706b)
    nearby.floor(x,top+.017,z,w-.24,d-.24,white,Tile.Shingle,3,2)
    if(w>5){
      const right=x+w/2+.021
      nearby.quad([right,y+.21,z+2.1],[right,y+.21,z-2.1],[right,top-.21,z-2.1],[right,top-.21,z+2.1],white,Tile.Studio)
      nearby.quad([x+2.38,y+.16,back],[x+.07,y+.16,back],[x+.07,y+1.91,back],[x+2.38,y+1.91,back],white,Tile.Graffiti)
    }
  } else if (type === 'antenna') {
    solid.tube([x,y,z], [x,top,z], w / 2, iron, 6, 0.06, true)
    for (let j = 1; j < 5; j++) {
      const yy = top - j * 0.85, len = j * 0.32
      nearby.box(x, yy, z, len * 2, 0.07, 0.1, silver)
      detail.box(x - len, yy, z, 0.06, 0.07, 0.8, silver)
      detail.box(x + len, yy, z, 0.06, 0.07, 0.8, silver)
    }
    for (const sign of [-1, 1]) {
      nearby.tube([x,y + h * 0.5,z], [x + sign * 1.47,y,z + 1.48], 0.013, dark, 3)
    }
    solid.box(x, top, z, 0.26, 0.25, 0.26, 0xff4524,Tile.Luminaire)
  } else if (type === 'tank') {
    const r = w / 2
    solid.tube([x,y + 0.51,z], [x,top - 0.12,z], r * 0.94, id % 3 ? 0x539391 : 0x597894, 14, r)
    for (const yy of [y + 0.51,top - 0.12]) {
      solid.tube([x,yy - 0.02,z], [x,yy + 0.12,z], r * 1.03, iron, 14, r * 1.03, true)
    }
    for (const t of [0.39, 0.61, 0.83])
      nearby.tube([x,y + h * t,z], [x,y + h * t + 0.06,z], r * 1.01, silver, 12)
    for (const i of [-1,1]) for (const j of [-1,1])
      nearby.box(x + i * r * 0.59,y + 0.25,z + j * r * 0.59,0.16,0.5,0.16,iron)
    nearby.tube([x + r, y, z], [x + r,top - 0.41,z], 0.09, iron)
    nearby.tube([x,top,z],[x,top+.085,z],r*.62,silver,12,r*.62,true)
    nearby.tube([x+r,top-.4,z],[x+r*.76,top-.4,z],.12,iron,6)
    for(const sign of [-1,1]){
      const radius = r * .985
      nearby.quad([x-sign*.36,y+h*.38,z+sign*radius],[x+sign*.36,y+h*.38,z+sign*radius],
        [x+sign*.36,y+h*.63,z+sign*radius],[x-sign*.36,y+h*.63,z+sign*radius],white,Tile.Number)
    }
  } else if (type === 'vent') {
    solid.box(x,y + h / 2,z,w,h,d,0xcad0c8,Tile.Louvre)
    solid.floor(x,top + 0.014,z,w - 0.26,d - 0.26,iron,Tile.Grate)
    for (const sign of [-1, 1]) nearby.box(x + sign * (w / 2 - 0.09),y + h / 2,z,0.18,h + 0.03,d + 0.04,silver)
    for(const side of [-1,1]) {
      const u=x+side*w*.22
      nearby.tube([u,top+.02,z],[u,top+.045,z],w*.181,dark,14,w*.181,true)
      nearby.tube([u,top+.046,z],[u,top+.061,z],w*.043,silver,8,w*.043,true)
      for (let i=0;i<5;i++) {
        const t=TAU*i/5
        detail.floor(u+Math.sin(t)*w*.108,top+.057,z+Math.cos(t)*w*.108,w*.043,w*.12,iron,Tile.Plain,1,1,t)
      }
    }
  } else if(type === 'planter') {
    solid.box(x,y+h*.28,z,w,h*.56,d,0xb8653e,Tile.Marble,2)
    nearby.box(x,y+h*.55,z,w+.1,.13,d+.08,0xa55a3d)
    nearby.floor(x,y+h*.65,z,w-.09,d-.1,0x473026,Tile.Asphalt)
    for(let i=0;i<6;i++){
      const u=x-w*.4+i*w*.16
      nearby.floor(u,top-.01,z,.96,.92,0xc7d688,Tile.Canopy,1,1,i*.48)
      for(const k of [-1,1]) {
        const b=z+k*.28
        solid.quad([u-k*.51,y+.27,b],[u+k*.51,y+.27,b],[u+k*.51,top+.36,b],[u-k*.51,top+.36,b],
          i===1 ? 0xe1b75b : 0xbcfa9b,Tile.Canopy)
      }
    }
  } else if(type === 'relay'){
    solid.box(x,y+h*.48,z,w,h*.96,d,0x628a85,Tile.Louvre)
    nearby.box(x,top-.046,z,w+.055,.092,d+.055,iron)
    for(const sign of [1,-1]){
      const b=z+sign*(d/2+.017)
      for(let i=0;i<3;i++){
        const u=x+(i-1)*w/3, a=u-w*.15*sign, end=u+w*.15*sign
        nearby.quad([a,y+.13,b],[end,y+.13,b],[end,top-.11,b],[a,top-.11,b],white,Tile.Breaker)
        detail.box(u,top-.18,b+.021*sign,.35,.044,.055,i===1?0xcd5429:0xfab240)
      }
    }
    detail.floor(x,top+.013,z,w*.86,d*.64,silver,Tile.Grate)
  } else if(type === 'solar'){
    for(const sign of [-1,1]){
      const a=x+sign*w*.5
      nearby.tube([a,y,z-d*.36],[a,top-.12,z-d*.36],.06,iron,4)
      nearby.tube([a,y+.11,z+d/2],[a,top,z-d/2],.06,silver,4)
    }
    const a=x-w/2,b=x+w/2,r=z-d/2,f=z+d/2
    solid.quad([a,y+.13,f],[b,y+.13,f],[b,top,r],[a,top,r],white,Tile.Blueprint,2)
    solid.quad([b,y+.11,f],[a,y+.11,f],[a,top-.02,r],[b,top-.02,r],iron)
    solid.box(x,top*.5+y*.5,r+.03,w,h,.09,iron)
  } else if(type === 'rack'){
    for(const s of [-1,1]){
      const u=x+s*w*.5
      solid.tube([u,y,z],[u,top,z],.053,silver)
      nearby.tube([u,top,z-d*.5],[u,top,z+d*.5],.057,iron)
    }
    for(const s of [-1,1]) {
      const b = z+s*d*.47
      nearby.tube([x-w/2,top,b],[x+w/2,top,b],.023,iron,4)
      for(let i=0;i<3;i++){
        const u=x+(i-1)*w*.315
        const a=u-.38*s, end=u+.38*s
        const low=y+.28+(i%2)*.35
        const tile=i===2?Tile.Flag:Tile.Stucco
        const color=i===2?white:paints[(id+i)%paints.length]
        for(const flip of [-1,1]){
          const left=flip===1?a:end,right=flip===1?end:a
          solid.quad([left-.06,low,b+.09],[right-.06,low,b+.09],[right,top,b],[left,top,b],color,tile)
        }
        detail.box(a+.13*s,top,b,.057,.1,.06,0xf9b32e)
        detail.box(end-.13*s,top,b,.057,.1,.06,0xf9b32e)
      }
    }
  } else if (type === 'cargo' || type === 'power') {
    const color = type === 'cargo' ? paints[id % paints.length] : silver
    solid.box(x,h / 2,z,w,h,d,color,type === 'cargo' ? Tile.Container : Tile.Breaker)
    solid.floor(x,h + 0.012,z,w - 0.15,d - 0.13,color,Tile.Corrugated,2)
    for (const sign of [-1,1]) for (const end of [-1,1])
      nearby.box(x + sign * (w / 2 - 0.05),h / 2,z + end * (d / 2 - 0.05),0.14,h + 0.015,0.14,iron)
  } else if (type === 'bench') {
    const side=x%40 < -20 ? -1 : 1
    solid.box(x,0.47,z,w,0.13,d,0x98603e)
    nearby.floor(x,.541,z,w-.04,d-.03,white,Tile.Wood,.5,1)
    for(let i=0;i<2;i++) solid.box(x+side*.3,.63+i*.16,z,.11,.12,d,0xc78550)
    for (const i of [-1, 1]){
      nearby.box(x,0.23,z + i * 1.2,0.53,0.47,0.15,iron)
      detail.box(x+side*.3,.49,z+i*1.2,.08,.74,.1,iron)
      detail.box(x,.72,z+i*1.2,.61,.065,.13,iron)
      detail.box(x-side*.28,.59,z+i*1.2,.065,.26,.09,iron)
    }
  } else if (type==='bin') {
    const r=w/2
    solid.tube([x,.025,z],[x,h-.14,z],r*.86,id%2 ? 0x1e6462 : 0x954735,8,r,true)
    nearby.tube([x,h-.23,z],[x,h-.15,z],r+.018,0xf4ad3b,8)
    nearby.tube([x,h-.14,z],[x,h,z],r+.021,iron,8,r*.9,true)
    nearby.tube([x,h,z],[x,h+.012,z],r*.58,dark,8,r*.58,true)
    nearby.tube([x,.05,z],[x,.13,z],r*.92,iron,8)
  } else if(type==='lamp') {
    solid.tube([x,0,z],[x,h-.78,z],.15,iron,8,.085)
    nearby.tube([x,.03,z],[x,.58,z],.22,iron,8,.18,true)
    for(const yy of [.66,.91,1.14]) nearby.tube([x,yy,z],[x,yy+.12,z],.157,0xe8a33d,8)
    solid.tube([x,h-.8,z],[x-1.31,h,z],.091,iron)
    solid.box(x-1.67,h-.06,z,1.21,.16,.45,iron)
    nearby.box(x-1.79,h-.15,z,.79,.094,.35,0xffe397,Tile.Luminaire,1,1,true)
    nearby.box(x-.18,3.21,z,.51,1.25,.32,iron)
    for(const sign of [-1,1]) {
      const px=x-.18
      for(let i=0;i<3;i++){
        const yy=3.59-i*.38
        detail.tube([px,yy,z+sign*.16],[px,yy,z+sign*.204],.14,
          (id+i)%3===0?[0xf14923,0xffb83d,0x38ce86][i]:dark,8,.13,true,Tile.Luminaire)
        detail.box(px,yy+.166,z+sign*.19,.32,.045,.193,dark)
      }
    }
  }
}
