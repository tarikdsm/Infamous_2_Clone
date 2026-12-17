import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'

export const skin=1, shirt=2, trousers=3, hair=4, lips=5, eyes=6, leather=7
export const sole=0x252535, linen=0xf1e7d5, ink=0x211923, bronze=0xc99255
export type Point=[number,number,number]
export type Ring=[y:number,width:number,depth:number,z?:number,shift?:number,light?:number]
export const tau=Math.PI*2
export const mix=(a:number,b:number,u:number)=>a+(b-a)*u

// Dimensions are in centimetres. Every surface carries a joint, a dye and a
// detail channel for lids, brows, hair, moving fabric or accessories.
export class Sculpt {
  private xyz:number[]=[]
  private paint:number[]=[]
  private anatomy:number[]=[]
  private index:number[]=[]
  private tint=new Color()
  part=0
  detail=0
  grid(c:number,cols:number,rows:number,point:(i:number,j:number)=>Point,wrap=false,flip=false,
    shade:number|((i:number,j:number)=>number)=1) {
    this.tint.set(c<=7 ? 0xffffff : c)
    const first=this.xyz.length/3,stride=wrap ? cols : cols+1
    for(let j=0;j<=rows;j++) for(let i=0;i<stride;i++) {
      const [x,y,z]=point(i,j)
      this.xyz.push(x*.01,y*.01,z*.01)
      this.anatomy.push(this.part,c<=7?c:0,this.detail)
      const v=typeof shade==='number' ? shade : shade(i,j)
      this.paint.push(this.tint.r*v,this.tint.g*v,this.tint.b*v)
      if(j===0 || (!wrap && i===cols)) continue
      const a=first+stride*j+i,b=first+stride*j+(i+1)%stride
      if(flip) this.index.push(a,b-stride,a-stride,b,b-stride,a)
      else this.index.push(a-stride,b-stride,a,a,b-stride,b)
    }
  }

  rings(c:number,x:number,rows:Ring[],n=10,light=1,fold=0) {
    this.grid(c,n,rows.length-1,(i,j)=>{
      const [y,w,d,z=0,u=0]=rows[j]
      const a=tau*i/n
      const crease=fold*Math.sin(a*3+.41*j)*Math.sin(a*4-.71*j)*Math.min(1,Math.max(0,(143-y)*.18))
      return [x+u+Math.sin(a)*w*(1+crease*.045),y+crease*.68,z-Math.cos(a)*d*(1+crease*.067)]
    },true,true,(i,j)=>light*(rows[j][5]??(j===0 ? .68 : j===1 ? .88 : 1))*
      (1+fold*.12*Math.sin(i*tau*3/n+.41*j)*Math.sin(i*tau*4/n-.71*j)))
  }

  oval(c:number,x:number,y:number,z:number,w:number,h:number,d:number,n=7,light=1) {
    this.rings(c,x,[[y-h,.02,.02,z],[y-h*.48,w*.88,d*.86,z],[y+h*.23,w,d,z],
      [y+h*.78,w*.63,d*.64,z],[y+h,.025,.025,z]],n,light)
  }

  // Follow a seam or strap with a small tapered tube.
  line(c:number,path:Point[],r:number,n=5,light=1) {
    const frames=path.map((p,i)=>{
      const axis=new Vector3(...path[Math.min(i+1,path.length-1)]).sub(new Vector3(...path[Math.max(i-1,0)])).normalize()
      const u=new Vector3(0,0,1)
      if(Math.abs(axis.z)>.94) u.set(0,1,0)
      const v=new Vector3().crossVectors(axis,u).normalize()
      return {p,u:u.crossVectors(v,axis).normalize(),v}
    })
    this.grid(c,n,path.length-1,(i,j)=>{
      const {p,u,v}=frames[j],a=tau*i/n
      const x=r*Math.cos(a),y=r*Math.sin(a)
      return [p[0]+x*u.x+y*v.x,p[1]+x*u.y+y*v.y,p[2]+x*u.z+y*v.z]
    },true,false,light)
  }

  finish() {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new Float32BufferAttribute(this.paint,3))
    g.setAttribute('anatomy',new Float32BufferAttribute(this.anatomy,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}
