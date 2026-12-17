import { Vector3 } from 'three'
import { durations } from '../combat/timing.ts'
import { DASH_SPEED, DASH_TIME, GRAVITY, JUMP } from '../motion/controller.ts'
import { wireHeight } from './conductor.ts'
import { rollDuration } from '../motion/landing.ts'
import type { HeroPose, HeroTerrain } from '../contracts.ts'

const scenes=['Em pé','Caminhada','Corrida','Salto','Combate','Planar','Luva','Fio','Rolamento'] as const
const tangent=new Vector3(0,0,-1)
const floor={max:new Vector3(),kind:'ground' as const,id:0}
const landing:HeroTerrain={supportAt:()=>floor,step(){}}
const flightTime=2*JUMP/GRAVITY

/** A silent, separate figure and clock. Model rotation, outfit changes
 * and camera zoom leave a held frame exactly as the player chose it. */
export class Rehearsal {
  private index=0
  private age=0
  private cut=true
  readonly pose:HeroPose={mode:'ground',progress:0,velocity:new Vector3(),charge:1}
  height=0
  frozen=false
  get name(){return scenes[this.index]}
  get rate(){return this.name==='Rolamento'?.43:1}
  get next(){return scenes[(this.index+1)%scenes.length]}
  reset() {
    this.index=this.age=this.height=0
    this.cut=true
    this.frozen=false
  }
  change() {
    this.index=(this.index+1)%scenes.length
    this.age=0
    this.frozen=false
  }
  advance(dt:number) {
    if(this.frozen)return false
    if(!dt && !this.cut)return false
    this.age+=dt*this.rate
    this.height=0
    const pose=this.pose
    pose.cut=this.cut
    this.cut=false
    pose.mode='ground'
    pose.progress=0
    pose.roll=undefined
    pose.rest=undefined
    pose.action=pose.side=pose.terrain=pose.support=undefined
    pose.velocity.set(0,0,0)
    switch(this.name) {
      case 'Luva':pose.rest='inspect';break
      case 'Caminhada':pose.velocity.z=-1.68;break
      case 'Corrida':pose.velocity.z=-9.2;break
      case 'Salto':{
        const t=this.age%(flightTime+1.12)-.48
        pose.velocity.z=-6.5
        if(t>=0 && t<flightTime){
          this.height=t*(JUMP-.5*GRAVITY*t)
          pose.terrain=landing
          pose.mode='air'
          pose.velocity.y=JUMP-GRAVITY*t
        }
        break
      }
      case 'Combate':{
        const a=durations.punch,b=2*a+durations.kick
        const t=this.age%(b+1.15)
        if(t<b){
          pose.action=t<2*a?'punch':'kick'
          pose.side=t>=a && t<2*a?'left':'right'
          pose.progress=t<2*a?(t%a)/a:(t-2*a)/durations.kick
        }else if(t>b+.21 && t<b+.21+durations.pulse){
          pose.action='pulse'
          pose.progress=(t-b-.21)/durations.pulse
        }
        break
      }
      case 'Fio': {
        const t=this.age%5.2
        const boost=t>=2.89 && t<2.89+DASH_TIME
        const walk=8*Math.min(1,Math.max(0,(t-.49)*5))
        const slide=9.5*Math.min(1,Math.max(0,(t-1.86)*3))
        const speed=boost ? DASH_SPEED : Math.max(0,walk+slide-32*Math.max(0,t-3.86))
        pose.mode='wire'
        pose.support=tangent
        this.height=wireHeight
        pose.velocity.copy(tangent).multiplyScalar(speed)
        break
      }
      case 'Rolamento': {
        // Start on a running stride. Keep the pose, fabric and return
        // to full extension on the same slow-motion clock.
        const t=this.age%1.47-.4
        pose.velocity.z=-10.8
        if(t>=0 && t<rollDuration)pose.roll=t/rollDuration
        break
      }
      case 'Planar':
        pose.mode='glide'
        this.height=.38+.057*Math.sin(this.age*2.35)
        pose.velocity.set(5.4*Math.sin(this.age*2.1),-3,-12)
        break
    }
    return true
  }
}
