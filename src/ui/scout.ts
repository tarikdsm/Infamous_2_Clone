import { Light, PerspectiveCamera, Vector3 } from 'three'
import type { Game } from '../game.ts'
import { landingYaw, type Landing } from '../free.ts'
import type { Queries } from '../contracts.ts'

const turns=[0,-1.32,1.32,Math.PI,2.35,-2.35,.68,-.68]
const elevations=[.55,.32,.88,1.28,.16]

/** Frame the chosen foothold from a point with real clearance. A low side
 * view works under a bridge where a fixed top-down view would show its roof. */
export function scoutEye(world:Queries,at:Landing,yaw:number) {
  const aim=at.pos.clone()
  aim.y+=.39
  const eye=aim.clone()
  const dir=new Vector3()
  const candidate=new Vector3(),sight=new Vector3()
  const max=at.wireId===undefined?15:12.5
  let best=0
  for(const elevation of elevations){
    for(const turn of turns){
      const angle=yaw+turn+.48
      dir.set(-Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation))
      const hit=world.raycast(aim,dir,max,.235)
      const length=hit ? Math.max(0,hit.distance-.18) : max
      const score=length-.65*Math.abs(turn)-4*Math.abs(elevation-.55)
      if(score>best){
        // The clearance probe starts above the feet. A windshield can sit
        // below that probe and still hide the chosen spot on the hood.
        candidate.copy(aim).addScaledVector(dir,length)
        const distance=sight.subVectors(at.pos,candidate).length()
        if(distance<1.5 || world.raycast(candidate,sight,distance-.12))continue
        eye.copy(candidate)
        best=score
        if(!hit && turn===0 && elevation===.55)return eye
      }
    }
  }
  return eye
}

function indicator(c:CanvasRenderingContext2D,x:number,y:number) {
  c.save()
  c.translate(x,y)
  c.beginPath()
  c.ellipse(0,0,23,11,0,0,Math.PI*2)
  c.moveTo(0,-13)
  c.lineTo(-9,-26)
  c.lineTo(9,-26)
  c.closePath()
  c.fillStyle='#ffc43e43'
  c.fill()
  c.strokeStyle='#041a21'
  c.lineWidth=7
  c.stroke()
  c.strokeStyle='#ffc43e'
  c.lineWidth=4
  c.stroke()
  c.beginPath()
  c.arc(0,0,3.5,0,Math.PI*2)
  c.fillStyle='#fffbe4'
  c.fill()
  c.restore()
}

/** Only draw after the map cursor settles. Borrow the active colour path
 * and copy the centre before its frame expires. No second GL context, render
 * targets or animation loop. Restore the paused view without ticking the game. */
export function scout(game:Game,at:Landing,canvas:HTMLCanvasElement) {
  const {graphics:g,city,world}=game
  const yaw=landingYaw(city,at,game.camera.yaw)
  const eye=scoutEye(world,at,yaw)
  if(eye.distanceToSquared(at.pos)<2.25)return
  const aspect=g.width/g.height
  const ratio=canvas.width/canvas.height
  const fov=Math.atan(1.12/Math.min(aspect,ratio))*360/Math.PI
  const cam=new PerspectiveCamera(fov,aspect,.06,850)
  cam.position.copy(eye)
  cam.lookAt(at.pos)
  const hide=[game.hero.root,game.life.root,game.ghost.root,game.markers.root,game.opponents.root,
    ...game.effects.root.children.filter(child=>!(child instanceof Light))]
  // Keep the light in the render list to reuse the game's compiled materials.
  const lights=game.effects.root.children.filter(child=>child instanceof Light)
  const intensities=lights.map(light=>light.intensity)
  const visible=hide.map(o=>o.visible)
  const {speed,damage,glare}=g.state
  const view=game.camera.camera
  const c=canvas.getContext('2d')!
  const back=g.renderer.domElement
  try {
    for(const obj of hide)obj.visible=false
    for(const light of lights)light.intensity=0
    g.state.speed=g.state.damage=g.state.glare=0
    city.sight.hide()
    city.update(game.time,eye,g.quality)
    g.render(cam,at.pos,world,0)
    const w=Math.min(back.width,back.height*ratio),h=w/ratio
    c.setTransform(1,0,0,1,0,0)
    c.drawImage(back,(back.width-w)/2,(back.height-h)/2,w,h,0,0,canvas.width,canvas.height)
    indicator(c,canvas.width/2,canvas.height/2)
    canvas.dataset.view='arrival'
  } finally {
    for(const [i,obj] of hide.entries())obj.visible=visible[i]
    for(const [i,light] of lights.entries())light.intensity=intensities[i]
    Object.assign(g.state,{speed,damage,glare})
    city.update(game.time,view.position,g.quality)
    game.clearSight(view.position)
    g.render(view,game.view.pos,world,0)
  }
}
