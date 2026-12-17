import { Euler, Quaternion, Vector3 } from 'three'
import type { Rig } from './rig.ts'
import { poses, stride } from './rollPose.ts'
import { ClothFloor } from './clothFloor.ts'

const last=poses.length/stride-1
const fade=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)

/** Open-ground shoulder roll. Preserve the live stride underneath the
 * authored motion, including the direction of the last airborne step. */
export class ShoulderRoll {
  private readonly data=new Float32Array(stride)
  private readonly position=new Vector3()
  private readonly angles=new Euler()
  private readonly q=new Quaternion()
  private readonly floor=new ClothFloor()
  private readonly pelvis=new Vector3()
  private readonly hip=new Quaternion()
  private readonly back=new Quaternion()
  private readonly head=new Quaternion()
  private dirty=false
  private side=1

  constructor(private rig:Rig){}

  restore(cut:boolean) {
    if(!this.dirty)return
    const {hip,back,head}=this.rig
    hip.position.copy(this.pelvis)
    hip.quaternion.copy(this.hip)
    back.quaternion.copy(this.back)
    head.quaternion.copy(this.head)
    this.dirty=false
    if(cut)this.side=1
  }

  private sample(phase:number) {
    const t=Math.max(0,Math.min(last,phase*last))
    const k=Math.min(last-1,Math.floor(t)),u=t-k
    const a=Math.max(0,k-1)*stride,b=k*stride,c=b+stride,d=Math.min(last,k+2)*stride
    for(let i=0;i<stride;i++){
      const l=poses[a+i],p=poses[b+i],r=poses[c+i],h=poses[d+i]
      this.data[i]=(p+.5*u*((r-l)+u*((2*l-5*p+4*r-h)+u*(3*(p-r)+h-l))))/4096
    }
  }

  apply(phase:number|undefined,lead:number,first:boolean) {
    if(phase===undefined)return
    if(first)this.side=lead
    const w=fade(phase/.124)*fade((1-phase)/.098)
    if(w<=0)return
    const {hip,back,head,limbs}=this.rig
    const {q,angles,data:p,side}=this
    this.pelvis.copy(hip.position)
    this.hip.copy(hip.quaternion)
    this.back.copy(back.quaternion)
    this.head.copy(head.quaternion)
    this.dirty=true
    this.sample(phase)
    hip.position.lerp(this.position.set(p[0]*side,p[1],p[2]),w)
    hip.quaternion.slerp(q.setFromEuler(angles.set(p[3],side*p[4],side*p[5],'ZXY')),w)
    back.quaternion.slerp(q.setFromEuler(angles.set(p[6],side*p[7],side*p[8],'XYZ')),w)
    head.quaternion.slerp(q.setFromEuler(angles.set(p[9],side*p[10],side*p[11])),w)
    // The rigid scarf knot is on the left even on the mirrored clip.
    this.floor.begin(hip)
    this.floor.enter(back)
    const knot=this.floor.clearance(-.119,.421,.112,.038,.045,.036)
    if(knot<.002) hip.position.y+=.002-knot
    for(const {s,thigh,shin,boot,sleeve,cuff,hand,fingers} of limbs){
      const i=s===side?12:25
      thigh.quaternion.slerp(q.setFromEuler(angles.set(p[i],side*p[i+1],side*p[i+2])),w)
      shin.quaternion.slerp(q.setFromEuler(angles.set(p[i+3],0,0)),w)
      boot.quaternion.slerp(q.setFromEuler(angles.set(p[i+4],side*p[i+5],0)),w)
      sleeve.quaternion.slerp(q.setFromEuler(angles.set(p[i+6],side*p[i+7],side*p[i+8])),w)
      cuff.quaternion.slerp(q.setFromEuler(angles.set(p[i+9],0,0)),w)
      hand.quaternion.slerp(q.setFromEuler(angles.set(p[i+10],side*p[i+11],side*p[i+12])),w)
      const grip=.072+.36*fade((phase-.39)*10)
      fingers.rotation.z+=(-s*grip-fingers.rotation.z)*w
      if(phase>.18 && phase<.39) {
        // Fingers lengthen as the hand opens. Include the spread tips
        // between poses, not just the centre of the glove.
        this.floor.begin(hip)
        this.floor.enter(back)
        this.floor.enter(sleeve)
        this.floor.enter(cuff)
        this.floor.enter(hand)
        const tips=Math.min(
          this.floor.clearance(-s*.021,-.146,-.032,.011,.012,.011),
          this.floor.clearance(-s*.021,-.151,-.011,.011,.014,.011),
          this.floor.clearance(-s*.021,-.147,.011,.011,.013,.011),
          this.floor.clearance(-s*.019,-.135,.032,.011,.011,.011),
        )
        if(tips<0)hip.position.y-=tips
      }
      if(phase<.23 || phase>.705) {
        // The live ankle orientation still contributes at both ends. Test
        // heel, tread and toe after blending, preserving the tilt of each foot.
        this.floor.begin(hip)
        this.floor.enter(thigh)
        this.floor.enter(shin)
        this.floor.enter(boot)
        const gap=Math.min(
          this.floor.clearance(0,-.089,.052,.054,.001,.033),
          this.floor.clearance(0,-.089,-.129,.061,.001,.05),
          this.floor.clearance(0,-.074,-.178,.039,.005,.019),
        )
        if(gap<0)hip.position.y-=gap
      }
    }
  }
}
