import type { Limb } from './rig.ts'
import { Joint, type Pt, type Sculpt } from './sculpt.ts'

const rubber=0x202533,leather=0x492f32,graphite=0x485160
const steel=0x717984,brass=0xe59c48,copper=0xc66a36,aqua=0x3bf5ff
const skin=0x9d573c
const saturate=(x:number)=>Math.min(1,Math.max(0,x))

export class Tendons {
  readonly thumb:Joint
  readonly digits:Joint[]
  constructor(bones:Joint[], readonly limb:Limb) {
    const {hand,s,fingers}=limb
    const suffix=s===1?'.D':'.E'
    this.thumb=new Joint('punho.polegar'+suffix,bones,hand,-1.42*s,-4.29,-4.16)
    this.digits=['indicador','médio','anelar','mínimo'].map((name,i)=>
      new Joint('dedos.'+name+suffix,bones,fingers,-s*.34,-3.39,(i-1.5)*2.287))
  }
  update() {
    // Derive the flexion of each distal joint from the actual grip, after
    // contact IK. The thumb settles across the outside of the bent index.
    const {s,fingers}=this.limb
    const angle=Math.abs(fingers.rotation.z)
    const grip=saturate((angle-.067)/1.48)
    const curl=saturate((angle-.107)*3.6)*(1-grip)
    const spread=(1-grip)**2
    // The base sweeps around the index knuckle first. Opposition comes
    // late, once the finger has cleared the path to the side of the fist.
    const wrap=grip**3
    this.thumb.position.set(-s*(.0142+.0243*grip),-.0429-.0129*grip,-.0416-.026*grip)
    this.thumb.rotation.set(.09*spread-.206*grip-1.021*wrap,s*(.712*wrap-.246*grip),
      s*(.12*spread-.673*grip+.743*wrap))
    for(let i=0;i<4;i++) {
      const t=i/3
      const bend=grip*(1.19+.08*t)+curl*(.034+.21*t)
      this.digits[i].rotation.set((.5-t)*spread*.112,.031*s*curl*(t-.5),-s*bend)
    }
  }
}

function coil(m:Sculpt,{cuff,s}:Limb) {
  // Exposed copper conductor, seated on a taper and fed underneath the
  // outside rail. Adjacent turns retain a thin, continuous dark separation.
  const r=s===1?6.31:5.68
  const normal:Pt=[s,0,0]
  m.on(cuff).mat('hard')
  const collar=(color:number,y:number,w:number,rad:number)=>{
    if(w<1.01)m.loft(color,[[y-w/2,rad,rad],[y+w/2,rad,rad]],20)
    else m.loft(color,[[y-w/2,rad-.57,rad-.57],[y-w*.37,rad,rad],[y+w*.37,rad,rad],
      [y+w/2,rad-.57,rad-.57]],20,undefined,[.34,.93,1.12,.57])
  }
  m.loft(0x222636,[[-26.41,3.14,3.26],[-25,4.38,4.39],[-21.25,r-1.18,r-1.18],
    [-11,r-.34,r-.34],[-8,4.91,4.93]],20)
  collar(steel,-9.19,3.16,r+.27)
  collar(rubber,-11.29,1.59,r)
  collar(steel,-21.37,2.68,r-.31)
  collar(rubber,-24.13,2.76,4.92)
  collar(0x262b34,-19.81,1.28,r-.1)
  collar(0x20242e,-8.02,.46,r+.33)
  collar(copper,-24.61,.48,5.06)
  for(let i=0;i<6;i++) {
    const a=(i+.5)*Math.PI/3
    m.oval(brass,[Math.sin(a)*(r+.27),-9.19,Math.cos(a)*(r+.27)],[.47,.47,.47],6,3)
    m.oval(rubber,[Math.sin(a)*(r-.32),-21.37,Math.cos(a)*(r-.32)],[.44,.44,.44],6,3)
  }
  m.rings(copper,7,141,(i,a)=>{
    const t=i/140
    const turn=14*Math.PI*t
    const rad=r-.179-.697*t+.483*Math.cos(a)
    return [s*Math.cos(turn)*rad,-12.08-t*7.63+.481*Math.sin(a),Math.sin(turn)*rad]
  },s>0,(_i,a)=>.51+.69*Math.max(0,Math.cos(a)))
  for(const edge of [-1,1]){
    const way=(a:number,y:number,d:number):Pt=>[s*d*Math.sin(a),y,edge*d*Math.cos(a)]
    m.strap(0x282d37,[way(.18,-8.7,r+.22),way(.18,-11.72,r+.45),way(.06,-19.13,r-.23),
      way(.06,-21.97,r-.29)],[0,0,edge],1.38,.72)
    m.tube(steel,[way(.18,-9.53,r+.59),way(.18,-11.72,r+.83),way(.06,-19.13,r+.11),
      way(.06,-21.23,r+.09)],.184,5)
  }
  m.strap(rubber,[[s*(r+.16),-8.62,0],[s*(r+.63),-11.5,0],[s*(r+.13),-20.8,0]],normal,4.37,1.87)
  m.strap(steel,[[s*(r+1.14),-8.74,0],[s*(r+1.66),-11.04,0],[s*(r+1.05),-20.81,0],
    [s*(r-.27),-22.16,0]],normal,3.11,.79)
  m.strap(0x142333,[[s*(r+2.08),-10.33,0],[s*(r+1.5),-19.72,0]],normal,1.94,.38)
  m.mat('lit')
  collar(aqua,-11.49,.48,r+.11)
  collar(aqua,-23.17,.57,5.08)
  for(let i=0;i<3;i++) {
    const at=(j:number):Pt=>[s*(r+2.249-.153*j),-11.16-2.66*j,0]
    m.strap(aqua,[at(i),at(i+.859)],normal,.81,.21)
  }
}

