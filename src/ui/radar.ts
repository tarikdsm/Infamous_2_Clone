import type { CityLayout, Landmark } from '../contracts.ts'
import type { Landing } from '../free.ts'
import type { Game } from '../game.ts'
import type { Cell, Route } from '../activities.ts'
import { ferryPlan as ferry } from '../ferry/plan.ts'
import { bayRadius } from '../city/port.ts'
import { streetGrid } from '../city/layout.ts'

type Ctx = CanvasRenderingContext2D
const gold = '#ffc43e', white = '#fff9e4', blue = '#67f2ff', red = '#ff654d', ink = '#0a1c25'
// Leave both numbers clickable as the two ships pull alongside. The
// leader and hit test share this offset. World-space pins stay on deck.
const boardingLabel = 15
const tau = Math.PI*2
const full=564, inner=374

function dot(c: Ctx,x: number,y: number,r: number,fill: string|CanvasGradient,line = ink, width = 1) {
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
  tile.width = tile.height = full*3
  const c = tile.getContext('2d')!
  c.setTransform(3,0,0,3,tile.width/2,tile.height/2)
  const sea=c.createRadialGradient(0,0,144,0,0,bayRadius)
  sea.addColorStop(0,'#15434c')
  sea.addColorStop(1,'#0c2d39')
  dot(c,0,0,bayRadius,sea,'#477782',1.1)
  c.save()
  c.clip()
  c.strokeStyle='#77acb516'
  c.lineWidth=.7
  c.beginPath()
  for(let i=-240;i<=240;i+=40) {
    c.moveTo(-bayRadius,i); c.lineTo(bayRadius,i)
    c.moveTo(i,-bayRadius); c.lineTo(i,bayRadius)
  }
  c.stroke()
  c.restore()
  const dock=layout.solids.filter(s=>s.kind==='bridge').sort((a,b)=>a.max.y-b.max.y)
  for(const s of dock) {
    const x=s.min.x,z=s.min.z,w=s.max.x-x,d=s.max.z-z
    c.fillStyle=s.max.y>18?'#b18f62':s.max.y>2?'#727e7a':'#455d5f'
    c.fillRect(x,z,w,d)
    if(w>2 && d>2) {
      c.strokeStyle='#819a94'
      c.lineWidth=.4
      c.strokeRect(x,z,w,d)
    }
  }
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
  private extent=full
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
  private crossing(c: Ctx) {
    const boat=this.game.ferry
    c.save()
    c.translate(0,ferry.z)
    c.strokeStyle='#6ce6f8b3'
    c.lineWidth=1.1
    c.setLineDash([2.9,2.5])
    c.beginPath()
    c.moveTo(ferry.west-11,0)
    c.lineTo(ferry.east+11,0)
    c.stroke()
    c.setLineDash([])
    c.translate(boat.x,0)
    c.fillStyle='#2b7380'
    c.lineWidth=.72
    c.strokeStyle='#b6f5fc'
    c.beginPath()
    c.moveTo(-10,-2)
    c.lineTo(-8,-3.6)
    c.lineTo(8,-3.6)
    c.lineTo(10,-2)
    c.lineTo(10,2)
    c.lineTo(8,3.6)
    c.lineTo(-8,3.6)
    c.lineTo(-10,2)
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle='#a3dae1'
    c.fillRect(1,-1.5,8,3)
    c.scale(boat.direction,1)
    c.fillStyle=gold
    c.beginPath()
    c.moveTo(12,-2.5)
    c.lineTo(15,0)
    c.lineTo(12,2.5)
    c.fill()
    c.restore()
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
    const angle=g.camera.yaw, radius=g.battle.encounter?34:62
    const scale = this.canvas.width/(2*radius)
    c.setTransform(scale,0,0,scale,192,192)
    c.fillStyle=ink
    c.fillRect(-radius,-radius,radius*2,radius*2)
    c.save()
    c.rotate(-angle)
    c.translate(-pos.x,-pos.z)
    c.drawImage(this.tile,-full/2,-full/2,full,full)
    if(pos.z>ferry.z-radius-6 && Math.abs(pos.x+14)<radius+66)this.crossing(c)
    if (a.running) this.trail(c,a.running,a.current)
    else {
      for(const arena of g.battle.encounters) {
        const {x,z} = arena.mark.pos
        if(arena.completed) continue
        if(!arena.mobile) dot(c,x,z,arena.mark.radius,'#ff604322',arena.active?'#ff5b466e':'#ff7857ad',.8)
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
  chart(canvas: HTMLCanvasElement, chosen?: Landing | Cell, route?: Route, arenas=false) {
    if (canvas.width!==1280) canvas.width=canvas.height=1280
    const c = canvas.getContext('2d')!
    const g=this.game
    const compact=(chosen?.kind==='cell' || route || arenas) && Math.max(Math.abs(g.player.pos.x),Math.abs(g.player.pos.z))<174
    const extent=this.extent=compact ? inner : full
    const scale=canvas.width/extent
    const factor=extent/inner
    c.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
    c.clearRect(-extent/2,-extent/2,extent,extent)
    c.drawImage(this.tile,-full/2,-full/2,full,full)
    if(!compact)this.crossing(c)
    c.strokeStyle='#e9fde42e'
    c.lineWidth=.4
    c.strokeRect(-168,-168,336,336)
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='bold 7px Arial'
    c.fillStyle='#b4d2cd'
    c.font='bold '+(compact?7:8.5)+'px Arial'
    for(let i=0;i<8;i++) {
      c.fillText(String.fromCharCode(65+i),-140+40*i,-178)
      c.fillText(String(i+1),-178,-140+40*i)
      c.fillText(String(i+1),178,-140+40*i)
    }
    c.font='bold 7px Arial'
    c.fillText('N',compact?178:240,compact?-178:-240)
    if(route) this.trail(c,route,0)
    const selected=chosen?.kind==='cell'?chosen:undefined
    const free=chosen?.id==='livre'
    if(free) {
      // The unlabelled map doubles as a route planner. Keep the full grid
      // legible even when the atlas is displayed in a 360px-tall window.
      c.beginPath()
      for(const {a,b} of g.city.wires){
        c.moveTo(a.x,a.z)
        c.lineTo(b.x,b.z)
      }
      c.strokeStyle='#61dceda6'
      c.lineWidth=1.12
      c.stroke()
      for(const p of g.city.poles)dot(c,p.base.x,p.base.z,1.94,'#83eef2',ink,.6)
    }
    const list=selected||free?[]:arenas?g.battle.arenas.map(a=>a.mark):g.city.landmarks
    for(const [i,p] of list.entries()) {
      const done = arenas && g.save.arenas.includes(p.id)
      const fill = done ? blue : arenas ? red : white
      const {x}=p.pos
      const z=p===g.boat?p.pos.z+boardingLabel:p.pos.z
      if (p===g.boat) {
        c.strokeStyle=blue
        c.lineWidth=1.26
        c.beginPath()
        c.moveTo(x,p.pos.z)
        c.lineTo(x,z)
        c.stroke()
      }
      if (chosen===p || route?.start===p) {
        dot(c,x,z,12*factor,'#ffce4525',gold,1.35*factor)
      }
      dot(c,x,z,7*factor,chosen===p?gold:fill,ink,1.05*factor)
      c.fillStyle=ink
      c.font='bold '+8.5*factor+'px Arial'
      c.fillText(String(i+1),x,z+.35)
    }
    if(!route && !free && !arenas) this.cells(c,selected?4.45*factor:2.65*factor,true,selected)
    const home=g.returnPoint
    if(home && !route && !selected && !arenas) dot(c,home.pos.x,home.pos.z,4.1,blue,ink,1)
    c.save()
    c.translate(g.player.pos.x,g.player.pos.z)
    arrow(c,g.camera.yaw,6.2*factor)
    c.restore()
    if(free && chosen){
      if(chosen.kind!=='cell')this.highlight(c,chosen,2.75)
      this.cross(c,chosen.pos.x,chosen.pos.z,factor)
    }
  }
  private cross(c:Ctx,x:number,z:number,factor:number) {
    c.save()
    c.translate(x,z)
    c.scale(factor,factor)
    dot(c,0,0,9,'#0f394555',ink,2.9)
    dot(c,0,0,9,'transparent',gold,1.26)
    for(let i=0;i<4;i++) {
      c.fillStyle=ink
      c.fillRect(-1.33,5.5,2.66,10)
      c.fillStyle=gold
      c.fillRect(-.68,6,1.36,9)
      c.rotate(Math.PI*.5)
    }
    dot(c,0,0,1.4,white,ink,.42)
    c.restore()
  }
  private highlight(c:Ctx,at:Landing,size:number) {
    if(at.wireId===undefined)return
    const wire=this.game.city.wires.find(w=>w.id===at.wireId)
    if(!wire)return
    c.beginPath()
    c.moveTo(wire.a.x,wire.a.z)
    c.lineTo(wire.b.x,wire.b.z)
    c.strokeStyle=ink
    c.lineWidth=size*2
    c.stroke()
    c.strokeStyle=gold
    c.lineWidth=size
    c.stroke()
    for(const p of [wire.a,wire.b])dot(c,p.x,p.z,size*1.65,gold,ink,.7*size)
  }
  inset(canvas:HTMLCanvasElement,at:Landing) {
    canvas.dataset.view='chart'
    if(canvas.width!==768) {canvas.width=768;canvas.height=296}
    const c=canvas.getContext('2d')!
    c.setTransform(9,0,0,9,384,148)
    c.fillStyle=ink
    c.fillRect(-43,-17,86,34)
    c.drawImage(this.tile,-full/2-at.pos.x,-full/2-at.pos.z,full,full)
    c.save()
    c.translate(-at.pos.x,-at.pos.z)
    this.crossing(c)
    this.highlight(c,at,.52)
    c.restore()
    this.cross(c,0,0,.32)
  }
  coordinates(el: HTMLCanvasElement,x:number,y:number) {
    const box=el.getBoundingClientRect()
    return {x:((x-box.x)/box.width-.5)*this.extent, z:((y-box.y)/box.height-.5)*this.extent}
  }
  fromPoint(el: HTMLCanvasElement, x: number,y: number, items: readonly (Cell|Landmark)[]=this.game.city.landmarks) {
    const {x:worldX,z:worldZ}=this.coordinates(el,x,y)
    let result=-1,best=items===this.game.city.landmarks?11.5:15
    for(let i=0;i<items.length;i++) {
      const p=items[i].pos
      const distance=Math.hypot(p.x-worldX,items[i]===this.game.boat
        ? Math.max(0,p.z-worldZ,worldZ-p.z-boardingLabel) : p.z-worldZ)
      if(distance<best) {best=distance;result=i}
    }
    return result
  }
}
