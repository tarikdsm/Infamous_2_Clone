import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './ui/menu.css'
import './ui/hud.css'
import { titleMark } from './ui/art.ts'

declare global {
  interface Window {
    cityBoot?: { readonly failed:boolean; recover():void; ready():void }
  }
}

const loader=document.querySelector<HTMLElement>('#loader')!
const poster=document.querySelector<HTMLElement>('#poster')!
const canvas=document.querySelector<HTMLCanvasElement>('#view')!

document.body.dataset.screen='loading'
loader.innerHTML=`<div class="main-menu"><h1>${titleMark}</h1><div class="city-caption"><i></i>Porto Âmbar<i></i></div>
  <div class="starting"><strong>Preparando a cidade</strong><div></div></div></div>`

let failure=false
function unable(msg: string) {
  failure=true
  document.body.dataset.screen='loading'
  document.querySelector<HTMLElement>('#menu')!.hidden=true
  document.querySelector<HTMLElement>('#hud')?.setAttribute('hidden','')
  poster.hidden=loader.hidden=false
  loader.innerHTML=`<div class="main-menu"><h1>${titleMark}</h1><p>${msg}</p><button class="reload">Tentar novamente</button></div>`
  loader.querySelector('button')!.onclick=()=>location.reload()
}

canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  unable('A conexão com a placa gráfica foi interrompida. Recarregue o jogo para voltar a Porto Âmbar.')
})

async function boot() {
  if (window.cityBoot?.failed) return
  const {init}=await import('./app.ts').catch(err=>{
    // The browser caches a failed module import for this document. A
    // single fresh document also picks up the current hashed filenames.
    if(window.cityBoot && /fetch|load|network|importing.*module/i.test(String(err)))
      window.cityBoot.recover()
    throw err
  })
  if (failure || window.cityBoot?.failed) return
  window.cityBoot?.ready()
  await init(canvas)
  if(!failure) {
    loader.hidden=true
    loader.replaceChildren()
  }
}
void boot().catch(err=>{
  if(window.cityBoot?.failed)return
  console.error(err)
  if(failure) return
  unable(/webgl|context/i.test(String(err))
    ? 'O jogo precisa de WebGL 2. Ative a aceleração gráfica no navegador e reinicie o navegador.'
    : 'Não foi possível carregar a cidade. Verifique a conexão e tente novamente.')
})
