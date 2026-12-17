import { Vector3 } from 'three'
import type { CollisionWorld } from '../motion/collision.ts'
import { sample, type Track } from '../motion/wires.ts'
import { CYAN, ICE } from './particles.ts'
import type { Effects } from './effects.ts'

interface Leg {
  line: Track
  from: number
  end: 0 | 1
  start: number
  finish: number
}

const speed=64
const tail=9.5
const range=77
const cap=32
const A=new Vector3(),B=new Vector3(),D=new Vector3()

function metres(line:Track,a:number,b:number) {
  // Simpson quadrature of the arc length of a sagging conductor.
  return Math.abs(b-a)/6 * (line.metric(a)+4*line.metric((a+b)*.5)+line.metric(b))
}

function at(leg:Leg,d:number,p:Vector3) {
  const {line,from,end,start,finish}=leg
  const t=from+(end-from)*(d-start)/(finish-start)
  const corrected=t+(end?1:-1)*(d-start-metres(line,from,t))/line.metric(t)
  sample(line,Math.min(1,Math.max(0,corrected)),p)
  p.y+=.014
  return p
}

/** Build the travel order once per discharge. Use the exact split junctions
 * used by Ride. Cables crossing at different elevations stay independent. */
export function trace(line:Track,t:number,reach:number) {
  const legs:Leg[]=[], pending:Leg[]=[]
  const used=new Set<Track>([line])
  function add(line:Track,from:number,end:0|1,start:number) {
    const finish=start+metres(line,from,end)
    const leg={line,from,end,start,finish}
    if (finish-start>.0001) legs.push(leg)
    if (finish<reach) pending.push(leg)
  }
  add(line,t,0,0)
  add(line,t,1,0)
  while(pending.length && legs.length<cap) {
    let nearest=0
    for(let i=1;i<pending.length;i++)if(pending[i].finish<pending[nearest].finish)nearest=i
    const here=pending.splice(nearest,1)[0]
    const point=here.end?here.line.b:here.line.a
    for (const next of here.line.ends[here.end]) {
      if (used.has(next)) continue
      used.add(next)
      const back=next.b.distanceToSquared(point)<next.a.distanceToSquared(point)
      add(next,back?1:0,back?0:1,here.finish)
      if(legs.length>=cap)break
    }
  }
  return legs
}

type Wave={born:number; reach:number; power:number; legs:Leg[]}

export class Current {
  private readonly waves:Wave[]=[]
  private readonly connection=new Vector3()
  readonly via=new Vector3()
  constructor(private world:CollisionWorld){}

  clear(){this.waves.length=0}

  /** The optional return point borrows storage until the next event. */
  emit(time:number,pos:Vector3,wireId:number|null,radius:number,strong=false,relay=false) {
    let line:Track|undefined,t=0,best=radius*radius
    for(const w of this.world.wires.query(pos.x,pos.z,radius)){
      if(wireId!==null && w.id!==wireId)continue
      let u=w.project(pos)
      for(let i=0;i<2;i++){
        sample(w,u,D).sub(pos)
        const step=(D.dot(w.along)*w.lengthXZ+D.y*w.vertical(u))/(w.metric(u)**2)
        u=Math.max(0,Math.min(1,u-step))
      }
      const distance=sample(w,u,D).distanceToSquared(pos)
      if (distance>best)continue
      // Leave the cover vertically before arcing towards the line. On a
      // tall transformer a flat ray can run through its own lid.
      A.copy(pos)
      if (distance>.36) {
        const trial=relay ? [.15,.55,1.15,2.3] : [.12]
        let clear=false
        for(const height of trial) {
          A.y=pos.y+height
          B.subVectors(D,A)
          if (!this.world.raycast(A,B,B.length()-.22,.018)) {clear=true;break}
        }
        if(!clear)continue
      }
      this.via.copy(A)
      best=distance
      line=w
      t=u
    }
    if (!line) return null
    const reach=strong?range:34
    if(this.waves.length>=4)this.waves.shift()
    const born=time+(strong?Math.sqrt(best)/speed:0)
    this.waves.push({born,reach,power:strong?1.18:.7,legs:trace(line,t,reach)})
    return sample(line,t,this.connection)
  }

  draw(time:number,effects:Pick<Effects,'lines'|'motes'>) {
    for(let i=this.waves.length-1;i>=0;i--){
      const {born,reach,power,legs}=this.waves[i]
      const front=(time-born)*speed
      if (front>reach+tail) {this.waves.splice(i,1);continue}
      if (front<=0)continue
      const intensity=power*Math.min(1,(reach+tail-front)/17)
      for(const leg of legs){
        const low=Math.max(leg.start,front-tail)
        const high=Math.min(leg.finish,reach,front)
        if(high-low<.001)continue
        const n=Math.ceil((high-low)/.86)
        at(leg,high,A)
        if(front===high) {
          effects.motes.light(A,1.07*power,ICE,1.25*intensity)
          effects.motes.light(A,.43,CYAN,1.73*intensity)
        }
        for(let j=1;j<=n;j++){
          const d=high+(low-high)*j/n
          at(leg,d,B)
          const amp=Math.max(.025,1-(front-d)/tail)
          effects.lines.segment(A,B,.117+.078*amp,CYAN,intensity*amp*amp,.93)
          if (amp>.42) effects.lines.segment(A,B,.327,ICE,.089*amp*intensity)
          A.copy(B)
        }
      }
    }
  }
}
