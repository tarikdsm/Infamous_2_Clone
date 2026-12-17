import { Vector3 } from 'three'
import type { CityLayout, Queries } from '../contracts.ts'
import { blockGrid, randomStream } from '../city/layout.ts'

const tau = 2*Math.PI
const halfPi = Math.PI/2
const step = .42

export type Walk = {
  path: Float32Array
  samples: number
  length: number
  cx: number
  cz: number
  walkers: Person[]
}

export type Person = {
  walk: Walk
  d: number
  position: Vector3
  tangent: Vector3
  direction: number
  speed: number
  sprint: number
  effort: number
  yaw: number
  phase: number
  avoid: number
  shift: number
  size: Vector3
  kind: number
  colors: number
  seed: number
}

function circuit(world: Queries, cx: number, cz: number, r: number): Walk | null {
  const curve = .97, straight = 2*(r-curve)
  const edge = straight+halfPi*curve
  const length = edge*4, samples = Math.ceil(length/step)
  const position = new Vector3()
  const path = new Float32Array(samples*4)
  for (let i=0; i<samples; i++) {
    const d = i/samples*length
    const side = Math.min(3,Math.floor(d/edge)), t = d - side*edge
    const a = Math.max(0,(t-straight)/curve)
    const u = r - curve + curve*Math.cos(a), v = Math.min(t,straight) - straight*.5 + curve*Math.sin(a)
    const x = cx + (side===0 ? u : side===1 ? -v : side===2 ? -u : v)
    const z = cz + (side===0 ? v : side===1 ? u : side===2 ? -v : -u)
    position.set(x,0,z)
    // The margin includes shoulder width, lateral avoidance and error between samples.
    if (!world.canStand(position,.635,2.08) || world.groundAt(x,z,.05)?.y !== 0) return null
    path[4*i] = x
    path[4*i+1] = z
    path[4*i+2] = -Math.sin(side*halfPi+a)
    path[4*i+3] = Math.cos(side*halfPi+a)
  }
  return {path,samples,length,cx,cz,walkers:[]}
}

export function sample(w: Walk, d: number, p: Vector3, tangent: Vector3, shift = 0) {
  const t = d*w.samples/w.length
  const i = Math.floor(t), f = t-i, j = (i+1)%w.samples
  const path = w.path, a = i*4, b = j*4
  const x = path[a]*(1-f)+path[b]*f
  const z = path[a+1]*(1-f)+path[b+1]*f
  tangent.set(path[a+2]*(1-f)+path[b+2]*f,0,path[a+3]*(1-f)+path[b+3]*f).normalize()
  p.set(x+shift*tangent.z,.014,z-shift*tangent.x)
}

export function populate(layout: CityLayout, world: Queries): Person[] {
  const people: Person[] = []
  const random = randomStream(56391)
  const bounds = layout.bounds
  function residents(w: Walk, n: number) {
    const offset = random()
    const pace = 1.04+random()*.38
    const direction = random()<.5 ? -1 : 1
    for (let i=0;i<n;i++) {
      const d = ((i+offset+random()*.26)/n%1)*w.length
      const position = new Vector3(), tangent = new Vector3()
      sample(w,d,position,tangent)
      const height = .918+random()*.151, width = height*(.86+random()*.3)
      const kind = Math.floor(random()*4)
      const dir = i%3 === 1 ? -direction : direction
      people.push({
        walk:w,d,position,tangent,direction:dir,speed:pace+random()*.23,
        sprint:0,effort:1,yaw:Math.atan2(-dir*tangent.x,-dir*tangent.z),
        phase:random()*tau,avoid:0,shift:0,size:new Vector3(width,height,.3*width+.7*height),
        kind,colors:Math.floor(random()*16),seed:random()*tau,
      })
      w.walkers.push(people[people.length-1])
    }
  }
  for (const x of blockGrid) for (const z of blockGrid) {
    if (x-14 < bounds.minX || x+14 > bounds.maxX || z-14 < bounds.minZ || z+14 > bounds.maxZ) continue
    const central = Math.abs(x)<=60 && Math.abs(z)<=60
    const market = x===-20 && z===20, park = x===-100 && z===100
    const print = x===-20 && z===60
    for (const r of [13.02,13.25,12.89,13.38,13.84,14.24]) {
      // The print shop reaches further toward the avenue. Shift this loop clear of the wall.
      const w = print ? circuit(world,x+.76,z,r+.29) : circuit(world,x,z,r)
      if (!w) continue
      residents(w,market || park ? 8 : central ? 6 : 2+Math.floor(random()*3))
      break
    }
    if (market || park) {
      const inner = circuit(world,x,z,9.24)
      if (inner) residents(inner,market ? 6 : 3)
    }
  }
  return people
}

export function stroll(p: Person, dt: number, player: Vector3, danger: boolean, rush: boolean) {
  const dx = p.position.x-player.x, dz = p.position.z-player.z
  const dist2 = dx*dx+dz*dz
  const near = Math.abs(player.y)<3.3
  const alert = near && ((danger && dist2<260) || (rush && dist2<31))
  if (alert) {
    const away = dx*p.tangent.x + dz*p.tangent.z
    if (Math.abs(away)>.43) p.direction = away<0 ? -1 : 1
    p.avoid = 1.43+.47*Math.cos(p.seed)
  } else p.avoid = Math.max(0,p.avoid-dt)
  p.sprint += ((p.avoid>0 ? 1 : 0)-p.sprint)*(1-Math.exp(-dt*6.8))
  // Keep to opposite sides on the same loop. Step outward from the player at close range.
  const yieldSide = dx*p.tangent.z - dz*p.tangent.x
  const target = near && dist2<2.56 ? (yieldSide<0 ? -.28 : .28) : .249*p.direction
  p.shift += (target-p.shift)*(1-Math.exp(-dt*9.2))
  const w = p.walk
  let advance = p.speed+3.36*p.sprint
  for (let i=0;i<w.walkers.length;i++) {
    const other=w.walkers[i]
    if (other===p || other.direction!==p.direction) continue
    let gap = p.direction*(other.d-p.d)
    if (gap<0) gap+=w.length
    if (gap<2) advance=Math.min(advance,Math.max(0,(gap-.65)*3.7))
  }
  const speed = advance*p.direction
  p.effort+=(Math.min(1,advance/.94)-p.effort)*(1-Math.exp(-dt*11))
  p.d = (p.d + dt*speed + w.length)%w.length
  sample(w,p.d,p.position,p.tangent,p.shift)
  p.phase = (p.phase + dt*tau*Math.abs(speed)/(p.size.y*(1.38+1.11*p.sprint)))%tau
  const heading = Math.atan2(-p.direction*p.tangent.x,-p.direction*p.tangent.z)
  const delta = heading-p.yaw
  p.yaw += Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*16))
}
