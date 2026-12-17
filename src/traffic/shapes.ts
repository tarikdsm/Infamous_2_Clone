import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'

export type Point3 = [number,number,number]
export const paint=1, headlamp=2, tail=3, signal=4, cabin=5
export const carbon=0x161c25, trim=0x28323c, rubber=0x1b1e26, silver=0xacbdc6, ivory=0xf0e8d7, glass=0x244255

/** Small rigid vehicle parts are baked into a shared model. Wheel offsets mark articulated vertices. */
export class Shell {
  private xyz:number[]=[]
  private pigment:number[]=[]
  private channels:number[]=[]
  private indices:number[]=[]
  private tint=new Color()
  wheel:Point3 = [0,0,0]

  private point(p:Point3, c:number) {
    this.xyz.push(...p)
    this.channels.push(c<=5?c:0,...this.wheel)
    this.tint.set(c<=5 ? 0xffffff : c)
    this.pigment.push(this.tint.r,this.tint.g,this.tint.b)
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
    let prev:Point3[]=[]
    for(const [y,w,d,offset] of rows) {
      const ring:Point3[]=[]
      for(let j=0;j<segments;j++){
        const a=2*Math.PI*j/segments
        ring.push([x+Math.sin(a)*w,y,z+offset-Math.cos(a)*d])
      }
      if(!prev.length) this.face(c,ring)
      else for(let j=0;j<segments;j++){
        const k=(j+1)%segments
        this.face(c,[prev[j],ring[j],ring[k],prev[k]])
      }
      prev=ring
    }
    this.face(c,prev.reverse())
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
