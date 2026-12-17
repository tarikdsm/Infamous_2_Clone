import type { Limb } from './rig.ts'
import type { Pt, Sculpt } from './sculpt.ts'

const rubber=0x1b2130,welt=0x313743,hide=0x48505c,ink=0x252d38
const copper=0x9c663e,steel=0x737781
const sat=(x:number)=>Math.max(0,Math.min(1,x))
const shape=(x:number,t:number)=>Math.sign(x)*Math.abs(x)**t
const tau=2*Math.PI

function outsole(m:Sculpt,{boot,s}:Limb) {
  // The ball and the heel touch the magnetic support. A shallow arch on
  // the medial side and a raised toe break up the profile in a stride.
  m.on(boot).mat('cloth','leather')
  const profile=(a:number,h:number,r=0):Pt=>{
    const u=shape(Math.sin(a),.769),v=shape(Math.cos(a),.85)
    const inner=Math.max(0,-s*u)
    const z=-4.97-(14.21+r)*v
    const gate=Math.exp(-((z+1)**2)/12)
    const w=6.26+r+.59*v-.86*gate*inner
    const y=h+.75*gate*inner+.93*sat((-z-14)*.194)**2+.24*sat((z-7)*.47)
    return [w*u-.47*s*v*v,y,z+.56*s*u*Math.max(0,v)]
  }
  const layers=[[-8.61,-.51],[-8.29,.09],[-7.71,.27],[-6.36,.33],[-6.16,.18],[-5.91,-.14]]
  m.rings(rubber,24,layers.length,(i,a)=>profile(a,layers[i][0],layers[i][1]),false,
    i=>[.42,.94,1.14,1,.77,.42][i])
  // Underside and discrete tread pads remain rigid in boot space.
  m.rings(welt,24,2,(i,a)=>i?profile(a,-8.61,-.51):[0,-8.61,-4.97])
  const pads=[[-16.06,4.24],[-13.37,5.44],[-10.61,5.89],[-7.73,5.96],[-4.71,5.64],
    [1.47,5.31],[4.34,5.12],[6.97,4.04]]
  for(const [z,w] of pads) {
    const lead=z<0? .77 : -.47
    m.strap(0x282e39,[[-w,-8.54,z],[0,-8.54,z+lead],[w,-8.54,z]],[0,-1,0],1.88,.92)
  }
  m.rings('jacket',24,4,(i,a)=>profile(a,[-6.26,-6.04,-5.3,-5.09][i],[.06,.24,.24,.13][i]),
    false,i=>[.68,1.08,.96,.57][i])
  m.rings(welt,24,4,(i,a)=>profile(a,[-5.28,-5.06,-4.41,-4.16][i],[.06,.194,.15,-.07][i]),
    false,i=>[.56,1,1.19,.81][i])
  for(const dir of [-1,1]) {
    const angle=dir*1.86
    const guard=[profile(angle-.21,-7.61,.3),profile(angle,-7.72,.34),profile(angle+.21,-7.61,.3)]
    m.strap(ink,guard,[dir,0,0],1.52,.41)
  }
}

