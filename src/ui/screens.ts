import type { Game } from '../game.ts'
import type { Device } from '../input.ts'
import { timeString, type Cell } from '../activities.ts'
import { icon, titleMark, type Icon } from './art.ts'
import { topics, key, commandTable } from './bindings.ts'
import { optionLine, options, settingsTabs } from './options.ts'
import { suits } from './studio.ts'
import { faceStyles, headStyles, patterns, patternProgress } from '../wardrobe.ts'
import { transferPanel } from './transfer.ts'

export type Screen = 'home'|'pause'|'map'|'options'|'gear'|'guide'|'play'|'photo'|'pad'|'explore'

type Button = [string,string,Icon]
function list(items: Button[],mode='') {
  return '<nav class="menu-list">'+items.map(([action,label,glyph],i)=>`
     <button class="row main-row" data-row="${i}" data-action="${action}">
       ${icon(glyph)}<span>${label}</span>${mode&&action==='play'?' <small aria-hidden="true">'+mode+'</small>':''}${icon('next')}
     </button>`).join('')+'</nav>'
}

export function home(g: Game) {
  return `<div class="main-menu">
    <h1>${titleMark}</h1>
    <div class="city-caption"><i></i>Porto Âmbar<i></i></div>
    ${list([
      ['play',g.visits?'Continuar':'Jogar','play'],
      ['gear','Personagem','hero'],['guide','Controles','pad'],['options','Opções','controls'],
    ],g.activities.running?'Prova':g.battle.active?'Arena':g.battle.sparring?'Treino livre':'Exploração livre')}
  </div>`
}
export function pause(g: Game) {
  const inTrial=!!g.activities.running
  const rows: Button[]=[
    ['play','Continuar','play'],['map','Mapa da cidade','map'],
    ['gear','Personagem','hero'],['guide','Controles','pad'],['options','Opções','controls'],
    ['photo','Modo foto','camera'],
  ]
  if(!inTrial && !g.down) {
    const caption=g.battle.active?'Sair da arena':g.battle.sparring?'Dispensar máquinas':'Chamar máquinas'
    rows.push(['spar',caption,'arena'])
    if (!g.battle.active) rows.push(['explore','Exploração livre','controls'])
  }
  rows.push(['retry',inTrial?'Reiniciar prova':g.battle.active?'Reiniciar arena':'Voltar ao início','refresh'])
  if(inTrial) rows.push(['cancel','Abandonar prova','back'])
  rows.push(['home','Menu principal','home'])
  return `<div class="main-menu">
    <div class="eyebrow">${icon('pin')} ${g.location}</div>
    <h2>Pausa</h2>
    ${list(rows)}
  </div>`
}
export function gear(g: Game, page: number) {
  const choices=page>=2 ? (page===3 ? faceStyles : headStyles).map(({id,name},i)=>
    `<button class="row suit style" data-row="${i}">${icon(id)}${name} ${icon('check')}</button>`).join('')
    : page===1 ? patterns.map(({id,name},i)=>{
    const locked=!patternProgress(id,g).open
    return `<button class="row suit ${locked?'locked':''}" data-row="${i}" aria-disabled="${locked}">
      <span class="swatch ${id}"></span>${name} ${icon(locked?'locked':'check')}</button>`
  }).join('') : suits.map(({name,color},i)=>`<button class="row suit" data-row="${i}">
       <span style="--dye:${color}"></span>${name} ${icon('check')}</button>`).join('')
  return `<div class="wardrobe panel">
    <div class="eyebrow">Personagem</div>
    <h2>Íris</h2>
    <p class="role">Mensageira de Porto Âmbar</p>
    ${tabs(['Cor','Estampa','Cabeça','Rosto'],page)}
    ${choices}
    <p id="tailor" aria-live="polite"></p>
   </div>
   <div class="turntable" data-studio>
     <div class="motion-strip">
       <button data-action="motion" aria-label="Trocar movimento"></button>
       <button data-action="freeze" aria-label="Pausar movimento"></button>
     </div>
     <button data-action="rotateLeft" aria-label="Girar para a esquerda">${icon('back')}</button>
     <button data-action="zoom" aria-label="Alternar aproximação">${icon('zoom')}</button>
     <button data-action="rotateRight" aria-label="Girar para a direita">${icon('next')}</button>
   </div>`
}

