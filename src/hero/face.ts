import { profile, relief, skinTone } from './eyes.ts'
import type { Expression } from './expression.ts'
import type { Rig } from './rig.ts'
import type { Pt, Sculpt } from './sculpt.ts'

const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const sq=(x:number)=>x*x
const bell=(x:number,y=0)=>Math.exp(-x*x-y*y)
const mix=(a:number,b:number,u:number)=>a+(b-a)*u
const skin=0x9d573c

// Jaw and nose are part of the same loft as the forehead. Heights,
// half-width, front, back, rise at the ear, occlusion, bridge, breadth, ala.
const lower=[
  [4.41,0,-6.7,-6.7,0,.24],
  [3.34,1.92,-10.06,-4.12,1.33,.49],
  [3.14,3.17,-10.94,-.86,1.92,.68],
  [3.46,4.18,-11.28,2.09,1.86,.84],
  [4.04,5.18,-11.42,4.39,1.61,.92],
  [4.78,5.88,-11.38,5.61,1.43,.96],
  [5.43,6.27,-11.16,6.21,1.29,.89],
  [5.88,6.54,-11.09,6.73,1.15,.8],
  [6.43,6.92,-11.37,7.08,.94,.87],
  [7.09,7.21,-11.62,7.53,.78,.91],
  [7.72,7.52,-11.57,7.91,.65,.95],
  [8.36,7.79,-11.51,8.24,.51,.96],
  [8.94,7.97,-11.39,8.45,.36,.91,.018,.52],
  [9.31,8.06,-11.26,8.57,.29,.82,.19,.39,.13],
  [9.55,8.13,-11.17,8.67,.24,.74,.76,.51,.52],
  [9.69,8.17,-11.14,8.72,.22,.68,1.24,.58,1.08],
  [9.84,8.23,-11.13,8.81,.19,.68,1.86,.697,1.57],
  [10.04,8.28,-11.12,8.91,.16,.81,2.57,.96,1.73],
  [10.26,8.35,-11.13,8.98,.14,.96,2.99,1.14,1.49],
  [10.51,8.4,-11.14,9.03,.1,1.01,3.16,1.19,1.14],
  [10.77,8.45,-11.17,9.09,.07,1.02,3.11,1.21,.72],
  [11.04,8.52,-11.21,9.17,.04,1.02,2.84,1.26,.39],
  [11.53,8.59,-11.25,9.24,0,1.02,2.34,1.31,.12],
  [12.03,8.65,-11.29,9.33,0,1.01,2.03,1.35,.02],
]
// The row inside the hair above the forehead is not visible in any style.
const orbital=profile.slice(5,-2).concat([profile[profile.length-1]])

function cheek(x:number,y:number,c:number,bridge:number,width:number,ala:number) {
  if(c<=0)return 0
  const t=Math.abs(x)
  const dome=1-.38*bell(x*.9,(y-10.42)*1.21)
  const nose=bridge*Math.exp(-sq(x/width)*dome)+ala*bell((t-1.648)/.574)
    -.29*bell((t-1.041)*2.84,(y-9.781)*5.63)
  const muzzle=.26*bell((t-1.89)*.59,(y-7.16)*.56)
  const hollow=.156*bell((t-3.01)*1.71,(y-7.22)*1.87)
  const groove=.176*bell((t-2.36+.54*sq(y-10.04))*3.49,(y-10.1)*1.24)
  const philtrum=.138*bell((t-.481)*3.47,(y-8.61)*1.32)-.084*bell(x*3.09,(y-8.71)*1.71)
  const bone=.56*bell((t-4.79)*.481,(y-11.09)*.52)*clamp(12.52-y)
  const chin=.246*bell((t-1.34)*.72,(y-4.92)*1.18)-.167*bell((t-3.44)*.55,(y-5.97)*.97)
  return relief(x,y,c,0)+c*(groove+hollow-muzzle-philtrum-nose-bone-chin)
}

