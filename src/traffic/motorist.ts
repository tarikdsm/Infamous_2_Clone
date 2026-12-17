import { carbon, glass, gunmetal, Shell, trim, type Point3 } from './shapes.ts'
import type { Profile } from './profile.ts'
import { bead, ease, mix } from './surface.ts'

export const skin=[0xb97557,0xe2a37a,0x9e5a3c,0xc17d56]
export const hair=[0x2a1b1b,0x4b3630,0x282328,0x2f231f]

/** Millimetre stations at the chin, lips, nose, eyes and brow. More samples
 * around the midline let the nose grow out of the face as a single surface. */
const levels=[
  // height, half width, front, back, tip
  [-112,16,53,-19,0],[-108,31,75,-9,0],[-99,46,88,19,0],[-83,57,93,47,0],
  [-73,63,98,61,0],[-68,64,101,65,0],[-62,67,101,69,0],[-54,70,99,73,1],
  [-46,73,98,76,6],[-41,75,98,80,17],[-36,76,99,83,19],[-28,78,100,89,16],
  [-17,80,100,95,13],[-6,80,97,101,11],[2,81,96,105,8],[10,82,101,109,4],
  [19,83,102,111,1],[33,84,99,112,0],[58,80,91,109,0],[80,68,76,97,0],
  [96,47,54,74,0],[104,24,33,48,0],
]
const angles=[0,.087,.157,.221,.312,.414,.527,.687,.873,1.087,1.317,1.55,1.813,2.11,2.465,2.815,Math.PI]
const tau=2*Math.PI

function tone(c:number,f:number) {
  const channel=(v:number)=>Math.min(255,Math.round((v&255)*f))
  return channel(c>>16)<<16 | channel(c>>8)<<8 | channel(c)
}

type Point=(x:number,y:number,z:number)=>Point3

function face(s:Shell,p:Profile,at:Point) {
  const c=skin[p.kind],brow=hair[p.kind]
  const count=(angles.length-1)*2
  const theta=(i:number)=>i<=count/2?angles[i]:-angles[count-i]
  const tapered=p.hatch?.954:p.pickup?1.104:1.012
  const shade=(i:number,j:number)=>{
    const a=Math.abs(theta(i)),y=levels[j][0]
    const socket=ease(0,.29,a)*ease(.697,.51,a)*ease(24,3,Math.abs(y))
    const jaw=ease(-69,-113,y)+ease(1.4,2.25,a)*.55
    if(p.pickup && y<-57-32*ease(.74,.13,a)+28*ease(.78,1.47,a))return tone(brow,1.27)
    return tone(c,1.012-.167*socket-.178*jaw-.051*ease(.7,1.39,a))
  }
  s.surface(shade,count,levels.length-1,(i,j)=>{
    const a=theta(i),k=Math.abs(a),t=Math.cos(a)
    const [h,w,front,back,tip]=levels[j]
    const cheek=ease(.125,.524,k)*ease(1.2,.722,k)
    const socket=ease(20,2,Math.abs(h))
    const lower=ease(-28,-94,h)
    const jaw=mix(1,tapered,lower)
    const bridge=ease(.15,.043,k)+.13*ease(.33,.085,k)
    const shape=(front+back)*.5
    const depth=t>0 ? -front+shape*(1-t)**1.17 : back-shape*(1+t)
    return at(w*jaw*Math.sin(a),h+lower*ease(.51,1.61,k)*19,
      depth-tip*bridge+cheek*(socket*6.2-2.2))
  },true,true)
  for(const a of [-1,1]){
    // Pinna and inner ear, recessed under the temple of the glasses.
    s.loft(c,at(81*a,0,0)[0],at(0,0,0)[2],[
      [at(0,-46,0)[1],.005,.007,.003],[at(0,-38,0)[1],.01,.012,.004],
      [at(0,-13,0)[1],.013,.016,.007],[at(0,4,0)[1],.011,.016,.008],
      [at(0,11,0)[1],.005,.009,.007],
    ],9)
    s.surface(tone(c,.74),6,2,(i,j)=>{
      const t=i*.612-.5,r=1-j*.32
      return at(a*(94-r*r),-14+17*Math.cos(t)*r,4+12*Math.sin(t)*r)
    })
    s.surface(brow,8,2,(i,j)=>{
      const t=i/8,w=6.4-3*t
      return at((13+t*46)*a,13+8*Math.sin(2.49*t)-5*t+j*w*.5,-105+24*t*t-(j===1?2:0))
    })
    if(p.taxi||p.van) {
      // Curved lids, warm sclerae and dark irises in the eye sockets.
      const eye=(t:number,v:number,offset=0)=>{
        const u=2*t-1
        return at(a*(19+29*t),1+v*(5.5-4.9*u*u),-96.1+9*t+3.7*t*t-3.3*(1-u*u)+offset)
      }
      s.surface(0xd8b7a3,8,2,(i,j)=>eye(i/8,j-1))
      s.surface(0x2b2424,6,2,(i,j)=>eye(.31+i*.063,(j-1)*.91,-.7))
      bead(s,tone(brow,1.39),6,t=>eye(t,1,-.6),.0014,[0,0,1],4)
    } else {
      const lens=(i:number,j:number,r:number,d:number)=>{
        const t=(i/8-.5)*r
        const u=39+t*69,v=j/4-.5
        return at(a*(u-19*v*v*Math.sign(t)), -5+v*r*(42-24*t*t),-114+u*u*.00255+d)
      }
      s.surface(carbon,8,4,(i,j)=>lens(i,j,1.07,.8))
      s.surface(glass,8,4,(i,j)=>lens(i,j,.91,-.8))
      bead(s,gunmetal,5,t=>at(a*(74+16*ease(0,.69,t)),6+4*Math.sin(Math.PI*t)-9*t*t,
        mix(-101,17,t)),.0037,[0,1,0],6)
    }
    // Nose wings and a tucked shadow at the nostril.
    s.surface(tone(c,.58),4,1,(i,j)=>at(a*(5+1.9*i),-43+1.6*j+.9*Math.sin(i*.78),-115+3.3*i))
    if(p.pickup)bead(s,brow,6,t=>at(a*(2+32*t),-54-8*t*t,-104+5*t*t),.005,[0,0,-1],6)
  }
  const lip=p.hatch?0x9c483f:tone(c,.741)
  const mouth=(t:number,h:number,d:number)=>at(t*24,-67+2*t*t+h,-102.8+5*t*t+d)
  s.surface(lip,12,2,(i,j)=>mouth(i/6-1,(1-Math.abs(i/6-1))*(j-1)*5.5,j===1?-1:1))
  bead(s,0x542d28,10,t=>mouth(2*t-1,0,-1.2),.00135,[0,0,-1],4)
  if(p.hatch||p.pickup)s.rod(trim,at(-11,5,-114),at(11,5,-114),.0037,6)
}

