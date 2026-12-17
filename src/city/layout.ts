import { Vector3 } from 'three'
import { ledges } from './facade.ts'
import { extendHarbor } from './port.ts'
import { extendBridge } from './bridge-plan.ts'
import { extendHighline } from './highline.ts'
import { extendStation } from './estacao-plan.ts'
import type { CityLayout, Landmark, Solid, SolidKind } from '../contracts.ts'

export type Style = 'print' | 'hotel' | 'shop' | 'flat' | 'mill' | 'clock' | 'market' | 'office' | 'beacon'
export type Fixture = 'access' | 'vent' | 'tank' | 'antenna' | 'palm' | 'tree' | 'bus' | 'car' | 'van' | 'cargo' | 'bench' | 'power' | 'planter' | 'solar' | 'rack' | 'relay' | 'bin' | 'lamp'
export interface Site<T> {
  type: T
  solid: Solid
  x: number
  z: number
  w: number
  d: number
  h: number
}
export interface Plan {
  layout: CityLayout
  buildings: Site<Style>[]
  fixtures: Site<Fixture>[]
}

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const streetGrid = [-160, -120, -80, -40, 0, 40, 80, 120, 160]
export const blockGrid = streetGrid.slice(1).map(s => s - 20)

/** Outer sectors include the eight-metre quays beyond the street centre. */
export function sectorCenter(position: number) {
  return Math.min(140,Math.max(-140,Math.floor(position / 40) * 40 + 20))
}

