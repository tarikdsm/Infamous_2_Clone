import type { Pole, Wire } from '../contracts.ts'
import { Tile, type Layers, type Point } from './geometry.ts'
import { randomStream } from './layout.ts'
import { drawMast } from './highline.ts'

const cyan = 0x62ffff, tar = 0x132231, teal = 0x1e6066, metal = 0x747e7e
const caution = 0xf9af2f, ivory = 0xf2e5ca, white = 0xffffff

export function drawPole(layers:Layers, pole:Pole) {
  if(pole.base.y>0) return drawMast(layers,pole)
  const {solid,nearby,detail}=layers
  const {base,height,radius,id}=pole
  const { x, z } = base
  const top = height - 0.15
  solid.tube([x,0,z], [x,top,z], radius * 1.13, 0x716759, 9, radius * 0.86, true)
  solid.tube([x,0,z], [x,0.76,z], 0.26, tar, 8, 0.24, true)
  for (const y of [0.72, 1.1, 1.56, top - 1.05]) {
    nearby.tube([x,y,z], [x,y + 0.21,z], radius + 0.027, caution, 9)
  }
  for (const y of [top - 0.73, top - 0.54]) {
    nearby.tube([x,y,z], [x,y + 0.09,z], radius + 0.02, cyan, 8)
  }
  solid.box(x,top - 0.21,z,2.22,0.18,0.25,teal)
  solid.box(x,top - 0.35,z,0.21,0.16,1.68,metal)
  solid.box(x,top - 0.12,z,0.54,0.19,0.52,caution)
  for (const sign of [-1,1]) {
    nearby.tube([x,top - 1,z],[x + sign * 0.92,top - 0.3,z],0.051,metal,4)
    nearby.tube([x,top - 1,z],[x,top - 0.43,z + sign * 0.71],0.041,metal,4)
    for (const y of [top - 0.17,top - 0.08]) {
      nearby.tube([x + sign * 0.94,y,z],[x + sign * 0.94,y + 0.07,z],0.118,cyan,7,0.09,true)
    }
  }
  if (id % 3) {
    nearby.tube([x - 0.47,top - 2.2,z],[x - 0.47,top - 1.15,z],0.37,metal,10,0.36,true)
    detail.tube([x - 0.47,top - 1.19,z],[x - 0.47,top - 1.09,z],0.4,tar,10,0.4,true)
    detail.tube([x - 0.45,top - 1.1,z],[x - 0.96,top - 0.33,z],0.035,tar,4)
    nearby.box(x - 0.37,top - 2.25,z,1,0.1,0.65,teal)
  }
  solid.tube([x,5.3,z],[x + 1.28,6.1,z],0.071,metal)
  solid.tube([x + 1.28,6.1,z],[x + 2.5,6.1,z],0.071,metal)
  nearby.box(x + 2.53,6.07,z,1.06,0.17,0.5,metal)
  nearby.box(x + 2.53,5.98,z,0.83,0.1,0.43,0xffe5a6,Tile.Luminaire,1,1,true)
  nearby.box(x,3.74,z + 0.19,2.1,0.54,0.12,teal)
  nearby.quad([x - 1,3.5,z+0.27], [x+1,3.5,z+0.27],
    [x+1,3.98,z+0.27], [x-1,3.98,z+0.27], white, x === -5.5 ? Tile.Street : Tile.Way)
  detail.box(x,2.62,z + 0.19,0.38,0.58,0.25,ivory,Tile.Breaker)
  for (let i = 0; i < 3; i++) {
    detail.tube([x + 0.08 * i,0,z + 0.18],[x + 0.08 * i,top - 0.21,z + 0.18],0.031,tar,4)
  }
}

