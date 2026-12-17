import type { Pt, Sculpt } from './sculpt.ts'
import type { Rig } from './rig.ts'
import { sides } from './rig.ts'

import { comb } from './headStyles.ts'
import { features, skull } from './eyes.ts'
import { respirator } from './respirator.ts'

const hair=0x1a111c, charcoal=0x222733, copper=0xcd7442

export function portrait(m:Sculpt, rig:Rig) {
  const {head,limbs}=rig
  m.on(head)
  // Recess the edges of the hairline at the temples. The first cornrows
  // emerge from under the surface and continue into the alternate styles.
  m.mat('cloth','hair').loft(hair,[
    [11.4,7.38,7.23,2.71],[13.2,8.68,8.11,2.24],[16.49,9.24,9.49,1],
    [18.46,9.39,10.79,-.07],[19.37,9.54,11.52,-.05],[20.17,9.57,11.7,-.14],
    [22.93,9.1,11.39,-.17],[25.66,7.41,10.4],[27.09,5.7,7],[28.11,0,0],
  ],42,([x,y,z],a,i)=>{
    const edge=.38*Math.sin(7*a+.27)+.26*Math.cos(11*a)-1.22*Math.sin(a)**2
    return [x,y+edge*Math.max(0,1-Math.abs(i-4)*.37),z]
  },[.39,.58,.81,.77,.64,.73,.72,.81,.64,.53])
  for (const limb of limbs) {
    const {s,braid}=limb
    features(m,rig,limb)
    m.on(head).mat('cloth','hair')
    m.lock(0x261822,[[s*6.19,22.16,-6.21],[s*7.08,21.12,-7.97],
      [s*7.77,19.53,-8.29],[s*8.4,17.89,-8.4],[s*8.26,15.45,-8.67],[8.2*s,12.91,-8.91]],
      [.21,.91,1.16,1.19,1,.81],-2.1*s)
    m.lock(0x341f28,[[6.23*s,22.7,-8.57],[7.31*s,21.87,-9.29],[7.96*s,20.47,-9.38],
      [8.37*s,18.41,-9.45],[8.1*s,16.49,-9.24],[7.31*s,15.74,-9.25]],
      [.56,.81,.86,.54,.31,.029],s*1.69,7)
    m.lock(0x25151f,[[7.44*s,20.89,-5.08],[8.36*s,18.06,-4.84],[8.66*s,17.03,-4.86],
      [8.74*s,15.99,-4.29],[8.61*s,14.91,-4.35],[8.32*s,13.91,-4.72]],
      [.65,.94,.69,.46,.21,.021],1.71,7)
    // These small plaits are actual crossing strands. The brass ends hide
    // the last half-crossing and clear the cheek during a blink or turn.
    m.on(braid)
    const len=s===1 ? 8.73 : 6.48
    for(let i=0;i<3;i++) {
      m.rings([0x221621,0x442935,0x311b23][i],5,24,(k,a)=>{
        const t=k/23,q=t*len*1.76+2*Math.PI*i/3
        const r=.51-.081*t
        return [.52*Math.cos(q)+.66*t*s+r*Math.sin(a),.4-len*t,
          .307*Math.sin(2*q)-1.37*t+r*Math.cos(a)]
      },true,(k,a)=>.91+.21*Math.cos(2*a+k*.767))
    }
    m.mat('cloth','hair').loft(hair,[[-len-1.32,.036,.019,-1.36,1.12*s],
      [-len-.74,.43,.38,-1.55,.72*s],[-len+.26,.79,.67,-1.34,.66*s],[-len+.94,.82,.75,-1.26,.59*s]],8)
    for (const t of [.23,.995]) {
      const x=.66*t*s,y=.51-len*t,z=-1.37*t
      m.mat('hard').loft(copper,[[y-.51,.86,.81,z,x],[y-.45,1.06,.96,z,x],
        [y+.32,1.057,.98,z,x],[y+.41,.91,.84,z,x]],12,undefined,[.42,1.21,1,.57])
    }
  }
  m.on(head).mat('cloth','hair')
  m.lock(0x38212a,[[1.74,22.81,-10.71],[1.26,21.73,-12.08],[.71,20.81,-12.36],[-.54,20.09,-11.97],
    [-1.46,19.67,-11.92],[-1.92,18.98,-11.77],[-1.81,18.51,-11.56],[-1.29,18.21,-11.52]],
    [.23,.36,.41,.39,.26,.161,.068,.009],-1.41,7)
}