function contour(x:number,y:number,c:number,near:number,far:number,bridge:number,width:number,ala:number) {
  const shape=mix(near,far,.5*(1-c))+cheek(x,y,c,bridge,width,ala)
  const t=Math.abs(x)
  // Carry the cheekbone from the orbit to the ear without reproducing the
  // much sharper nasal and labial folds on the sides of the face.
  const lateral=clamp((t-2.24)*.72)*clamp(c*2.9)*clamp((y-4.03)*.34)
  const bowl=-11.29+(1-c)*(10.36-.24*(12.52-y))
    -.38*c*bell((t-5.11)*.44,(y-12.26)*.54)
    +.201*c*bell((t-5.64)*.43,(y-8.23)*.46)
  return mix(shape,bowl,lateral)
}

// Sampling the same profile as the jaw keeps the lips attached when the
// cheeks recede in a three-quarter view. Positive lift is towards the camera.
function front(x:number,y:number,lift:number) {
  let i=1
  while(i<lower.length-1 && lower[i][0]<y)i++
  const a=lower[i-1],b=lower[i],t=clamp((y-a[0])/(b[0]-a[0]))
  const at=(j:number,rest=0)=>mix(a[j]??rest,b[j]??rest,t)
  const c=Math.sqrt(Math.max(0,1-sq(x/at(1))))
  return contour(x,y,c,at(2),at(3),at(6),at(7,1),at(8))-lift
}

function shape(m:Sculpt,{head}:Rig,e:Expression) {
  const sides=56,rows=lower.length+orbital.length
  const angle=(a:number)=>a-.553*Math.sin(a)
  let weight=0,tone=1,hue=skin
  const blend=()=>weight
  const bridge:Pt[][]=[]
  m.mat('skin','portrait').rings(()=>hue,sides,rows,(i,a,j)=>{
    const u=angle(a),s=Math.sin(u),c=Math.cos(u)
    if(i>=lower.length) {
      m.on(head)
      const k=i-lower.length
      const [y,w,d,z,n,ao]=orbital[k]
      const x=s*w
      const blush=bell((Math.abs(x)-4.93)*.49,(y-11.28)*.72)
      hue=skin+65536*Math.round(9*blush)-256*Math.round(5*blush)+Math.round(2*blush)
      tone=skinTone(x,y,c,k===0?1:ao)+.264*bell(x*.37,(y-12)*1.42)
      const bridge=k===0?.04:k===1?-.099:k===2?-.052:0
      return [x,y,z-c*d+relief(x,y,c,n+bridge)]
    }
    const [y,w,near,far,rise,ao,nose=0,width=1,ala=0]=lower[i]
    const x=s*(w+.176*bell((y-7.39)*.71)*s*s),t=Math.abs(x)
    const height=y+rise*(1-Math.max(0,c))**1.39+.289*bell((y-5.5)*.58)*clamp((t-2.41)*.47)
    const z=contour(x,y,c,near,far,nose,width,ala)
    const corner=c>0?bell((t-2.91)*.71,(y-7.2)*.75):0
    const base=clamp((8.64-y)/2.41)*clamp(c+.41)
    if(corner>.21) {
      m.on(y<7.13?e.jaw:head,x<0?e.left:e.right,blend)
      weight=corner
    } else {
      m.on(head,e.jaw,blend)
      weight=base
    }
    const blush=bell((t-4.93)*.49,(y-11.28)*.72)+.67*bell(t*.61,(y-10.4)*.93)
    hue=skin+65536*Math.round(9*blush)-256*Math.round(5*blush)+Math.round(2*blush)
    const cavity=y<4.71?1:bell(t*(y>8.73?.48:.33))
    const rear=1-.27*clamp(.41-1.64*c)
    tone=mix(.952,ao,cavity)*rear*(1-.18*corner-.16*bell((t-1.12)*1.78,(y-9.78)*3.7)
      -.23*bell((t-2.32+.54*sq(y-10.04))*4.9,(y-10.11)*1.2)-.11*bell(t*3.8,(y-8.57)*1.53)
      +.16*bell((t-1.82)*3.9,(y-10.04)*2.56)
      +.137*bell((t-4.61)*.41,(y-11.71)*.73)-.089*bell((t-5.71)*.47,(y-8.26)*.73))
    const point:Pt=[x,height,z]
    if(y>=9.5&&y<=10.3&&t<2.7&&c>0)(bridge[i]??=[])[j]=point
    return point
  },false,()=>tone)
  // The transition from the jaw into the malar arch spans many rows.
  // Keep the much narrower folds of the ala and lids out of the smoothing.
  const soften=(i:number,a:number)=>{
    const u=angle(a)
    return .62*clamp((Math.abs(Math.sin(u))-.24)*5.3)*clamp((i-2)*.41)
      *clamp((lower.length+3-i)*.43)
  }
  m.soften(sides,rows,soften)
  m.soften(sides,rows,soften)
  return bridge
}

