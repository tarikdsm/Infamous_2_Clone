import type { Pt, Sculpt } from './sculpt.ts'

const charcoal=0x242937,copper=0xbd683d,seal=0x171b24

// Two removable copper cartridges sit below the cheekbones. Their normals
// turn outwards, keeping the eye line open and the braids clear of the rim.
function cartridge(m:Sculpt,s:number) {
  const at=(x:number,y:number,d:number):Pt=>[s*(4.39+.8879*x+.46*d),6.92+y,-10.73+.46*x-.8879*d]
  const ring=(r:number,d:number,a:number)=>at(r*Math.cos(a),r*Math.sin(a),d)
  m.mat('hard').rings(charcoal,16,4,(i,a)=>{
    const [r,d]=[[1.97,-1.1],[2.33,.58],[2.31,1.14],[.01,1.17]][i]
    return ring(r,d,a)
  },s>0,i=>[.58,.89,.77,.26][i])
  m.rings(copper,16,5,(i,a)=>{
    const [r,d]=[[2.09,.94],[2.38,1.21],[2.39,2.05],[2.14,2.36],[1.76,2.29]][i]
    return ring(r,d,a)
  },s>0,i=>[.41,.91,.89,1.14,.71][i])
  m.rings(seal,16,3,(i,a)=>ring([1.91,1.63,1.52][i],[2.31,2.35,1.12][i],a),s>0,
    i=>[.94,.76,.39][i])
  for(let i=-2;i<=2;i++) {
    const h=i*.559,w=Math.sqrt(2.66-h*h)
    m.sheet(0x69707b,2,2,(u,v)=>at((2*u-1)*w,h+.307*(v-.5),1.91-.55*Math.abs(v-.43)),
      (_u,v)=>.43+v*.74,s<0)
  }
  m.mat('lit').rings(0x63e4f6,16,2,(i,a)=>ring(2.4,1.28+.169*i,a),s>0)
}

export function respirator(m:Sculpt) {
  const shell=[
    [2.72,2.61,-9.3],[3.4,3.22,-11.85],[4.74,4.06,-13.58],
    [6.6,4.27,-14.52],[8.32,4.49,-14.78],[9.38,4.1,-14.63],
    [10.39,3.23,-14.36],[11.74,2.34,-13.89],[12.37,1.5,-12.72],
  ]
  m.mat('hard').sheet(charcoal,10,shell.length-1,(u,v)=>{
    const [h,w,z]=shell[Math.round(v*(shell.length-1))]
    const t=u*2-1,b=Math.abs(t)
    return [w*t,h+(1-2*v)*1.33*t*t,z+(1.12+.26*w)*t*t+1.31*b**10]
  },(u,v)=>.72+.24*v+.068*Math.cos(17*u))
  for(let i=0;i<4;i++) {
    const y=5.91+.656*i,z=[-14.48,-14.69,-14.81,-14.91][i]
    const w=1.06+.137*i
    m.sheet(seal,4,1,(u,v)=>[(2*u-1)*w,y+.463*v,z+.431*(u-.5)**2])
    m.sheet(i===0?copper:0x636975,4,1,(u,v)=>[(2*u-1)*w,y+.106*v,z+.431*(u-.5)**2-.056])
  }
  for(const s of [-1,1])cartridge(m,s)
}
