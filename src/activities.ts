import { Vector3 } from 'three'
import type { Landing } from './free.ts'
import type { CityLayout, Landmark, Queries } from './contracts.ts'
import { type Save, syncProgress, writeSave } from './save.ts'

export interface Gate { pos: Vector3; radius: number; yaw: number; tip: string }
export interface Route {
  id: string
  name: string
  summary: string
  start: Landmark
  gates: Gate[]
  gold: number
}
export interface Cell {
  kind: 'cell'
  id: string
  name: string
  pos: Vector3
  readonly collected: boolean
}
export type ActivityEvent =
  | { type: 'cell'; cell: Cell }
  | { type: 'gate'; gate: Gate; index: number }
  | { type: 'finish'; route: Route; elapsed: number; personalBest: boolean }

export function timeString(time: number) {
  const n = Math.floor(Math.max(0, time) * 100)
  return Math.floor(n/6000).toString().padStart(2,'0') + ':' +
    (Math.floor(n/100)%60).toString().padStart(2,'0') + ',' + (n%100).toString().padStart(2,'0')
}
export function splitString(delta: number) {
  if (Math.abs(delta)<.005) return 'No mesmo tempo'
  return Math.abs(delta).toFixed(2).replace('.',',')+' s '+(delta<0?'à frente':'atrás')
}
export function bearing(a: Vector3, b: Vector3) {
  return Math.atan2(b.x-a.x,a.z-b.z)
}
export class Activities {
  readonly cells: Cell[] = []
  readonly routes: Route[]
  readonly events: ActivityEvent[] = []
  running: Route | null = null
  selected: Route
  elapsed = 0
  current = 0
  started = false
  waypoint: Landing | Cell | null = null
  constructor(map: CityLayout, world: Queries, readonly save: Save) {
    const start = map.landmarks.find(p => p.kind === 'start')!
    const lookout = map.landmarks.find(p => p.id === 'mirante')!
    const pole = (x: number, z: number) => {
      const p = map.poles.find(p => p.base.x === x && p.base.z === z)!
      return p.base.clone().setY(p.base.y+p.height)
    }
    const gates = (spawn: Landmark, points: [Vector3, string, number?][]): Gate[] =>
      points.map(([pos,tip,radius], i) => ({
        pos, radius: radius ?? 2.25, tip, yaw: bearing(i ? points[i-1][0] : spawn.pos,pos),
      }))
    this.routes = [
      {
        id: 'reta', name: 'Reta da Maré', summary: 'Mantenha a direção e acelere nos fios até o cais.', gold: 13.2, start,
        gates: gates(start,[
          [pole(-5.5,45.5),'Siga a faixa no telhado'],
          [pole(-5.5,5.5),'Acelere pela avenida'],
          [pole(-5.5,-34.5),'Continue em frente'],
          [pole(-5.5,-74.5),'Mantenha o embalo'],
          [pole(-5.5,-114.5),'Último trecho'],
          [pole(-5.5,-154.5),'Atravesse o arco final'],
        ]),
      },
      {
        id: 'circuito', name: 'Circuito do Porto', summary: 'Troque de linha nos cruzamentos e complete o circuito.', gold: 30, start,
        gates: gates(start,[
          [pole(-5.5,45.5),'Entre no cabo'],
          [pole(-5.5,5.5),'No poste, vire à direita'],
          [pole(34.5,5.5),'Siga para leste'],
          [pole(74.5,5.5),'No poste, vire para norte'],
          [pole(74.5,-34.5),'Siga para norte'],
          [pole(74.5,-74.5),'Vire para oeste no poste'],
          [pole(34.5,-74.5),'Passe sobre as docas'],
          [pole(-5.5,-74.5),'Vire para sul'],
          [pole(-5.5,-34.5),'Volte à torre'],
          [pole(-5.5,5.5),'Passe pelo mercado'],
          [pole(-5.5,45.5),'Atravesse o arco final'],
        ]),
      },
      {
        id: 'farol', name: 'Voo do Farol', summary: 'Desça do Mirante Aurora, atravesse as lajes e escale o farol.', gold: 27, start: lookout,
        gates: gates(lookout,[
          [new Vector3(-100,10.5,-100),'Corra em frente até a cobertura azul',4.6],
          [pole(-85.5,-114.5),'Salte para a linha à direita',3],
          [new Vector3(-60,6,-134),'Plane até a base do farol',4.25],
          [new Vector3(-60,21,-140),'Suba ao mirante do farol',3.25],
        ]),
      },
    ]
    this.selected = this.routes[0]
    const add = (id: string, name: string, p: Vector3) => {
      this.cells.push({ kind:'cell', id, name, pos:p.clone().setY(p.y+1.1), get collected() { return save.cells.includes(id) } })
    }
    const links: [number,number,string][] = [
      [-5.5,5.5,'Fio do Mercado'], [-5.5,-74.5,'Fio da Maré'], [74.5,5.5,'Linha Leste'],
      [-85.5,-34.5,'Linha das Colinas'], [114.5,-114.5,'Fio das Docas'], [-45.5,125.5,'Linha Sul'],
    ]
    for (const [i,[x,z,name]] of links.entries()) {
      add('rede-'+i,name,pole(x,z))
    }
    const caches: [number,number,string][] = [
      [-28,53,'Antena da Gráfica'],[-24,-20,'Torre do Relógio'],[-100,-60,'Mirante Aurora'],
      [-60,-140,'Farol de Âmbar'],[20,20,'Telhado do Mercado'],[20,-20,'Hotel do Centro'],
      [140,100,'Torre da Enseada'],[-140,20,'Torre Oeste'],[-20,100,'Terraço dos Jardins'],
      [100,-60,'Laje do Estaleiro'],[-100,100,'Jardim das Palmeiras'],[140,-140,'Armazém do Cais'],
      [60,140,'Galpão da Usina'],[20,60,'Laje da Vila'],
    ]
    for (const [i,[x,z,name]] of caches.entries()) {
      const p = new Vector3(x,world.groundAt(x,z,120)!.y,z)
      add('porto-'+i,name,p)
    }
  }

