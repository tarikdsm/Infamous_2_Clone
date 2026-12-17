import type { CityLayout, Landmark } from '../contracts.ts'
import type { Game } from '../game.ts'
import type { Cell, Route } from '../activities.ts'
import { streetGrid } from '../city/layout.ts'

type Ctx = CanvasRenderingContext2D
const gold = '#ffc43e', white = '#fff9e4', blue = '#67f2ff', red = '#ff654d', ink = '#0a1c25'
const tau = Math.PI*2
const extent = 374

function dot(c: Ctx,x: number,y: number,r: number,fill: string,line = ink, width = 1) {
  c.beginPath()
  c.arc(x,y,r,0,tau)
  c.fillStyle=fill
  c.fill()
  if (width>0) { c.strokeStyle=line; c.lineWidth=width; c.stroke() }
}

function arrow(c: Ctx,angle: number,r: number) {
  c.save()
  c.rotate(angle)
  c.scale(r,r)
  c.fillStyle = white
  c.strokeStyle = ink
  c.lineJoin = 'round'
  c.lineWidth = .2
  c.beginPath()
  c.moveTo(0,-1)
  c.lineTo(.74,.86)
  c.lineTo(0,.54)
  c.lineTo(-.74,.86)
  c.closePath()
  c.stroke()
  c.fill()
  c.restore()
}

function atlas(layout: CityLayout) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 1344
  const c = tile.getContext('2d')!
  c.setTransform(4,0,0,4,tile.width/2,tile.height/2)
  c.fillStyle = '#213940'
  c.fillRect(-168,-168,336,336)
  c.fillStyle = '#0c222b'
  for(const i of streetGrid) {
    c.fillRect(-164,i-4,328,8)
    c.fillRect(i-4,-164,8,328)
  }
  for(const s of layout.solids) {
    if(s.kind==='building') {
      const x=s.min.x,z=s.min.z,w=s.max.x-x,d=s.max.z-z
      c.fillStyle = s.max.y>24?'#62777a':s.max.y>13?'#526769':'#465c61'
      c.fillRect(x,z,w,d)
      c.strokeStyle='#82948f'
      c.lineWidth=.41
      c.strokeRect(x,z,w,d)
    }
    if(s.kind==='tree') dot(c,s.min.x,s.min.z,1.73,'#35726b','#214e47',.3)
  }
  c.lineWidth = .44
  c.strokeStyle = '#53b4b9'
  c.beginPath()
  for(const w of layout.wires) { c.moveTo(w.a.x,w.a.z); c.lineTo(w.b.x,w.b.z) }
  c.stroke()
  for(const p of layout.poles) dot(c,p.base.x,p.base.z,.71,'#65d8df',ink,.2)
  return tile
}