function haircut(s:Shell,p:Profile,at:Point) {
  const dye=hair[p.kind],n=26
  const coif=p.hatch?1.12:p.taxi?.72:1
  const ash=0x806958
  const color=(i:number,j:number)=>{
    if(p.taxi&&j<3&&Math.abs(i-n/2)<8)return tone(ash,.71+.101*j)
    return tone(dye,.825+.039*j+.097*Math.cos(9*i+j*.68))
  }
  // Continuous hairline follows the cheek, over the ear and into the nape.
  s.surface(color,n,8,(i,j)=>{
    const a=2*Math.PI*i/n,k=Math.min(a,tau-a)
    const temple=ease(.52,1.27,k)
    const nape=ease(1.37,2.32,k)
    const sideburn=ease(.97,1.31,k)*ease(1.58,1.37,k)
    const part=p.hatch?11*Math.sin(4*a-.43):p.taxi?7*Math.cos(2*a+.8):6*Math.sin(a*3+.62)
    const fringe=(p.taxi?61:56)-part*(1-temple)-43*temple-77*nape-28*sideburn
    const u=[0,.035,.204,.37,.562,.706,.834,.941,1][j]
    const y=mix(fringe,121+(coif-1)*31,u)
    const sweep=Math.max(0,(y-29)/105)
    const factor=Math.sqrt(Math.max(.069,1-1.189*sweep*sweep))
    const fullness=(j===0?.971:1)+coif*.083*ease(12,79,y)
    return at(88*Math.sin(a)*factor*fullness+9*sweep*sweep,y,
      5-115*Math.cos(a)*factor*fullness+7*nape*ease(39,-64,y))
  },true,true)
  const [x,y,z]=at(0,0,0)
  s.loft(dye,x+.007,z+.006,[[y+.089,.064,.081,0],
    [y+.119+(coif-1)*.017,.042,.047,-.003],[y+.126+(coif-1)*.018,.018,.024,-.002]],12)
  if(p.van) {
    s.loft(0x173946,x,z,[[y+.028,.095,.121,.009],[y+.058,.099,.119,.008],
      [y+.097,.091,.102,.008],[y+.124,.061,.073,.008],[y+.135,.026,.031,.01]],18)
    s.surface(0x116976,14,4,(i,j)=>{
      const u=i/7-1,v=j/4
      return at(94*u,39-25*u*u-4*v,-64-39*(1-u*u)-v*(36+35*(1-u*u)))
    })
    s.surface(0xf5b04e,6,1,(i,j)=>at(i*5-15,60+j*24,-111+i*(i-6)*.31+j*7))
  } else if(p.hatch) {
    s.loft(dye,x,z+.116,[[y+.015,.034,.034,0],[y+.031,.05,.054,.01],
      [y+.058,.062,.056,.016],[y+.083,.059,.05,.012],
      [y+.107,.042,.038,.004],[y+.115,.018,.022,.001]],14)
    for(const a of [-1,1]) {
      bead(s,tone(dye,1.44),9,t=>at(a*(62+21*Math.sin(2.19*t)),75-127*t,
        -74+53*t+9*Math.sin(6.28*t)),.008,[1,0,0],7)
      bead(s,0xe8b24b,7,t=>at(a*(95+3*Math.sin(3*t)),-39-23*t,1+4*Math.sin(3.14*t)),.002,[1,0,0],5)
    }
  }
}

export function head(s:Shell,p:Profile,x:number,y:number,z:number) {
  const at:Point=(i,j,k)=>[x+i*.001,y+j*.001,z+k*.001]
  s.pivot=[x,y-.074,z+.01]
  s.joint=2
  const c=skin[p.kind]
  s.loft(tone(c,.93),x,z,[[y-.181,.054,.062,.003],[y-.142,.049,.056,.009],
    [y-.116,.049,.056,.008],[y-.082,.056,.062,.007],[y-.039,.059,.058,.009]],14)
  face(s,p,at)
  haircut(s,p,at)
  s.fixed()
}
