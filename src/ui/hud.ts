import { Vector3 } from 'three'
import type { Game } from '../game.ts'
import { linkCost } from '../motion/link.ts'
import { splitString, timeString } from '../activities.ts'
import { key } from './bindings.ts'
import { Hints } from './hints.ts'
import { icon } from './art.ts'
import { Radar } from './radar.ts'
import { Threats } from './threats.ts'
import { qualityNames } from './options.ts'
import { visible } from '../combat/arena.ts'

function label(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text
}
function html(el: HTMLElement, text: string) {
  if (el.dataset.copy === text) return
  el.dataset.copy = text
  el.innerHTML = text
}
function show(el: HTMLElement, value: boolean) {
  if (el.hidden === value) el.hidden = !value
}

const projected = new Vector3()
const clamp = (v: number, max: number) => Math.max(-max,Math.min(v,max))
const ten = (n: number)=>n.toString().padStart(2,'0')

export class Hud {
  readonly radar: Radar
  private hints = new Hints()
  private threats: Threats
  private lastDevice = ''
  private lastNotice = 0
  private lastHealth = -1
  private lastEnergy = -1
  private fpsAge = 0
  private frames = 0
  private timings = new Float32Array(256)
  private warmup: 'cold' | 'painting' | 'done' = 'cold'
  private pieces: Record<string, HTMLElement> = {}
  private targets: HTMLElement[] = []
  private scores: HTMLElement[] = []
  constructor(readonly root: HTMLElement, private game: Game) {
    root.id='hud'
    root.innerHTML = `
      <div class="meters">
        <div class="insignia">${icon('mark')}</div>
        <div class="strips">
          <div class="bar"><i id="health"></i></div>
          <div class="bar charge"><i id="charge"></i></div>
        </div>
        <div id="combo"></div>
      </div>
      <div id="objectives">
        <div id="cells">${icon('cell')} <b id="count"></b><span> / ${game.activities.cells.length}</span></div>
        <div id="mission"><b id="goal"></b><div id="time"></div><div id="split" hidden></div><span id="tip"></span></div>
      </div>
      <div id="nav">
        <div class="compass"><canvas></canvas><i></i></div>
        <div class="district"><b id="location"></b><span id="mapkey"></span></div>
      </div>
      <div id="hint"></div>
      <div id="powers"><div id="drain"></div><div id="wave"></div><div id="strike"></div></div>
      <div id="prompt" role="status"><b id="notice"></b><span id="detail"></span></div>
      <div id="marker"><i></i><b id="distance"></b><span id="altitude"></span></div>
      <div id="conductor" hidden><i></i><span id="grapple"></span></div>
      <div id="reticle"><i></i><i></i><i></i><i></i><b></b></div>
      <div id="loss"><b>Descarga total</b><span>Voltando à cidade…</span></div>
      <div id="stats"><strong id="adapter"></strong><b id="rate"></b><span id="cost"></span></div>
    `
    for (const el of root.querySelectorAll<HTMLElement>('[id]')) this.pieces[el.id]=el
    for(let i=0;i<6;i++) {
      const el=document.createElement('div')
      el.className='unit'
      el.innerHTML='<span></span><i></i>'
      this.targets.push(el)
      root.append(el)
    }
    for(let i=0;i<20;i++) {
      const el=document.createElement('div')
      el.className='points'
      this.scores.push(el)
      root.append(el)
    }
    this.radar = new Radar(root.querySelector('canvas')!, game)
    this.threats = new Threats(root)
    root.hidden=true
  }

  /** Give the browser one paint for the radar, bars and crosshair before play. */
  prime() {
    if(this.warmup!=='cold' || this.game.visits || !this.root.hidden ||
        !this.root.isConnected || !['loading','home'].includes(document.body.dataset.screen ?? '')) return
    this.warmup='painting'
    this.root.setAttribute('aria-hidden','true')
    this.paint()
    requestAnimationFrame(()=>this.finishPrime())
  }
  private finishPrime() {
    if(this.warmup!=='painting') return
    this.warmup='done'
    this.root.removeAttribute('aria-hidden')
  }

  resetHints() { this.hints = new Hints() }
  mapOpened() { this.hints.mapOpened() }

