import type { Limb } from './rig.ts'
import type { Joint, Pt, Sculpt } from './sculpt.ts'

const canvas=0x424959,webbing=0x1d222e,leather=0x492e29
const plate=0x454d59,steel=0x85817c,brass=0xb07941
const sat=(x:number)=>Math.max(0,Math.min(1,x))
const ridge=(x:number)=>Math.exp(-x*x)-.81*Math.exp(-1.9*(x-1.08)**2)

// Circumferences are taken along the full leg, in thigh space. The two
// sections join under the strap, fully bound to the thigh on both sides.
const sections=[
  // y, width, depth, offset, occlusion
  [-74,5.27,6.3,.21,.28],[-70.76,6.11,6.97,.32,.49],[-68.94,6.16,6.92,.51,.57],
  [-67.79,6.49,7.14,.68,.69],[-66.97,7.53,8.16,.73,.91],[-65.89,7.42,8.14,.77,1.06],
  [-64.97,6.97,7.42,.71,.78],[-63.7,6.99,7.44,.73,.83],[-61.82,7.38,7.94,.92,.96],
  [-58.73,7.79,8.19,1.04,1],[-56.43,7.84,8.23,.9,.99],[-54.28,7.68,7.87,.72,.95],
  [-52.07,7.19,7.25,.59,.81],[-50.21,6.72,6.68,.33,.79],[-49.14,6.66,6.47,.23,.71],
  [-47.98,7.09,7.07,.09,.92],[-46.54,7.32,7.27,.03,1.02],[-45.51,6.97,7.37,-.21,.81],
  [-43.89,7.05,7.44,-.27,.88],[-42.46,7.34,7.52,-.36,.95],[-40.77,7.31,7.45,-.42,.81],
  [-39.32,7.36,7.51,-.56,.91],[-37.76,7.91,8.09,-.46,1.04],[-36.47,7.42,7.75,-.54,.79],
  [-34.89,7.83,8.36,-.57,.97],[-32.06,8.13,8.53,-.68,1],[-30.61,8.26,8.54,-.69,.96],
  [-29.03,8.1,8.66,-.61,.79],[-27.81,7.94,8.61,-.57,.62],[-26.37,7.87,8.52,-.52,.57],
  [-24.74,8.14,8.82,-.56,.6],[-23.29,8.69,9.56,-.58,.91],[-21.96,8.79,9.86,-.56,.93],
  [-19.24,9.04,10.13,-.32,.99],[-16.88,9.23,10.31,-.21,1],[-14.01,9.37,10.46,.12,1],
  [-10.11,9.58,10.88,.57,.97],[-6.93,9.54,11.12,.74,.95],[-4.12,9.47,11.27,.78,.89],
  [-.36,9.21,10.97,.77,.83],[3.86,8.19,9.87,.69,.61],[7.71,4.56,6.14,.61,.44],
]