export class Radar {
  private tile: HTMLCanvasElement
  private c: Ctx
  private nextUpdate = 0
  constructor(private canvas: HTMLCanvasElement, private game: Game) {
    this.tile = atlas(game.city)
    canvas.width=canvas.height=384
    this.c = canvas.getContext('2d',{alpha:false})!
  }
  private cells(c: Ctx,r: number, chart=false, selected?:Cell) {
    for(const cell of this.game.activities.cells) {
      const {pos,collected}=cell
      if(collected && !selected) continue
      c.save()
      c.translate(pos.x,pos.z)
      if(chart && !selected) {
        // Keep overlapping rewards legible without shifting their true position in the cell view.
        const p=this.game.city.landmarks.find(({pos:p})=>Math.hypot(p.x-pos.x,p.z-pos.z)<11)
        if(p) c.translate(p.pos.x-pos.x+7.1,p.pos.z-pos.z-7.1)
      }
      if(selected===cell) dot(c,0,0,12,'#ffcc3635',collected?blue:gold,1.4)
      c.rotate(Math.PI/4)
      c.lineWidth=.81
      c.strokeStyle=ink
      c.fillStyle=collected?'#53868d':cell===this.game.activities.waypoint?blue:gold
      c.fillRect(-r,-r,r*2,r*2)
      c.strokeRect(-r,-r,r*2,r*2)
      if(collected) dot(c,0,0,1.6,blue,ink,.5)
      c.restore()
    }
  }
  private trail(c: Ctx,r: Route, start: number) {
    c.lineCap = 'round'
    c.lineWidth = 1.85
    c.strokeStyle = gold
    c.beginPath()
    const p = start ? r.gates[start-1].pos : r.start.pos
    c.moveTo(p.x,p.z)
    for(let i=start;i<r.gates.length;i++) {
      const {pos} = r.gates[i]
      c.lineTo(pos.x,pos.z)
    }
    c.stroke()
    for(let i=start;i<r.gates.length;i++) {
      const {pos} = r.gates[i]
      dot(c,pos.x,pos.z,i===start?3:2.1,i===start?gold:ink,gold,.96)
    }
  }
  update(force = false) {
    const g=this.game, c=this.c, a=g.activities, pos=g.player.pos
    if(!force && g.realTime<this.nextUpdate) return
    this.nextUpdate=g.realTime+.033
    const angle=g.camera.yaw, radius=g.battle.active?34:62
    const scale = this.canvas.width/(2*radius)
    c.setTransform(scale,0,0,scale,192,192)
    c.fillStyle=ink
    c.fillRect(-radius,-radius,radius*2,radius*2)
    c.save()
    c.rotate(-angle)
    c.translate(-pos.x,-pos.z)
    c.drawImage(this.tile,-168,-168,336,336)
    if (a.running) this.trail(c,a.running,a.current)
    else {
      for(const arena of g.battle.arenas) {
        const {x,z} = arena.mark.pos
        if(arena.completed) continue
        dot(c,x,z,arena.mark.radius,'#ff604322',arena.active?'#ff5b466e':'#ff7857ad',.8)
        if(!arena.active) dot(c,x,z,3,red)
        for(const unit of arena.units) if(unit.hp>0) dot(c,unit.pos.x,unit.pos.z,1.58,red,ink,.5)
      }
      this.cells(c,1.9)
    }
    const dest = a.waypoint?.pos ?? a.next?.pos
    if(dest) {
      const x=dest.x-pos.x,z=dest.z-pos.z, f = Math.min(1, radius*.88/Math.max(1,Math.hypot(x,z)))
      dot(c,pos.x+x*f,pos.z+z*f,radius*.06,a.next?gold:blue)
    }
    c.restore()
    const r=radius*.89
    const x=-r*Math.sin(angle),y=-r*Math.cos(angle)
    dot(c,x,y,radius*.098,ink,white,0)
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillStyle = white
    c.font='bold '+radius*.148+'px Arial'
    c.fillText('N',x,y+.2)
    c.fillStyle = '#ffeb9a2b'
    c.beginPath()
    c.moveTo(0,0)
    c.arc(0,0,radius*.67,-2.21,-.93)
    c.fill()
    arrow(c,Math.atan2(g.player.facing.x,-g.player.facing.z)-angle,radius*.126)
  }

  /** The full chart and the live minimap use the same projection and the same layout. */
  chart(canvas: HTMLCanvasElement, chosen?: Landmark | Cell, route?: Route) {
    if (canvas.width!==1280) canvas.width=canvas.height=1280
    const c = canvas.getContext('2d')!
    const g=this.game, scale=canvas.width/extent
    c.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
    c.clearRect(-188,-188,376,376)
    c.drawImage(this.tile,-168,-168,336,336)
    c.strokeStyle='#e9fde42e'
    c.lineWidth=.4
    c.strokeRect(-168,-168,336,336)
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='bold 7px Arial'
    c.fillStyle='#94b8b7'
    for(let i=0;i<8;i++) {
      c.fillText(String.fromCharCode(65+i),-140+40*i,-178)
      c.fillText(String(i+1),-178,-140+40*i)
      c.fillText(String(i+1),178,-140+40*i)
    }
    c.font='bold 7px Arial'
    c.fillText('N',178,-178)
    if(route) this.trail(c,route,0)
    const selected=chosen?.kind==='cell'?chosen:undefined
    const list=selected?[]:g.city.landmarks
    for(const [i,p] of list.entries()) {
      const done = g.save.arenas.includes(p.id)
      const fill = done ? blue : p.kind==='arena' ? red : white
      const {x,z}=p.pos
      if (chosen===p || route?.start===p) {
        dot(c,x,z,13,'#ffce4525',gold,1.35)
      }
      dot(c,x,z,7,chosen===p?gold:fill,ink,1.18)
      c.fillStyle=ink
      c.font='bold 8.5px Arial'
      c.fillText(String(i+1),x,z+.35)
    }
    if(!route) this.cells(c,selected?4.45:2.65,true,selected)
    c.translate(g.player.pos.x,g.player.pos.z)
    arrow(c,g.camera.yaw,6.2)
  }
  fromPoint(el: HTMLCanvasElement, x: number,y: number, items: readonly (Cell|Landmark)[]=this.game.city.landmarks) {
    const box=el.getBoundingClientRect()
    const worldX=((x-box.x)/box.width-.5)*extent
    const worldZ=((y-box.y)/box.height-.5)*extent
    let result=-1,best=15
    for(let i=0;i<items.length;i++) {
      const p=items[i].pos
      const distance=Math.hypot(p.x-worldX,p.z-worldZ)
      if(distance<best) {best=distance;result=i}
    }
    return result
  }
}
