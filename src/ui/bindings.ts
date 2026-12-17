import type { Device } from '../input.ts'

const names = {
  move: ['WASD','L','L'], forward: ['W','L ↑','L ↑'], look: ['Mouse','R','R'],
  sprint: ['Shift','L3','LS'], jump: ['Espaço','✕','A'], dash: ['Q','○','B'],
  link:['Mouse dir. + Q','L2 + ○','LT + B'],
  careful:['Z','L2 + L1','LT + LB'],
  wallRun:['Lado + Q','L + ○','L + B'],
  ascent: ['R + Espaço','△ + L1','Y + LB'],
  drop: ['C','L1','LB'], melee: ['F','□','X'], pulse: ['E','R1','RB'], drain: ['R','△','Y'],
  aim: ['Mouse dir.','L2','LT'], shoot: ['Mouse esq.','R2','RT'], lock: ['X','R3','RS'],
  cycle: ['Roda ou ← →','R ← →','R ← →'],
  cursor:['G','R3','RS'], spar:['B','Pausa','Pausa'], shoulder: ['G','→','→'], trial: ['T','↑','↑'], reset: ['V','↓','↓'],
  pause: ['Esc','Options','Menu'], map: ['M','Create','View'], help: ['K','←','←'],
  back: ['Esc','○','B'], accept: ['Enter','✕','A'], list: ['↑ ↓','L','L'],
  adjust: ['← →','← →','← →'], rotate: ['A D','R','R'], zoom: ['F','□','X'],
  select: ['F','□','X'], hud:['H','PS','Guia'], stats:['F3','—','—'],
  photo:['F2','Pausa','Pausa'], focusZoom:['Roda','L2 R2','LT RT'],
  framing:['Arrastar','R','R'], tools:['↑ ↓ ← →','Direcional','Direcional'],
}
type Command = keyof typeof names
export function key(d: Device, which: Command) {
  const label = names[which][d==='keys'?0:d==='ps'?1:2]
  const shape = d==='keys' ? '' : ' class="pad'+(label.length===1?' face':'')+'"'
  return '<kbd'+shape+'>'+label+'</kbd>'
}

export const topics = [
  {
    name: 'Movimento',
    tip: 'Avance contra a parede para subir. No jogo livre, segure o passo lento e caminhe até a borda para descer. Solte o botão para ficar no apoio.',
    rows: [
      ['move','Andar ou subir'],['look','Girar câmera'],['sprint','Correr e acelerar nos fios'],
      ['jump','Saltar e planar segurando'],['dash','Impulso ou esquiva'],['wallRun','Correr pela parede'],['link','Tração até o fio'],
      ['ascent','Ascensão elétrica'],['careful','Passo lento e descida'],['drop','Soltar ou evitar um apoio'],['reset','Voltar à marca ou apoio'],
    ],
  },
  {
    name: 'Combate',
    tip: 'Encadeie três golpes ou ataque do alto. Absorva carga da rede para recuperar vida e energia. No jogo livre, atire num poste ou numa caixa elétrica para atingir o grupo.',
    rows: [
      ['aim','Mirar sobre o ombro'],['shoot','Disparar raios'],['lock','Fixar ou liberar alvo'],
      ['cycle','Trocar alvo fixado'],['shoulder','Trocar ombro da mira'],
      ['melee','Golpe corpo a corpo'],['melee','Mergulho de impacto no ar'],
      ['pulse','Onda elétrica'],['drain','Absorver carga segurando'],
    ],
  },
  {
    name: 'Exploração',
    tip: 'No mapa, escolha um nível em Ponto livre. Para pegar carona, avance contra a lateral do veículo e segure o salto. Provas e arenas são opcionais.',
    rows: [
      ['map','Mapa e viagem rápida'],['spar','Chamar ou dispensar máquinas'],['trial','Ver provas ou sair da atual'],['cursor','Ponto livre no mapa'],['drain','Mudar nível no mapa'],
      ['pause','Pausar'],['help','Consultar controles'],['photo','Modo foto'],['hud','Mostrar ou ocultar interface'],['stats','Desempenho'],
    ],
  },
] as const

export function commandTable(page: number, device: Device) {
  const topic = topics[page]
  const pad = device !== 'pad' ? 'ps' : 'pad'
  return `<div class="bindings">
      <div class="binding headers"><span>Ação</span><b>Teclado e mouse</b><b>${pad==='ps'?'PlayStation':'Controle'}</b></div>
      ${topic.rows.map(([which,label])=>`<div class="binding"><span>${label}</span>
        <span>${key('keys',which)}</span><span>${key(pad,which)}</span></div>`).join('')}
    </div><p class="tip">${topic.tip}</p>`
}
