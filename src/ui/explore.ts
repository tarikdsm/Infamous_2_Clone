import type { Game } from '../game.ts'
import type { Device } from '../input.ts'
import { icon } from './art.ts'
import { key } from './bindings.ts'
import { practiceGroups, type PracticeGroup } from '../combat/sparring.ts'

const choices=Object.keys(practiceGroups) as PracticeGroup[]
export function chooseGroup(g:Game,step:number) {
  const b=g.battle
  const index=choices.indexOf(b.practiceGroup)
  const id=choices[(index+step+choices.length)%choices.length]
  b.configurePractice(g.player,g.camera.yaw,id,b.practiceAttacks)
  g.hitNumbers.length=0
}

const toggle=(on:boolean)=>'<b class="toggle '+(on?'on':'')+'">'+(on?'Sim':'Não')+'</b>'

export function explore(g:Game) {
  const b=g.battle, mark=g.returnPoint
  const rows=[
    ['pick','Escolher um ponto no mapa',icon('map')],
    ['markReturn',mark?'Mover ponto de retorno':'Guardar ponto de retorno',icon('pin')],
    ['recall','Voltar à marca',icon('back')],
    ['clearReturn','Apagar marca',icon('refresh')],
    ['chargeFree','Carga ilimitada',toggle(b.unlimitedCharge)],
    ['noDamage','Invulnerabilidade',toggle(b.invulnerableTraining)],
    ['practiceGroup','Máquinas de treino',`<span class="adjust"><i data-dec>${icon('back')}</i>
      <b class="value">${practiceGroups[b.practiceGroup].label}</b><i data-inc>${icon('next')}</i></span>`],
    ['attacks','Máquinas atacam',toggle(b.practiceAttacks)],
    ['spar',b.sparring?'Dispensar máquinas':'Chamar máquinas',icon('arena')],
  ]
  return `<div class="panel settings practice">
    <div class="eyebrow">Porto Âmbar</div>
    <h2>Exploração livre</h2>
    <div class="options-list">${rows.map(([action,label,value],i)=>{
      const off=i===1 ? !g.canSetReturn : (i===2||i===3) && !mark
      return `<button class="row option" data-action="${action}" data-row="${i}" aria-disabled="${off}">
        <span>${label}</span>${value}</button>`
    }).join('')}</div>
    <p class="tip" id="description" role="status"></p>
    <p class="session">Os ajustes valem só nesta sessão. Provas e arenas mantêm as regras originais.</p>
  </div>`
}

export function practiceHint(g:Game,row:number,d:Device) {
  const mark=g.returnPoint
  const recall=key(d,'reset')
  switch(row) {
    case 0: return 'Use o cursor e mude o nível para chegar em uma rua, cobertura, fio ou trecho da baía.'
    case 1: return g.canSetReturn ? 'Guarde sua posição e o ângulo da câmera. Use '+recall+' para repetir uma manobra.' :
      'Pare numa superfície fixa ou sobre um fio para guardar a posição.'
    case 2: case 3: return mark ? 'Marca em '+mark.name+' · '+Math.round(mark.pos.distanceTo(g.player.pos))+' m. '+recall+' para voltar durante a exploração.' :
      'Crie uma marca com a opção de guardar o ponto de retorno.'
    case 4: return 'Teste descargas, ondas elétricas e a Ascensão sem ficar sem carga. Os intervalos entre ataques são mantidos.'
    case 5: return 'Treine sem perder vida. Você ainda verá os impactos e poderá praticar esquivas.'
    case 6: return ({
      mixed:'Um Rastreador e uma Vespa. Após a primeira baixa em terra, entra um Bastião.',
      melee:'Um Rastreador para treinar combos e esquivas. Sem piso firme, uma Vespa assume o lugar dele.',
      heavy:'Um Bastião com armadura e ataques pesados. No ar ou na água, ele dá lugar a uma Vespa.',
      flight:'Duas Vespas velozes para praticar a mira e a troca de alvo, inclusive nos fios e no mar.',
      trio:'Rastreador, Vespa e Bastião. Treine descargas em grupo. No ar ou na água, vêm três Vespas.',
    })[g.battle.practiceGroup]
    case 7: return 'Desative os ataques para treinar em alvos móveis. Eles ainda reagem aos seus golpes e voltam depois da derrota.'
    default: return g.battle.sparring ? 'Dispense o grupo sem sair do lugar nem alterar sua carga.' :
      'Enfrente o grupo aqui mesmo. Em locais apertados ou sem piso, as Vespas substituem as máquinas terrestres.'
  }
}
