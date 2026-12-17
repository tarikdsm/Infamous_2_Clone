import type { Model } from './catalog.ts'
import { carbon, gunmetal, paint, piano, rubber, Shell, silver, trim, type Point3 } from './shapes.ts'
import { mix } from './surface.ts'

const tau=2*Math.PI

/** All rings, spokes and bolts use the same turn centre and therefore
 * remain aligned while steering. The caliper swivels, but never spins. */
function wheel(s:Shell,m:Model,kind:number,side:number,end:number) {
  const w=m.width*.5,r=m.wheel,z=m.axle*end
  const compact=kind===0,taxi=kind===1,van=kind===2,pickup=kind===3
  const f=[.688,.662,.546,.613][kind],n=van?36:40
  const x=(w-.081)*side
  s.pivot=[x,r,z]
  s.joint=1
  const point=(offset:number,fraction:number,a:number):Point3=>[
    (w+offset)*side,r+r*fraction*Math.cos(a),z+r*fraction*Math.sin(a),
  ]
  const ring=(c:number,profile:[number,number][],segments=n)=>{
    s.surface(c,segments,profile.length-1,(i,j)=>point(profile[j][0],profile[j][1],i*tau/segments),true,side<0)
  }
  const hub=(c:number,d:number,rho:number,count=18)=>{
    const pts=Array.from({length:count},(_,j)=>point(d,rho,j*tau/count))
    s.face(c,side<0?pts.reverse():pts)
  }
  const stud=(c:number,rho:number,t:number,d:number,size:number,count=6)=>{
    const [x,y,q]=point(d,rho,t)
    const points:Point3[]=Array.from({length:count},(_,j)=>{
      const u=t+j*tau/count
      return [x,y+r*size*Math.cos(u),q+r*size*Math.sin(u)]
    })
    s.face(c,side<0?points.reverse():points)
  }
  // Rounded shoulders and two raised mould rings. The tread grooves are
  // resolved in the tyre's rotating local frame by the material.
  ring(rubber,[[-.193,f-.019],[-.196,.778],[-.188,.92],[-.176,.963],[-.16,.989],[-.144,.9985],
    [-.018,.9985],[-.001,.989],[.013,.969],[.024,.922],[.031,.844],[.028,f+.044],[.022,f-.009]])
  ring(0x373b40,[[.027,.931],[.03,.912]])
  ring(0x242a30,[[.033,.801],[.032,.774]])
  ring(0x131a21,[[.021,f-.026],[-.057,f-.088],[-.19,f-.073]],32)
  hub(0x161d26,-.191,f,26)
  ring(pickup?gunmetal:silver,[[.022,f+.017],[.034,f+.007],[.036,f-.017],[.022,f-.044]])
  ring(piano,[[.022,f-.044],[.008,f-.072]])
  // Steel rotor with an annular swept track and dark ventilation holes.
  const disc=f*.739
  hub(0x444d52,-.045,disc,28)
  ring(0x858d91,[[-.043,disc],[-.042,disc-.137]],32)
  ring(0x677174,[[-.041,disc-.049],[-.041,disc-.067]],32)
  if(!van)for(let i=0;i<18;i++)stud(0x353c43,disc-.068,i*tau/18,-.039,.016,5)
  s.joint=5
  const caliper=(i:number,d:number,rad:number)=>point(d,rad,1.146+i*.149)
  s.surface(compact?0xd84d30:pickup?0xb8662b:0x495865,5,2,(i,j)=>
    caliper(i,[-.027,-.018,-.028][j],disc-.142+.093*j),false,side<0)
  s.surface(gunmetal,3,1,(i,j)=>caliper(i+1,-.016,disc-.096+.032*j),false,side<0)
  s.joint=1

  // A split Y on the compact, turbine vanes on the saloon, a ventilated
  // pressed steel disc on the van and forged six-spoke wheels on the truck.
  const spoke=(a:number,from:number,to:number,twist:number,
    root:number,tip:number,c:number,depth:number)=>{
    const angles=[a,a+twist*.21,a+twist*.94,a+twist]
    const pt=(i:number,j:number)=>{
      const row=[0,.269,.881,1][j],u=[-1,-.727,.707,1][i]
      const inset=(i===0||i===3)?-.013:.001
      const bow=Math.sin(row*Math.PI)
      return point(depth-.015*row+bow*.006+inset,mix(from,to,row),
        angles[j]+u*mix(root,tip,row))
    }
    s.surface(c,3,3,pt,false,side<0)
    s.surface(trim,1,3,(i,j)=>{
      const pos=pt(3,j)
      pos[0]-=side*i*.032
      return pos
    },false,side<0)
  }
  if(compact){
    for(let j=0;j<5;j++){
      const a=tau*j/5
      spoke(a,.124,.404,.08,.397,.217,gunmetal,.045)
      for(const t of [-1,1])spoke(a+.071+t*.149,.327,f-.014,t*.13+.103,.168,.063,silver,.042)
    }
  }else if(taxi){
    for(let j=0;j<14;j++)spoke(j*tau/14,.14,f-.022,-.209,.221,.093,silver,.044)
    ring(silver,[[.038,.46],[.039,.442]])
  }else if(van){
    ring(silver,[[.015,.512],[.024,.452],[.031,.357],[.027,.289],[.012,.195]],36)
    for(let j=0;j<10;j++){
      const angle=j*tau/10
      stud(trim,.397,angle,.032,.083,10)
      stud(carbon,.397,angle,.033,.067,10)
    }
    ring(0x444b52,[[.036,.287],[.036,.251]],24)
  } else {
    for(let j=0;j<6;j++){
      const t=tau*j/6
      spoke(t,.139,f-.032,.044,.366,.246,gunmetal,.048)
      spoke(t,.246,f-.032,.044,.252,.136,piano,.052)
      for(let i=0;i<3;i++)stud(silver,f-.011,t+tau*i/18,.039,.016)
    }
  }
  ring(pickup?piano:gunmetal,[[.012,.236],[.039,.219],[.048,.183]],22)
  hub(van?trim:gunmetal,.048,.188)
  const bolts=pickup?6:van?5:compact?4:5
  for(let i=0;i<bolts;i++) {
    const t=tau*i/bolts
    stud(0x20242b,.156,t,.05,.041,7)
    stud(silver,.156,t,.051,.026)
  }
  hub(silver,.052,.105)
  hub(compact?paint:piano,.054,.078)
}

