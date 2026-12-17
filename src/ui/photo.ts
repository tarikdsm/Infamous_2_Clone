import type { Game } from '../game.ts'
import { icon } from './art.ts'
import { PhotoRig,exportSize } from '../render/photo.ts'
import './photo.css'

type Setting = {
  title: string
  text: () => string
  step: (direction: number) => void
}

const clamp=(v: number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const degree=(v:number)=>Math.round(v)+'°'

/** Compose a still from the frozen 3D scene. This never steps the simulation. */
export class Photography {
  private readonly rig: PhotoRig
  private readonly fields: Setting[]
  private readonly controls: HTMLButtonElement[]
  private readonly eventScope = new AbortController()
  private readonly status: HTMLElement
  private readonly grid: HTMLElement
  private readonly size: HTMLElement
  private index=0
  private changed=true
  private neutral=false
  private dragging=false
  private clean=false
  private busy=false
  private countdown=0
  private repeat=0
  private gridOn=false

  constructor(private game: Game,root: HTMLElement) {
    const rig=this.rig=new PhotoRig(game.world,game.camera.camera,game.view.pos)
    this.fields=[
      {title:'Campo de visão',text:()=>degree(rig.camera.fov),step:i=>rig.lens(rig.camera.fov+i*2)},
      {title:'Inclinação',text:()=>degree(rig.roll),step:i=>{rig.roll=clamp(rig.roll+i*2,-40,40)}},
      {title:'Exposição',text:()=> (rig.exposure/10).toFixed(1).replace('.',',')+' EV',step:i=>{rig.exposure=clamp(rig.exposure+i,-20,20)}},
    ]
    if(game.graphics.film.supportsFocus) this.fields.push(
      {title:'Desfoque de fundo',text:()=>rig.aperture*10+'%',step:i=>{rig.aperture=clamp(rig.aperture+i,0,10)}}
    )
    this.fields.push({title:'Grade',text:()=>this.gridOn?'Sim':'Não',step:()=>{this.gridOn=!this.gridOn}})
    root.innerHTML=`<div class="photo-area">
      <div id="photo-grid" hidden></div>
      <div class="photo-title">${icon('camera')} Modo foto</div>
      <aside class="photo-panel">
        <div class="photo-location">${icon('pin')} ${game.location}</div>
        ${this.fields.map(({title},i)=>`<button class="photo-setting" data-field="${i}">
          <span>${title}</span><i data-less>${icon('back')}</i><strong></strong>${icon('next')}</button>`).join('')}
        <button class="photo-take" data-shot>${icon('camera')} Salvar PNG <small></small></button>
      </aside>
      <output class="photo-info" role="status" hidden></output>
    </div>`
    this.controls=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-field]'))
    this.status=root.querySelector('.photo-info')!
    this.grid=root.querySelector('#photo-grid')!
    this.size=root.querySelector('.photo-take small')!
    const area=root.querySelector<HTMLElement>('.photo-area')!
    const signal=this.eventScope.signal
    area.addEventListener('pointerdown',e=>{
      if(e.button!==0 || (e.target as HTMLElement).closest('aside')) return
      this.dragging=true
      area.setPointerCapture(e.pointerId)
    },{signal})
    area.addEventListener('lostpointercapture',()=>this.dragging=false,{signal})
    area.addEventListener('pointermove',e=>{
      if(this.dragging) {
        this.rig.orbit(-e.movementX*.006,e.movementY*.006)
        this.changed=true
      } else if(e.movementX || e.movementY) {
        const el=(e.target as Element).closest<HTMLButtonElement>('[data-field]')
        if(el && Number(el.dataset.field)!==this.index) this.select(Number(el.dataset.field))
      }
    },{signal})
    area.addEventListener('wheel',e=>{
      e.preventDefault()
      this.game.input.device='keys'
      this.rig.zoom(clamp(e.deltaY*.0014,-.26,.26))
      this.changed=true
    },{signal,passive:false})
    area.addEventListener('click',e=>{
      e.stopPropagation()
      const target=e.target as Element
      if(target.closest('[data-shot]')) this.save()
      const el=target.closest<HTMLButtonElement>('[data-field]')
      if(!el) return
      this.select(Number(el.dataset.field))
      this.adjust(target.closest('[data-less]')?-1:1)
    },{signal})
    this.select(0)
    this.draw()
  }

  private select(i: number) {
    this.index=(this.fields.length+i)%this.fields.length
    this.controls.forEach((el,j)=>{
      el.classList.toggle('active',j===this.index)
      el.querySelector('strong')!.textContent=this.fields[j].text()
    })
    this.grid.hidden=!this.gridOn
  }
  private adjust(side: number) {
    this.fields[this.index].step(side)
    this.game.audio.ui()
    this.select(this.index)
    this.changed=true
  }
  private message(text:string) {
    this.status.textContent=text
    this.status.hidden=false
    this.countdown=2.15
  }
  reset() {
    this.rig.reset()
    this.gridOn=false
    this.select(0)
    this.changed=true
  }
  toggle() {
    this.clean=!this.clean
    document.body.classList.toggle('photo-clean',this.clean)
  }
  private get resolution() {
    const g=this.game.graphics
    return exportSize(g.width,g.height,g.quality)
  }
  draw() {
    const [w,h]=this.resolution
    this.size.textContent=w+' × '+h
    this.paint()
    this.changed=false
  }
  private paint(exporting=false) {
    const {rig,game}=this
    const g=game.graphics,r=g.renderer
    const startExposure=r.toneMappingExposure
    const visible=game.hero.root.visible
    const speed=g.state.speed,damage=g.state.damage
    const [w,h]=this.resolution
    const resize=exporting && (w!==g.width||h!==g.height)
    rig.update()
    try {
      // Capture before the browser clears its drawing buffer. The DOM overlay
      // is outside the canvas and never included in the player's image.
      if(resize) {
        r.setSize(w,h,false)
        g.film.resize(w,h,g.quality)
      }
      game.hero.root.visible=rig.camera.position.distanceToSquared(rig.anchor)>.31
      r.toneMappingExposure=startExposure*2**(rig.exposure*.1)
      g.state.speed=g.state.damage=0
      g.film.setFocus(rig.focalDistance,rig.aperture*.1)
      game.life.update(0,game.time,rig.camera,game.view.pos,!!game.battle.encounter,g.quality)
      game.clearSight(rig.camera.position)
      g.render(rig.camera,game.view.pos,game.world,0)
      if(exporting) r.domElement.toBlob(blob=>this.download(blob),'image/png')
    } finally {
      if(resize) {
        r.setSize(g.width,g.height,false)
        g.film.resize(g.width,g.height,g.quality)
      }
      g.film.setFocus(0,0)
      g.state.speed=speed
      g.state.damage=damage
      game.hero.root.visible=visible
      game.clearSight(game.camera.camera.position)
      r.toneMappingExposure=startExposure
    }
  }
  private download(blob: Blob|null) {
    this.busy=false
    if(this.eventScope.signal.aborted) return
    if (!blob) {
      this.message('Não foi possível salvar a imagem.')
      return
    }
    const link=document.createElement('a')
    const url=URL.createObjectURL(blob)
    const stamp=new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')
    link.href=url
    link.download='Linha-Viva-'+stamp+'.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),15000)
    this.message('PNG pronto para download')
  }
  save() {
    if(this.busy) return
    this.busy=true
    this.game.audio.ui(true)
    this.message('Preparando imagem…')
    try { this.paint(true) }
    catch {
      this.busy=false
      this.message('Não foi possível criar a imagem.')
    }
    this.draw()
  }
  frame(dt:number) {
    const c=this.game.input, pad=c.device!=='keys'
    if(this.countdown>0 && (this.countdown-=dt)<=0) this.status.hidden=true
    if(!this.neutral && (!pad || (Math.hypot(c.moveX,c.moveZ,c.padLookX,c.padLookY)<.24&&!c.held('aim')&&!c.held('shoot')))) this.neutral=true
    if(c.press('accept') || c.press('jump')) {
      const focused=document.activeElement as HTMLElement|null
      if(!pad && focused?.matches('button:focus-visible')) focused.click()
      else this.save()
    }
    if(c.press('melee')) this.reset()
    if(c.press('drop')) this.toggle()
    const up=pad?'trial':'up', down=pad?'reset':'down'
    const left=pad?'help':'west',right=pad?'shoulder':'east'
    const edge=Number(c.press(down))-Number(c.press(up))
    const adjust=Number(c.press(right))-Number(c.press(left))
    this.repeat-=dt
    if(!this.clean) {
      const y=edge||(this.repeat<=0 ? Number(c.held(down))-Number(c.held(up)):0)
      const x=adjust||(this.repeat<=0 ? Number(c.held(right))-Number(c.held(left)):0)
      if (y || x) {
        this.repeat=(edge||adjust)?.29:.104
        if(y) this.select(this.index+y)
        else this.adjust(x)
      }
    }
    if(this.neutral) {
      const zoom=pad ? +c.held('shoot')- +c.held('aim') : +c.held('pulse')- +c.held('dash')
      const x=c.moveX,y=c.moveZ
      const dx=pad?c.padLookX:0,dy=pad?c.padLookY:0
      if(zoom || dx || dy || x || y) {
        this.rig.orbit(dx*dt*2.6,-dy*dt*1.83)
        const speed=dt*Math.min(5,this.rig.radius*.55)
        this.rig.pan(x*speed,-y*speed)
        this.rig.zoom(zoom*dt*1.4)
        this.changed=true
      }
    }
    if(this.changed) this.draw()
  }
  dispose() {
    this.eventScope.abort()
    document.body.classList.remove('photo-clean')
  }
}
