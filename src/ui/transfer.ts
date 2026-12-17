import type { Game } from '../game.ts'
import { exportProgress, importProgress, maxProgressBytes } from '../progress.ts'
import { icon } from './art.ts'

function tallies(g: Game) {
  const { save, activities, battle }=g
  const races=activities.routes.filter(r=>save.records[r.id]).length
  return `<div>${icon('cell')}Células<b>${save.cells.length} / ${activities.cells.length}</b></div>
    <div>${icon('arena')}Arenas<b>${save.arenas.length} / ${battle.arenas.length}</b></div>
    <div>${icon('time')}Provas<b>${races} / ${activities.routes.length}</b></div>`
}
export function transferPanel(g:Game) {
  return `<div class="tallies">${tallies(g)}</div>
    <p class="progress-note local">O progresso fica neste navegador. Use um arquivo para mudar de dispositivo ou levar suas conquistas para a versão portátil.</p>
    <p class="progress-note unsaved" role="alert">O navegador não conseguiu salvar tudo. Guarde suas conquistas em um arquivo antes de sair. O arquivo não inclui preferências.</p>
    <button data-row="0" class="option row" data-action="exportProgress">Salvar em arquivo ${icon('next')}</button>
    <button data-row="1" class="option row" data-action="importProgress">Carregar arquivo ${icon('next')}</button>
    <input type="file" id="progress-file" accept=".json,application/json" hidden>
    <p class="tip" role="status" id="description"></p>`
}

export const transferHints=[
  'O arquivo inclui células, arenas, melhores tempos e fantasmas. As opções de controle, áudio e imagem ficam aqui.',
  'Suas conquistas serão combinadas com as do arquivo. O melhor tempo de cada desafio será mantido.',
]

export function downloadProgress(g:Game) {
  const output=document.querySelector<HTMLElement>('#description')!
  try {
    const url=URL.createObjectURL(new Blob([exportProgress(g)],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url
    a.download='Linha-Viva-progresso.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(url),3000)
    output.textContent='Arquivo preparado. Confira os downloads do navegador.'
  } catch {
    output.textContent='Não foi possível criar o arquivo neste navegador.'
  }
}
export function openProgress(g:Game) {
  const input=document.querySelector<HTMLInputElement>('#progress-file')!
  const output=document.querySelector<HTMLElement>('#description')!
  if(navigator.userActivation?.isActive===false) {
    output.textContent='Para escolher um arquivo, pressione Enter no teclado ou clique em Carregar arquivo.'
    return
  }
  input.value=''
  input.onchange=async()=>{
    const file=input.files?.[0]
    if(!file||!input.isConnected) return
    if(file.size>maxProgressBytes) {
      output.textContent='Arquivo grande demais. Escolha um arquivo de progresso de até 192 KiB.'
      return
    }
    try {
      const data=await file.text()
      if(!input.isConnected) return
      const result=importProgress(g,data)
      document.querySelector<HTMLElement>('.tallies')!.innerHTML=tallies(g)
      output.textContent=!result.saved ? 'Progresso carregado na sessão. O navegador não conseguiu guardar tudo. Salve uma cópia antes de sair.'
        : result.changed ? 'Progresso combinado. Seus melhores tempos e opções foram preservados.'
        : 'Você já tem todas as conquistas e os melhores tempos desse arquivo.'
    } catch {
      output.textContent='Não foi possível ler o progresso. Escolha um arquivo JSON criado por Linha Viva.'
    }
  }
  input.click()
}