export function drawWire({ solid, nearby, detail }: Layers, { a, b, sag }: Wire) {
  const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz)
  const branch = length < 8
  const steps = branch ? 4 : 16
  function point(t: number, lift = 0, skew = 0): Point {
    return [a.x + dx * t + dz / length * skew,
      a.y - 0.084 + (b.y - a.y) * t - 4 * sag * t * (1 - t) + lift,
      a.z + dz * t - dx / length * skew]
  }
  for (let i = 0; i < steps; i++) {
    const t = i / steps, next = (i + 1) / steps
    solid.tube(point(t), point(next), 0.093, white, 7, 0.093, false, Tile.Cable)
    if (!branch) {
      nearby.tube(point(t,-0.13,0.93), point(next,-0.13,0.93), 0.034, tar, 4)
      nearby.tube(point(t,-0.13,-0.93), point(next,-0.13,-0.93), 0.034, tar, 4)
      detail.tube(point(t,-0.55,-0.81), point(next,-0.55,-0.81), 0.021, tar, 3)
      if (i % 2) {
        nearby.tube(point(t - 0.002), point(t + 0.002), 0.112, i % 4 === 1 ? caution : cyan, 7)
        detail.tube(point(t,-0.13,-0.93),point(t,-0.55,-0.81),0.026,metal,4)
      }
    }
  }
  for (const fraction of [0.58 / length, 1 - 0.58 / length]) {
    const len = 0.19 / length
    solid.tube(point(fraction - len), point(fraction + len), 0.141, caution, 8)
    nearby.tube(point(fraction - 0.52 * len), point(fraction + 0.52 * len), 0.149, tar, 8)
    nearby.tube(point(fraction - 0.27 * len), point(fraction + 0.27 * len), 0.151, cyan, 8)
  }
  if (branch) {
    nearby.floor(a.x, a.y - 0.023, a.z + 0.19, 1.14, 0.44, white, Tile.Warning)
    nearby.floor(a.x, a.y - 0.022, a.z + 0.57, 1.14, 0.3, cyan)
  }
}

export function junction({ solid, detail }: Layers, x: number, z: number) {
  const road = 0x50545a, stripe = 0xe9dfbd
  solid.floor(x,0.007,z,8.8,8.8,road,Tile.Asphalt,2,2)
  for (const sign of [-1,1]) {
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.84, b = 5.72 * sign
      if (Math.abs(z) < 160 || z * sign < 0) detail.floor(x+a,0.035,z+b,0.45,1.78,stripe,Tile.Asphalt)
      if (Math.abs(x) < 160 || x * sign < 0) detail.floor(x+b,0.035,z+a,1.78,0.45,stripe,Tile.Asphalt)
    }
    for (const alongZ of [false,true]) {
      if (Math.abs(alongZ ? z : x) === 160 && (alongZ ? z : x) * sign > 0) continue
      function line(u: number, v: number, width: number, length: number, color: number, height = 0.021) {
        solid.floor(x + sign * (alongZ ? u : v),height,z + sign * (alongZ ? v : u),
          alongZ ? width : length,alongZ ? length : width,color,
          Tile.Asphalt, alongZ ? 2 : 3, alongZ ? 3 : 2)
      }
      line(0,12.2,8.8,15.6,road,0.007)
      const lane = alongZ ? 1 : -1
      line(lane*2.1,7.6,3.8,0.21,stripe)
      if ((x + z) % 80 === 0) {
        const turn = (alongZ ? 0 : Math.PI / 2) + (sign < 0 ? Math.PI : 0)
        nearbyRoadStop(detail,x + sign * (alongZ ? 1.67 : 9.04),
          z + sign * (alongZ ? 9.04 : -1.67),turn)
      }
      for (const side of [-1,1]) {
        line(side * 4.13,12.8,0.12,14.4,stripe)
        line(side * 0.15,13.64,0.095,12.72,0xefab39)
        const u = x + sign * (alongZ ? side * 4.51 : 12.2)
        const v = z + sign * (alongZ ? 12.2 : side * 4.51)
        solid.box(u,0.001,v,alongZ?.22:15.6,.092,alongZ?15.6:.22,0xb3aaa0)
        detail.floor(u,.048,v,15.6,.217,white,Tile.Marble,2,1,alongZ ? Math.PI/2 : 0)
        const tx=x + sign * (alongZ ? side*5.12 : 5.84)
        const tz=z + sign * (alongZ ? 5.84 : side*5.12)
        detail.floor(tx,.029,tz,alongZ?.72:1.85,alongZ?1.85:.72,0xf0d690,Tile.Walk)
      }
      line(-2.23,14.2,0.09,2.8,stripe)
      const dx = alongZ ? 3.7 : 8.5, dz = alongZ ? 8.5 : 3.7
      detail.floor(x + sign*dx,0.036,z + sign*dz,0.61,0.68,metal,Tile.Grate)
      const offset = (x+z)%80===0 ? 13.5 : 16.7
      const px=x+sign*(alongZ?-.76:offset), pz=z+sign*(alongZ?offset:-.76)
      detail.floor(px,.016,pz,1.83,1.49,0x40464b,Tile.Asphalt)
      detail.tube([px,.017,pz],[px,.025,pz],.46,0x252e36,14,.46,true)
      detail.tube([px,.026,pz],[px,.035,pz],.39,metal,14,.39,true)
      detail.floor(px,.038,pz,.51,.5,ironColor,Tile.Grid)
    }
  }
}

