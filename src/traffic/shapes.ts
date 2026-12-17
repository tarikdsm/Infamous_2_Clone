import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'

export type Point3 = [number,number,number]
export const paint=1, headlamp=2, tail=3, signal=4, cabin=5, glass=6, silver=7, rubber=8, daytime=9, wiper=10
export const plate=11, lens=12, piano=13, gunmetal=14, amber=15
export const carbon=0x161c25, trim=0x28323c, ivory=0xf0e8d7
// The high byte tags a surface for per-car variation. Preserve the
// authored colour and the joint, even on the driver's moving sleeves.
export const twoTone=0x1000000+paint,upholstery=0x2000000,uniform=0x3000000
export const straps=0x4000000,parcelWrap=0x5000000
const tints=[0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0x29445a,0xb8c4c7,0x30313a,0xe9f9ff,0x181e26,
  0xf3f1e4,0x35526c,0x15202d,0x72828d,0xffc260]

/** Small rigid vehicle parts are baked into a shared model. Wheel offsets mark articulated vertices. */
export class Shell {
  private xyz:number[]=[]
  private pigment:number[]=[]
  private channels:number[]=[]
  private indices:number[]=[]
  private tint=new Color()
  private lastColor=-1
  pivot:Point3 = [0,0,0]
  joint:0|1|2|3|4|5 = 0 // fixed, wheel, head, steering, wiper, brake caliper

  private point(p:Point3, c:number) {
    this.xyz.push(p[0],p[1],p[2])
    const tag=c>>>24
    c&=0xffffff
    this.channels.push(this.joint*16+(c<tints.length?c:0)+tag*.125,this.pivot[0],this.pivot[1],this.pivot[2])
    if(this.lastColor!==c){
      this.tint.set(tints[c]??c)
      this.lastColor=c
    }
    this.pigment.push(this.tint.r,this.tint.g,this.tint.b)
  }

  fixed() {
    this.joint=0
    this.pivot=[0,0,0]
  }

  // Shared edges let reflections run continuously across a panel. Split grids at hard creases.
  surface(c:number|((i:number,j:number)=>number),cols:number,rows:number,fn:(i:number,j:number)=>Point3,wrap=false,flip=false) {
    const first=this.xyz.length/3, stride=wrap ? cols : cols+1
    for(let j=0;j<=rows;j++) for(let i=0;i<stride;i++) {
      this.point(fn(i,j),typeof c==='number'?c:c(i,j))
      if(j===0 || (!wrap && i===cols)) continue
      const a=first+j*stride+i, b=first+j*stride+(i+1)%stride
      if(flip) this.indices.push(a,b-stride,a-stride,b,b-stride,a)
      else this.indices.push(a-stride,b-stride,a,a,b-stride,b)
    }
  }

  // A rounded perimeter follows each station along the body or in a section of trim.
  rounded(c:number,rows:[number,number,number,number,number][],steps=3,x=0) {
    const n=(steps+1)*4
    const section=(i:number,j:number):Point3=>{
      const [y,w,f,b,r]=rows[j]
      const corner=Math.floor(i/(steps+1))
      const a=(corner+i%(steps+1)/steps-1)*Math.PI/2
      return [x+(corner<2 ? w-r : r-w)+r*Math.cos(a),y,
        (corner===0 || corner===3 ? f+r : b-r)+r*Math.sin(a)]
    }
    this.surface(c,n,rows.length-1,section,true,true)
    this.face(c,Array.from({length:n},(_,i)=>section(i,0)))
    this.face(c,Array.from({length:n},(_,i)=>section(n-i-1,rows.length-1)))
  }

  face(c:number, points:Point3[]) {
    const start=this.xyz.length/3
    for (let j=0;j<points.length;j++) {
      this.point(points[j],c)
      if (j>1) this.indices.push(start,start+j-1,start+j)
    }
  }

  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number) {
    const l=x-w/2,r=x+w/2,f=z-d/2,b=z+d/2,t=y+h/2,u=y-h/2
    this.face(c,[[l,u,f],[l,t,f],[r,t,f],[r,u,f]])
    this.face(c,[[l,u,b],[r,u,b],[r,t,b],[l,t,b]])
    this.face(c,[[l,u,f],[l,u,b],[l,t,b],[l,t,f]])
    this.face(c,[[r,u,f],[r,t,f],[r,t,b],[r,u,b]])
    this.face(c,[[l,t,f],[l,t,b],[r,t,b],[r,t,f]])
    this.face(c,[[l,u,f],[r,u,f],[r,u,b],[l,u,b]])
  }

  // Octagonal body sections in increasing height, with clipped corners.
  hull(c:number,rows:[number,number,number,number,number][]) {
    let last:Point3[]=[]
    for(const [y,r,f,b,v] of rows) {
      const s:Point3[]=[[-r+v,y,f],[r-v,y,f],[r,y,f+v],[r,y,b-v],[r-v,y,b],[-r+v,y,b],[-r,y,b-v],[-r,y,f+v]]
      if(last.length) for(let i=0;i<s.length;i++) {
        const j=(i+1)%s.length
        this.face(c,[last[i],s[i],s[j],last[j]])
      }
      else this.face(c,s)
      last=s
    }
    this.face(c,last.reverse())
  }

  // Elliptical contours in height order. The final coordinate shifts a ring fore or aft.
  loft(c:number,x:number,z:number,rows:[number,number,number,number][],segments=8) {
    const section=(i:number,j:number):Point3=>{
      const [y,w,d,offset]=rows[j]
      const a=2*Math.PI*i/segments
      return [x+Math.sin(a)*w,y,z+offset-Math.cos(a)*d]
    }
    this.surface(c,segments,rows.length-1,section,true,true)
    this.face(c,Array.from({length:segments},(_,i)=>section(i,0)))
    this.face(c,Array.from({length:segments},(_,i)=>section(segments-i-1,rows.length-1)))
  }

  rod(c:number,a:Point3,b:Point3,r:number,segments=6,cap=true) {
    const dir=new Vector3(...b).sub(new Vector3(...a)).normalize()
    const u=new Vector3(0,1,0)
    if(Math.abs(dir.y)>.96) u.set(1,0,0)
    const v=new Vector3().crossVectors(dir,u).normalize()
    u.crossVectors(v,dir).normalize()
    const first:Point3[]=[],end:Point3[]=[]
    for(let i=0;i<segments;i++){
      const angle=i*2*Math.PI/segments, s=r*Math.sin(angle), t=r*Math.cos(angle)
      const x=u.x*t+v.x*s,y=u.y*t+v.y*s,z=u.z*t+v.z*s
      first.push([a[0]+x,a[1]+y,a[2]+z])
      end.push([b[0]+x,b[1]+y,b[2]+z])
    }
    for(let i=0;i<segments;i++) {
      const j=(i+1)%segments
      this.face(c,[first[i],first[j],end[j],end[i]])
    }
    if(cap) {
      this.face(c,first.reverse())
      this.face(c,end)
    }
  }

  finish() {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new Float32BufferAttribute(this.pigment,3))
    g.setAttribute('feature',new Float32BufferAttribute(this.channels,4))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}