// Fit the nostril to the actual triangles under the nose, where the
// curvature between successive cross-sections can otherwise hide its rim.
function nose(m:Sculpt,{head}:Rig,bridge:Pt[][]) {
  const triangles:Pt[][]=[]
  bridge.forEach((row,i)=>{
    const last=bridge[i-1]
    if(!last)return
    row.forEach((a,j)=>{
      const k=(j+1)%row.length
      if(row[k]&&last[j]&&last[k])triangles.push([last[j],a,last[k]],[a,row[k],last[k]])
    })
  })
  const at=(x:number,y:number)=>{
    for(const [a,b,c] of triangles) {
      const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
      const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den
      const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den
      if(u>=0&&v>=0&&u+v<=1)return u*a[2]+v*b[2]+(1-u-v)*c[2]
    }
    return front(x,y,0)
  }
  m.on(head).mat('skin','portrait')
  for(const s of [-1,1]) {
    m.sheet(0x421b1d,10,3,(u,v)=>{
      const x=.584+u*.873
      const y=9.871+.061*Math.cos(Math.PI*u)+(v-.5)*.311*Math.sin(Math.PI*u)**.73
      return [s*x,y,at(s*x,y)-.051]
    },(_u,v)=>.5+.36*v,s<0)
  }
}

function mouth(m:Sculpt,{head}:Rig,e:Expression) {
  let weight=0,tone=1
  const blend=()=>weight
  const position=(u:number,upper:boolean,level:number,d:number):Pt=>{
    const q=2*u-1,t=Math.abs(q),x=2.91*q
    const envelope=Math.max(0,1-t*t)**.7
    const seam=7.117+.209*t*t-.079*bell((t-.396)*4.91)+.032*bell((t-.19)*8.2)+.061*q
    const cupid=.812+.153*bell((t-.229)*5.7)-.161*bell(t*7)
    const height=upper?cupid:.789*envelope+.096
    const y=seam+height*level*envelope
    const lift=d*envelope+.029
    weight=t*t
    m.on(upper?e.lip:e.jaw,q<0?e.left:e.right,blend)
    return [x,y,front(x,y,lift)]
  }
  // A dark curved recess spans both edges. The small enamel shelf stays
  // under the upper lip, becoming visible only as the mouth opens.
  m.mat('skin','portrait').sheet(0x32131a,22,1,(u,v)=>position(u,!!v,v?.27:-.27,.174))
  m.sheet(0xd6b594,14,1,(u,v)=>{
    const t=u-.5
    const p=position(.5+.61*t,true,v?.371:.071+.231*t*t,.249)
    // The incisors stay fixed to the cranium while the upper lip lifts.
    m.on(head)
    return p
  },(u,v)=>.59-.46*Math.abs(u-.5)-.18*v)
  m.mat('skin','lip')
  for(const upper of [true,false]) {
    const profile=upper
      ? [[.019,.37,.47],[.095,.558,.61],[.31,.699,.84],[.58,.558,.96],[.79,.312,.92],[1,-.021,.84]]
      : [[.016,.361,.47],[.126,.624,.72],[.37,.777,1.07],[.64,.658,1.04],[.87,.371,.81],[1,-.028,.69]]
    m.sheet(upper?0x8a3835:0xab4842,22,profile.length-1,(u,v)=>{
      const [level,d,shade]=profile[Math.round(v*(profile.length-1))]
      tone=shade*(1-.47*Math.abs(2*u-1)**3)
      return position(u,upper,(upper?1:-1)*level,d)
    },()=>tone,!upper)
  }
}

export function face(m:Sculpt,rig:Rig,e:Expression) {
  const bridge=shape(m,rig,e)
  nose(m,rig,bridge)
  mouth(m,rig,e)
}