  private shortcut(dt: number) {
    const g=this.game, d=g.input.device, p=this.pieces
    if(d!==this.lastDevice) {
      this.lastDevice=d
      p.mapkey.innerHTML = key(d,'map')+' Mapa  <em></em> '+key(d,'help')+' Controles'
      p.drain.innerHTML=icon('bolt')+key(d,'drain')
      p.wave.innerHTML=icon('pulse')+key(d,'pulse')
      p.strike.innerHTML=icon('dash')+key(d,'dash')
    }
    const b=g.battle
    show(p.powers,!b.disabled)
    p.drain.classList.toggle('idle',!b.canDrain)
    p.drain.classList.toggle('live',b.canDrain && (b.energy<95||b.health<85))
    p.wave.classList.toggle('idle',b.cooldown>0 || b.energy<35)
    p.strike.classList.toggle('idle',!g.player.canDash)
    const conductor=b.grid.id!==null && g.aiming && !g.player.link.active && !g.isDown && g.save.settings.hints
    const hint = conductor ? b.grid.remaining>0 ? 'Rede em recuperação' : key(d,'shoot')+' Sobrecarregar a rede' :
      g.player.link.target ? '' : this.hints.frame(g, dt)
    show(p.hint,!!hint)
    if(hint) html(p.hint,hint)
  }