function palm(m:Sculpt,{limb:{s,hand},thumb}:Tendons) {
  const normal:Pt=[s,0,0]
  m.on(hand).mat('cloth','leather').loft(rubber,[
    [-10.21,1.27,2.84],[-9.33,2.24,4.42],[-8.19,2.54,4.71],[-6.89,2.66,4.68],
    [-5.61,2.91,4.56],[-3.93,2.86,4.13],[-2.38,2.93,3.79],[.62,3.01,3.61],[2.29,2.73,3.24]],
    16,([x,y,z])=>[x,y+.19*Math.sin(2*z),z], [.43,.61,.88,.93,.95,.84,.71,.62,.43])
  m.loft(leather,[[-2.72,2.96,3.98],[-2.16,3.27,4.1],[.21,3.28,3.99],[.68,2.86,3.69]],16)
  m.stitch(0x8f6c53,Array.from({length:17},(_,i)=>[3.31*Math.sin(i*Math.PI/8),
    -1.87,-4.18*Math.cos(i*Math.PI/8)]),.87,.051)
  m.mat('hard').strap(steel,[[3.24*s,-.38,-1.36],[3.28*s,-1.87,-1.44]],normal,1.72,.42)
  m.strap(graphite,[[s*2.71,-2.11,0],[s*3.01,-5.12,0],[s*2.59,-8.43,0]],normal,5.42,.84)
  m.strap(rubber,[[s*3.08,-2.81,0],[s*3.41,-5.07,0],[s*3.12,-7.44,0]],normal,3.86,.61)
  m.strap(steel,[[s*3.65,-3.57,0],[s*3.78,-5,0],[s*3.58,-6.81,0]],normal,2.13,.35)
  for(let j=0;j<4;j++){
    const z=(j-1.5)*2.05
    m.oval(j===0?copper:graphite,[s*(2.36-.092*z*z),-8.37,z],[.76,1.12,.91],8,4)
  }
  const arc=(rad:number,raise:number)=>Array.from({length:19},(_,j):Pt=>
    [-s*raise,-5.96+rad*Math.sin(j*Math.PI/9),rad*Math.cos(j*Math.PI/9)])
  m.tube(0x131b23,arc(1.98,2.46),.49,6)
  m.tube(copper,arc(1.79,2.83),.184,5)
  m.mat('lit').strap(aqua,[[s*3.88,-3.93,0],[s*4.03,-5.17,0],[s*3.84,-6.23,0]],normal,1.07,.18)
  m.oval(aqua,[-s*2.62,-5.96,0],[.41,1.62,1.62])
  // Uniform skin weights around each cross-section keep the webbing out
  // of the nail as the thumb turns almost perpendicular to its rest axis.
  const web=[
    [0,-2.72,-2.08,2.19,0],[-.69,-3.13,-2.81,2.32,.04],
    [-1.27,-3.66,-3.61,2.22,.16],[-1.62,-4.18,-4.09,1.99,.4],
    [-1.89,-4.78,-4.51,1.87,.65],[-2.14,-5.31,-4.76,1.74,.86],
    [-2.43,-5.93,-5.06,1.57,.99],[-2.56,-6.45,-5.21,1.52,1],
    [-2.62,-6.58,-5.25,1.35,1],[-2.59,-6.52,-5.23,1.08,1],
  ]
  let weight=0
  m.on(hand,thumb,()=>weight).mat('cloth','leather').rings(rubber,10,web.length,(i,a)=>{
    const [x,y,z,r,w]=web[i]
    weight=w
    const u=r*Math.cos(a),v=r*Math.sin(a)
    return [s*(x+.91*u),y-.391*u-.248*v,z+v]
  },s>0,(i,a)=>i===web.length-1?.47:.78+.11*Math.cos(a))
  m.on(thumb).mat('skin').loft(skin,[
    [-4.88,.09,.08,-.99,-1.72*s],[-4.74,.59,.52,-1.09,-1.68*s],
    [-4.31,.94,.89,-1.23,-1.58*s],[-3.74,1.061,1.012,-1.28,-1.47*s],
    [-3.14,1.071,1.032,-1.29,-1.4*s],[-2.74,1.212,1.141,-1.23,-1.27*s],
    [-1.63,1.36,1.34,-.93,-1.03*s]],10,undefined,[.72,.83,.92,1,.93,.89,.62])
  m.oval(0xae7359,[-1.44*s,-3.76,-2.224],[.582,.699,.124],8,4)
}

