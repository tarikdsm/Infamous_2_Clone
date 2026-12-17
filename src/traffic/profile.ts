import { models, type Model } from './drivers.ts'
import type { Point3 } from './shapes.ts'
import { clamp, ease, mix, section } from './surface.ts'

// All coordinates are local metres, looking down -Z. The collision model
// still owns width, roof, bonnet, overhang and both wheel centres.
const cuts=[
  // A-pillar feet and header, rear glazing, waist, tumblehome, B-pillar
  {nose:-1.316,brow:-.644,back:1.579,rail:1.153,rise:.118,inset:.157,post:.26},
  {nose:-1.429,brow:-.653,back:1.758,rail:1.054,rise:.075,inset:.192,post:.118},
  {nose:-1.873,brow:-1.224,back:-.307,rail:-.37,rise:.012,inset:.112,post:-.348},
  {nose:-1.439,brow:-.813,back:.617,rail:.493,rise:.046,inset:.129,post:.385},
]
const rows=[0,.044,.113,.17,.264,.371,.493,.6,.703,.789,.82,.899,.95,.98,1]
const waist=[
  [-.067,-.031,-.019,-.017,-.026,-.021,-.011,-.005,-.001,.001,-.004,-.003,-.014,-.037,-.068],
  [-.064,-.041,-.029,-.027,-.019,-.018,-.013,-.008,-.004,-.002,.002,-.006,-.018,-.042,-.071],
  [-.06,-.026,-.018,-.013,-.012,-.018,-.006,-.001,.002,-.004,-.004,-.009,-.014,-.024,-.04],
  [-.066,-.044,-.042,-.025,-.023,-.019,-.015,-.011,-.014,-.006,-.005,.002,-.008,-.026,-.046],
]
const endRows=[0,.08,.158,.243,.4,.56,.728,.835,.923,.975,1]
const front=[
  [.147,.043,.021,.03,.031,.027,.039,.047,.059,.082,.128],
  [.173,.079,.031,.014,.022,.037,.065,.079,.103,.119,.163],
  [.1,.038,.017,.026,.017,.018,.028,.056,.074,.098,.14],
  [.096,.057,.019,.011,.03,.025,.032,.028,.036,.059,.086],
]
const rear=[
  [.114,.052,.027,.017,.005,.018,.032,.047,.066,.076,.096],
  [.106,.043,.021,.007,.009,.034,.044,.062,.076,.088,.115],
  [.086,.048,.026,.007,.022,.038,.047,.049,.053,.062,.079],
  [.107,.048,.03,.014,.009,.041,.065,.068,.074,.083,.097],
]

export class Profile {
  readonly w:number
  readonly l:number
  readonly base:number
  readonly edge:number
  readonly arch:number
  readonly glass:typeof cuts[number]
  readonly rows=rows
  readonly hatch:boolean
  readonly taxi:boolean
  readonly van:boolean
  readonly pickup:boolean

  constructor(readonly m:Model,readonly kind:number) {
    this.w=m.width*.5
    this.l=m.length*.5
    this.hatch=kind===0
    this.taxi=kind===1
    this.van=kind===2
    this.pickup=kind===3
    this.glass=cuts[kind]
    this.base=[.177,.174,.202,.232][kind]
    this.edge=this.l-[.282,.338,.219,.261][kind]
    this.arch=m.wheel+[.046,.046,.054,.071][kind]
  }

  // Blend the shoulder over the wheels, rising towards the d-pillar. Keeping
  // the same function for all panels avoids a gap at the ends of the hood.
  belt(z:number) {
    const {bonnet:b,axle}=this.m
    const rear=ease(this.glass.nose+.1,this.glass.back,z)
    const fall=ease(-axle+.25,-this.edge,z)
    const tail=ease(axle-.01,this.edge,z)
    const shoulder=this.van ? .01 : .019
    return b+.046+this.glass.rise*rear+shoulder*Math.exp(-(((Math.abs(z)-axle)/.46)**2))-
      [.113,.102,.193,.078][this.kind]*fall-[.041,.068,.011,.014][this.kind]*tail
  }

  sill(z:number) {
    const stretch=Math.max(0,Math.abs(z)-this.m.axle)
    return this.base+(this.pickup?.102:.035)*ease(.23,this.edge-this.m.axle,stretch)
  }

  // Distance to the wheel opening, in the plane of the door.
  lip(z:number,y:number) {
    return Math.hypot(Math.abs(z)-this.m.axle,Math.max(0,y-this.m.wheel))-this.arch
  }

