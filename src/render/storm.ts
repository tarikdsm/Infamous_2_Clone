import { Vector3 } from 'three'
import { randomStream } from '../city/layout.ts'
import type { Ribbons } from './particles.ts'

/** A single flash in the distant rain, with the sound travelling from the return stroke. */
export class DistantStorm {
  private random=randomStream(2085137)
  private path=Array.from({length:37},()=>new Vector3())
  private forks=Array.from({length:6},()=>Array.from({length:9},()=>new Vector3()))
  private next=3.75
  private delay=0
  private age=100
  readonly origin=new Vector3()
  flash=0
  thunder=false
  private strike(eye: Vector3, yaw: number) {
    const angle=yaw+(this.random()-.5)*1.25
    const radius=362+this.random()*133
    this.origin.set(eye.x+Math.sin(angle)*radius,1,eye.z-Math.cos(angle)*radius)
    this.delay=radius/343
    this.age=0
    const side=new Vector3(Math.cos(angle),0,Math.sin(angle))
    this.path[0].copy(this.origin)
    for(let i=1;i<this.path.length;i++) {
      this.path[i].copy(this.path[i-1]).addScaledVector(side,(this.random()-.42)*16)
      this.path[i].y+=3.5+this.random()*4.7
    }
    for(const [i,branch] of this.forks.entries()) {
      branch[0].copy(this.path[8+i*4])
      const sign=i%2?1:-1
      for(let j=1;j<branch.length;j++) {
        branch[j].copy(branch[j-1]).addScaledVector(side,(this.random()-.28)*sign*18)
        branch[j].y-=1.1+this.random()*8
      }
    }
  }
  step(dt: number, amount: number, eye: Vector3,yaw: number) {
    this.thunder=false
    if(!dt) return
    if(amount<.37) {
      this.next=3.75
      this.flash=this.delay=0
      this.age=100
      return
    }
    this.next-=dt
    if(this.next<=0) {
      this.strike(eye,yaw)
      this.next=14+this.random()*9
    }
    if(this.delay>0) {
      this.delay-=dt
      if(this.delay<=0) this.thunder=true
    }
    this.age+=dt
    this.flash=this.age<.85 ? amount*Math.min(1,this.age*15)*Math.exp(-this.age*5.3):0
  }
  draw(lines: Ribbons) {
    if(this.flash<.016) return
    for(let j=1;j<this.path.length;j++) {
      lines.segment(this.path[j-1],this.path[j],2.16,[.97,1.32,1.97],this.flash*2.2)
    }
    for(const branch of this.forks) for(let j=1;j<branch.length;j++) {
      lines.segment(branch[j-1],branch[j],1.23,[.82,1.31,1.88],this.flash*1.65*(1-j/9))
    }
  }
}
