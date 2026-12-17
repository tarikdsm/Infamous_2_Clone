import type { Game } from '../game.ts'
import { levels, withinBay, type Landing } from '../free.ts'

/** Submetre movement is kept distinct from the collision-corrected landing
 * point. Pushing towards a kerb or a wall should never leave the cursor stuck. */
export class MapCursor {
  private x=0
  private z=0
  private elapsed=0
  private held=0
  private ready=false
  private dirty=false
  private stops:Landing[]=[]
  level=0
  constructor(private game: Game) {
    const {x,z}=game.player.pos
    this.set(x,z)
    const match=this.stops.findIndex(s=>s.wireId===(game.player.wireId??undefined) && s.pos.distanceToSquared(game.player.pos)<.9)
    if(match>0)this.level=match
  }
  get target() {return this.stops[this.level]??null}
  get count() {return this.stops.length}
  cycle() {
    if(this.count>1)this.level=(this.level+1)%this.count
  }
  set(x:number,z:number,adjust=false) {
    const p=withinBay(x,z)
    const old=adjust && this.level>0 ? this.target : null
    this.x=p.x
    this.z=p.z
    this.stops=levels(this.game.city,this.game.world,p.x,p.z,this.game.traffic?.cars,this.game.ferry)
    this.level=0
    if(old){
      const i=this.stops.findIndex(s=>old.wireId!==undefined ? s.wireId===old.wireId :
        !s.wireId && Math.abs(old.pos.y-s.pos.y)<.25)
      if(i>0)this.level=i
    }
    this.dirty=true
  }
  frame(dt:number) {
    const c=this.game.input
    const keys=c.device==='keys'
    const arrow=(a:boolean,b:boolean)=>Number(a)-Number(b)
    const fromRight=Math.hypot(c.padLookX,c.padLookY)>.14
    const x=keys ? arrow(c.held('right')||c.held('east'),c.held('left')||c.held('west')) :
      fromRight ? c.padLookX : c.menuX || arrow(c.held('shoulder'),c.held('help'))
    const z=keys ? arrow(c.held('backward')||c.held('down'),c.held('forward')||c.held('up')) :
      fromRight ? c.padLookY : c.menuY || arrow(c.held('reset'),c.held('trial'))
    const pressX=keys ? arrow(c.press('right')||c.press('east'),c.press('left')||c.press('west')) :
      arrow(c.press('shoulder'),c.press('help'))
    const pressZ=keys ? arrow(c.press('backward')||c.press('down'),c.press('forward')||c.press('up')) :
      arrow(c.press('reset'),c.press('trial'))
    if(keys||Math.hypot(x,z)<.15||pressX||pressZ) this.ready=true
    if(!this.ready) return false
    this.elapsed+=dt
    const tilt=Math.hypot(x,z)
    if(pressX || pressZ) {
      this.set(this.x+pressX,this.z+pressZ,true)
      this.held=0
      this.elapsed=1
    } else if(tilt>.065) {
      this.held+=dt
      const fast=c.held('sprint')||c.held('shoot')
      if (fast || !keys || this.held>.11) {
        const speed=fast ? 246 : c.held('aim') ? 12 : keys ? Math.min(129,18+this.held*116) : 116
        const delta=dt*speed*Math.min(1,tilt)/Math.max(1,tilt)
        this.set(this.x+x*delta,this.z+z*delta,true)
      }
    } else this.held=0
    // The map is paused. Redraw its two canvases only while moving.
    if(!this.dirty || (tilt>.065 && this.elapsed<1/45)) return false
    this.elapsed=0
    this.dirty=false
    return true
  }
}