function digits(m:Sculpt,{limb:{s,fingers},digits}:Tendons) {
  for(const [i,joint] of digits.entries()) {
    const z=(i-1.5)*2.13,h=[4.46,5.16,4.68,3.31][i]
    const w=[1,1,.939,.827][i]
    m.on(fingers,joint,y=>(-y-1.87)/1.62).mat('cloth','leather')
    m.tube(0x313947,[[0,.42,z],[0,-1.36,z],[-s*.16,-2.14,z*1.03],
      [-s*.24,-2.72,z*1.054],[-s*.37,-3.53,z*1.074]],
      [1.29,1.2*w,1.16*w,1.19*w,1.04*w],9)
    m.on(joint).tube(0x1e2430,[[.061*s,.414,0],[0,.127,0],[-.041*s,-.204,0],
      [-.052*s,-.216,0]],[1.126*w,1.211*w,1.17*w,.94*w],9)
    // Bend the tip into the palm. The nail uses the same cross-section as
    // the pad, including its changing slope near the end of the digit.
    const shape=(t:number,a:number,lift=0):Pt=>{
      const bulb=1-.168*t+.064*Math.cos(4*Math.PI*t)-.078*(1-saturate(t*6))
      const radius=w*bulb*Math.sqrt(Math.max(0,1-saturate((t-.798)/.202)**2))+lift
      return [s*(radius*Math.cos(a)-.446*t-1.382*t*t),
        .14-(h+.14)*t-.353*Math.cos(a)*t*radius,z*.073*t+.981*radius*Math.sin(a)]
    }
    const heights=[0,.127,.22,.32,.43,.53,.59,.69,.79,.88,.951,.988,1]
    m.on(joint).mat('skin').rings(skin,9,heights.length,(k,a)=>shape(heights[k],a),s>0,
      (k,a)=>.76+.082*Math.cos(a)+.096*Math.sin(.72*k)+.136*Math.min(1,k*.5))
    m.sheet(0xaa6a52,5,4,(u,v)=>{
      const a=2*u-1
      return shape(.578+.061*a*a+v*(.29-.091*a*a),a*.781,.053)
    },(_,v)=>.77+.272*v)
  }
}

export function gauntlet(m:Sculpt,hand:Tendons) {
  coil(m,hand.limb)
  palm(m,hand)
  digits(m,hand)
}
