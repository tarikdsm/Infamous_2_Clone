import { Vector3 } from 'three'
import type { Game } from '../game.ts'
import { splitString, timeString } from '../activities.ts'
import { key } from './bindings.ts'
import { icon } from './art.ts'
import { Radar } from './radar.ts'
import { Threats } from './threats.ts'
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
  private threats: Threats
  private lastDevice = ''
  private lastNotice = 0
  private lastHealth = -1
  private lastEnergy = -1
  private fpsAge = 0
  private frames = 0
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
      <div id="marker"><i></i><b id="distance"></b></div>
      <div id="reticle"><i></i><i></i><i></i><i></i><b></b></div>
      <div id="loss"><b>Descarga total</b><span>Voltando à cidade…</span></div>
      <div id="stats"></div>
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

  private shortcut() {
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
    let hint=''
    if(g.save.settings.hints && !g.down) {
      const a=g.activities, t=g.time, mode=g.player.mode
      if(a.running) {
        if(a.current<1 && a.elapsed<1.8) hint=key(d,'forward')+' Avançar &nbsp; '+key(d,'sprint')+' Acelerar'
        else if(a.next && a.next.pos.distanceTo(g.player.pos)>56) hint=key(d,'reset')+' Voltar ao arco'
      } else if (b.active) {
        if(b.active.away>1) hint='Volte à arena em '+Math.ceil(5-b.active.away)+' s'
        else if(b.canDrain && b.energy<40) hint=key(d,'drain')+' Segure para absorver carga'
        else if(b.locked && b.active.time<8) hint=key(d,'cycle')+' Trocar alvo &nbsp; '+key(d,'shoot')+' Disparar &nbsp; '+key(d,'dash')+' Esquivar'
        else if(b.active.time<8) hint=key(d,'lock')+' Fixar alvo &nbsp; '+key(d,'shoot')+' Disparar &nbsp; '+key(d,'melee')+' Golpear'
      } else if(g.traffic.riding) {
        hint='De carona &nbsp; '+key(d,'jump')+' Saltar &nbsp; '+key(d,'dash')+' Impulso'
      } else if(a.waypoint) {
        hint=icon('pin')+' '+a.waypoint.name
      } else if(b.canDrain && (b.energy<72 || b.health<83)) {
        hint=key(d,'drain')+' Segure para absorver carga'
      } else if(g.firstWire < 0 && t<14 && g.city.spawn.distanceToSquared(g.player.pos)<120 && mode==='ground') {
        hint=key(d,'forward')+' Siga a faixa até o fio'
      } else if(mode==='wire' && t-g.firstWire<7) {
        hint=key(d,'sprint')+' Acelerar &nbsp; '+key(d,'jump')+' Saltar &nbsp; '+key(d,'drop')+' Soltar'
      } else if((mode==='climb'||mode==='pole') && t<60) {
        hint=key(d,'move')+' Subir &nbsp; '+key(d,'jump')+' Saltar &nbsp; '+key(d,'drop')+' Soltar'
      } else if(mode==='air' && g.player.vel.y<0 && !g.hintsSeen.has('glide')) {
        hint=key(d,'jump')+' Segure para planar'
      } else if(mode==='ground' && t<50 && !g.hintsSeen.has('climb') && g.player.pos.y<.2) {
        hint='Corra de frente para uma parede ou um poste para subir'
      } else if(t>12 && t<21) {
        hint=key(d,'map')+' Escolha uma arena ou uma prova no mapa'
      }
    }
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
      show(p.marker,metres>5 && !(g.notice.expires>g.realTime && metres<14))
      projected.copy(dest)
      projected.y+=a.running?4.5:6.5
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
    for(const arena of b.arenas) if(arena.active) {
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
    show(p.reticle,!!(g.aiming || b.action==='shoot' || b.active || b.lastHit) && !g.isDown)
    p.reticle.classList.toggle('hit',b.lastHit>0)
    p.reticle.classList.toggle('target',!!b.target)
    p.reticle.classList.toggle('focus',!!g.aiming)
  }

  private paint() {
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
    this.shortcut()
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
    this.paint()
    this.frames++
    this.fpsAge+=dt
    if(this.fpsAge>.45) {
      const r=g.graphics
      label(p.stats,Math.round(this.frames/this.fpsAge)+' FPS   ·   '+r.width+' × '+r.height+'   ·   '+r.renderer.info.render.calls+' envios')
      this.fpsAge=this.frames=0
    }
  }
}
