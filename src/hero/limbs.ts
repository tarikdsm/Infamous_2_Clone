import type { Limb } from './rig.ts'
import type { Joint, Pt, Sculpt } from './sculpt.ts'

import { boots } from './boots.ts'
import { pants } from './pants.ts'

const skin=0x995034, rubber=0x202533
const steel=0x656f7c, aqua=0x3bf5ff

function arms(m: Sculpt, {s,sleeve,clavicle,cuff,elbow,fold}: Limb) {
  const sq=(x:number)=>x*x
  const arm=[
    [-43.1,4.24,4.68,.1],[-40.4,4.68,4.83,.06],[-38.41,4.81,4.94,.03],
    [-36.42,4.93,5.19,.14],[-34.41,4.92,5.18,.08],[-32.9,4.67,4.82,.23],
    [-31.42,4.53,4.62,.34],[-30.51,4.44,4.63,.41],[-29.72,4.41,4.61,.44],
    [-28.28,4.54,4.72,.34],[-26.71,4.68,4.93,.22],[-25.27,4.91,5.14,.14],
    [-23.13,5.16,5.43,.01],[-21.3,5.42,5.71,-.06],[-16.48,5.64,5.91,.11],
  ]
  // The inside of the elbow pinches under flexion. On the opposite side
  // the extensor and triceps form separate ridges around the elbow point.
  m.on(elbow,y=>y>0?sleeve:cuff,(y,_x,z)=>{
    const t=Math.min(1,Math.abs(y)/(6.82-.24*z))
    const inner=Math.min(1,Math.max(0,(1.12-z)*.215))
    const crease=1-Math.max(0,1-Math.abs(y)/8.33)**1.86
    return t*t*(3-2*t)*(1-inner)+inner*crease
  }).mat('skin')
  m.rings(skin,22,arm.length,(i,a)=>{
    const [y,w,d,z]=arm[i],u=Math.sin(a),v=Math.cos(a)
    const flex=Math.exp(-sq((y+29.43)*.84))*Math.max(0,v)**4
    const tendon=Math.exp(-sq((y+34.64)*.24))*Math.max(0,s*u+.21*v)**3
    const point=Math.exp(-sq((y+30.04)*.69))*Math.max(0,-v)**4
    const gain=.36*tendon+.29*point-.32*flex+.063*Math.sin(3*a*s+.18*y)
    return [(w+gain)*u,y+30,z-(d+gain)*v]
  },false,(i,a)=>{
    const y=arm[i][0]
    const shadow=Math.max(0,Math.cos(a))**2*Math.exp(-sq((y+29.42)*.67))
    return .97+.102*Math.sin(a)*s-.24*shadow-.32*Math.exp(-sq((y+38.57)*.61))
      -.39*Math.exp(-sq((y+22.55)*.5))
  })
  const sleeveRows=[
    [-23.08,5.19,5.3],[-21.91,6.21,6.66],[-19.42,6.43,6.86],[-18.6,6.61,7.04],
    [-17.98,6.54,6.92],[-17.21,7.56,7.89],[-16.6,7.91,8.08],[-15.83,7.78,7.68],
    [-15.29,7.01,7.21],[-14.72,6.67,7.13],[-13.53,6.54,6.91],[-11.32,6.69,7.27],
    [-8.2,6.69,7.34],[-5.57,7.34,7.97],[-3.21,7.91,8.4,-.14],[-.81,8.15,8.69,-.28],
    [1.16,7.88,8.48,-.49],[2.85,7.26,7.98,-.94],[4.68,6.24,6.99,-1.73],
    [5.86,5.13,5.88,-2.56],[6.67,3.92,4.51,-3.52],[7.04,2.04,2.42,-4.18],[7.18,0,0,-4.79],
  ]
  let tone=1
  const cap=(y:number,x:number,z:number)=>{
    if(y<-10) {
      const t=Math.min(1,Math.max(0,(-y-13.51)/6.61))
      return t*t*(3-2*t)
    }
    const t=Math.min(1,Math.max(0,(y+4.78)/11.36))
    const medial=Math.min(1,Math.max(0,(-s*x+4.61)/11.11))
    return t*t*(3-2*t)*(.25+.58*medial)
  }
  m.on(sleeve,y=>y<-10?fold:clavicle,cap).mat('cloth')
  const cloth=(i:number,a:number,lift=0):Pt=>{
    const [y,w,d,x=0]=sleeveRows[i],u=Math.sin(a),v=Math.cos(a)
    const f=Math.min(1,(22-i)*.37)
    const lower=Math.min(1,Math.max(0,(-y-6)*.11))
    const drag=(y+4.68*v-.68*u)*.58
    const pleat=.73*Math.exp(-sq(drag))-.52*Math.exp(-1.24*sq(drag-1.21))
    const seam=Math.max(0,1-sq((y+1.8)/7.8))
    const gather=Math.exp(-sq((y+2.4+3.13*s*u-.57*v)*.84))-.74*Math.exp(-sq((y+3.64+3.13*s*u-.57*v)*.87))
    const crease=f*((.14+.27*lower)*Math.sin(5*a+s*i*.66)+.15*Math.cos(7*a-i*.48)
      +.69*pleat+.29*seam*gather)
    const bias=(.47+.77*lower)*Math.sin(2*a*s+i*.38)+.28*Math.cos(4*a+i*.58)
    const base=[.31,.67,.94,.67,.46,.84,1.08,.92,.56,.64,.82,.69,.66,.88,.91,.96,1,.95,.94,.89,.87,.77,.64][i]
    tone=base*(.91+.092*s*u+.26*crease-.25*Math.max(0,-s*u))
    return [x*s+(w+crease+lift)*u,y+f*bias,-(d+crease+lift)*v]
  }
  m.rings('jacket',32,sleeveRows.length,(i,a)=>cloth(i,a),false,()=>tone)
  const hem=[[-23.22,4.89,5.39],[-22.96,5.94,6.01],[-22.54,6.62,6.81],
    [-21.75,6.99,7.24],[-20.71,7.11,7.21],[-19.34,7.22,7.49],[-18.5,6.86,7.21],
    [-18.54,5.8,5.84]]
  const roll=(i:number,a:number,lift=0):Pt=>{
    const [y,w,d]=hem[i]
    return [(w+lift)*Math.sin(a)+.22*Math.sin(a*3+.62*i),y+.72*Math.sin(3*a-.52),-(d+lift)*Math.cos(a)]
  }
  const tones=[.24,.48,.71,1,.86,.96,.67,.4]
  m.rings('jacket',24,hem.length,(i,a)=>roll(i,a),false,i=>tones[i])
  const seam=(angle:number)=>Array.from({length:17},(_,j)=>cloth(j+5,s*angle,.11))
  m.tube('fold',seam(3*Math.PI/8),.117)
  m.stitch('trim',seam(3*Math.PI/8+.068),1.07,.073)
  // Trace the same faces on the uneven fold so its thread stays on top
  // through compression. A circular trim disappears under the pleats.
  const cuffEdge=(t:number,lift:number)=>Array.from({length:25},(_,i):Pt=>{
    const a=Math.PI*i/12,p=roll(3,a,lift),q=roll(4,a,lift)
    return [p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),p[2]+t*(q[2]-p[2])]
  })
  m.tube('fold',cuffEdge(.24,.049),.126,4)
  m.stitch('trim',cuffEdge(.65,.086),1.21,.079)
  m.on(sleeve)
  if (s === -1) {
    m.loft(rubber,[[-13.51,6.69,7.54],[-13.04,7.44,8.11],[-7.2,7.94,8.46],[-6.86,6.91,7.3]],22,
      ([x,y,z],a)=>[x,y+.46*Math.cos(a),z],[.56,.79,1,.58])
    m.mat('hard').strap(steel,[[7.69*s,-11.92,.21],[7.79*s,-8.19,.21]],[s,0,0],3.31,.92)
    m.strap(rubber,[[8.14*s,-11.48,.21],[8.24*s,-8.61,.21]],[s,0,0],2.48,.48)
    m.mat('lit').tube(aqua,[[8.43*s,-10.96,.21],[8.49*s,-9.16,.21]],.24)
  } else {
    for(const j of [10,11])m.sheet(rubber,7,1,(u,v)=>{
      const a=.91+1.25*u,start=cloth(j,a,.27),end=cloth(j+1,a,.27)
      const t=.169+.379*v+.32*u
      return [start[0]+t*(end[0]-start[0]),start[1]+t*(end[1]-start[1]),start[2]+t*(end[2]-start[2])]
    })
  }
}

export function limbs(m: Sculpt, limb: Limb, hip:Joint) {
  arms(m,limb)
  pants(m,hip,limb)
  boots(m,limb)
}
