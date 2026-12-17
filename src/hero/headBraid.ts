import { ClothFloor } from './clothFloor.ts'
import type { HeroPose } from '../contracts.ts'
import type { Rig } from './rig.ts'
import { Joint, type Sculpt } from './sculpt.ts'

const link=7.1
const pi=Math.PI
const copper=0xc97942
const strands=[0x281923,0x432831,0x331f27]

// Four links start at the back clasp. Each plait crosses the centre twice
// over a complete weave. The same analytic path supplies both sides of a seam.
export class HeadBraid {
  private readonly links: Joint[]=[]
  private readonly floor=new ClothFloor()
  private readonly rig:Rig
  private phase=0
  private stream=0
  private speed=0
  private turn=0
  private lastYaw=0
  private active=false

  constructor(rig:Rig) {
    this.rig=rig
    let parent=rig.head
    for(let i=0;i<4;i++) {
      parent=new Joint('trança.nuca.'+i,rig.bones,parent,i ? 0 : 2.3,i ? -link : 22.6,i ? 0 : 11.3)
      this.links.push(parent)
    }
  }

  sculpt(m:Sculpt) {
    const root=this.links[0]
    m.on(root).mat('cloth')
    m.loft(0x211620,[[-4.1,3.14,2.6],[-2.5,3.43,3.03],[-1.1,3.21,2.77],[.47,3.88,3.16],[1.47,2.3,2.1]],16)
    m.mat('hard').loft(copper,[[-3.21,3.55,3.14],[-2.86,3.84,3.29],[-1.6,3.63,3.13],[-1.31,3.21,2.97]],16,
      undefined,[.4,1.13,.92,.47])
    m.mat('lit').loft(0x56fdff,[[-2.4,3.79,3.29],[-2.06,3.77,3.28]],16)
    for(let i=0;i<this.links.length;i++) {
      const next=this.links[i+1]
      m.on(this.links[i],next,y=>next ? -y/link : 0).mat('cloth')
      const sections=13
      for(let j=0;j<3;j++) {
        m.rings(strands[j],8,sections+1,(k,angle)=>{
          // All three plaits flatten as they cross. Stagger their ridges
          // and overlap the cores so the sky never shows through a turn.
          const t=i+k/sections, a=t*(1.08+.039*t)*pi+j*2*pi/3
          const taper=1-.052*t-.212*Math.max(0,t-3)
          const r=1.946+.122*Math.cos(2*a)+.082*Math.sin(5.71*t+j)
          return [(Math.cos(a)*1.59+r*Math.cos(angle))*taper,-link*k/sections,
            (Math.sin(2*a)*.91+.89*r*Math.sin(angle))*taper]
        },true,(k,angle)=>.96+.17*Math.cos(angle+(i*sections+k)*.28))
      }
    }
    m.mat('cloth').loft(0x251821,[[-11.69,.067,.19,.73,.37],[-10.31,.77,.45,.51,.24],
      [-9.04,1.17,.87,.46,.09],[-7.6,1.28,1.06,.29],[-6.67,1.44,1.31],[-5.72,1.88,1.56]],10)
    m.mat('hard').loft(copper,[[-8.07,1.43,1.14,.48],[-7.57,2.18,1.76,.25],[-6.47,2.17,1.67],
      [-6.31,1.97,1.39]],12,undefined,[.31,1.17,.96,.42])
  }

  // Damped response to speed and turning, followed by a delayed ripple.
  // The clasp points over the rolled hood while the tip hangs on the right.
  update(dt:number,pose:HeroPose,visible:boolean) {
    if(!visible) {
      this.active=false
      return
    }
    dt=Number.isFinite(dt) ? Math.max(0,Math.min(.1,dt)) : 0
    const yaw=this.rig.root.rotation.y
    const target=Math.min(1,pose.velocity.length()*.076+(pose.mode==='glide' ? .29 : 0))
    if(!this.active || pose.cut) {
      this.phase=0
      this.lastYaw=yaw
      this.speed=this.turn=0
      this.stream=target
      this.active=true
    }
    const decay=Math.exp(-dt*13)
    const diff=this.stream-target
    const impulse=this.speed+13*diff
    this.stream=target+(diff+dt*impulse)*decay
    this.speed=(this.speed-13*dt*impulse)*decay
    const spin=dt ? Math.max(-1,Math.min(1,Math.sin(yaw-this.lastYaw)*.11/dt)) : 0
    this.turn+=(spin-this.turn)*(1-decay)
    this.lastYaw=yaw
    this.phase=(this.phase+dt*(3.24+this.stream*6.3))%(2*pi)
    const w=this.stream
    const rolling=pose.roll!==undefined
    if(rolling){
      this.floor.begin(this.rig.hip)
      this.floor.enter(this.rig.back)
      this.floor.enter(this.rig.head)
    }
    for(let i=0;i<this.links.length;i++) {
      const a=this.phase-.86*i
      const whip=(.035+.045*w)*Math.sin(a)
      const pitch=i===0 ? -1.34-.095*w : i===1 ? .58-.268*w : i===2 ? .54-.295*w : .222-.351*w
      this.links[i].rotation.set(pitch+whip,(i===0 ? -.24*this.turn : -.071*this.turn)+.063*Math.cos(a),
        (i===0 ? .358 : -.038)-.105*this.turn+(.053+.039*w)*Math.sin(a+.74))
      if(rolling){
        const last=i===this.links.length-1
        this.floor.lift(this.links[i],0,last?-.101:-.071,0,last?.03:.035)
        this.floor.enter(this.links[i])
      }
    }
  }
}