function tabs(names: string[],page: number, row=false) {
  return `<div class="tabs">${names.map((name,i)=>`<button data-tab="${i}" ${row?'data-row="'+i+'"':''}
    class="${page===i?'chosen':''}">${name}</button>`).join('')}</div>`
}
export function guide(page: number,d: Device) {
  return `<div class="panel manual">
    <div class="eyebrow">Manual de campo</div>
    <h2>Controles</h2>
    ${tabs(topics.map(o=>o.name),page,true)}
    <div id="command-table">${commandTable(page,d)}</div>
  </div>`
}
export function settings(g: Game,page: number) {
  const rows=options[page]
  const pad=page===1 ? `<button class="option row" data-action="pad" data-row="${rows.length}">
    <span>Calibrar controle</span>${icon('pad')}</button>` : ''
  return `<div class="panel settings">
    <div class="eyebrow">Linha Viva</div>
    <h2>Opções</h2>
    ${tabs(settingsTabs,page)}
    ${rows ? `<div class="options-list">${rows.map((o,i)=>optionLine(g.save.settings,o,i)).join('')}${pad}</div>
    <p class="tip" id="description"></p>
    <button class="reset" data-action="restore">${icon('refresh')} Restaurar esta aba</button>` : transferPanel(g)}
  </div>`
}

function cellList(g:Game,cells:Cell[]) {
  const column=(n:number)=>Math.min(7,Math.max(0,Math.floor((n+160)/40)))
  return cells.map((cell,i)=>{
    const {collected,pos,name}=cell
    const ref=String.fromCharCode(65+column(pos.x))+(column(pos.z)+1)
    const distance=Math.round(g.player.pos.distanceTo(pos))
    return `<button class="row place collectible ${collected?'done':''}" data-row="${i}" aria-disabled="${collected}">
      <em>${ref}</em><span>${name}</span><small>${collected?'Coletada':distance+' m'}</small>
      ${icon(collected?'check':cell===g.activities.waypoint?'pin':'cell')}</button>`
  }).join('')
}