  width(z:number,y:number) {
    const t=clamp((y-this.sill(z))/(this.belt(z)-this.sill(z)))
    const q=section(rows,waist[this.kind],t)
    const overAxle=ease(.67,.06,Math.abs(Math.abs(z)-this.m.axle))
    const character=.018*overAxle*ease(.18,.55,t)*(1-ease(.81,1,t))
    const rolled=ease(this.pickup?.141:.123,.001,this.lip(z,y))*(1-ease(.84,1,t))
    const lower=ease(.13,.27,t)*(1-ease(.38,.74,t))
    const indent=lower*(this.van?.004:.016)*ease(this.m.axle-.2,-this.m.axle+.25,z)
    return this.w+mix(q+character-indent,this.pickup ? .058 : .036,rolled)
  }

  side(a:number,z:number,y:number,depth=0):Point3 {
    return [a*(this.width(z,y)+depth),y,z]
  }

  /** Front/rear station, u in [-1,1], vertical t in [0,1]. */
  end(sign:number,u:number,t:number,depth=0):Point3 {
    const z=this.edge*sign
    const y=mix(this.sill(z),this.belt(z),t)
    const round=clamp((Math.abs(u)-.56)/.44)
    const bend=1-Math.sqrt(Math.max(0,1-round*round))
    const inset=section(endRows,(sign<0?front:rear)[this.kind],t)+.025*u*u
    const longitudinal=this.l-mix(inset,this.l-this.edge,bend)+depth
    return [u*this.width(z,y),y,sign*longitudinal]
  }

  // Place a lens, moulding or opening at a measured height. It follows
  // the curved bumper underneath, including the steep section at a corner.
  endAt(sign:number,x:number,y:number,depth=0):Point3 {
    const z=this.edge*sign
    const low=this.sill(z)
    const u=x/this.width(z,y)
    // Wrap the last few centimetres around the bumper instead of projecting
    // a flat lamp or trim piece beyond the wheel-arch return.
    const e=.856,h=.134
    const side=Math.abs(u)>e?Math.sign(u)*(e+h*(1-Math.exp(-(Math.abs(u)-e)/h))):u
    return this.end(sign,side,(y-low)/(this.belt(z)-low),depth)
  }

  glassEnd(end:number,v:number) {
    const {nose,brow,back,rail}=this.glass
    return end<0 ? mix(nose,brow,v)-.125*v*(1-v) :
      mix(back,rail,v)+(this.van?.006:this.pickup?.022:.117)*v*(1-v)
  }

  upperLine(t:number) {
    return this.m.roof-[.057,.052,.072,.061][this.kind]-
      (this.van ? .027 : this.taxi ? .111 : .071)*(2*t-1)**2
  }

  sideGlass(a:number,t:number,v:number,depth=0):Point3 {
    const z=mix(this.glassEnd(-1,v),this.glassEnd(1,v),t)
    const bottom=this.belt(mix(this.glass.nose,this.glass.back,t))+.001
    const y=mix(bottom,this.upperLine(t),v)
    const x0=this.w-(this.van?.049:this.pickup?.059:.082)-.037*(2*t-1)**2
    const x1=this.w-this.glass.inset-.075*(2*t-1)**2
    const x=mix(x0,x1,v)+(this.van?.046:.084)*v*(1-v)
    return [a*(x+depth),y,z]
  }

  screen(end:number,u:number,v:number,depth=0):Point3 {
    const [w,y,z]=this.sideGlass(1,end<0?0:1,v)
    const curve=1-u*u
    const bow=end<0 ? .098-.021*v : this.pickup ? .033 : .079
    return [u*w,y+curve*mix(end<0?-.031:-.008,.047,v),z+end*(curve*bow+depth)]
  }

  wash(end:number) {
    const [w,y0,z0]=this.screen(end,1,0),[,y1,z1]=this.screen(end,1,1)
    const tilt=Math.atan2(z1-z0,y1-y0)
    const cos=Math.cos(tilt)
    const front=end<0
    return {
      tilt,cos,
      origin:front?y0+.021*cos-.013:this.screen(end,0,.087)[1],
      left:front?-.173*w:0,right:front?.692*w:0,
      reach:front?.737*w:.408,
    }
  }

  roof(u:number,t:number):Point3 {
    const [x,rail,z]=this.sideGlass(1,t,1)
    const angle=(t-.5)**2*4
    const crown=this.m.roof-.023-.025*angle
    const cap=mix(this.screen(-1,u,1)[2]-this.glass.brow,this.screen(1,u,1)[2]-this.glass.rail,t)
    const bias=ease(.32,0,t)+ease(.68,1,t)
    const stretch=(1-u*u)*bias
    // Meet the curved headers, keep a broad, nearly level contact patch for Íris.
    const center=mix(crown,rail+.047,bias)
    return [x*u,mix(center,rail,.43*u*u+.57*u**6)-.008*stretch*u*u,z+cap*bias]
  }
}

export const profiles=models.map((m,i)=>new Profile(m,i))
