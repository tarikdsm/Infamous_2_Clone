import { bronze, eyes, hair, ink, lips, mix, Sculpt, shirt, skin, tau, type Point, type Ring } from './sculpt.ts'

function cap(s:Sculpt,worker:boolean) {
  const color=worker ? 0xeea32d : 0x324b6c
  const badge=worker ? 0x283441 : 0xebac64
  const crown:Ring[]=[[163.94,10.14,11.7,-.41],[164.68,10.38,11.95,-.36],
    [168.51,10.19,11.42,-.21],[171.63,8.89,10.28],[174,5.32,6.23],[174.73,.06,.06]]
  s.rings(color,0,crown,16)
  s.rings(color,0,[[163.87,10.24,11.8,-.41],[164.42,10.44,12.02,-.38]],16,.61)
  const brim=(i:number,j:number,d:number):Point=>{
    const u=i/6-1,v=j/3
    return [u*(8.42+v*.8),164.56-.82*u*u-.27*v+d,
      mix(-12.09+5.55*u*u,-18.74+4.72*u*u+.69*u**8,v)]
  }
  s.grid(color,12,3,(i,j)=>brim(i,j,0))
  s.grid(color,12,1,(i,j)=>brim(i,3,-.46*j),false,true,.61)
  s.grid(0x29313c,12,1,(i,j)=>brim(i,3*j,-.46))
  for(const a of [-1,1]) {
    s.line(color,crown.slice(1).map(([y,w,d,z=0])=>[a*(w+.16)*.507,y,z-(d+.14)*.862]),.146,4,.58)
    s.line(badge,[[a*3.51,169.23,-11.11],[a*1.66,168.58,-11.74],[0,167.01,-12.05]],.353,5)
  }
  s.oval(color,0,174.64,0,.76,.46,.72,6,.74)
}

function coiffure(s:Sculpt,kind:number) {
  const long=kind===2
  // The hairline rises above the forehead and falls behind each ear.
  s.detail=5
  s.grid(hair,20,5,(i,j)=>{
    const a=i*tau/20,front=Math.max(0,Math.cos(a))
    const hairline=mix(long?147:155.21,165.08,Math.min(1,Math.max(0,(front-.164)*1.55)))
    const y=[hairline,166.18,168.77,171.68,173.59,174.39][j]
    const w=[9.45,9.84,9.57,8.16,5.41,.04][j]
    const d=[10.99,11.24,10.96,9.33,6.32,.04][j]
    return [w*Math.sin(a),y,-d*Math.cos(a)]
  },true,true,(i,j)=>.72+.23*j/5+.086*Math.sin(i*1.72))
  if(kind===0) {
    s.oval(hair,0,171.54,7.34,7.41,7.25,8.14,12)
    for(let i=0;i<8;i++){
      const a=tau*i/8
      s.oval(hair,5.46*Math.sin(a),173+1.44*Math.cos(3*a),8.47+5.4*Math.cos(a),3.29,4.98,3.26,6,.82+i*.052)
    }
    s.rings(shirt,0,[[166,7.3,8.11,7.18],[167.69,7.93,8.88,7.18]],12)
    for(const a of [-1,1]) s.line(hair,[[a*7.14,165.37,-6.74],[a*8.52,162.6,-4.49],[a*8.7,159,-3.77]],.63,5)
  } else if(long) {
    for(const a of [-1,1]) {
      for(let i=0;i<4;i++) {
        const z=-2.61+i*3.21,x=a*(8.65-i*.34)
        s.rings(hair,x,[[144.9+1.48*i,.31,.49,z+4,a*2.19],[149+i,3.29,3.37,z+2.6,a*.51],
          [154+i,3.58,3.79,z+1.55,a*1.32],[161,3.19,3.24,z],[166.4,2.24,3.65,z,-a*.88],
          [171.8,.89,1,z,-a*3.91]],7,.82+.058*i)
      }
    }
    s.rings(hair,0,[[145,8.56,3.67,7.89],[149.6,10.73,4.9,7.41],[160,9.12,6.21,5.01],[168,6.72,4.52,4]],12)
    s.line(hair,[[-3.71,171.4,-6.14],[1.25,169.2,-9.19],[5.19,166.75,-9.36],
      [8.18,164.28,-6.7],[9.8,159.53,-4.01]],1.34,7,1.33)
  } else cap(s,kind===1)
  s.detail=0
}