export function map(g: Game,page: number,cells:Cell[]=[]) {
  const destinations = g.city.landmarks.map((p,i)=>{
    return `<button class="row place" data-row="${i}">
      <em>${i+1}</em><span>${p.name}</span>
      ${icon(p===g.activities.waypoint?'pin':p.kind==='start'?'home':'map')}
    </button>`
  }).join('')
  const arenas = g.battle.arenas.map(({mark,pattern},i)=>{
    const time=g.save.records[mark.id],done=g.save.arenas.includes(mark.id)
    const machines=pattern.flat()
    const heavy=machines.filter(u=>u==='warden').length
    return `<button class="row route arena-entry ${done?'done':''}" data-row="${i}">
      <b>${icon(done?'check':'arena')} ${mark.name}</b>
      <span>${pattern.length} ondas   ·   ${machines.length} máquinas${heavy?'   ·   '+heavy+(heavy===1?' Bastião':' Bastiões'):''}</span>
      <span class="record">Melhor tempo &nbsp; ${time?timeString(time):'—'}</span>
    </button>`
  }).join('')
  const routes = g.activities.routes.map((r,i)=>{
    const time=g.save.records[r.id]
    return `<button class="row route" data-row="${i}">
      <b>${icon('time')} ${r.name}</b><span>${r.summary}</span>
      <span class="record">Ouro &nbsp; ${timeString(r.gold)} &nbsp; / &nbsp; Melhor &nbsp; ${time?timeString(time):'—'}</span>
    </button>`
  }).join('')
  return `<div class="atlas panel">
    <div class="places">
      <div class="eyebrow">Mapa da cidade</div>
      <h2>Porto Âmbar</h2>
      ${tabs(['Destinos','Provas','Arenas','Células'],page)}
      <div class="place-list">${page===3?cellList(g,cells):page===2?arenas:page?routes:destinations}</div>
      ${page===0?`<div class="scout" hidden>
        <div class="scout-head"><h3>Ponto livre</h3>
          <button data-action="level" hidden><span></span> Mudar nível <b></b></button>
        </div>
        <canvas width="768" height="296" aria-label="Área de chegada ampliada"></canvas>
        <p id="landing" aria-live="polite"></p><p id="move-pin"></p>
      </div>`:''}
      <div class="travel-info"></div>
      <div class="map-actions">
        ${page===3?'':'<button data-action="take">'+icon(page===2?'arena':page?'run':'next')+[' Viajar',' Iniciar prova',' Iniciar arena'][page]+'</button>'}
        ${page===1||page===2?'':'<button data-action="pin">'+icon('pin')+' <span>Marcar</span></button>'}
      </div>
    </div>
    <div class="cartography">
      <canvas aria-label="Mapa dos destinos e das linhas elétricas"></canvas>
      <div class="legend">
       <span>${icon('cell')} ${g.save.cells.length} / ${g.activities.cells.length} células</span>
       <span>${icon('arena')} ${g.save.arenas.length} / ${g.battle.arenas.length} arenas</span>
       <span>${icon('time')} ${g.activities.routes.filter(r=>g.save.records[r.id]).length} / ${g.activities.routes.length} provas</span>
      </div>
    </div>
  </div>`
}

export function footer(screen: Screen,page: number,d: Device) {
  const button = (id: string, text: string) => '<button data-action="'+id+'">'+text+'</button>'
  const back=screen!=='home' ? button('back',key(d,'back')+' Voltar'):''
  const browse='<span>'+key(d,'list')+' Navegar</span>'
  const accept='<span>'+key(d,'accept')+' Selecionar</span>'
  const switchTab = '<span>'+key(d,d==='keys'?'dash':'drop')+' '+key(d,'pulse')+' Abas</span>'
  let hints=''
  switch(screen) {
    case 'home':case 'pause': hints=browse+accept; break
    case 'explore': hints=browse+'<span>'+key(d,'adjust')+' Trocar grupo</span>'+accept;break
    case 'photo': hints='<span>'+key(d,'framing')+' Girar</span><span>'+key(d,'move')+' Enquadrar</span><span>'+
      key(d,'focusZoom')+' Zoom</span><span>'+key(d,'tools')+' Ajustes</span>'+
      button('restorePhoto',key(d,'select')+' Restaurar')+button('cleanPhoto',key(d,'drop')+' Ocultar')+
      button('savePhoto',key(d,'accept')+' Salvar'); break
    case 'gear': hints=switchTab+'<span>'+key(d,'rotate')+' Girar</span>'+button('zoom',key(d,'zoom')+' Zoom')+'<span>'+key(d,'accept')+' Vestir</span>'; break
    case 'options': hints=switchTab+(options[page]?'<span>'+key(d,'adjust')+' Ajustar</span>'+button('restore',key(d,'select')+' Restaurar'):browse+accept); break
    case 'pad': hints='<span>'+key(d,'adjust')+' Ajustar</span>'+button('testRumble',key(d,'select')+' Vibração')+button('applyZone',key(d,'accept')+' Aplicar'); break
    case 'map': hints=switchTab+(page?'':button('cursor',key(d,'cursor')+' Ponto livre')+button('pin',key(d,'select')+' Marcar'))+'<span>'+key(d,'accept')+([' Viajar',' Iniciar prova',' Iniciar arena',' Marcar célula'][page])+'</span>';break
    case 'guide': hints='<span>'+key(d,'adjust')+' Abas</span>'+button('repeatHints',key(d,'select')+' <span>Rever dicas no jogo</span>');break
  }
  return back+hints
}
