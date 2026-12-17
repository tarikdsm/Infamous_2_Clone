import { Vector3 } from 'three'
import type { Projectile } from '../combat/arena.ts'
import { visible } from '../combat/arena.ts'
import type { Game } from '../game.ts'

/** Clockwise angle from the top of the display. Independent of camera pitch and zoom. */
export function threatAngle(x: number,z: number,yaw: number) {
  const relative = Math.atan2(x,-z)-yaw
  return Math.atan2(Math.sin(relative),Math.cos(relative))
}

/** Lead a straight shot to its closest future approach. Don't signal misses or fleeing shots. */
export function approachTime(p: Projectile, target: Vector3) {
  const x=target.x-p.pos.x, y=target.y-p.pos.y, z=target.z-p.pos.z
  const speedSq=p.vel.lengthSq()
  if (speedSq<.001) return Infinity
  const t = (x*p.vel.x+y*p.vel.y+z*p.vel.z)/speedSq
  if (t<=0 || t>Math.min(.94,p.life)) return Infinity
  const distanceSq=(x-p.vel.x*t)**2+(y-p.vel.y*t)**2+(z-p.vel.z*t)**2
  return distanceSq < (p.heavy ? 2.5 : 1.8) ? t : Infinity
}

const location = new Vector3()
const cap=5
const stroke='<svg viewBox="0 0 96 29" fill="currentColor" aria-hidden="true"><path d="M2 25Q48 -1 94 25L80 24Q48 14 16 24Z"/><path d="M38 11 48 1 58 11 48 8Z"/></svg>'

/** Pool short directional flashes. An approaching enemy should have one warning even with a salvo. */
export class Threats {
  private elements: HTMLElement[]=[]
  private angles = new Float32Array(cap)
  private strength = new Float32Array(cap)
  private n = 0
  constructor(root: HTMLElement) {
    for(let i=0;i<=cap;i++) {
      const element=document.createElement('div')
      element.className=i===cap?'bearing injury':'bearing'
      element.innerHTML=stroke
      element.hidden=true
      this.elements.push(element)
      root.append(element)
    }
  }
  private mark(x: number, z: number, game: Game, power: number) {
    const angle=threatAngle(x,z,game.camera.yaw)
    for(let i=0;i<this.n;i++){
      if(Math.cos(angle-this.angles[i])>.94) {
        if(this.strength[i]<power) {
          this.strength[i]=power
          this.angles[i]=angle
        }
        return
      }
    }
    if(this.n>=cap) return
    this.angles[this.n]=angle
    this.strength[this.n++]=power
  }
  update(game: Game) {
    const { battle:b, camera:cam, player:{pos},hurtDirection:h }=game
    this.n=0
    if(!game.isDown && !b.disabled) {
      for(const arena of b.encounters) if(arena.active) for(const u of arena.units) {
        if(u.hp<=0 || (u.mode!=='windup' && !(u.mode==='attack'&&u.kind==='hunter'))) continue
        location.copy(u.center()).project(cam.camera)
        const across=location.z>1 || location.z<0 || Math.abs(location.x)>.91 || Math.abs(location.y)>.86
        const dx=u.pos.x-pos.x, dz=u.pos.z-pos.z
        const behind=dx*Math.sin(cam.yaw)-dz*Math.cos(cam.yaw)<-.12
        if(!across && !behind || !visible(game.world,b.chest,u.target)) continue
        this.mark(dx,dz,game,u.mode==='windup'?u.progress:1)
      }
      for(const shot of b.projectiles) {
        const arrival=approachTime(shot,b.chest)
        if(!Number.isFinite(arrival) || !visible(game.world,shot.pos,b.chest)) continue
        this.mark(shot.pos.x-pos.x,shot.pos.z-pos.z,game,1-arrival)
      }
    }
    for(let i=0;i<cap;i++) {
      const el=this.elements[i]
      if(i>=this.n) { if(!el.hidden) el.hidden=true; continue }
      this.display(el,this.angles[i],.76+.24*this.strength[i],.88+.21*this.strength[i])
      el.classList.toggle('imminent',this.strength[i]>.64)
    }
    const damage=this.elements[cap]
    if(!game.isDown && b.flash>.005 && h.lengthSq()>.001) {
      this.display(damage,threatAngle(h.x,h.z,cam.yaw),Math.min(1,b.flash*3.6),1.3)
    } else if(!damage.hidden) damage.hidden=true
  }
  private display(el: HTMLElement,angle: number,opacity: number,size: number) {
    if(el.hidden) el.hidden=false
    el.style.transform=`rotate(${angle}rad) translateY(-17vh) scale(${size})`
    el.style.opacity=String(opacity)
  }
}
