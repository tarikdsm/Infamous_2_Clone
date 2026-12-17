import { AudioEngine } from './audio/index.ts'
import { Game } from './game.ts'
import { Controls } from './input.ts'
import { Graphics } from './render/index.ts'
import { readSave } from './save.ts'
import { Menus } from './ui/menu.ts'

export async function init(canvas: HTMLCanvasElement) {
  const save=readSave()
  const audio=new AudioEngine(save.settings)
  const input=new Controls()
  input.deadzone=save.settings.deadzone
  input.attach(canvas)
  input.onGesture=()=>audio.unlock()
  audio.setPaused(true)
  const status=(label:string)=>{
    const node=document.querySelector('.starting strong')
    if (node) node.textContent=label
  }
  status('Montando Porto Âmbar')
  const gfx=new Graphics(canvas,save.settings)
  await new Promise(requestAnimationFrame)
  const game=new Game(gfx,save,input,audio)
  const menu=new Menus(game)
  // The studio shares the city's lighting. Compile both while the poster is visible.
  await Promise.all([
    game.prepare(status),
    gfx.atmosphere.ready.then(()=>{
      if(!document.hidden) audio.prime()
      requestAnimationFrame(()=>menu.hud.prime())
      return menu.warmStudio()
    }),
  ])
  menu.open()
  const events=new AbortController()
  const signal=events.signal
  const sound=document.querySelector<HTMLButtonElement>('#unlock')!
  sound.addEventListener('click',()=>audio.unlock(),{signal})
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyU' && !e.repeat && !e.ctrlKey && !e.metaKey) audio.unlock()
  },{signal})
  const telemetry=import.meta.env.DEV && new URLSearchParams(location.search).has('qa') ? new Float32Array(8192) : null
  const debug={game,gfx,input,audio,menu,telemetry,frames:0}
  if(telemetry) Object.assign(window,{lab:debug})
  let last=performance.now(), token=0
  const loop=(now:number)=>{
    // Don't turn a loading pause into a 100 ms render sample. Cap
    // the simulation alone so it can catch up within twelve steps.
    const interval=Math.max(0,(now-last)/1000)
    const dt=Math.min(.1,interval)
    last=now
    input.poll()
    const needGesture=input.device!=='keys' && !audio.enabled && save.settings.volume>0
    if(sound.hidden===needGesture) sound.hidden=!needGesture
    const playing=game.active
    menu.frame(dt)
    if(game.active && playing) {
      gfx.sample(interval)
      game.frame(dt)
      menu.hud.frame(dt)
      if(telemetry) telemetry[debug.frames++%telemetry.length]=interval*1000
    }
    token=requestAnimationFrame(loop)
  }
  const resize=()=>{
    gfx.resize()
    menu.refreshBackdrop()
  }
  window.addEventListener('resize',resize,{signal})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) game.retrySave()
    audio.setHidden(document.hidden)
    last=performance.now()
  },{signal})
  window.addEventListener('pagehide',()=>game.retrySave(),{signal})
  canvas.addEventListener('webglcontextlost',()=>{
    game.pause()
    audio.setHidden(true)
    cancelAnimationFrame(token)
  },{signal})
  token=requestAnimationFrame(loop)
  if(import.meta.hot) import.meta.hot.dispose(()=>{
    cancelAnimationFrame(token)
    events.abort()
    menu.dispose()
    input.dispose()
    audio.dispose()
    game.dispose()
    gfx.dispose()
  })
}