function nearbyRoadStop(batch: Layers['detail'], x: number, z: number, angle: number) {
  batch.floor(x,.031,z,2.51,1.6,0xebdfc7,Tile.Stop,1,1,angle)
}

export function blockSurface({ solid, nearby, detail }: Layers, x: number, z: number) {
  const market = x === -20 && z === 20, park = x === -100 && z === 100
  const port = x >= 100 && z <= 20 || x === 60 && z >= 100
  solid.floor(x,0.004,z,30.8,30.8,0xbdada0,Tile.Slab,8,8)
  if (market || park) {
    solid.floor(x,0.019,z,27.6,27.6,park ? 0xabc98b : white,park ? Tile.Grass : Tile.Plaza,park?16:5,park?16:5)
    solid.floor(x,0.026,z,19.4,19.4,0xe5be97,Tile.Cobble,3,3)
    nearby.floor(x,.042,z,4.82,4.82,park?0xc6c3ae:0xe6d5ae,Tile.Compass)
    if (park) {
      // Low border plants leave the centre and the stone promenade clear.
      const rng=randomStream(39353)
      for(let i=0;i<540;i++){
        const offset=10+rng()*3.4, across=(rng()-.5)*26.94, sign=i%2?1:-1
        const px=x+sign*(i%4<2 ? offset : across),pz=z+sign*(i%4<2 ? across : offset)
        const t=rng()*Math.PI*2, a=Math.cos(t),b=Math.sin(t)
        const h=.12+rng()*.14
        const tall=i%15===0, width=tall?.34:.22
        const point=(u:number,v:number):Point=>[px+a*width*u-b*v*.24,v,pz+b*width*u+a*v*.24]
        for (const s of [-1,1]) {
          const y=tall?h+.16:h
          detail.quad(point(-s,.02),point(s,.02),point(s,y),point(-s,y),
            tall?white:0xbfd694,tall?Tile.Bromeliad:Tile.Palm,1,1,.58)
        }
      }
    }
    for (const side of [-1,1]) {
      nearby.floor(x + side * 9.4,0.032,z,0.36,19.1,ironColor)
      nearby.floor(x,0.032,z + side * 9.4,19.1,0.36,ironColor)
    }
    for (let i = 0; i < 32; i++) {
      const t = i / 32 * Math.PI * 2
      nearby.floor(x + Math.sin(t) * 7,0.039,z + Math.cos(t) * 7,1.42,0.43,
        i % 2 ? 0x8f4d39 : 0x175854,Tile.Cobble,1,0.25,t)
    }
  } else if (port) {
    solid.floor(x,0.015,z,26,26,0x969897,Tile.Asphalt,5,5)
    for (const side of [-1,1]) {
      nearby.floor(x + side * 10.27,0.026,z,0.49,18,white,Tile.Warning,1,9,Math.PI)
      nearby.floor(x,0.026,z + side * 10,23,0.35,0xfabb42,Tile.Asphalt,6)
    }
  } else {
    for (const sign of [-1,1]) {
      nearby.floor(x + sign * 14.85,0.013,z,0.58,30.2,white,Tile.Plaza,0.4,8)
      nearby.floor(x,0.013,z + sign * 14.85,29,0.58,white,Tile.Plaza,8,0.4)
    }
  }
}
const ironColor = 0x536369
