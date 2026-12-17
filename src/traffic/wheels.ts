import type { Model } from './drivers.ts'
import { carbon, rubber, Shell, silver, trim, type Point3 } from './shapes.ts'

export function wheels(s:Shell,m:Model,kind:number,near:boolean) {
  const w=m.width*.5,r=m.wheel
  for(const side of [-1,1]) for(const end of [-1,1]) {
    const z=m.axle*end,x=(w-.081)*side
    s.pivot=[x,r,z]
    s.joint=1
    if(!near) {
      s.rod(rubber,[(w-.178)*side,r,z],[(w+.022)*side,r,z],r,8)
      s.rod(0x88939a,[(w+.022)*side,r,z],[(w+.03)*side,r,z],r*.586,7)
      continue
    }
    // Axial profile of a tyre, in metres relative to the outer body panel.
    const point=(offset:number,f:number,a:number):Point3=>
      [(w+offset)*side,r+r*f*Math.cos(a),z+r*f*Math.sin(a)]
    const segments=26
    const turn=Math.PI*2/segments
    const section=(c:number,profile:[number,number][])=>{
      s.surface(c,segments,profile.length-1,(i,j)=>point(profile[j][0],profile[j][1],i*turn),true,side<0)
    }
    const util=kind>1,f=util ? .562 : .635
    section(rubber,[[-.191,.61],[-.184,.902],[-.158,.998],[-.012,.998],[.016,.948],[.027,.857],[.022,f]])
    section(0x414149,[[.028,.841],[.028,.824]])
    section(carbon,[[.024,f],[-.021,f-.074]])
    section(silver,[[.024,f+.023],[.03,f-.01],[.022,f-.051]])
    s.face(0x202935,Array.from({length:segments},(_,i)=>point(-.019,f,i*turn)))
    s.face(0x111723,Array.from({length:segments},(_,i)=>point(-.191,.624,i*turn)))
    section(0x778187,[[-.016,.415],[-.016,.336]])
    const spokes=[5,7,6,6][kind]
    for(let j=0;j<spokes;j++) {
      const a=j*Math.PI*2/spokes
      const bend=kind===0 ? .182 : kind===1 ? -.116 : .049
      const inner=util ? .38 : .334,outer=util ? .218 : .135
      s.face(0x536172,[point(.036,.138,a+inner),point(.022,f-.044,a+bend+outer),
        point(-.012,f-.061,a+bend+outer+.05),point(-.008,.143,a+inner+.04)])
      s.face(silver,[point(.039,.139,a-inner),point(.022,f-.022,a+bend-outer),
        point(.031,f-.045,a+bend+.025),point(.044,.16,a)])
      s.face(0xa0aeb4,[point(.044,.16,a),point(.031,f-.045,a+bend+.025),
        point(.022,f-.025,a+bend+outer),point(.039,.139,a+inner)])
      const cy=.129*Math.cos(a),cz=.129*Math.sin(a)
      s.face(carbon,Array.from({length:5},(_,k)=>{
        const t=k*2*Math.PI/5
        return [(w+.047)*side,r+r*(cy+.029*Math.sin(t)),z+r*(cz+.029*Math.cos(t))]
      }))
    }
    s.rod(0xbabfc1,[(w+.014)*side,r,z],[(w+.046)*side,r,z],r*.186,10)
    s.face(trim,Array.from({length:9},(_,i)=>point(.048,.084,i*2*Math.PI/9)))
  }
  s.fixed()
}
