import type { Game } from '../game.ts'
import { padType, stick } from '../input.ts'
import { writeSave } from '../save.ts'
import { icon } from './art.ts'
import './calibration.css'

const help='Solte os analógicos. Aumente a zona até os dois pontos ficarem dentro do círculo tracejado.'
function text(node: HTMLElement, value:string) {
  if(node.textContent!==value) node.textContent=value
}
const percent=(fraction:number)=>Math.round(fraction*100)+'%'
function dial(i:number) {
  return `<div class="pad-dial">
    <div class="stick-plot" aria-hidden="true">
      <i class="deadzone"></i><i class="raw-stick"></i>
    </div>
    <div class="response">
      <h3>${i?'Câmera':'Movimento'}</h3>
      <strong class="axis-value">0%</strong><span class="rest">Em repouso</span>
      <div class="trigger"><b class="button-name"></b><span><i></i></span><em>0%</em></div>
    </div>
  </div>`
}
function reading(dial: HTMLElement) {
  const get=(selector:string)=>dial.querySelector<HTMLElement>(selector)!
  return {
    root:dial, dot:get('.raw-stick'), zone:get('.deadzone'), amount:get('.axis-value'),
    rest:get('.rest'), trigger:get('.trigger i'), analog:get('.trigger em'), name:get('.button-name'),
  }
}

/** Isolate calibration from menu navigation. Moving a stick here never moves the selection. */
export class Calibration {
  private dials: ReturnType<typeof reading>[]
  private device: HTMLElement
  private result: HTMLElement
  private setting: HTMLInputElement
  private current: HTMLElement
  private messageTime=0
  private testing=false

  constructor(private game:Game,root:HTMLElement) {
    root.innerHTML=`<div class="panel calibration">
      <div class="eyebrow">${icon('pad')} <span id="device-name"></span></div>
      <h2>Calibrar controle</h2>
      <div class="readings">${dial(0)}${dial(1)}</div>
      <div class="zone-box">
        <label for="zone">Zona morta</label>
        <button data-action="less" aria-label="Diminuir zona morta">${icon('back')}</button>
        <input id="zone" type="range" min="5" max="35" step="1" value="${Math.round(game.input.deadzone*100)}">
        <button data-action="more" aria-label="Aumentar zona morta">${icon('next')}</button>
        <strong id="zone-current"></strong>
      </div>
      <p class="tip" role="status"></p>
      <div class="tune-controls">
        <button data-action="applyZone">${icon('check')} Aplicar</button>
        <button data-action="testRumble">Testar vibração</button>
        <button data-action="defaultZone">Padrão</button>
      </div>
    </div>`
    this.dials=Array.from(root.querySelectorAll<HTMLElement>('.pad-dial')).map(reading)
    this.device=root.querySelector('#device-name')!
    this.setting=root.querySelector('#zone')!
    this.current=root.querySelector('#zone-current')!
    this.result=root.querySelector('.tip')!
    this.setting.oninput=()=>this.adjust(0)
    this.frame(0)
  }
  adjust(direction:number) {
    const value=this.setting.valueAsNumber+direction
    this.setting.value=String(value)
    this.game.input.deadzone=this.setting.valueAsNumber/100
  }
  defaults() {
    this.setting.value='15'
    this.adjust(0)
  }
  private tell(message:string) {
    text(this.result,message)
    this.messageTime=2.8
  }
  async test() {
    const {input,save}=this.game
    const motor=input.activePad?.vibrationActuator
    if(!save.settings.vibrate) {this.tell('Ative a vibração em Opções para testar.');return}
    if(!motor?.playEffect) {this.tell('O navegador não detectou um motor de vibração disponível.');return}
    if(this.testing) return
    this.testing=true
    try {
      const status=await motor.playEffect('dual-rumble',{duration:300,strongMagnitude:.56,weakMagnitude:.82})
      this.tell(status==='preempted'?'Teste interrompido.':'Comando enviado ao controle. Confira a vibração nas mãos.')
    } catch {
      this.tell('O navegador não conseguiu acionar a vibração neste controle.')
    } finally {this.testing=false}
  }
  frame(dt:number) {
    const input=this.game.input
    const pad=input.activePad
    const ps=pad && padType(pad)==='ps'
    const name=ps?'PlayStation':'Controle'
    text(this.device,pad?name+' conectado':'Aguardando controle')
    text(this.current,percent(input.deadzone))
    this.messageTime-=dt
    if(this.messageTime<=0) text(this.result,pad?help:'Conecte o controle e pressione um botão com a janela do jogo em foco.')
    for(let i=0;i<2;i++) {
      const d=this.dials[i]
      const rawX=pad?.axes[2*i]||0,rawY=pad?.axes[2*i+1]||0
      const r=Math.max(1,Math.hypot(rawX,rawY))
      const zone=i ? input.lookDeadzone : input.deadzone
      const filtered=stick(rawX,rawY,zone)
      const strength=Math.hypot(filtered[0],filtered[1])
      const trigger=pad?.buttons[6+i]?.value||0
      d.dot.style.left=50+50*rawX/r+'%'
      d.dot.style.top=50+50*rawY/r+'%'
      d.zone.style.width=d.zone.style.height=percent(zone)
      d.root.classList.toggle('engaged',strength>0)
      text(d.amount,percent(strength))
      text(d.rest,pad?(strength>0?'Em uso':'Em repouso'):'Sem sinal')
      text(d.name,ps?(i?'R2':'L2'):(i?'RT':'LT'))
      text(d.analog,percent(trigger))
      d.trigger.style.width=percent(trigger)
    }
  }
  confirm() {
    this.game.save.settings.deadzone=this.game.input.deadzone
    writeSave(this.game.save)
  }
  dispose() {
    this.setting.oninput=null
    this.game.input.deadzone=this.game.save.settings.deadzone
  }
}