export function portrait(s:Sculpt,kind:number) {
  const slim=kind===0 || kind===2
  const jaw=slim?6.32:7.16
  const face:Ring[]=[[149.21,2.11,2.71,-6.58,0,.58],[150.27,4.21,5.17,-4.79,0,.87],
    [151.84,jaw,7.48,-2.63],[154.42,jaw+.97,8.92,-1.67],[156.14,7.92,9.15,-1.24],
    [158.61,8.86,9.81,-.74],[160.52,8.84,9.57,-.57,0,.876],[162.61,9,10.37,-.32],
    [165.04,9.31,10.56,-.19],[168.4,8.46,9.86],[172,5.69,6.33],[173.02,.12,.16]]
  s.part=1
  s.rings(skin,0,[[142.47,6.32,6.26,.22],[146.86,slim?4.63:5.12,5.47,.54],[154,5.61,6.09,.7]],12,.69)
  s.rings(skin,0,face,22)
  function depth(x:number,y:number) {
    let j=1
    while(j<face.length-1 && face[j][0]<y) j++
    const a=face[j-1],b=face[j],t=(y-a[0])/(b[0]-a[0])
    const w=mix(a[1],b[1],t)
    return mix(a[3]??0,b[3]??0,t)-mix(a[2],b[2],t)*Math.sqrt(Math.max(0,1-(x/w)**2))
  }
  // Flush almond-shaped eye patches, fine upper lashes and a tapered brow.
  for(const a of [-1,1]) {
    s.oval(skin,a*8.72,158.28,-.62,1.44,2.57,1.67,7,.88)
    s.oval(skin,a*9.14,158.34,-1.55,.76,1.56,.79,6,.51)
    if(slim) {
      s.oval(bronze,a*9.31,156.18,-1.79,.76,.76,.74,6)
      if(kind===2) s.oval(0x13988f,a*9.34,154.83,-1.79,.63,1.12,.59,6)
    }
    const eye=(i:number,v:number,offset=0):Point=>{
      const u=i/4-1,x=a*(3.54+1.59*u)
      const y=160.39+.13*u+(.042+v*.531)*Math.pow(1.008-u*u,.81)
      return [x,y+offset,depth(x,y)-.144-.137*(1-u*u)-.018*v]
    }
    s.detail=1
    s.grid(eyes,8,2,(i,j)=>eye(i,j-1),false,a>0)
    s.grid(ink,8,1,(i,j)=>{
      const p=eye(i,1,j*(.166+.038*i/8)-.021)
      p[2]-=.055
      return p
    },false,a>0)
    s.grid(skin,8,1,(i,j)=>eye(i,-1,-j*.181),false,a<0,.674)
    s.detail=2
    s.grid(hair,7,1,(i,j)=>{
      const t=i/7,x=a*(1.65+4.23*t),y=162.01+.49*Math.sin(Math.PI*t)-.11*t+.69*(.99-t*t*.89)*j
      return [x,y,depth(x,y)-.12]
    },false,a>0)
    s.detail=0
  }
  // Long bridge into a rounded tip and subtle nostril wings.
  s.rings(skin,0,[[156.46,.61,.71,-10.56],[156.99,1.24,1.55,-10.95],
    [157.74,1.16,1.63,-11.05],[158.73,.84,1.22,-10.61],[160.56,.79,.76,-10.1],
    [162.11,.94,.48,-9.91]],10)
  for(const a of [-1,1]) s.oval(skin,a*.91,157.16,-10.77,.81,.57,.81,6,.87)
  s.detail=3
  s.grid(lips,10,3,(i,j)=>{
    const u=i/5-1,x=2.49*u,envelope=1.029-u*u
    const y=154.25+u*u*.22+[-.54,-.035,.081,.39+.154*Math.sin(Math.abs(u)*5)][j]*envelope
    return [x,y,depth(x,y)-.09-[.13,.52,.53,.19][j]*envelope]
  },false,true,(_i,j)=>[.95,1.19,.57,.88][j])
  s.grid(0x55292b,10,1,(i,j)=>{
    const u=i/5-1,x=2.48*u,y=154.25+u*u*.22+(j-.5)*.142
    return [x,y,depth(x,y)-.136-.534*(1-u*u)]
  },false,true)
  s.detail=0
  if(kind===1) {
    for(const a of [-1,1]) s.grid(hair,6,1,(i,j)=>{
      const u=i/6,x=a*(.026+2.85*u),y=155.06-u*u*.87+j*.78
      return [x,y,depth(x,y)-.21]
    },false,a>0,.91)
  }
  coiffure(s,kind)
  s.part=0
}