// Padded tongue and leather upper share one last. Eyelets, crossing laces
// and edges are sampled from it, so they flex over the instep together.
function upper(m:Sculpt,{boot,shin,s}:Limb) {
  const rows=[
    [-4.74,6.44,13.89,-4.92],[-3.9,6.43,13.68,-4.91],
    [-3.26,6.39,13.46,-4.82],[-2.39,6.26,12.97,-4.47],
    [-1.58,6.18,12.08,-4.02],[-.4,6.08,10.68,-3.04],
    [.85,6.01,9.17,-2.02],[2.36,5.87,8.19,-1.32],
    [3.88,5.8,7.28,-.66],[5.51,5.7,6.92,-.34],[6.91,5.77,6.64,-.13],
    [8.4,5.61,6.11,-.05],
  ]
  const at=(i:number,a:number,r=0):Pt=>{
    const j=Math.floor(i),q=i-j
    const p=rows[j],b=rows[Math.ceil(i)]
    const section=(k:number)=>p[k]+q*(b[k]-p[k])
    const flare=sat(1-i*.133)
    const u=shape(Math.sin(a),1-.22*flare),v=shape(Math.cos(a),1-.15*flare)
    const x=u*(section(1)+r+.48*v*flare)-.44*s*v*v*flare
    const y=section(0)+.72*Math.max(0,v)**8*flare-.15*Math.cos(a*4)*Math.sin(i*1.08)
    return [x,y,section(3)-(section(2)+r)*v+.31*s*u*Math.max(0,v)*flare]
  }
  const ankle=(y:number,_x:number,z:number)=>sat((y+1.19)/6.88)*sat((z+14.26)/6.3)
  m.on(boot,shin,ankle).mat('cloth','leather')
  m.rings(hide,24,rows.length,(i,a)=>at(i,a),false,(i,a)=>{
    const stain=sat((Math.cos(a)-.47)*3)*sat(i*.21)
    return [.48,.68,.94,1,.96,.81,.89,1,.94,.83,.79,.49][i]*(1-.34*stain)
  })
  // Protective cap with a rolled vamp seam.
  const tip=(u:number,v:number,r=0)=>at(v*(4.77-1.47*u*u),u*1.41,.18+r)
  m.sheet(ink,16,5,(u,v)=>tip(2*u-1,v),(_u,v)=>.69+.33*Math.sin(Math.PI*v))
  m.tube(0x191f28,Array.from({length:17},(_,j)=>tip(j/8-1,.98,.051)),.188,5)
  m.stitch(0x757778,Array.from({length:17},(_,j)=>tip(j/8-1,.86,.19)),.84,.061)
  const tongue=(i:number,a:number,r:number):Pt=>at(i,a*(.498+.017*(i-5)),r)
  m.sheet(0x272b34,8,6,(u,v)=>tongue(4.78+v*6,2*u-1,.39),u=>.69+.33*Math.sin(Math.PI*u))
  for(const dir of [-1,1]) {
    const side=(i:number,t:number,d:number)=>tongue(i,dir*(.946+.27*t),d)
    const lacePath=Array.from({length:7},(_,i)=>side(i+4.79,.7,.58))
    m.strap(ink,lacePath,[dir*.63,.42,-.71],1.71,.64)
    m.stitch(0x979187,lacePath.map(([x,y,z])=>[x+.28*dir,y+.143,z-.23]),.89,.067)
    for(let i=0;i<5;i++) {
      const a=side(5+i,.17,.89)
      m.mat('hard').oval(copper,a,[.419,.378,.438],6,3)
      if(i===4)break
      m.mat('cloth','leather')
      const crossing=dir===(i%2?-1:1)
      const path=Array.from({length:6},(_,j):Pt=>{
        const t=j/5
        return tongue(5+i+t,dir*(1-2*t),.94+(crossing ? .35 : 0)*Math.sin(Math.PI*t))
      })
      m.tube(0x22222a,path,.237,5)
    }
    m.mat('cloth','leather')
    // Quarter panels and raised heel cup wrap under the ankle buckle.
    const cuts=[at(1.04,dir*1.18,.34),at(3.1,dir*1.36,.32),at(5.51,dir*1.49,.34),
      at(7.63,dir*1.61,.27),at(10.17,dir*1.66,.32)]
    m.strap(ink,cuts,[dir,0,0],2.79,.57)
    m.strap(0x5b5352,cuts.map(([x,y,z])=>[x+dir*.22,y,z]),[dir,0,0],1.21,.41)
  }
  const heel=(u:number,v:number,d=0):Pt=>at(.74+v*(6.77-3.39*u*u),Math.PI+1.29*u,.31+d)
  m.sheet(0x292b35,14,5,(u,v)=>heel(2*u-1,v),(_u,v)=>.57+.47*v)
  m.tube(0x60413b,Array.from({length:15},(_,i)=>heel(i/7-1,1,.09)),.189,5)
  m.stitch(0x91786b,Array.from({length:15},(_,i)=>heel(i/7-1,.91,.124)),.91,.061)
  const pull=[at(5.21,Math.PI,.56),at(7.86,Math.PI,.45),at(10.41,Math.PI,.33)]
  m.strap(rubber,pull,[0,0,1],2.73,.61)
  m.strap('fold',pull.map(([x,y,z])=>[x,y,z+.29]),[0,0,1],1.34,.32)
}

function cuff(m:Sculpt,{shin,s}:Limb) {
  const twist=([x,y,z]:Pt,a:number):Pt=>[x,y+.61*Math.sin(a+.871),z]
  m.on(shin).mat('cloth','leather').loft(0x573934,[
    [-31.51,5.71,6.74],[-29.14,6.22,7.11,.24],[-27.97,6.37,7.09,.33],
    [-27.07,6.91,7.58,.45],[-26.38,7.04,7.71,.52],[-25.79,6.91,7.66,.53],
    [-25.43,6.43,7.03,.56],[-25.52,5.51,6.18,.54]],
    20,twist,[.41,.69,.74,1,.96,.88,.66,.31])
  m.loft(rubber,[[-36.3,5.4,6.61],[-35.81,6.09,7.01],[-34.57,6.25,7.26],
    [-32.16,6.37,7.39],[-29.41,6.53,7.6],[-29.03,5.98,6.83]],20,twist,[.31,.84,1,.96,.93,.53])
  m.mat('cloth').loft('jacket',[[-31.37,6.59,7.59],[-29.84,6.66,7.71]],20,twist)
  const piping=Array.from({length:21},(_,j):Pt=>{
    const a=tau*j/20
    return twist([6.49*Math.sin(a),-32.16,-7.48*Math.cos(a)],a)
  })
  m.stitch(0x786f6a,piping,.94,.074)
  m.strap(ink,[[s*6.27,-35.21,.14],[s*6.51,-31.54,.26],[s*6.78,-27.31,.38]],[s,0,0],3.38,1.24)
  m.mat('hard').strap(steel,[[s*6.92,-33.16,.31],[s*7.06,-29.62,.39]],[s,0,0],3.63,.81)
  m.strap(rubber,[[s*7.37,-32.44,.31],[s*7.41,-30.26,.34]],[s,0,0],2.19,.39)
  m.strap(copper,[[s*7.62,-31.91,.36],[s*7.63,-30.86,.33]],[s,0,0],2.47,.18)
  const line:Pt[]=[[-2.11,-33.49,6.98],[0,-33.91,7.43],[2.11,-33.49,6.98]]
  m.strap(ink,line,[0,0,1],1.61,.84)
  m.mat('lit').tube(0x3bf5ff,line.map(([x,y,z])=>[x,y,z+.41]),.228,6)
}

export function boots(m:Sculpt,limb:Limb) {
  outsole(m,limb)
  upper(m,limb)
  cuff(m,limb)
}
