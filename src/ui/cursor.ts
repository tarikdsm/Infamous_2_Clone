import type { Game } from '../game.ts'
import { destination, withinBay } from '../free.ts'

/** Submetre movement is kept distinct from the collision-corrected landing
 * point. Pushing towards a kerb or a wall should never leave the cursor stuck. */
export class MapCursor {
  private x=0
  private z=0
  private elapsed=0
  private held=0
  private ready=false
  private dirty=false
  constructor(private game: Game) {
    const {x,z}=game.player.pos
    this.set(x,z)
  }
  get target() {
    return destination(this.game.city,this.game.world,this.x,this.z,this.game.traffic?.cars)
  }
  set(x:number,z:number) {
    const p=withinBay(x,z)
    this.x=p.x
    this.z=p.z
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
      this.set(this.x+pressX,this.z+pressZ)
      this.held=0
      this.elapsed=1
    } else if(tilt>.065) {
      this.held+=dt
      const fast=c.held('sprint')||c.held('shoot')
      if (fast || !keys || this.held>.11) {
        const speed=fast ? 246 : c.held('aim') ? 12 : keys ? Math.min(129,18+this.held*116) : 116
        const delta=dt*speed*Math.min(1,tilt)/Math.max(1,tilt)
        this.set(this.x+x*delta,this.z+z*delta)
      }
    } else this.held=0
    // The map is paused. Redraw its two canvases only while moving.
    if(!this.dirty || (tilt>.065 && this.elapsed<1/45)) return false
    this.elapsed=0
    this.dirty=false
    return true
  }
}