export function wheels(s:Shell,m:Model,kind:number,detail:boolean,street=false) {
  for(const side of [-1,1]) for(const end of [-1,1]) {
    if(detail) {
      wheel(s,m,kind,side,end)
      continue
    }
    const w=m.width*.5,r=m.wheel,z=m.axle*end,x=(w-.081)*side
    s.pivot=[x,r,z]
    s.joint=1
    if(!street) {
      const ring=(i:number,radius:number,d:number):Point3=>[
        (w+d)*side,r+radius*Math.cos(i*tau/8),z+radius*Math.sin(i*tau/8),
      ]
      s.surface(rubber,8,1,(i,j)=>ring(i,r,j?.027:-.162),true,side<0)
      s.face(rubber,Array.from({length:8},(_,i)=>ring(i*side,r,.027)))
      s.face(0x828d93,Array.from({length:8},(_,i)=>ring(i*side,r*.622,.035)))
    } else {
      // Keep the same spoke count and silhouette through the first LOD
      // transition, including the van's ventilation holes.
      const f=[.688,.662,.546,.613][kind]
      const ring=(a:number,rho:number,d:number):Point3=>[
        (w+d)*side,r+rho*r*Math.cos(a),z+rho*r*Math.sin(a),
      ]
      const disc=(c:number,rho:number,d:number,n:number)=>{
        s.face(c,Array.from({length:n},(_,i)=>ring(tau*i/n*side,rho,d)))
      }
      const alloy=kind===3?gunmetal:silver
      s.surface(rubber,16,2,(i,j)=>ring(i*tau/16,j===2?.856:1,[-.178,.004,.026][j]),true,side<0)
      disc(rubber,.856,.026,16)
      disc(alloy,f,.032,16)
      disc(carbon,kind===2?.25:f-.061,.034,16)
      const count=[5,14,10,6][kind]
      for(let i=0;i<count;i++){
        const a=tau*i/count
        const spoke=(inner:number,outer:number,from:number,to:number,root:number,tip:number,c:number)=>{
          s.face(c,[ring(a+from-root,inner,.037),ring(a+to-tip,outer,.037),
            ring(a+to+tip,outer,.037),ring(a+from+root,inner,.037)])
        }
        if(kind===2)spoke(.333,.477,0,0,.16,.136,carbon)
        if(kind===1)spoke(.079,f-.024,0,-.19,.213,.089,silver)
        if(kind===0) {
          spoke(.124,.411,0,.08,.404,.191,gunmetal)
          for(const sign of [-1,1])spoke(.321,f-.022,.07+.129*sign,.174+.277*sign,.165,.071,silver)
        }
        if(kind===3) {
          spoke(.14,f-.025,0,.043,.39,.244,gunmetal)
          spoke(.246,f-.047,0,.043,.218,.117,piano)
        }
      }
      disc(gunmetal,.196,.043,8)
      disc(carbon,.091,.045,6)
    }
  }
  s.fixed()
}