function trousers(m:Sculpt,hip:Joint,{s,thigh,shin,knee:patella}:Limb) {
  const divide=29
  let value=1
  const at=(i:number,a:number,d=0):Pt=>{
    const [y,w,h,z,shade]=sections[i]
    const u=Math.sin(a),v=Math.cos(a)
    const back=(1-v)*.5
    const outside=s*u
    const delta=y+43
    const knee=sat(1.37-Math.abs(delta)*.091)
    const cuff=sat(1.24-Math.abs(y+65.8)*.21)
    const load=sat(1.28-Math.abs(y+15.29)*.081)
    const straps=1-sat((Math.abs(y+26.33)-1.17)*.74)
    const warp=(2.34*outside+.53*v+1.61*Math.sin(2*a+i*.38))*knee
    const press=delta+1.39*outside+1.33*v-.62*Math.sin(4*a-s*.19*i)
    const darts=knee*(.24+.81*back)*(ridge((press-5.27)*.59)+.74*ridge((press-1.6)*.71)
      +.83*ridge((press+4.3)*.67))
    const creases=load*(.68*ridge((y+18.6-3.08*outside)*.44)
      +.6*ridge((y+12.72-1.16*v+4.22*outside)*.52))
    const grain=(.29*cuff+.16*load+.16*knee)*Math.sin(5*a+i*.92)+.074*Math.sin(8*a-i*.69)
    const fold=(creases+darts+grain)*(1-straps)-.31*sat((-y-67)*.41)
    const bias=.47*warp+.78*cuff*Math.sin(3*a+i*.54)+.27*load*Math.sin(2*a-i*.66)
    const inset=sat(-outside*1.89-1.04)*sat((y+17)*.09)
    const occlusion=1-.32*inset-.19*knee*back-.43*sat(outside*2.1-1.05)*load-.22*straps
    value=shade*occlusion*Math.max(.58,1+.38*fold)
    return [(w+fold+d-.61*inset)*u,y+bias,z-(h+fold+d)*v]
  }
  for(const lower of [true,false]) {
    const start=lower?0:divide
    const stop=lower?divide:sections.length-1
    // Keep the outer arc round. The back of the knee gathers earlier
    // so the crease closes before the calf reaches the thigh.
    if(lower) m.on(patella,y=>y>0?thigh:shin,(y,_x,z)=>{
      const t=sat(Math.abs(y)/(9.47-.25*z))
      const inner=sat((z-.09)*.17)
      const crease=1-sat(1-Math.abs(y)/13.63)**2.02
      return t*t*(3-2*t)*(1-inner)+inner*crease
    })
    else m.on(thigh,hip,(y,x)=>sat((y+13)*.052)*(.47+.42*sat(-s*x*.18)))
    const point=(i:number,a:number,d=0)=>{
      const p=at(start+i,a,d)
      if(lower)p[1]+=43
      return p
    }
    m.mat('cloth','denim').rings(canvas,28,stop-start+1,(i,a)=>point(i,a),false,()=>value)
    const count=stop-start+1
    const angle=(j:number)=>1.791-.356*sat((15-Math.abs(sections[start+j][0]+43))*.091)
    const seam=Array.from({length:count},(_,j)=>point(j,s*angle(j),.09))
    m.tube(0x313749,seam,.166,4)
    m.stitch(0x696b71,Array.from({length:count},(_,j)=>point(j,s*(angle(j)+.052),.119)),1.22,.066)
  }
}

function pockets(m:Sculpt,{s,thigh}:Limb) {
  m.on(thigh).mat('cloth')
  m.loft(webbing,[[-29.08,7.98,8.3,-.61],[-28.61,8.57,9.29,-.6],[-27.63,8.61,9.37,-.55],
    [-25.14,8.84,9.76,-.49],[-24.48,8.92,9.82,-.47],[-24.21,8.09,9.16,-.45]],
    22,([x,y,z],a)=>[x,y+.47*Math.sin(a)*s,z],[.44,.83,1.11,.93,.8,.54])
  m.loft(s===1?plate:leather,[[-27.17,8.79,9.66,-.55],[-26.23,8.92,9.8,-.55]],
    22,([x,y,z],a)=>[x,y+.47*Math.sin(a)*s,z])
  const h=s===1?-4:-1.51
  const shape=([x,y,z]:Pt):Pt=>[x-s*(.034*z*z+.037*Math.abs(y+10)),y,z]
  m.mat('cloth','denim').loft(0x4f5665,[
    [h-18.71,1.18,3.67,.21,s*9.11],[h-18.26,2.47,4.93,.23,s*9.42],
    [h-17.31,2.81,5.5,.23,s*9.48],[h-15.13,2.71,5.48,.24,s*9.38],
    [h-11.07,2.71,5.4,.29,s*9.71],[h-7.19,2.89,5.41,.29,s*9.63],
    [h-5.74,2.71,5.43,.29,s*9.6],[h-5.24,1.31,3.69,.26,s*9.41]],
    14,shape,[.51,.86,.98,.82,.91,.64,.46,.34])
  m.loft(0x394251,[[h-10.89,2.94,4.83,.24,s*9.81],[h-10.41,3.31,5.39,.31,s*9.89],
    [h-8.87,3.41,5.62,.39,s*9.76],[h-5.69,3.19,5.58,.43,s*9.68],
    [h-4.96,2.73,5.42,.51,s*9.61],[h-4.52,.51,4.3,.43,s*9.11]],
    14,shape,[.41,.91,1,.96,.83,.48])
  const flap=Array.from({length:9},(_,i):Pt=>{
    const z=i-4
    return [(12.86-.092*z*z)*s,h-9.99+.06*Math.abs(z),z+.36]
  })
  m.stitch(0x898479,flap,1.06,.078)
  m.mat('hard').oval(0x717579,[12.83*s,h-9.11,.36],[.42,.61,.61],8,4)
  const normal:Pt=[s*.79,0,.61]
  const sling:Pt[]=[[8.81*s,-4.1,6.3],[9.24*s,h-4.71,6.47],[10.73*s,h-8.54,5.74],
    [10.29*s,h-12.81,5.42],[9.83*s,h-16.71,5.29],[8.8*s,h-18.92,4.86],
    [7.91*s,-24.47,3.81],[7.83*s,-27.4,3.66]]
  m.mat('cloth').strap(s===-1?'scarf':webbing,sling,normal,1.48,.48)
  m.mat('hard').strap(brass,[[10.57*s,h-7.61,6.11],[10.76*s,h-9.86,5.79]],normal,2.14,.49)
  m.mat('cloth').strap(webbing,[[10.83*s,h-8.16,6.3],[10.94*s,h-9.31,6.08]],normal,1.47,.36)
  m.mat('cloth','denim').loft(0x333a49,[[-17.91,2.87,.57,9.73],[-16.76,4.17,1.59,9.89],
    [-14.01,4.63,1.71,10.21],[-10.94,4.94,1.84,10.28],[-8.56,5.04,1.77,10.54]],
    14,undefined,[.48,.81,.89,.96,.49])
  m.loft(0x555a68,[[-11.61,4.39,1.68,10.91],[-11.03,5.06,2.13,10.8],
    [-8.74,5.22,2.04,10.63],[-7.67,4.92,1.77,10.53]],14,
    ([x,y,z])=>[x,y+.047*x*x,z],[.69,1,.91,.71])
  m.stitch(0x8b8c8d,Array.from({length:9},(_,i):Pt=>{
    const x=i-4
    return [x,-10.54+.047*x*x,13.01-.053*x*x]
  }),.97,.074)
  m.mat('hard').oval(steel,[0,-10.12,12.83],[.56,.56,.37],8,4)
}