  get next() { return this.running?.gates[this.current] }
  /** Sort on opening the chart. Stable row order while the player browses. */
  nearby(position: Vector3) {
    return [...this.cells].sort((a,b) => Number(a.collected)-Number(b.collected) ||
      a.pos.distanceToSquared(position)-b.pos.distanceToSquared(position))
  }
  start(route = this.selected) {
    syncProgress(this.save)
    this.selected = this.running = route
    this.waypoint = null
    this.events.length = this.current = this.elapsed = 0
    this.started = false
    return {pos:route.start.pos, yaw:0}
  }
  cancel() { this.running = null; this.started = false; this.elapsed = this.current = 0 }
  recover() {
    const r = this.running
    if (!r) return null
    if (!this.current) return this.start(r)
    this.elapsed += 2
    const pos = r.gates[this.current-1].pos
    return {pos, yaw:bearing(pos,r.gates[this.current].pos)}
  }
  step(dt: number, feet: Vector3) {
    this.events.length = 0
    if(this.waypoint?.kind==='cell' && this.waypoint.collected) this.waypoint=null
    const route = this.running
    if (route) {
      if (!this.started && route.start.pos.distanceToSquared(feet) > .16 ** 2) this.started = true
      if (!this.started) return
      this.elapsed += dt
      const g = route.gates[this.current]
      if (feet.distanceToSquared(g.pos) > g.radius**2) return
      this.current++
      if (this.current < route.gates.length) {
        this.events.push({type:'gate',gate:g,index:this.current})
      } else {
        syncProgress(this.save)
        const best = this.save.records[route.id]
        let personalBest = !best || this.elapsed < best
        if (personalBest) {
          this.save.records[route.id] = this.elapsed
          writeSave(this.save)
          personalBest = this.save.records[route.id] === this.elapsed
        }
        this.events.push({ type:'finish',route,elapsed:this.elapsed,personalBest })
        this.running = null
        this.started = false
      }
      return
    }
    for(const cell of this.cells) {
      if (Math.abs(cell.pos.x-feet.x)>1.55 || Math.abs(cell.pos.y-feet.y-1.03)>1.6 || cell.collected) continue
      if ((cell.pos.x-feet.x)**2+(cell.pos.z-feet.z)**2>1.55**2) continue
      syncProgress(this.save)
      if (cell.collected) continue
      this.save.cells.push(cell.id)
      if(this.waypoint===cell) this.waypoint=null
      writeSave(this.save)
      this.events.push({type:'cell',cell})
    }
  }
}
