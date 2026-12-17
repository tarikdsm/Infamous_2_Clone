import type { HeroPose } from '../contracts.ts'
import type { Rig } from './rig.ts'
import { Joint } from './sculpt.ts'

const sat=(x:number)=>Math.min(1,Math.max(0,x))

// Critically damped response to a held goal, integrated in closed form.
// A clipped one-frame strike can change the rate without snapping a lip.
class Response {
  private x=0
  private speed=0

  follow(goal:number,dt:number,k:number,reset:boolean) {
    if(reset) {
      this.x=goal
      this.speed=0
    } else {
      const offset=this.x-goal
      const v=this.speed+k*offset
      const decay=Math.exp(-k*dt)
      this.x=goal+(offset+dt*v)*decay
      this.speed=(this.speed-dt*k*v)*decay
    }
    return this.x
  }
}

export class Expression {
  readonly jaw:Joint
  readonly lip:Joint
  readonly left:Joint
  readonly right:Joint
  private readonly opening=new Response()
  private readonly tension=new Response()
  private readonly recoil=new Response()
  private time=0
  private active=false
  private effort=0

  constructor({head,bones}:Rig) {
    // A common bind origin lets a cheek or lip share two moving controls.
    // Appending these joints preserves the skin indices of every costume.
    this.jaw=new Joint('mandíbula',bones,head,0,0,0)
    this.lip=new Joint('lábio',bones,head,0,0,0)
    this.left=new Joint('sorriso.E',bones,head,0,0,0)
    this.right=new Joint('sorriso.D',bones,head,0,0,0)
  }

  update(dt:number,p:HeroPose,visible:boolean) {
    const h=Number.isFinite(dt) ? Math.max(0,Math.min(.1,dt)) : 0
    this.time=(p.cut?0:this.time)+h
    const reset=!this.active || !!p.cut || (Number.isFinite(dt)&&dt>.2)
    this.active=visible
    if(!visible || (!reset&&!h))return

    const {action,mode}=p
    const climbing=mode==='climb'||mode==='mantle'||mode==='pole'
    const speed=p.velocity.length()
    const load=climbing ? .29+.64*sat(speed/7)
      : mode==='ground'&&!p.skimming ? .94*sat((speed-2.8)/8)
      : mode==='wire' ? .56*sat(speed/10)
      : mode==='down'?0:.22*sat(speed/10)
    const decay=reset?1:1-Math.exp(-(load>this.effort?4.43:1.46)*h)
    this.effort+=(load-this.effort)*decay

    const phase=sat(p.progress)
    const attack=action==='punch'||action==='kick' ? sat(1-Math.abs(phase-.39)*3.24)
      : action==='pulse' ? 1-sat(phase*1.42) : 0
    const hit=action==='hit'?1-sat(phase*1.37):0
    const focus=p.aim||action==='shoot' ? 1 : action==='drain'?.67:0
    const launch=mode==='air'&&p.launch!==undefined && p.launch>=0 ? 1-sat(3*p.launch):0
    const exert=sat(.37*this.effort+.62*focus+.81*attack+.91*hit+.73*launch)
    const press=this.tension.follow(exert,h,24,reset)
    const recoil=this.recoil.follow(hit,h,32,reset)
    const breath=.5-.5*Math.cos(this.time*2.68-.43)
    const exhale=.5+.5*Math.sin(this.time*4.93)
    const rest=.101*breath*(1-press)
    const air=this.effort*(.22+.32*exhale)*(1-.64*focus)
    const goal=mode==='down'?.21:sat(rest+air+.39*attack+.79*hit+.52*launch)
    const open=this.opening.follow(goal,h,hit?33:21,reset)
    // Rotate around a hinge below the ear. The tip of the chin moves
    // slightly back as the mandible drops.
    const angle=.076*open
    this.jaw.rotation.x=-angle
    this.jaw.position.set(.00176*recoil,.116*(1-Math.cos(angle)),.116*Math.sin(angle))
    this.lip.position.set(.00049*recoil,.00114*press+.00116*recoil,-.00071*press)
    const lift=.00112+.00097*Math.sin(1.69*this.time)-.00314*press-.0018*open
    const wide=.00161*press+.00043*breath
    this.left.position.set(-wide,lift-.00149*recoil,-.00072*press)
    this.right.position.set(wide,lift*.76+.00124*recoil,-.00059*press)
  }
}