function kneecap(m:Sculpt,{knee,shin,thigh}:Limb) {
  // Only the inner edges of the leather give. Its outer face and the
  // metal chevrons sit on the same rigid arc as the plate.
  m.on(knee,y=>y>0?thigh:shin,(y,_x,z)=>.21*sat((z+7.91)/4.94)*sat((y*y)/42))
  m.mat('cloth','leather')
  m.loft(webbing,[[-6.56,2.53,1.02,-4.36],[-5.34,4.96,2.53,-5.28],
    [-3.11,5.69,2.91,-5.32],[1.04,6.14,2.97,-5.37],[4.08,5.81,2.57,-5.52],
    [5.86,3.89,2.16,-5.51],[6.87,1.63,1.02,-4.46]],14,
    ([x,y,z])=>[x,y+.013*x*x,z+.026*x*x],[.29,.59,.88,1,.96,.68,.39])
  m.on(knee).mat('hard').loft(plate,[[-5.71,.13,.27,-7.61],[-5.35,2.36,1.01,-7.17],
    [-4.34,3.84,1.68,-7],[-1.82,4.81,2.21,-6.94],[1.63,4.93,2.14,-6.98],
    [3.51,4.48,1.81,-7.11],[4.16,3.91,1.31,-7.41],
    [4.88,2.79,1.16,-7.54],[5.46,.16,.24,-7.8]],14,
    ([x,y,z])=>[x,y+.043*x*x,z],[.42,.61,.84,1,1.12,.97,.88,.78,.56])
  for(const y of [-2.89,.81]) {
    m.tube(webbing,[[-3.43,y+1.44,-8.43],[-1.4,y+.33,-9],[0,y,-9.12],
      [1.4,y+.33,-9],[3.43,y+1.44,-8.43]],.167,5)
  }
  m.tube(steel,[[-3.17,2.86,-8.64],[0,1.38,-9.21],[3.17,2.86,-8.64]],.133,5)
}

export function pants(m:Sculpt,hip:Joint,limb:Limb) {
  trousers(m,hip,limb)
  pockets(m,limb)
  kneecap(m,limb)
}