function mask(m:Sculpt,filter:boolean) {
  // The top tape curves under the cheek, then disappears in front of
  // the ear. The two bias-cut panels meet at a raised central seam.
  const rows=[
    [1.86,.23,.14,-5.16],[2.13,3.44,4.82,-4.53],[3.7,6.09,7.41,-3.34],
    [4.98,6.91,8.59,-3.24],[6.94,7.81,9.39,-2.87],[8.43,8.43,10.35,-2.24],
    [9.63,8.71,10.86,-2.04],[10.77,8.95,11.34,-1.97],
    [11.79,9.09,11.72,-1.71],[12,9.02,11.66,-1.73],
    [11.91,8.8,11.26,-1.63],[11.53,8.17,10.39,-1.32],
  ]
  const at=(a:number,i:number,pad=0):Pt=>{
    const [y,rx,rz,z]=rows[i]
    const c=Math.cos(a),u=Math.sin(a),t=Math.abs(u),f=Math.max(c,0)
    const roll=.71*f**2*t*t*Math.max(0,1-Math.abs(i-3)*.5)
    const lift=(1.24*Math.cos(4*a)*f**2-1.96*t**6)*Math.min(1,Math.max(0,(i-4)*.24))
    const dent=(.24*Math.cos(i*1.61-5*t)+.095*Math.sin(i*2.33+4*t))*f*t
    const edge=pad+dent+.167*f**16
    return [(rx+edge)*u,y+lift+roll+.26*Math.sin(2*a),z-(rz+edge)*c]
  }
  m.mat('cloth').rings(charcoal,52,rows.length,(i,a)=>at(a,i),false,
    (i,a)=>[.21,.39,.6,.79,.89,1,.94,.81,.69,.87,.41,.31][i]*(1+.16*Math.sin(i*1.93-4*Math.abs(Math.sin(a)))))
  for(const s of sides) {
    const trim=(i:number,d:number,n:number)=>Array.from({length:n+1},(_,j)=>at(1.35*j/n*s,i,d))
    m.tube(0x151c25,trim(9,.058,14),.22)
    m.stitch(0x927d69,trim(8,.164,14).map(([x,y,z])=>[x,y-.28,z]),.74,.058)
    if(filter)continue
    m.tube(0x464650,[[0,5.26,-12.18],[s*.86,5.33,-12.05],[s*1.79,5.52,-11.96],
      [s*2.64,5.83,-11.76],[s*3.66,6.19,-11.32],[s*4.73,6.66,-10.71],
      [s*5.34,7.09,-10.35],[s*5.87,7.68,-9.87],[s*6.77,8.73,-9.02]],.107)
    m.tube(0x434b58,[0,1,2,3,4,5,6].map(j=>at(s*.017*Math.sin(.61*j),3+j,.118)),.058)
    const vent=(t:number,i:number,d:number)=>at((.636+.481*t)*s,i,d)
    m.mat('hard').sheet(0x41444b,5,2,(u,v)=>vent(u,5+2*v,.21),
      (u,v)=>.84+.117*Math.sin(u*3.07)+.16*v,s<0)
    for(let j=0;j<4;j++) {
      const t=.22+.203*j
      m.mat('cloth').tube(0x0d141c,[vent(t,5,.31),vent(t,6,.38),vent(t,7,.33)],[.08,.16,.11],5)
    }
    const path=[vent(.02,5,.46),vent(.02,6,.46),vent(.02,7,.46)]
    m.mat('hard').strap(0x555b65,path,[s*.63,0,-.79],1.25,.61)
    m.mat('lit').tube(0x36e6fa,[vent(.02,5,.79),vent(.02,6,.82),vent(.02,7,.79)],[.074,.136,.071])
    m.mat('cloth')
  }
}