export function planCity(): Plan {
  const rng = randomStream(944)
  const buildings: Site<Style>[] = []
  const fixtures: Site<Fixture>[] = []
  const layout: CityLayout = {
    spawn: new Vector3(-8, 10, 54), waterY: -2.6,
    bounds: { minX: -168, minZ: -168, maxX: 168, maxZ: 168 },
    solids: [], wires: [], poles: [], landmarks: [],
  }
  const { solids, wires, poles, landmarks } = layout
  let id = 0
  function site<T extends string>(type: T, kind: SolidKind, x: number, z: number,
    w: number, d: number, h: number, y = 0): Site<T> {
    const solid: Solid = {
      id: ++id, kind, climbable: true,
      min: new Vector3(x - w / 2, y, z - d / 2), max: new Vector3(x + w / 2, y + h, z + d / 2)
    }
    solids.push(solid)
    return { solid, type, x, z, w, d, h }
  }
  function fixture(type: Fixture, x: number, z: number, w: number, d: number, h: number, y = 0) {
    const kind: SolidKind = y > 0 ? 'roof' : type === 'tree' || type === 'palm' ? 'tree'
      : ['car', 'bus', 'van'].includes(type) ? 'vehicle' : 'prop'
    const object=site(type, kind, x, z, w, d, h, y)
    if (type==='relay' || type==='power') object.solid.energized=true
    fixtures.push(object)
  }
  function building(type: Style, x: number, z: number, w: number, d: number, h: number, y = 0) {
    buildings.push(site(type, 'building', x, z, w, d, h, y))
  }
  function landmark(kind: Landmark['kind'], id: string, name: string, x: number, y: number, z: number, radius = 10) {
    landmarks.push({ kind, id, name, pos: new Vector3(x, y, z), radius })
  }
  site('quay', 'ground', 0, 0, 336, 336, 7, -7)
  landmark('start', 'grafica', 'Gráfica Estrela', -8, 10, 54, 5)
  landmark('arena', 'mercado', 'Largo do Mercado', -20, 0, 20, 13)
  landmark('arena', 'docas', 'Pátio das Docas', 100, 0, -100, 13)
  landmark('arena', 'usina', 'Praça da Usina', 60, 0, 100, 13)
  landmark('lookout', 'relogio', 'Torre do Relógio', -24, 29, -20, 5)
  landmark('lookout', 'mirante', 'Mirante Aurora', -100, 62, -60, 6)
  landmark('port', 'farol', 'Farol de Âmbar', -60, 21, -140, 6)
  landmark('park', 'jardim', 'Jardim das Palmeiras', -100, 0, 100)
  landmark('district', 'estaleiro', 'Estaleiro Leste', 140, 0, -60)
  landmark('district', 'mare', 'Avenida da Maré', 0, 0, -80)

  // A square lattice shifted onto the sidewalks. Branches start just above the
  // lip, allowing for the radius of a body overhanging the horizontal slab.
  const nodes = new Map<number, Vector3>()
  function connect(a: Vector3, b: Vector3, sag: number) {
    wires.push({ id: wires.length + 1, a, b, sag })
  }
  for (let j = -4; j <= 3; j++) {
    for (let i = -3; i <= 4; i++) {
      const x = i * 40 - 5.5, z = j * 40 + 5.5
      const y = 10 + (j >= 2 ? (j - 1) * 2 : j < -1 ? -1 : 0) + Math.max(0, Math.abs(i) - 1) * 1.5
      const p = new Vector3(x, y, z)
      nodes.set(j * 10 + i, p)
      poles.push({ id: ++id, base: new Vector3(x, 0, z), height: y, radius: 0.17 })
      if (i > -3) connect(nodes.get(j * 10 + i - 1)!, p, 1.05)
      if (j > -4) connect(p, nodes.get(j * 10 + i - 10)!, 0.95)
    }
  }

  function branch(x: number, z: number, y: number) {
    const p = nodes.get((z - 20) / 4 + (x + 20) / 40)!
    connect(new Vector3(x + 12, y + 0.08, z - 12), p, 0.06)
  }

  function palm(x: number, z: number) {
    fixture('palm', x, z, 0.46, 0.46, 5.3 + rng() * 2.7)
  }
  function courtyard(x: number, z: number, industrial: boolean) {
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1]) {
        if (industrial) fixture('cargo', x + dx * 8, z + dz * 11.8, 6, 2.5, 2.6)
        else palm(x + dx * 11.4, z + dz * 11.4)
      }
      if (industrial) fixture('power', x + dx * 12.2, z, 2.2, 4.8, 2.4)
      else fixture('bench', x + dx * 11.6, z, 0.7, 3.4, 0.85)
    }
  }

  function apartments(x: number, z: number, w: number, d: number, tall: boolean) {
    const type: Style = tall ? rng() < 0.5 ? 'hotel' : 'office' : rng() < 0.58 ? 'flat' : 'shop'
    const h = tall ? 18 + Math.floor(8 * rng()) * 3 : 7 + Math.floor(5 * rng()) * 3
    building(type, x, z, w, d, h)
    const terrace = w > 14 && d > 14 && tall
    if (terrace) building(type, x, z, w - 4, d - 4, 6, h)
    const y = terrace ? h + 6 : h
    const ox = Math.min(4.5, w * 0.17), oz = Math.min(4.5, d * 0.17)
    if (rng() < 0.6) fixture('access', x - ox, z + oz, 3.5, 3.1, 2.6, y)
    fixture(tall ? 'vent' : 'tank', x + ox, z - oz, 2.2, 2.2, tall ? 1.2 : 2.25, y)
    if (tall && rng() < 0.4) fixture('antenna', x - ox, z - oz, 0.35, 0.35, 6, y)
  }

  // Reserve sight lines from the first roof. Taller blocks frame the bay.
  for (const x of blockGrid) for (const z of blockGrid) {
    if (x === -20 && z === 60) {
      building('print', -18.75, 60, 24.5, 24, 10)
      fixture('access', -25, 65, 6, 5, 3.3, 10)
      fixture('vent', -24, 54, 3.5, 2.5, 1.3, 10)
      fixture('tank', -16, 67, 3, 3, 3.4, 10)
      fixture('antenna', -27, 51, 0.2, 0.2, 7, 10)
      branch(x, z, 10)
    } else if (x === -20 && z === 20) {
      courtyard(x, z, false)
    } else if (x === 100 && z === -100 || x === 60 && z === 100 || x === 140 && z === -60) {
      courtyard(x, z, true)
    } else if (x === -100 && z === 100) {
      courtyard(x, z, false)
      for (const dx of [-1, 1]) for (const dz of [-1, 1])
        fixture('tree', x + 7 * dx, z + 6 * dz, 0.75, 0.75, 5.3)
    } else if (x === -20 && z === -20) {
      building('shop', x, z, 24, 24, 11)
      building('clock', -24, z, 8, 8, 18, 11)
      fixture('vent', -12, -28, 2.4, 2.4, 1.4, 11)
    } else if (x === 20 && z === 20) {
      building('market', 20, 20, 23, 24, 11)
      building('market', 20, 20, 12, 21, 3, 11)
    } else if (x === -100 && z === -60) {
      building('office', x, z, 24, 22, 12)
      building('office', x, z, 17, 16, 40, 12)
      building('office', x, z, 12, 11, 10, 52)
      fixture('antenna', x - 4, z - 3, 0.35, 0.35, 12, 62)
    } else if (x === -60 && z === -140) {
      building('beacon', x, z, 15, 15, 6)
      building('beacon', x, z, 7, 7, 15, 6)
      palm(x + 10, z + 10)
      palm(x - 11, z + 5)
    } else if ((x === 20 && z === 60) || (x === -60 && z === -20)
      || (x === 60 && z === 20) || (x === 100 && z === -60) || (x === -100 && z === -100)
      || (x === -20 && z === 100) || (x === -20 && z === -100)) {
      const h = nodes.get((z - 20) / 4 + (x + 20) / 40)!.y
      building(x > 80 ? 'mill' : 'shop', x, z, 24.5, 24, h)
      fixture('access', x - 6, z + 3, 4.1, 4, 2.7, h)
      fixture('tank', x - 3, z - 6, 2.7, 2.7, 2.8, h)
      branch(x, z, h)
    } else if (x >= 100 && z <= 20 || x === 60 && z === 140) {
      building('mill', x, z - 4, 24, 16, 9 + Math.floor(rng() * 3) * 3)
      fixture('cargo', x - 8, z + 8, 6, 2.5, 2.6)
      fixture('cargo', x + 8, z + 8, 6, 2.5, 2.6)
    } else if (x === 20 && z === -20) {
      building('hotel', x, z, 22, 24, 12)
      building('hotel', x + 3, z, 15, 19, 19, 12)
      fixture('access', x + 4, z, 5, 5, 3, 31)
    } else {
      const high = (Math.abs(x) > 35 || z > 70) && Math.abs(z) < 135 && rng() < 0.53
      if (rng() < 0.24) {
        apartments(x, z, 16 + Math.floor(7 * rng()), 20, high)
        palm(x + 10, z - 12)
      } else if (rng() < 0.55) {
        apartments(x - 6.8, z, 10.4, 16 + Math.floor(9 * rng()), high)
        apartments(x + 6.8, z, 10.4, 22, false)
      } else {
        apartments(x, z - 6.8, 23.5, 10.4, high)
        apartments(x, z + 6.8, 14 + Math.floor(11 * rng()), 10.4, false)
      }
    }
  }

  // Parking bays are offset from the two uninterrupted centre lanes.
  for (const road of streetGrid) for (const block of blockGrid) {
    const addVehicle = (alongZ: boolean) => {
      if (rng() > 0.55) return
      const type = rng() < 0.1 ? 'bus' : rng() < 0.2 ? 'van' : 'car'
      const length = type === 'bus' ? 9.6 : type === 'van' ? 5.2 : 4.3
      const width = type === 'bus' ? 2.3 : 1.9
      const offset = road + (rng() < 0.5 ? 2.95 : -2.95)
      const bay = block + (rng() - 0.5) * 11
      fixture(type, alongZ ? offset : bay, alongZ ? bay : offset,
        alongZ ? width : length, alongZ ? length : width, type === 'bus' ? 3.1 : type === 'van' ? 2.3 : 1.5)
    }
    addVehicle(true)
    addVehicle(false)
    if (rng() < 0.73) palm(road + 5.85, block + rng() * 12 - 6)
    if (rng() < 0.56) {
      const offset = rng() * 10 - 5
      // Keep the direct glide from Mirante Aurora clear of the tree crown.
      const x = block === -100 && road === -80 ? -104.8 : block + offset
      fixture('tree', x, road - 6, 0.6, 0.6, 4 + rng() * 1.7)
    }
  }
  // Furnish only clear parts of the outer terraces. Leave a continuous
  // running lane around the edge and generous clearance at each arrival.
  for (const b of buildings) {
    const { x, z, w, d, solid } = b, y = solid.max.y
    if (w < 9 || d < 9 || ['clock','beacon'].includes(b.type)) continue
    const n = b.type === 'print' ? 2 : w > 15 && d > 15 ? 3 : 1
    for (let i = 0; i < n; i++) {
      const type = b.type === 'print' ? (i === 0 ? 'relay' : 'planter')
        : b.type === 'mill' ? 'solar' : (['planter','solar','rack','relay'] as const)[(solid.id + i) % 4]
      const [width, depth, height] = { solar: [4,2.55,0.76], planter: [3.6,1.08,0.76],
        rack: [2.95,0.81,1.65], relay: [2.3,1.4,1.56] }[type]
      const px = b.type === 'print' ? i === 0 ? -14.2 : -18.2
        : x + (i === 1 ? 1 : -1) * (w / 2 - width/2 - 1.8)
      const pz = b.type === 'print' ? 50.6 : z + (i === 0 ? -1 : 1) * (d / 2 - depth/2 - 1.85)
      if (solids.some(s => s.min.y < y + height && s.max.y > y &&
        s.min.x < px + width/2 + 0.8 && s.max.x > px - width/2 - 0.8 &&
        s.min.z < pz + depth/2 + 0.8 && s.max.z > pz - depth/2 - 0.8)) continue
      fixture(type,px,pz,width,depth,height,y)
    }
  }
  for (const x of streetGrid) for (const z of streetGrid) {
    if (x<160 && z>-160 && (x===0 || z===0 || (x+z)%80===0)) {
      fixture('lamp',x+5.46,z-5.46,.29,.29,5.88)
    }
    if(x>-160 && z<160 && !(x===0 && z===40) && (x===0 || rng()<.43))
      fixture('bin',x-5.04,z+8.36,.68,.68,1.06)
  }
  for(const x of [-20,-100]){
    const z=x===-20?20:100
    for(const side of [-1,1]) fixture('bin',x+side*11.6,z+side*2.65,.63,.63,1.03)
  }
  // Keep every existing city identifier stable, including the original wire branches.
  extendHarbor(layout,()=>++id,nodes)
  ledges(buildings,(x,z,w,d,h,y)=>site('ledge','facade',x,z,w,d,h,y))
  extendBridge(layout,()=>++id)
  extendHighline(layout,()=>++id)
  extendStation(layout,()=>++id)
  return { layout, buildings, fixtures }
}

export function createCityLayout(): CityLayout {
  return planCity().layout
}
