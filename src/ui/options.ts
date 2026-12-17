import type { Settings } from '../save.ts'
import { icon } from './art.ts'

export const qualityNames = { auto:'Automática',low:'Baixa',medium:'Média',high:'Alta',ultra:'Ultra' }
const weather = { sunset:'Entardecer', storm:'Tempestade', night:'Noite' }
type Field = Exclude<keyof Settings,'palette'|'pattern'>
interface Choice {
  name: string
  field: Field
  description: string
  dict?: Record<string,string>
  step?: number
}
export const settingsTabs = ['Imagem', 'Controles', 'Som', 'Progresso']
export const options: Choice[][] = [
  [
    { name:'Qualidade gráfica', field:'quality',description:'Ajusta sombras, antisserrilhamento e alcance dos detalhes.',dict:qualityNames },
    { name:'Resolução dinâmica', field:'dynamic',description:'Ajusta a resolução interna para manter a fluidez durante cenas pesadas.' },
    { name:'Clima', field:'weather',description:'Muda a iluminação, o céu e a chuva em Porto Âmbar.',dict:weather },
    { name:'Tremor de câmera', field:'shake',description:'Intensidade dos impactos durante golpes, impulsos e explosões.',step:.05 },
    { name:'Efeitos reduzidos', field:'reduced',description:'Suaviza descargas e avisos de dano. Desliga o borrão do impulso e os relâmpagos da tempestade.' },
    { name:'Dicas na tela', field:'hints',description:'Mostra sugestões de movimento e combate durante a exploração.' },
    { name:'Desempenho', field:'fps',description:'Mostra a GPU, qualidade, FPS, resolução e envios à GPU. P95 indica o tempo máximo de 95% dos quadros recentes.' },
  ],
  [
    { name:'Sensibilidade do mouse', field:'camera',description:'Velocidade de rotação da câmera com o mouse.',step:.1 },
    { name:'Sensibilidade do controle', field:'padCamera',description:'Velocidade de rotação da câmera com a alavanca direita.',step:.1 },
    { name:'Inverter eixo vertical', field:'invert',description:'Mover o mouse ou a alavanca para cima aponta a câmera para baixo.' },
    { name:'Assistência de mira', field:'assist',description:'Ajuda a mirar em máquinas visíveis perto do centro da tela.' },
    { name:'Vibração', field:'vibrate',description:'Usa a vibração quando o navegador e o controle permitem.' },
    { name:'Fantasma nas provas', field:'ghost',description:'Mostra a sua melhor corrida e a diferença de tempo em cada arco. Cada novo recorde grava a trajetória neste dispositivo.' },
  ],
  [
    { name:'Volume geral', field:'volume',description:'Controla todas as fontes de áudio do jogo.',step:.05 },
    { name:'Música', field:'music',description:'Controla a trilha de exploração, combate e provas de velocidade.',step:.05 },
  ],
]

const max = (c: Choice) => c.step===.1 ? 3 : 1
export function modify(s: Settings,c: Choice,direction: number, percent?: number) {
  const key=c.field
  const value=s[key]
  if(c.dict) {
    const keys=Object.keys(c.dict)
    Object.assign(s,{[key]:keys[(keys.indexOf(String(value))+direction+keys.length)%keys.length]})
  } else if(typeof value==='number' && c.step) {
    const raw=percent===undefined ? value + direction*c.step : Math.round(percent*max(c)/c.step)*c.step
    Object.assign(s,{[key]:Number(Math.min(max(c),Math.max(c.step===.1?.2:0,raw)).toFixed(2))})
  } else Object.assign(s,{[key]:!value})
}

export function valueWidget(s: Settings, c: Choice) {
  const value=s[c.field]
  if(typeof value==='string' && c.dict) return '<b>'+c.dict[value]+'</b>'
  if(typeof value==='number') {
    return `<span class="slider"><i style="width:${value/max(c)*100}%"></i></span>
       <b class="pct">${Math.round(value*100)}%</b>`
  }
  return '<b class="toggle '+(value?'on':'')+'">'+(value?'Sim':'Não')+'</b>'
}
export function optionLine(s: Settings,c: Choice,i: number) {
  return `<button class="option row" data-row="${i}">
     <span>${c.name}</span><span class="adjust"><i data-dec>${icon('back')}</i>
     <span class="value">${valueWidget(s,c)}</span><i data-inc>${icon('next')}</i></span></button>`
}