function hood(m:Sculpt) {
  // Sections around the face become smaller and move up towards the sewn
  // peak. The darts on either cheek terminate in three folds at the nape.
  const rows=[
    [-7.4,9.7,12.4,13],[-9.1,10.35,13.7,13.55],[-9.76,11.21,14.48,13.88],
    [-9.5,11.88,14.76,13.98],[-8.8,12.14,14.86,14.02],[-6.9,12.28,15.06,14],
    [-6.45,12.01,14.96,14.1],[-5.97,12.37,15.25,14],[-3,12.75,15.8,14],
    [1,13.4,16.18,14.1],[5,13.89,16.09,14.31],[9.6,13.52,15.48,14.16],
    [13.52,11.23,13.77,14.19],[17.2,8.53,11.66,15.02],
    [19.79,5.14,7.91,17.56],[21.38,2.45,3.42,21.14],[21.81,0,0,22.42],
  ]
  const shade=[.29,.41,.76,1,1.04,.98,.52,.96,1,1,.98,.94,.93,.93,.94,.88,.77]
  const half=(a:number,b:number,c:number,d:number)=>(9*(b+c)-a-d)/16
  const profile=rows.flatMap((r,i)=>i===16?[r]:[r,r.map((v,j)=>
    half(rows[Math.max(i-1,0)][j],v,rows[i+1][j],rows[Math.min(i+2,16)][j]))])
  const sat=(x:number)=>Math.min(1,Math.max(0,x))
  const dart=(d:number)=>Math.exp(-d*d)-.86*Math.exp(-((d-1.22)**2)*1.83)
  let tint=1
  const at=(i:number,a:number,d=0):Pt=>{
    const [z,rx,ry,y]=profile[i*2]
    const u=Math.sin(a),v=Math.cos(a)
    const brim=sat((7-i)/6)
    const x=u*rx,h=y+v*ry
    const lower=sat((18-h)*.071)
    const rear=sat((i-10.8)*.39)
    const fade=sat(i*.14)*sat(rx*.27)
    const sweep=h-.031*x*x-.25*x
    const pleat=(.87*dart((sweep-2.28)*.47)+.58*dart((sweep-7.36)*.44)
      +.91*dart((h-6.68+.71*x)*.37))*sat((i-7.4)*.38)
    const seam=Math.abs(u)-.682
    const ridge=.19*Math.sin(a*7+i*.68)+.18*Math.cos(a*9-i*.97)
    const crumple=.73*dart((h-.69*z-2.3)*.39)-.37*dart((h-.44*z-5.77)*.61)
    const ripple=fade*((ridge+lower*crumple)*(1-.86*rear)+pleat-.29*dart(22*seam))
    const nape=sat((i-6)*.31)*sat((15-i)*.38)*Math.max(0,-v)**4
    const r=d+ripple*(1-.77*rear)+.46*brim+1.09*sat((10-i)*.5)*u*u
    const bias=fade*(.71*lower*Math.sin(4*a+i*.41)+.16*Math.sin(7*a-i*.69))
    tint=(shade[Math.floor(i)]+shade[Math.ceil(i)])*.5*(1+.16*v*fade+.24*ripple-.24*nape)
    return [(rx+r)*u+bias,y+(ry+r)*v+1.42*nape+.49*bias,
      z-brim*(2.67+4.11*v)-1.19*u*v*sat(rx*.27)+rear*(d+ripple)+.51*bias]
  }
  // Use a single warp direction on the broad, folded rear panel.
  m.mat('cloth').rings('jacket',54,profile.length,(j,a)=>at(j/2,a),false,()=>tint,
    {fromRow:24,normalAxis:2})
  m.rings(0x261d24,54,5,(i,a)=>{
    const [x,y,z]=at(0,a,-.01)
    return [x*(1-i*.206),14+(y-14)*(1-i*.21),z+i*2.81]
  },true,i=>.84-i*.14)
  const circle=(i:number,r:number)=>Array.from({length:55},(_,j)=>at(i,j*Math.PI/27,r))
  m.tube('fold',circle(3,.033),.154)
  m.stitch('trim',circle(4,.134),.91,.064)
  m.tube('fold',circle(5,.047),.087,5)
  // Seat the seams on the tessellated fabric, even across a deep pleat.
  // The angular sample between two vertices can otherwise cut through it.
  const seam=(i:number,a:number,d:number):Pt=>{
    const f=a*27/Math.PI,k=Math.floor(f)
    const from=at(i,k*Math.PI/27,d),to=at(i,(k+1)*Math.PI/27,d)
    return from.map((v,j)=>v+(to[j]-v)*(f-k)) as Pt
  }
  const peak=Array.from({length:11},(_,j)=>at(16-j*.5,Math.PI,.079))
  m.tube('fold',peak,[.17,.171,.17,.17,.156,.141,.129,.111,.089,.057,.013])
  for(const s of sides) {
    const crown=(offset:number)=>Array.from({length:25},(_,k)=>{
      const i=4+k*.5
      const a=.729-.7*sat((i-11.9)*.24)**1.32
      return seam(i,s*(a+offset),.124)
    })
    m.tube('fold',crown(0),.122,5)
    m.stitch('trim',crown(-.049).slice(0,21),.91,.069)
    m.tube('fold',Array.from({length:16},(_,i)=>seam(4+i*.5,s*(2.43-.162*Math.log(1+i)),.137)),
      Array.from({length:16},(_,j)=>.027+.108*Math.sin(j*Math.PI/15)))
  }
}

export function covered(m:Sculpt,rig:Rig,filter:boolean) {
  skull(m,rig)
  m.on(rig.head)
  mask(m,filter)
  if(filter)respirator(m)
}

export function capuz(m:Sculpt,rig:Rig) {
  comb(m,rig,false,true)
  m.on(rig.head,rig.hood,(y,_x,z)=>Math.min(.92,Math.max(0,(z+9)/24))*Math.min(1,Math.max(0,(y-3)/9)))
  hood(m)
}