  private objective() {
    const g=this.game, p=this.pieces, a=g.activities, b=g.battle, arena=b.active
    show(p.cells,!arena && !a.running)
    show(p.mission,!!arena || !!a.running)
    p.mission.classList.toggle('battle',!!arena)
    const delta=a.running && g.save.settings.ghost ? g.ghost.delta : null
    show(p.split,delta!==null)
    if(delta!==null) {
      label(p.split,splitString(delta))
      p.split.classList.toggle('behind',delta>=.005)
    }
    if(a.running) {
      label(p.goal,a.running.name+'   /   '+ten(a.current)+' · '+ten(a.running.gates.length))
      label(p.time,timeString(a.elapsed))
      label(p.tip,a.next?.tip??'')
    } else if (arena) {
      label(p.goal,arena.mark.name)
      label(p.time,'Onda '+(arena.wave+1)+' / '+arena.pattern.length)
      label(p.tip,timeString(arena.time))
    } else label(p.count,ten(g.save.cells.length))
    const dest=a.next?.pos ?? a.waypoint?.pos
    if(dest) {
      const metres=g.player.pos.distanceTo(dest)
      const rise=dest.y-g.player.pos.y
      const split=!a.running && Math.abs(rise)>=1.5
      const nearWire=a.waypoint?.kind==='district' && a.waypoint.wireId!==undefined
      show(p.marker,(metres>5 || split || nearWire) && !(g.notice.expires>g.realTime && metres<14))
      show(p.altitude,split)
      if(split)label(p.altitude,(rise>0?'↑ ':'↓ ')+Math.round(Math.abs(rise))+' m')
      projected.copy(dest)
      // Close to a bridge or balcony, keep the pin on the selected floor.
      const offset=Math.min(6.5,.65+metres*.097)
      projected.y+=a.running?4.5:rise< -1.5 ? Math.min(offset,-rise*.38) : offset
      projected.project(g.camera.camera)
      if(projected.z>1) { projected.x=-Math.sign(projected.x||-1)*2; projected.y=-.24 }
      const x=clamp(projected.x,.88),y=clamp(projected.y,.67)
      const angle=Math.atan2(projected.x-x,projected.y-y)
      p.marker.style.transform=`translate3d(${innerWidth*(.5+x*.5)}px,${innerHeight*(.5-y*.5)}px,0) translate(-50%,-50%)`
      p.marker.style.setProperty('--point',angle+'rad')
      p.marker.classList.toggle('outside',x!==projected.x || y!==projected.y)
      label(p.distance,Math.round(metres)+' m')
    } else show(p.marker,false)
    show(p.combo,b.chain>=2)
    if(b.chain>=2) label(p.combo,'×'+b.chain)
    show(p.prompt,g.notice.expires>g.realTime && !g.down)
    if(g.notice.expires!==this.lastNotice) {
      this.lastNotice=g.notice.expires
      p.prompt.className=g.notice.tone
      p.prompt.animate([{opacity:0,transform:'translate(-50%,9px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:205})
      label(p.notice,g.notice.title)
      label(p.detail,g.notice.text)
    }
    show(p.loss, g.isDown)
  }

  private combat() {
    const g=this.game,b=g.battle,p=this.pieces
    const camera=g.camera.camera
    this.threats.update(g)
    let n=0
    for(const arena of b.encounters) if(arena.active) {
      for(const unit of arena.units) {
        if (unit.hp<=0 || n>=this.targets.length) continue
        projected.copy(unit.pos)
        projected.y+=unit.spec.height+.38
        projected.project(camera)
        if(projected.z>=1 || projected.z<0 || Math.abs(projected.x)>1 || Math.abs(projected.y)>1) continue
        if(!visible(g.world,camera.position,unit.center())) continue
        const el=this.targets[n++]
        show(el,true)
        el.style.transform=`translate3d(${(projected.x+1)*innerWidth*.5}px,${(1-projected.y)*innerHeight*.5}px,0) translate(-50%,-100%)`
        el.style.setProperty('--hp',(unit.hp/unit.maxHp*100)+'%')
        el.classList.toggle('attack',unit.mode==='windup')
        el.classList.toggle('locked',unit===b.locked)
        const warn = unit.mode==='windup'?'!  ':''
        label(el.firstElementChild as HTMLElement,warn+unit.spec.name)
      }
    }
    for(;n<this.targets.length;n++) show(this.targets[n],false)
    n=0
    for(const hit of g.hitNumbers) {
      if(n>=this.scores.length) break
      const age=(g.time-hit.start)/.6
      projected.copy(hit.pos)
      projected.y+=.38+age*.56
      projected.project(camera)
      if(projected.z>=1 || projected.z<0) continue
      const el=this.scores[n++]
      show(el,true)
      el.style.transform=`translate3d(${(projected.x+1)*innerWidth*.5+12+age*17}px,${(1-projected.y)*innerHeight*.5-age*42}px,0)`
      el.style.opacity=String(Math.min(1,(1-age)*3))
      label(el,String(hit.damage))
    }
    for(;n<this.scores.length;n++) show(this.scores[n],false)
    const target=g.player.link.target
    show(p.conductor,!!target)
    if(target) {
      projected.copy(target).project(camera)
      const x=(1+projected.x)*.5*innerWidth, y=(1-projected.y)*.5*innerHeight
      p.conductor.style.transform=`translate3d(${x}px,${y}px,0)`
      const ready=b.energy>=linkCost
      p.conductor.classList.toggle('empty',!ready)
      const action=ready ? key(g.input.device,'dash')+' Alcançar fio' : 'Falta carga'
      html(p.grapple,action+' <em>'+Math.round(target.distanceTo(g.player.pos))+' m</em>')
    }
    show(p.reticle,!!(g.aiming || b.action==='shoot' || b.encounter || b.lastHit) && !g.isDown && !g.player.link.active)
    p.reticle.classList.toggle('hit',b.lastHit>0)
    p.reticle.classList.toggle('target',!!b.target)
    p.reticle.classList.toggle('source',b.grid.id!==null && !b.grid.remaining)
    p.reticle.classList.toggle('focus',!!g.aiming)
    p.reticle.classList.toggle('linking',!!target)
  }

  private paint(dt = 0) {
    const g=this.game, p=this.pieces,b=g.battle
    if(this.lastHealth!==b.health) {
      this.lastHealth=b.health
      p.health.style.transform='scaleX('+b.health/100+')'
      p.health.classList.toggle('low',b.health<31)
    }
    if(this.lastEnergy!==b.energy) {
      this.lastEnergy=b.energy
      p.charge.style.transform='scaleX('+b.energy/100+')'
    }
    label(p.location,g.location)
    this.radar.update()
    this.shortcut(dt)
    this.objective()
    this.combat()
    show(p.stats,g.save.settings.fps)
  }
  frame(dt: number) {
    // A click or a controller press can start play during the warm-up frame.
    if(this.warmup==='painting') this.finishPrime()
    const g=this.game, p=this.pieces
    show(this.root,!g.hideHud)
    if(g.hideHud) return
    this.paint(dt)
    if(!g.save.settings.fps) {
      this.fpsAge=this.frames=0
      return
    }
    const r=g.graphics
    if(!this.frames) label(p.adapter,r.gpu+'  ·  '+qualityNames[r.quality])
    if(dt<=0) return
    this.timings[this.frames++]=dt*1000
    this.fpsAge+=dt
    if(this.fpsAge>.5 || this.frames===this.timings.length) {
      const ms=this.timings.subarray(0,this.frames).sort()[Math.ceil(this.frames*.95)-1]
      label(p.rate,Math.round(this.frames/this.fpsAge)+' FPS')
      label(p.cost,r.width+' × '+r.height+'   ·   P95 '+ms.toFixed(1).replace('.',',')+' ms   ·   '+r.renderer.info.render.calls+' envios')
      this.fpsAge=this.frames=0
    }
  }
}
