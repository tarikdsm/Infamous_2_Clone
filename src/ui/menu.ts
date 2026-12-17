import { defaults, writeSave } from '../save.ts'
import { passage } from '../ferry/chart.ts'
import type { Game } from '../game.ts'
import type { Device } from '../input.ts'
import { timeString, type Cell } from '../activities.ts'
import { Hud } from './hud.ts'
import { Studio, suits } from './studio.ts'
import { equipped, faceStyles, type FaceStyle, headStyles, type HeadStyle, patterns, patternIndex, patternProgress, type Pattern } from '../wardrobe.ts'
import type { Palette } from '../contracts.ts'
import { scout } from './scout.ts'
import { MapCursor } from './cursor.ts'
import { chooseGroup, explore, practiceHint } from './explore.ts'
import { Photography } from './photo.ts'
import { Calibration } from './calibration.ts'
import { downloadProgress, openProgress, transferHints } from './transfer.ts'
import { icon } from './art.ts'
import { commandTable, key } from './bindings.ts'
import { modify, options, settingsTabs, valueWidget, qualityNames } from './options.ts'
import { home, pause, settings, guide, map, footer, gear, type Screen } from './screens.ts'

const wrap = (i: number,n: number) => (n+i%n)%n
const get = <T extends HTMLElement = HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector<T>(sel)!

export class Menus {
  screen: Screen='home'
  readonly hud: Hud
  private studio?: Studio
  private color: Palette='ambar'
  private pattern: Pattern='lisa'
  private face: FaceStyle='mascara'
  private head: HeadStyle='capuz'
  private photo?: Photography
  private calibration?: Calibration
  private cells: Cell[]=[]
  private cursor?: MapCursor
  private previewAfter=0
  private index=0
  private page=0
  private backTo: Screen='home'
  private backIndex=0
  private rows: HTMLButtonElement[]=[]
  private device: Device='keys'
  private horizontal=0
  private vertical=0
  private delay=0
  private waitForNeutral=false
  private dragX?: number
  private volume=.8
  private menu=get('#menu')
  private content=get('#content')
  private legend=get('#legend')
  private actions=get('#actions')
  private poster=get('#poster')
  private gpu=get('#gpu')
  private saveWarning=get('#save-pending')
  private pending=false
  private listeners = new AbortController()
  private get c() { return this.game.input }

