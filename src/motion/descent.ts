import { Vector3 } from 'three'
import type { MotionState } from '../contracts.ts'
import type { CollisionWorld } from './collision.ts'

const turn=.232, lower=.38
const ease=(t:number)=>t*t*(3-2*t)

/** A step over a roof, facing back towards the wall. The move has two
 * swept legs and plays the existing pull-up backwards, after the pivot. */
export class Descent {
  private readonly start=new Vector3()
  private readonly lip=new Vector3()
  private readonly hang=new Vector3()
  private readonly delta=new Vector3()
  private readonly probe=new Vector3()
  private readonly target=new Vector3()
  private readonly normal=new Vector3()
  private readonly input=new Vector3()
  private elapsed=0
  private initial=0
  private angle=0
  private settling=false
  active=false
  get turning(){return this.active && this.elapsed<turn}

  constructor(private world:CollisionWorld,private radius:number,private height:number,private reach:number){}

  reset(){this.active=this.settling=false}

  /** Measure the original stick in camera axes. Holding forward during the
   * orbit must neither drop the wall nor immediately climb back up. */
  held(move:Vector3,look:Vector3) {
    if(!this.settling)return false
    const dot=this.input.x*(move.z*look.x-move.x*look.z)+this.input.z*move.dot(look)
    if(move.lengthSq()<.0064 || dot<.81*move.length())this.settling=false
    return this.settling
  }

  private clear(from:Vector3,to:Vector3) {
    const {world,probe,radius,height}=this
    world.moveBody(probe.copy(from),this.delta.subVectors(to,from),radius,height)
    return probe.distanceToSquared(to)<1e-10 && world.canStand(to,radius,height)
  }

  begin(pos:Vector3,move:Vector3,look:Vector3,facing:Vector3) {
    const {world,radius,height,reach,lip,hang,probe,normal}=this
    const wall=world.supportAt(pos.x,pos.z,pos.y,radius)
    if(!wall?.climbable || wall.id<0 || wall.local || wall.radius || wall.parked ||
        wall.kind==='vehicle' || wall.kind==='tree' || wall.kind==='facade' ||
        wall.max.y-wall.min.y<reach || pos.y-wall.max.y>.01)return null
    const sideX=move.x>0 ? 1 : -1,sideZ=move.z>0 ? 1 : -1
    const x=sideX>0 ? wall.max.x : wall.min.x,z=sideZ>0 ? wall.max.z : wall.min.z
    const gapX=(x-pos.x)*sideX,gapZ=(z-pos.z)*sideZ
    const strength=move.length(),step=.28
    if(strength<.1)return null
    // Leave lateral room for both palms on the same face.
    const canX=gapX<=step && Math.abs(move.x)>.48*strength &&
      pos.z>wall.min.z+.20 && pos.z<wall.max.z-.20
    const canZ=gapZ<=step && Math.abs(move.z)>.48*strength &&
      pos.x>wall.min.x+.20 && pos.x<wall.max.x-.20
    if(!canX && !canZ)return null
    const across=canX && (!canZ || gapX<gapZ)
    normal.set(across?sideX:0,0,across?0:sideZ)
    lip.copy(pos).addScaledVector(normal,(across?gapX:gapZ)+radius+.0001)
    hang.copy(lip).y-=reach
    // Exclude adjacent decks, short steps and overhead obstacles. At the
    // bottom of the sweep the handhold must still be the very same wall.
    const below=world.supportAt(lip.x,lip.z,pos.y+.1,radius)
    if((below && below.max.y>=hang.y-.02) || !this.clear(pos,lip) || !this.clear(lip,hang))return null
    const hit=world.grip(probe.copy(hang),this.delta.copy(normal).multiplyScalar(-.048),radius,height,this.target)
    if(hit!==wall || this.target.dot(normal)<.9999)return null
    this.initial=Math.atan2(facing.x,-facing.z)
    const d=Math.atan2(-normal.x,normal.z)-this.initial
    this.angle=Math.atan2(Math.sin(d),Math.cos(d))
    this.start.copy(pos)
    this.input.set(move.z*look.x-move.x*look.z,0,move.dot(look)).normalize()
    this.elapsed=0
    this.active=this.settling=true
    return wall
  }

  get outward(){return this.normal}

  advance(p:MotionState,dt:number) {
    const {start,lip,hang,target}=this
    const before=p.progress
    this.elapsed+=dt
    if(this.turning) {
      const yaw=this.initial+this.angle*ease(this.elapsed/turn)
      p.facing.set(Math.sin(yaw),0,-Math.cos(yaw))
      return true
    }
    p.facing.copy(this.normal).negate()
    const t=p.progress=Math.max(0,1-(this.elapsed-turn)/lower)
    if(t>.6)target.lerpVectors(lip,start,ease((t-.6)/.4))
    else target.lerpVectors(hang,lip,ease(t/.6))
    // Recheck moving obstacles after committing. Test the two halves
    // separately when a tick straddles the lip, never cut its corner.
    const clear=before>.6 && t<=.6
      ? this.clear(p.pos,lip) && this.clear(lip,target) : this.clear(p.pos,target)
    if(!clear)return false
    if(before>.65 && t<=.65)p.events.push('mantle')
    p.vel.subVectors(target,p.pos).multiplyScalar(1/dt)
    p.pos.copy(target)
    if(t===0) {
      p.vel.setScalar(0)
      p.mode='climb'
      this.active=false
    }
    return true
  }
}