  constructor(private game: Game) {
    this.hud = new Hud(get('#in-game'),game)
    const signal=this.listeners.signal
    this.menu.addEventListener('pointermove',e=>this.hover(e),{signal})
    this.menu.addEventListener('pointerdown',e=>{
      this.c.device='keys'
      if(this.screen==='gear' && (e.target as Element).matches('[data-studio]')) {
        this.dragX=e.clientX
        this.menu.setPointerCapture(e.pointerId)
      }
    },{signal})
    this.menu.addEventListener('lostpointercapture',()=>this.dragX=undefined,{signal})
    this.menu.addEventListener('click',e=>this.click(e),{signal})
    this.menu.addEventListener('focusin',e=>{
      const row = (e.target as Element).closest<HTMLElement>('[data-row]')
      if(row && this.screen!=='guide') this.select(Number(row.dataset.row),false)
    },{signal})
    this.menu.addEventListener('wheel',e=>{
      if(this.screen==='gear' && this.studio) this.studio.zoom=e.deltaY<0
    },{signal})
    this.c.onBlur=this.c.onUnlock=this.c.onDeviceLost=()=>this.autoPause()
  }
  open() {
    this.show('home')
  }
  async warmStudio() {
    if (this.screen!=='home' || this.studio || this.listeners.signal.aborted) return
    this.studio=new Studio(this.game.graphics)
    await this.studio.prepare()
  }
  private autoPause() {
    if(this.screen==='play') {
      this.show('pause')
      this.waitForNeutral=true
    }
  }
  refreshBackdrop() {
    if(this.screen==='gear') this.studio?.frame(0)
    else if(this.screen==='photo') this.photo?.draw()
    else if(this.screen!=='play' && !this.poster.hidden) return
    else this.game.draw(0)
  }
  private previewControls() {
    const scene=this.studio!.motion
    const cycle=get('[data-action="motion"]',this.content)
    const pause=get('[data-action="freeze"]',this.content)
    cycle.innerHTML=key(this.device,'drain')+icon('run')+'<span aria-live="polite">'+scene.name+'</span>'+icon('next')
    cycle.title='Trocar movimento para '+scene.next.toLocaleLowerCase('pt-BR')
    cycle.setAttribute('aria-label',scene.name+'. '+cycle.title)
    pause.innerHTML=key(this.device,'lock')+icon(scene.frozen?'play':'pause')
    pause.title=scene.frozen?'Retomar movimento':'Pausar movimento'
    pause.setAttribute('aria-label',pause.title)
    pause.setAttribute('aria-pressed',String(scene.frozen))
  }
  private chrome() {
    const d=this.device=this.c.device
    this.pending=this.game.savePending
    this.menu.toggleAttribute('data-pending',this.pending)
    this.saveWarning.hidden=!this.pending || (this.screen!=='pause' && this.screen!=='home')
    this.gpu.hidden=!['home','pause','options'].includes(this.screen)
    this.showGpu()
    this.legend.innerHTML=footer(this.screen,this.page,d)
    if(this.cursor) this.cursorHelp()
    const title=this.game.save.settings.volume===0?'Ativar som':'Silenciar'
    const audio=icon(this.game.save.settings.volume===0?'muted':'audio')
    const device=d==='keys' ? 'Teclado e mouse' : d==='ps'?'PlayStation':'Controle'
    this.actions.innerHTML=`<span class="device">${icon(d==='keys'?'keys':'pad')}${device}</span>
      <button data-action="mute" aria-label="${title}" title="${title}">${audio}</button>
      <button data-action="fullscreen" aria-label="Tela cheia" title="Tela cheia">${icon('full')}</button>`
  }
  private showGpu() {
    const {graphics:g,save:{settings:s}}=this.game
    const quality=s.quality==='auto' ? g.fallback : s.quality
    this.gpu.textContent=g.gpu+'  ·  '+qualityNames[quality]
  }
  private show(next: Screen, selection=0, page=0) {
    const prev=this.screen
    if(prev==='photo') {
      this.photo?.dispose()
      this.photo=undefined
    }
    if(prev==='pad') {
      this.calibration?.dispose()
      this.calibration=undefined
    }
    if(next!=='play' && next!=='home' && next!=='pause' && next!=='pad' && prev!=='pad' && next!==prev) {
      this.backTo=prev
      this.backIndex=this.index
    }
    const g=this.game
    // The stick used to sprint must not also select the last pause-menu row.
    if(next!=='play') this.waitForNeutral=Math.hypot(this.c.menuX,this.c.menuY)>.36
    if(prev==='play') g.pause()
    this.cursor=undefined
    this.previewAfter=0
    this.screen=next
    this.page=page
    this.c.endTick()
    this.vertical=this.horizontal=0
    this.delay=.28
    this.dragX=undefined
    document.body.dataset.screen=next
    this.menu.hidden=next==='play'
    this.hud.root.hidden=next!=='play'
    this.poster.hidden=!(next==='home'|| (this.backTo==='home' && (next==='guide'||next==='options'||next==='pad')))
    if(next==='play') {
      this.content.innerHTML=''
      g.resume()
      if(this.c.device==='keys') this.c.capture()
      this.hud.radar.update(true)
      this.hud.frame(0)
      return
    }
    if(next==='gear') {
      this.studio ??= new Studio(g.graphics)
      if(prev!=='gear') {
        this.studio.reset()
        this.color=g.save.settings.palette
        this.pattern=equipped(g)
        this.head=g.save.settings.head
        this.face=g.save.settings.face
      }
      this.studio.portrait=page>=2
      selection=page===3 ? faceStyles.findIndex(f=>f.id===this.face) :
        page===2 ? headStyles.findIndex(h=>h.id===this.head) :
        page===1 ? patternIndex(this.pattern) : suits.findIndex(s=>s.id===this.color)
      this.studio.wear(this.color,this.pattern,this.head,this.face)
      this.studio.frame(0)
    } else if(prev==='gear' || prev==='photo' || (next==='pause' && prev==='options')) {
      this.refreshBackdrop()
    }
    this.chrome()
    switch(next) {
      case 'home': this.content.innerHTML=home(g); break
      case 'pause': this.content.innerHTML=pause(g); break
      case 'map':
        this.hud.mapOpened()
        this.cells=page===3?g.activities.nearby(g.player.pos):[]
        this.content.innerHTML=map(g,page,this.cells)
        break
      case 'guide': this.content.innerHTML=guide(page,this.device); selection=page; break
      case 'options': this.content.innerHTML=settings(g,page); break
      case 'explore': this.content.innerHTML=explore(g);break
      case 'gear': this.content.innerHTML=gear(g,page);this.previewControls(); break
      case 'photo': this.photo=new Photography(g,this.content); break
      case 'pad': this.calibration=new Calibration(g,this.content); break
    }
    this.content.scrollTop=0
    this.rows=Array.from(this.content.querySelectorAll<HTMLButtonElement>('[data-row]'))
    this.index=-1
    this.select(selection,false)
  }
  private select(i: number, sound=true) {
    const n=this.rows.length
    if(!n) return
    const next=wrap(i,n)
    if(next===this.index) return
    if(sound) this.game.audio.ui()
    this.rows[this.index]?.classList.remove('current')
    this.index=next
    const el=this.rows[next]
    el.classList.add('current')
    el.scrollIntoView({block:'nearest',inline:'nearest'})
    switch(this.screen) {
      case 'options': {
        const item=options[this.page]?.[next]
        if(!item) {
          get('#description').textContent=this.page===1?'Veja os analógicos e gatilhos, ajuste a zona morta e teste a vibração.':transferHints[next]
          break
        }
        const g=this.game.graphics
        const auto=item.field==='quality'?' Em '+g.gpu+', a qualidade automática é '+qualityNames[g.fallback].toLowerCase()+'.':''
        get('#description').textContent=item.description+auto
        break
      }
      case 'gear': {
        if(!this.page) this.color=suits[next].id
        if(this.page===3) this.face=faceStyles[next].id
        if(this.page===2) this.head=headStyles[next].id
        const design=patterns[this.page===1?next:patternIndex(this.pattern)]
        const progress=patternProgress(design.id,this.game)
        if(progress.open) this.pattern=design.id
        this.studio!.wear(this.color,design.id,this.head,this.face)
        const message=get('#tailor')
        message.textContent=this.page===3 ? faceStyles[next].description :
          this.page===2 ? headStyles[next].description :
          !progress.open ? progress.task : this.page===1 ? design.description : 'Estampa  ·  '+design.name
        message.classList.toggle('pending',!progress.open)
        break
      }
      case 'map': this.chart(); break
      case 'explore': get('#description').innerHTML=practiceHint(this.game,next,this.c.device);break
    }
  }
  private cursorHelp() {
    const toggle=get('[data-action="cursor"]',this.legend)
    toggle.setAttribute('aria-pressed',String(!!this.cursor))
    if(!this.cursor) return
    get('[data-action="level"] span',this.content).innerHTML=key(this.device,'drain')
    get('#move-pin').textContent=this.c.device==='keys' ? 'Clique ou use WASD para mover. Shift acelera.' :
      'Mova com os analógicos. Use o direcional para ajustar.'
  }
  private plot(on:boolean, point?:{x:number;z:number}) {
    if(this.screen!=='map' || this.page!==0) return
    if(on) {
      this.cursor ??= new MapCursor(this.game)
      if (point) this.cursor.set(point.x,point.z)
    } else this.cursor=undefined
    get('.place-list').hidden=on
    get('.scout').hidden=!on
    this.cursorHelp()
    this.chart()
  }
  private chart() {
    const g=this.game
    const arena=this.page===2 ? g.battle.arenas[this.index] : undefined
    const target=this.cursor ? this.cursor.target??undefined :
      this.page===3?this.cells[this.index]:this.page===0?g.city.landmarks[this.index]:arena?.mark
    const route=this.page===1?g.activities.routes[this.index]:undefined
    this.hud.radar.chart(get<HTMLCanvasElement>('.cartography canvas'),target,route,!!arena)
    const info=get('.travel-info')
    if(arena) {
      info.textContent='Combate por ondas   /   '+(g.save.arenas.includes(arena.mark.id)?'Concluída':'Disponível')
      return
    }
    if(this.cursor) {
      const take=get<HTMLButtonElement>('[data-action="take"]',this.content)
      const pin=get<HTMLButtonElement>('[data-action="pin"]',this.content)
      const level=get<HTMLButtonElement>('[data-action="level"]',this.content)
      level.hidden=this.cursor.count<2
      get('b',level).textContent=String(this.cursor.level+1)+' / '+this.cursor.count
      take.disabled=pin.disabled=!target
      if(!target || target.kind==='cell') {
        info.textContent='Escolha outro ponto'
        get('#landing').textContent='Sem espaço para pousar'
        return
      }
      this.hud.radar.inset(get<HTMLCanvasElement>('.scout canvas'),target)
      this.previewAfter=.16
      const distance=Math.round(g.player.pos.distanceTo(target.pos))
      const h=target.pos.y
      get('#landing').textContent=target.name+'   /   '+(h<=0 ? h< -2?'Água':h<0?'Plataforma':'Nível da rua' : h.toLocaleString('pt-BR',{maximumFractionDigits:1})+' m de altura')
      info.textContent=distance+' m   /   Exploração livre'
      get('span',pin).textContent=g.activities.waypoint?.id==='livre' && g.activities.waypoint.pos.distanceToSquared(target.pos)<.1 ? 'Desmarcar':'Marcar'
      return
    }
    if(this.page===0) {
      get<HTMLButtonElement>('[data-action="take"]',this.content).disabled=false
      get<HTMLButtonElement>('[data-action="pin"]',this.content).disabled=false
    }
    if(target?.kind==='cell') {
      const h=target.pos.y-1.1
      const surface=target.id.startsWith('rede-')?'Fio':h<1?'Jardim':'Cobertura'
      const missing=g.activities.cells.length-g.save.cells.length
      info.textContent=surface+'   /   '+(h<1?'Nível da rua':h.toLocaleString('pt-BR')+' m de altura')+'   /   '+(missing===1?'1 restante':missing?missing+' restantes':'Rede completa')
      const button=get<HTMLButtonElement>('[data-action="pin"]',this.content)
      button.disabled=target.collected
      get('span',button).textContent=target.collected?'Célula coletada':g.activities.waypoint===target?'Desmarcar':'Marcar célula'
    } else if(target) {
      const distance=Math.round(g.player.pos.distanceTo(target.pos))
      const status=target===g.boat?passage(g.ferry):target.kind==='arena'?'Exploração livre':target.kind==='port'?'Zona portuária':target.pos.y>1?'Cobertura a '+target.pos.y+' m':'Nível da rua'
      const cell=g.activities.cells.some(c=>!c.collected && c.pos.distanceToSquared(target.pos)<2)
      info.textContent=distance+' m   /   '+status+(cell?'   /   Célula disponível':'')
      get('[data-action="pin"] span',this.content).textContent=g.activities.waypoint===target?'Desmarcar':'Marcar'
    } else if(route) {
      const rival=g.save.settings.ghost && g.ghost.has(route,g.save.records[route.id])
      info.textContent=route.gates.length+' arcos   /   '+route.start.name+(rival?'   /   Fantasma':'')
    }
  }
  private hover(e: PointerEvent) {
    if(e.pointerType!=='mouse' && e.pointerType!=='pen') return
    if(!e.movementY && !e.movementX) return
    this.c.device='keys'
    if(this.dragX!==undefined && this.studio) {
      this.studio.rotation+=(e.clientX-this.dragX)*.013
      this.dragX=e.clientX
      return
    }
    const el=(e.target as Element).closest<HTMLElement>('[data-row]')
    if(el && this.screen!=='guide') this.select(Number(el.dataset.row))
  }
  private click(e: MouseEvent) {
    const el=e.target as HTMLElement
    const btn=el.closest<HTMLButtonElement>('button')
    if(!btn) {
      if(el.matches('.cartography canvas')) {
        const i=this.hud.radar.fromPoint(el as HTMLCanvasElement,e.clientX,e.clientY,this.page===3?this.cells:this.page===2?this.game.battle.arenas.map(a=>a.mark):undefined)
        if(this.page===0 && (this.cursor || i<0)) {
          this.plot(true,this.hud.radar.coordinates(el as HTMLCanvasElement,e.clientX,e.clientY))
        } else if(i>=0) {
          if(this.page===1) this.show('map',i,0)
          else this.select(i)
        }
      }
      return
    }
    if(btn.hasAttribute('data-row')) this.select(Number(btn.dataset.row),false)
    if(btn.dataset.tab!==undefined) {
      this.tab(Number(btn.dataset.tab)); return
    }
    if(this.screen==='options' && btn.hasAttribute('data-row') && !btn.dataset.action) {
      const slider=el.closest('.slider')
      const box=slider?.getBoundingClientRect()
      this.adjust(el.closest('[data-dec]')?-1:1,box?(e.clientX-box.x)/box.width:undefined)
      return
    }
    if(btn.dataset.action==='practiceGroup' && el.closest('[data-dec]')) {
      this.activate('previousGroup')
      return
    }
    this.activate(btn.dataset.action)
  }
  private tab(page: number) {
    const max=this.screen==='options'?settingsTabs.length:this.screen==='guide'?3:4
    this.game.audio.ui()
    this.show(this.screen,0,wrap(page,max))
  }
  private adjust(direction: number, percent?: number) {
    const g=this.game,s=g.save.settings, item=options[this.page]?.[this.index]
    if(!item) return
    modify(s,item,direction,percent)
    if(item.field==='quality') this.showGpu()
    if(item.field==='volume') this.chrome()
    if(item.field==='vibrate' && s.vibrate) this.c.vibrate(117)
    get('.value',this.rows[this.index]).innerHTML=valueWidget(s,item)
    g.audio.ui()
    writeSave(g.save)
  }
  private back() {
    if(this.screen==='pause') this.show('play')
    else if(this.screen==='explore') this.show('pause',7)
    else if(this.screen==='pad') this.show('options',options[1].length,1)
    else if(this.screen!=='home' && this.screen!=='play') this.show(this.backTo,this.backIndex)
  }
  private commitSuit() {
    const g=this.game
    if(this.page===1) {
      const {id}=patterns[this.index]
      if(!patternProgress(id,g).open) {
        if(!g.save.settings.reduced) get('#tailor').animate([{opacity:.25},{opacity:1}],{duration:300})
        return
      }
      this.pattern=id
    }
    g.hero.setPalette(this.color)
    g.hero.setPattern(this.pattern)
    g.hero.setHeadStyle(this.head)
    g.hero.setFaceStyle(this.face)
    g.save.settings.palette=this.color
    g.save.settings.pattern=this.pattern
    g.save.settings.head=this.head
    g.save.settings.face=this.face
    writeSave(g.save)
    this.back()
  }
  private activate(action?: string) {
    const g=this.game, s=g.save.settings
    if(!action && this.screen==='map' && this.page===3) action='pin'
    g.audio.ui(true)
    switch(action) {
      case 'home':case 'play':case 'map':case 'gear':case 'guide':case 'options':case 'photo':case 'pad':case 'explore':
        this.show(action); return
      case 'less': this.calibration?.adjust(-1);return
      case 'more': this.calibration?.adjust(1);return
      case 'applyZone': this.calibration?.confirm();this.back();return
      case 'testRumble': void this.calibration?.test();return
      case 'defaultZone': this.calibration?.defaults();return
      case 'goProgress': this.show('options',0,3);return
      case 'exportProgress': downloadProgress(g);return
      case 'importProgress': openProgress(g);return
      case 'repeatHints':
        if(!s.hints) {s.hints=true;writeSave(g.save)}
        this.hud.resetHints()
        get('[data-action="repeatHints"] span').textContent='Dicas reativadas'
        return
      case 'savePhoto': this.photo?.save(); return
      case 'cleanPhoto': this.photo?.toggle(); return
      case 'restorePhoto': this.photo?.reset(); return
      case 'back': this.back();return
      case 'chargeFree': case 'noDamage':
        if(action==='chargeFree') g.battle.unlimitedCharge=!g.battle.unlimitedCharge
        else g.battle.invulnerableTraining=!g.battle.invulnerableTraining
        this.show('explore',this.index)
        return
      case 'practiceGroup': case 'previousGroup':
        chooseGroup(g,action==='previousGroup'?-1:1)
        this.show('explore',this.index)
        return
      case 'attacks':
        g.battle.configurePractice(g.player,g.camera.yaw,g.battle.practiceGroup,!g.battle.practiceAttacks)
        g.hitNumbers.length=0
        this.show('explore',this.index)
        return
      case 'pick': this.show('map');this.plot(true);return
      case 'cursor': this.plot(!this.cursor);return
      case 'level':
        if(this.cursor && this.cursor.count>1){
          this.cursor.cycle()
          get('[data-action="level"]',this.content).blur()
          this.chart()
        }
        return
      case 'markReturn':
        if(!g.placeReturn()) return
        this.show('explore',this.index)
        get('#description').textContent='Posição e câmera guardadas em '+g.location+'.'
        return
      case 'clearReturn':
        if(!g.returnPoint) return
        g.returnPoint=undefined
        this.show('explore',this.index)
        get('#description').textContent='Marca apagada. O retorno automático voltou a usar o último apoio seguro.'
        return
      case 'recall':
        if(!g.returnPoint) return
        if(!g.landingAt(g.returnPoint.pos)) {
          get('#description').textContent='O ponto está ocupado. Aguarde o veículo passar e tente novamente.'
          return
        }
        g.recover(); this.show('play');return
      case 'spar': g.toggleTraining();this.show('play');return
      case 'retry': g.retry();this.show('play');return
      case 'cancel': g.stopChallenge();this.show('play');return
      case 'mute':
        if(s.volume>0) { this.volume=s.volume; s.volume=0 }
        else s.volume=this.volume
        writeSave(g.save)
        this.chrome()
        if(this.screen==='options') this.show('options',this.index,this.page)
        return
      case 'fullscreen':
        if(document.fullscreenElement) void document.exitFullscreen().catch(()=>{})
        else if(document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(()=>{})
        return
      case 'motion':
        this.studio!.motion.change()
        this.previewControls()
        return
      case 'freeze':
        this.studio!.motion.frozen=!this.studio!.motion.frozen
        this.previewControls()
        return
      case 'rotateLeft': this.studio!.rotation-=Math.PI/4;return
      case 'rotateRight': this.studio!.rotation+=Math.PI/4;return
      case 'zoom': this.studio!.zoom=!this.studio!.zoom;return
      case 'restore':
        if(!options[this.page]) return
        if(this.page===1) s.deadzone=this.c.deadzone=defaults.deadzone
        for(const {field} of options[this.page]) Object.assign(s,{[field]:defaults[field]})
        writeSave(g.save)
        this.show('options',this.index,this.page)
        return
      case 'pin': {
        const target=this.cursor ? this.cursor.target : this.page===3 ? this.cells[this.index] : g.city.landmarks[this.index]
        if(!target || (target.kind==='cell' && target.collected)) return
        if(g.activities.running) g.stopChallenge()
        const current=g.activities.waypoint
        const same=current===target || (current?.id==='livre' && target.id==='livre' && current.pos.distanceToSquared(target.pos)<.1)
        g.activities.waypoint=same?null:target
        const detail=target.kind==='cell'?'Célula marcada no mapa':'Destino marcado no mapa'
        g.message(g.activities.waypoint?target.name:'Marcação removida',g.activities.waypoint?detail:'','blue',1.8)
        this.show('play')
        return
      }
    }
    switch(this.screen) {
      case 'map':
        if(this.cursor) {
          const point=this.cursor.target
          if(!point) return
          g.travel(point)
        }
        else if(this.page===0) g.travel(g.city.landmarks[this.index])
        else if(this.page===2) g.startArena(g.battle.arenas[this.index].mark)
        else g.startChallenge(g.activities.routes[this.index])
        this.show('play');return
      case 'options': this.adjust(1);return
      case 'guide': this.tab(this.page+1);return
      case 'gear': this.commitSuit();return
    }
  }

  /** Both sticks and the direction buttons have a delay before repeating menu moves. */
  frame(dt: number) {
    const c=this.c,g=this.game
    if(this.screen==='play') {
      if(c.press('pause')) this.show('pause')
      else if(c.press('photo')) this.show('photo')
      else if(c.press('map')) this.show('map')
      else if(c.press('help')) this.show('guide')
      else if(!g.isDown && !g.activities.running && c.press('trial')) {
        // Opening the list leaves the free session intact. Only the selected
        // race's confirmation can move Íris away from her current footing.
        this.show('map',g.activities.routes.indexOf(g.activities.selected),1)
      }
      return
    }
    if(this.device!==c.device || this.pending!==g.savePending) {
      this.chrome()
      if(this.screen==='gear')this.previewControls()
      if(this.screen==='explore') get('#description').innerHTML=practiceHint(g,this.index,c.device)
      if(this.screen==='guide') get('#command-table').innerHTML=commandTable(this.page,this.device)
    }
    if(this.screen==='guide' && this.device!=='keys' && c.padLookY) {
      get('.manual',this.content).scrollTop+=dt*c.padLookY*440
    }
    if(this.screen==='photo' || this.screen==='pad') {
      if(c.press('back')||c.press('pause')||(this.screen==='photo'&&c.press('photo'))||(c.device!=='keys'&&c.press('dash'))) this.back()
      else if(this.screen==='photo') this.photo?.frame(dt)
      else this.tune(dt)
      c.endTick()
      if(!g.active) g.audio.update(dt,g.currentTrack,g.player,g.camera.right)
      return
    }
    const hasTabs=this.screen==='map'||this.screen==='options'||this.screen==='guide'||this.screen==='gear'
    const back=c.press('back') || c.press('pause') || (c.device!=='keys' && c.press('dash'))
      || (this.screen==='map' && c.press('map'))
      || (this.screen==='guide' && c.device==='keys' && c.press('help'))
    const active = document.activeElement as HTMLElement | null
    if(back) {
      if(this.cursor) this.plot(false)
      else this.back()
    }
    else if(this.screen==='map' && !this.page && (c.device==='keys'?c.press('shoulder'):c.press('lock'))) {
      if(active?.matches('button:focus-visible')) active.blur()
      this.plot(!this.cursor)
    }
    else if(this.cursor && c.press('drain')) this.activate('level')
    else if(c.press('accept') || c.press('jump')) {
      if(c.device==='keys' && active?.matches('button:focus-visible') && (!active.hasAttribute('data-row') || active.hasAttribute('data-tab'))) active.click()
      else this.activate(this.rows[this.index]?.dataset.action)
    }
    else if(c.press('map') && this.screen==='pause') this.show('map')
    else if(c.press('photo') && this.screen==='pause') this.show('photo')
    else if(c.device==='keys' && c.press('help') && (this.screen==='pause'||this.screen==='home')) this.show('guide')
    else if(this.screen==='map' && (this.page===0||this.page===3) && c.press('melee')) this.activate('pin')
    else if(this.screen==='guide' && c.press('melee')) this.activate('repeatHints')
    else if(this.screen==='options' && options[this.page] && c.press('melee')) this.activate('restore')
    else if(hasTabs && (c.device==='keys'?c.press('dash'):c.press('drop'))) this.tab(this.page-1)
    else if(hasTabs && c.press('pulse')) this.tab(this.page+1)
    else if(this.cursor) {
      if(this.cursor.frame(dt)) {
        if(active?.matches('button:focus-visible')) active.blur()
        this.chart()
      } else if (this.previewAfter>0 && (this.previewAfter-=dt)<=0 && this.cursor.target){
        scout(g,this.cursor.target,get<HTMLCanvasElement>('.scout canvas'))
      }
    }
    else if(this.screen==='gear' && c.press('melee')) this.activate('zoom')
    else if(this.screen==='gear' && c.press('drain')) this.activate('motion')
    else if(this.screen==='gear' && c.press('lock')) this.activate('freeze')
    else {
      const edgeX = +(c.press('east')||c.press('right')||c.press('shoulder')) - +(c.press('west')||c.press('left')||(c.device!=='keys'&&c.press('help')))
      const edgeY = +(c.press('down')||c.press('backward')||c.press('reset')) - +(c.press('up')||c.press('forward')||c.press('trial'))
      if(this.waitForNeutral && Math.hypot(c.menuX,c.menuY)<.3) this.waitForNeutral=false
      const x=edgeX || (!this.waitForNeutral && Math.abs(c.menuX)>.55 ? Math.sign(c.menuX):0)
      const y=edgeY || (!this.waitForNeutral && Math.abs(c.menuY)>.55 ? Math.sign(c.menuY):0)
      this.delay-=dt
      if((x || y) && (edgeX||edgeY||this.horizontal!==x||this.vertical!==y||this.delay<=0)) {
        if(active?.matches('button:focus-visible')) active.blur()
        this.delay=(this.horizontal!==x||this.vertical!==y)?.34:.16
        if(this.screen==='guide') this.tab(this.page+(x||y))
        else if(y) this.select(this.index+y)
        else if(this.screen==='explore' && this.rows[this.index]?.dataset.action==='practiceGroup')
          this.activate(x<0?'previousGroup':'practiceGroup')
        else if(this.screen==='options') this.adjust(x)
        else if(this.screen==='map') this.tab(this.page+x)
        else if(this.screen==='gear' && c.device!=='keys') this.studio!.rotation+=x*.34
      }
      this.horizontal=x
      this.vertical=y
    }
    c.endTick()
    if(this.screen==='gear' && this.studio) {
      const turn=c.device==='keys' ? +(c.held('right')||c.held('east')) - +(c.held('left')||c.held('west')) : c.padLookX
      this.studio.rotation+=turn*dt*3.15
      this.studio.frame(dt)
    }
    if(!g.active) g.audio.update(dt,this.screen==='home'?'baia':g.currentTrack,g.player,g.camera.right)
  }
  private tune(dt:number) {
    const c=this.c
    if(c.press('accept')||c.press('jump')) {
      const focused=document.activeElement
      if(c.device==='keys' && focused instanceof HTMLButtonElement && focused.matches(':focus-visible')) focused.click()
      else this.activate('applyZone')
    } else if(c.press('melee')) this.activate('testRumble')
    else if(c.press('east')||c.press('right')||c.press('shoulder')) this.activate('more')
    else if(c.press('west')||c.press('left')||(c.device!=='keys'&&c.press('help'))) this.activate('less')
    this.calibration?.frame(dt)
  }
  dispose() {
    this.listeners.abort()
    this.photo?.dispose()
    this.calibration?.dispose()
    this.studio?.dispose()
  }
}
