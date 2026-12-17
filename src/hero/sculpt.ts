import {
  Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group,
  MeshBasicMaterial, MeshStandardMaterial,
  Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3,
} from 'three'
import type { Palette } from '../contracts.ts'
import { tailoredShader, surfaceMap } from './material.ts'
import { patternIndex, type FaceStyle, type HeadStyle, type Pattern } from '../wardrobe.ts'
import { headSlot } from './headSlot.ts'
import { patternShader } from './pattern.ts'

// The sculpt and bind positions use centimetres. The skeleton and all public transforms use metres.
export type Pt = [number, number, number]
export type Row = [y: number, radiusX: number, radiusZ: number, z?: number, x?: number]
export type Dye = 'jacket' | 'fold' | 'trim' | 'scarf' | 'hem'
type Pigment = number | Dye
type Surface = 'cloth' | 'hard' | 'lit' | 'skin'
type Tint = { vertex: number; dye: Dye; amount: number }

const dyes: Record<Palette, Record<Dye, number>> = {
  ambar: { jacket: 0xffab19, fold: 0xb05213, trim: 0xffdc81, scarf: 0xe64519, hem: 0x942916 },
  mare:  { jacket: 0x14ceb4, fold: 0x076e78, trim: 0xafffe1, scarf: 0xff9140, hem: 0xd4350f },
  brasa: { jacket: 0xf13936, fold: 0x9d1a30, trim: 0xffb993, scarf: 0xff940d, hem: 0xf24605 },
  nevoa: { jacket: 0xd9edff, fold: 0x7195ba, trim: 0xffffff, scarf: 0x4262d9, hem: 0x372b86 },
}

export class Joint extends Bone {
  readonly bind: Vector3
  readonly index: number

  constructor(name: string, bones: Joint[], parent: Joint | Group, x: number, y: number, z: number) {
    super()
    this.index = bones.length
    this.name = name
    this.position.set(x / 100, y / 100, z / 100)
    this.bind = new Vector3(x, y, z)
    if (parent instanceof Joint) this.bind.add(parent.bind)
    parent.add(this)
    bones.push(this)
  }
}

class Batch {
  polish?:(attribute:BufferAttribute)=>void
  readonly finish: number[] = []
  readonly fibers=new Map<number,number>()
  readonly panels=new Map<number,number>()
  treatment = 0
  readonly xyz: number[] = []
  readonly colors: number[] = []
  readonly triangles: number[] = []
  readonly bones: number[] = []
  readonly weights: number[] = []
  readonly tints: Tint[] = []
  private readonly color = new Color()
  private attribute?: BufferAttribute

  // Use the most face-on fabric projection per triangle. Split vertices at UV seams only,
  // keeping the normal from before the split so that the folds still shade continuously.
  private unwrap(normals: BufferAttribute) {
    const n = this.xyz.length / 3
    const copies = new Int32Array(n*3).fill(-1)
    const outputNormals = Array.from(normals.array)
    const axes = new Int8Array(n).fill(-1)
    const uv: number[] = []
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    for (let i=0;i<this.triangles.length;i+=3) {
      a.fromArray(this.xyz,this.triangles[i]*3)
      b.fromArray(this.xyz,this.triangles[i+1]*3).sub(a)
      c.fromArray(this.xyz,this.triangles[i+2]*3).sub(a)
      b.cross(c)
      const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z)
      let axis = x > y && x > z ? 0 : y > z ? 1 : 2
      // If two corners already belong to the same projection, keep the
      // weave continuous across their diagonal when the loss of area is
      // small. A fold still switches to its own chart as the angle grows.
      const a0=axes[this.triangles[i]],a1=axes[this.triangles[i+1]],a2=axes[this.triangles[i+2]]
      const same=a0===a1||a0===a2?a0:a1===a2?a1:-1
      if(same>=0 && (same===0?x:same===1?y:z)>=.812*Math.max(x,y,z))axis=same
      axis=this.panels.get(i)??axis
      for (let j=i;j<i+3;j++) {
        const v = this.triangles[j]
        if(this.finish[v]===4)continue
        let copy = copies[3*v+axis]
        if (copy < 0) {
          copy = axes[v] < 0 ? v : this.xyz.length/3
          copies[3*v+axis] = copy
          if (copy !== v) {
            this.finish.push(this.finish[v])
            for (let d=0;d<3;d++) {
              this.xyz.push(this.xyz[v*3+d])
              outputNormals.push(normals.array[v*3+d])
              this.colors.push(this.colors[v*3+d])
            }
            for (let d=0;d<4;d++) {
              this.bones.push(this.bones[v*4+d])
              this.weights.push(this.weights[v*4+d])
            }
          } else axes[v] = axis
          uv[copy*2] = this.xyz[v*3 + (axis===0 ? 2 : 0)]*3.56
          uv[copy*2+1] = this.xyz[v*3 + (axis===1 ? 2 : 1)]*3.56
        }
        this.triangles[j] = copy
      }
    }
    // Encode the tangent around each braid as a unit circle. Its last
    // strand and first strand then share the same filtered highlight.
    for(const [v,a] of this.fibers) {
      uv[v*2]=.5+.38*Math.cos(a)
      uv[v*2+1]=.5+.38*Math.sin(a)
    }
    this.fibers.clear()
    this.panels.clear()
    const count = this.tints.length
    for (let i=0;i<count;i++) {
      const {vertex,dye,amount} = this.tints[i]
      for (let axis=0;axis<3;axis++) {
        const v = copies[vertex*3+axis]
        if (v>=n) this.tints.push({vertex:v,dye,amount})
      }
    }
    return { uv, outputNormals }
  }

  vertex(position: Pt, main: Joint, second: Joint, blend: number, color: Pigment, shade: number) {
    this.finish.push(this.treatment)
    const index = this.xyz.length / 3
    this.xyz.push((position[0] + main.bind.x) / 100, (position[1] + main.bind.y) / 100, (position[2] + main.bind.z) / 100)
    this.bones.push(main.index, second.index, 0, 0)
    this.weights.push(1 - blend, blend, 0, 0)
    if (typeof color === 'string') this.tints.push({ vertex: index, dye: color, amount: shade })
    this.color.set(typeof color === 'string' ? dyes.ambar[color] : color).multiplyScalar(shade)
    this.colors.push(this.color.r, this.color.g, this.color.b)
  }

  geometry(textured: boolean, cloth: boolean) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    geo.setIndex(this.triangles)
    geo.computeVertexNormals()
    this.polish?.(geo.attributes.normal as BufferAttribute)
    this.polish=undefined
    if (textured) {
      const {uv,outputNormals} = this.unwrap(geo.attributes.normal as BufferAttribute)
      geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
      geo.setAttribute('normal',new Float32BufferAttribute(outputNormals,3))
      geo.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    }
    // Ellipsoids and the iris disks converge at poles. Drop the collapsed triangles after
    // assigning their continuous normals and UVs so the skin keeps its original vertex order.
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    let count=0
    for(let i=0;i<this.triangles.length;i+=3) {
      const x=this.triangles[i],y=this.triangles[i+1],z=this.triangles[i+2]
      a.fromArray(this.xyz,x*3)
      b.fromArray(this.xyz,y*3).sub(a)
      c.fromArray(this.xyz,z*3).sub(a)
      if(b.cross(c).lengthSq()<1e-22) continue
      this.triangles[count++]=x
      this.triangles[count++]=y
      this.triangles[count++]=z
    }
    this.triangles.length=count
    geo.setIndex(this.triangles)
    this.attribute = new Float32BufferAttribute(this.colors, 3)
    geo.setAttribute('color', this.attribute)
    geo.setAttribute('finish',new BufferAttribute(new Uint8Array(this.finish),1))
    this.finish.length = 0
    geo.setAttribute('skinIndex', new Uint16BufferAttribute(this.bones, 4))
    geo.setAttribute('skinWeight', new Float32BufferAttribute(this.weights, 4))
    if (cloth) {
      const dyed=new Uint8Array(this.xyz.length/3)
      for(const {vertex,dye} of this.tints) {
        if (dye==='jacket'||dye==='fold') dyed[vertex]=1
      }
      geo.setAttribute('dyed',new BufferAttribute(dyed,1))
    }
    this.xyz.length = this.colors.length = this.bones.length = this.weights.length = this.triangles.length = 0
    return geo
  }

  dye(id: Palette) {
    if (!this.attribute || !this.tints.length) return
    for (const {vertex, dye, amount} of this.tints) {
      const c = this.color.set(dyes[id][dye]).multiplyScalar(amount)
      this.attribute.setXYZ(vertex, c.r, c.g, c.b)
    }
    this.attribute.needsUpdate = true
  }
}

// All sewn parts, even those moving independently, share a single skeleton and four draw calls.
export class Sculpt {
  private readonly batches = { cloth: new Batch(), hard: new Batch(), skin: new Batch(), lit: new Batch() }
  private batch = this.batches.cloth
  private main!: Joint
  private other!: Joint | ((y:number,x:number,z:number)=>Joint)
  private mix?: (y: number, x: number, z: number) => number

  on(main: Joint, other: Joint | ((y:number,x:number,z:number)=>Joint) = main,
    mix?: (y: number, x: number, z: number) => number) {
    this.main = main
    this.other = other
    this.mix = mix
    return this
  }

  mat(surface: Surface, treatment: 'plain'|'eye'|'hair'|'leather'|'glass'|'denim'|'portrait'|'lip'='plain') {
    this.batch = this.batches[surface]
    this.batch.treatment=treatment==='eye' || treatment==='hair' || treatment==='glass' ? 1 :
      treatment==='leather' || treatment==='portrait' ? 2 : treatment==='denim' || treatment==='lip' ? 3 : 0
    return this
  }

  private point(pos: Pt, color: Pigment, shade = 1) {
    const weight = this.mix ? Math.max(0, Math.min(1, this.mix(pos[1], pos[0], pos[2]))) : 0
    const other=typeof this.other==='function'?this.other(pos[1],pos[0],pos[2]):this.other
    this.batch.vertex(pos, this.main, other, weight, color, shade)
  }

  rings(color: Pigment|((row:number,angle:number)=>Pigment), sides: number, levels: number,
    sample: (i: number, angle: number, j: number) => Pt, reverse = false,
    shade?: (i: number, angle: number) => number,
    panel?: {fromRow:number,normalAxis:0|1|2}) {
    const b = this.batch
    const first = b.xyz.length / 3
    for (let i = 0; i < levels; i++) for (let j = 0; j < sides; j++) {
      const a = j * 2 * Math.PI / sides
      const position=sample(i,a,j)
      this.point(position,typeof color==='function'?color(i,a):color,shade?.(i,a))
      if (!i) continue
      const x = first + (i - 1) * sides + j
      const y = first + (i - 1) * sides + (j + 1) % sides
      if(panel && i>panel.fromRow) {
        b.panels.set(b.triangles.length,panel.normalAxis)
        b.panels.set(b.triangles.length+3,panel.normalAxis)
      }
      if (reverse) b.triangles.push(x, y, x + sides, x + sides, y, y + sides)
      else b.triangles.push(x, x + sides, y, x + sides, y + sides, y)
    }
  }

  // Soften a loft along its profile while keeping the actual silhouette
  // and the transverse creases intact. Run once, before any UV seams.
  soften(sides:number,rows:number,weight:(row:number,angle:number)=>number) {
    const batch=this.batch,first=batch.xyz.length/3-sides*rows
    const previous=batch.polish
    batch.polish=normal=>{
      previous?.(normal)
      const a=new Vector3(),b=new Vector3(),c=new Vector3(),v=new Vector3()
      for(let j=0;j<sides;j++) {
        let i=first+j
        a.fromBufferAttribute(normal,i)
        b.fromBufferAttribute(normal,i+sides)
        for(let k=1;k<rows-1;k++) {
          i+=sides
          c.fromBufferAttribute(normal,i+sides)
          const f=weight(k,j*2*Math.PI/sides)
          if(f>0) {
            v.addVectors(a,c).multiplyScalar(.5*f).addScaledVector(b,1-f).normalize()
            normal.setXYZ(i,v.x,v.y,v.z)
          }
          a.copy(b)
          b.copy(c)
        }
      }
    }
  }

  // Rows run bottom to top, angle 0 is the front zip.
  loft(color: Pigment, rows: Row[], sides = 20,
    shape?: (p: Pt, angle: number, i: number) => Pt, shades?: number[]) {
    this.rings(color, sides, rows.length, (i, a) => {
      const [y, rx, rz, z = 0, x = 0] = rows[i]
      const p: Pt = [x + Math.sin(a) * rx, y, z - Math.cos(a) * rz]
      return shape ? shape(p, a, i) : p
    }, false, shades ? i => shades[i] ?? 1 : undefined)
  }

  oval(color: Pigment, [x, y, z]: Pt, [rx, ry, rz]: Pt, n = 12, m = 8) {
    this.rings(color, n, m + 1, (i, a) => {
      const b = (i / m - .5) * Math.PI
      return [x + Math.cos(b) * Math.sin(a) * rx, y + Math.sin(b) * ry, z - Math.cos(b) * Math.cos(a) * rz]
    })
  }

  // Open parametric sheet. The shared vertices retain continuous normals
  // from the first column to the last, including across UV chart boundaries.
  sheet(color:Pigment,nu:number,nv:number,point:(u:number,v:number)=>Pt,
    shade?:(u:number,v:number)=>number,reverse=false) {
    const b=this.batch, first=b.xyz.length/3, w=nu+1
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++) {
      const u=i/nu,v=j/nv
      this.point(point(u,v),color,shade?.(u,v))
      if(!j || !i)continue
      const a=first+(j-1)*w+i-1
      if(reverse)b.triangles.push(a,a+1,a+w,a+1,a+1+w,a+w)
      else b.triangles.push(a,a+w,a+1,a+w,a+1+w,a+1)
    }
  }

  // A parallel-transport frame keeps piping smooth through curves in three dimensions.
  tube(color: Pigment, path: Pt[], radius: number | number[], sides = 6, cap=false, twist=0) {
    // Keep round profiles on silhouette pieces and spend fewer triangles
    // on millimetre seams. Their relief comes mainly from the shading.
    if(typeof radius==='number') {
      if(radius<=.154)sides=Math.min(sides,4)
      else if(radius<=.31)sides=Math.min(sides,5)
    }
    const points = path.map(p => new Vector3(...p))
    const dir = new Vector3(), u = new Vector3(), v = new Vector3()
    const first=this.batch.xyz.length/3
    this.rings(color, sides, path.length, (i, a, j) => {
      if (!j) {
        dir.subVectors(points[Math.min(i + 1, path.length - 1)], points[Math.max(0, i - 1)]).normalize()
        if (!i) u.set(0, 1, 0)
        if (Math.abs(dir.dot(u)) > .995) {
          if (Math.abs(dir.x) < .9) u.set(1,0,0)
          else u.set(0,1,0)
        }
        v.crossVectors(u, dir).normalize()
        u.crossVectors(dir, v).normalize()
      }
      let r = typeof radius === 'number' ? radius : radius[i]
      if(twist)r*=1+.081*Math.cos(3*a+twist*i)+.036*Math.sin(4*a-i*1.5)
      const x = Math.cos(a) * r, y = Math.sin(a) * r
      return [path[i][0] + x * u.x + y * v.x, path[i][1] + x * u.y + y * v.y, path[i][2] + x * u.z + y * v.z]
    },false,twist ? (i,a)=>.91+.33*Math.cos(3*a+twist*i)+.14*Math.sin(a*4+i*.36) : undefined)
    if(cap) this.close(first,sides,path.length)
  }

  // A continuous centre line through the combed roots. Taper and raised
  // ridges spiral around it, fading under the clasp.
  lock(color:number,path:Pt[],radius:number[],twist=1.94,sides=9) {
    const curve:Pt[]=[]
    const radii:number[]=[]
    const last=path.length-1
    for(let i=0;i<last;i++) {
      const a=path[Math.max(i-1,0)],b=path[i],c=path[i+1],d=path[Math.min(i+2,last)]
      const mid=(j:number)=>(9*(b[j]+c[j])-a[j]-d[j])/16
      curve.push(b,[mid(0),mid(1),mid(2)])
      radii.push(radius[i],(radius[i]+radius[i+1])*.5)
    }
    curve.push(path[last])
    radii.push(radius[last])
    const b=this.batch
    const first=b.xyz.length/3
    this.tube(color,curve,radii,sides,false,twist)
    for(let j=0;j<curve.length;j++)for(let i=0;i<sides;i++) {
      const v=first+j*sides+i
      b.finish[v]=4
      b.fibers.set(v,i*2*Math.PI/sides+.047*twist*j)
    }
  }

  private close(first:number,n:number,count:number) {
    const last=first+n*(count-1)
    for(let i=1;i<n-1;i++) {
      this.batch.triangles.push(first,first+i,first+i+1,last,last+i+1,last+i)
    }
  }

  // A chamfered cross-section for sewn webbing, plates and small buckles.
  strap(color:Pigment,path:Pt[],normal:Pt,width:number,depth:number) {
    const first=this.batch.xyz.length/3
    const d=new Vector3(),u=new Vector3(),v=new Vector3(),p=new Vector3()
    const profile=[[1,.73],[.83,1],[-.83,1],[-1,.73],[-1,-.73],[-.83,-1],[.83,-1],[1,-.73]]
    this.rings(color,8,path.length,(i,_a,j)=>{
      if(!j){
        d.set(...path[Math.min(i+1,path.length-1)]).sub(p.set(...path[Math.max(0,i-1)])).normalize()
        v.crossVectors(u.set(...normal),d).normalize()
        u.crossVectors(d,v)
      }
      const [x,y,z]=path[i], a=depth*.5*profile[j][0],b=width*.5*profile[j][1]
      return [x+u.x*a+v.x*b,y+u.y*a+v.y*b,z+u.z*a+v.z*b]
    },false,(_i,a)=>.91+.17*Math.cos(a))
    this.close(first,8,path.length)
  }

  stitch(color:Pigment,path:Pt[],length=.93,radius=.073) {
    let carried=0
    const dir=new Vector3(),u=new Vector3(),v=new Vector3()
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
      const len=Math.hypot(x,y,z)
      const at=(t:number):Pt=>[a[0]+x*t/len,a[1]+y*t/len,a[2]+z*t/len]
      if(!len) continue
      dir.set(x/len,y/len,z/len)
      // One strip tangent to the surface. The centre of each joint gives
      // a stable outward normal for the stitch on a sleeve, boot or collar.
      u.set(a[0]+b[0],0,a[2]+b[2]).normalize()
      if(u.lengthSq()<.5 || Math.abs(dir.dot(u))>.96) {
        if(Math.abs(dir.y)<.96)u.set(0,1,0)
        else u.set(1,0,0)
      }
      v.crossVectors(dir,u).normalize()
      const strip=(p:Pt,q:Pt,n:Vector3)=>{
        const dx=radius*n.x,dy=radius*n.y,dz=radius*n.z
        this.patch(color,[[p[0]-dx,p[1]-dy,p[2]-dz],[p[0]+dx,p[1]+dy,p[2]+dz],
          [q[0]+dx,q[1]+dy,q[2]+dz],[q[0]-dx,q[1]-dy,q[2]-dz]])
      }
      for(let k=-carried;k<len;k+=length) {
        if(k+length*.62<=0) continue
        const p=at(Math.max(k,0)),q=at(Math.min(len,k+length*.62))
        strip(p,q,v)
      }
      carried=(carried+len)%length
    }
  }

  // Small convex applied patches, listed in perimeter order.
  patch(color: Pigment, points: Pt[]) {
    const b = this.batch, base = b.xyz.length / 3
    for (const p of points) this.point(p, color)
    for (let i = 2; i < points.length; i++) b.triangles.push(base, base + i - 1, base + i)
  }

  finish(root: Group, joints: Joint[], heads:Record<HeadStyle,Sculpt>, faces:Record<FaceStyle,Sculpt>) {
    const shared = { vertexColors: true, side: DoubleSide }
    const map = surfaceMap(false), alloy=surfaceMap(true)
    const materials = {
      cloth: new MeshStandardMaterial({ ...shared, roughness: .882, map, roughnessMap:map, bumpMap:map, bumpScale:.438 }),
      hard: new MeshStandardMaterial({ ...shared, roughness: .43, metalness: .57, map:alloy, roughnessMap:alloy, bumpMap:alloy, bumpScale:.287 }),
      skin: new MeshStandardMaterial({ ...shared, roughness: .53 }),
      lit: new MeshBasicMaterial(shared),
    }
    materials.cloth.color.setScalar(1.05)
    materials.hard.color.setScalar(1.12)
    // Keep the rim on the silhouette, including the hood and gloves. Adding a
    // real light just for Íris would relight all of the city's PBR materials.
    const dusk = { value: 0 }, wet={value:0}
    const gaze = new Vector3(0,0,1)
    const pattern = { value: 0 }
    for(const material of [materials.cloth,materials.hard,materials.skin]) {
      material.customProgramCacheKey=()=>material===materials.cloth?'iris-cloth-2':
        material===materials.skin?'iris-skin-3':'iris-hard-2'
      material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float finish; varying vec4 vDetail;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\nvDetail=vec4(position,finish);'
        )
        if(material===materials.skin) {
          shader.uniforms.uGaze={value:gaze}
          shader.uniforms.uPores={value:map}
        }
        if(material===materials.cloth) {
          shader.uniforms.uPattern=pattern
          shader.vertexShader='attribute float dyed; varying vec4 vCloth;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nvCloth=vec4(position,dyed);'
          )
          shader.fragmentShader=patternShader+shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\nprintJacket(diffuseColor.rgb,totalEmissiveRadiance);'
          )
        }
        shader.uniforms.uDusk=dusk
        shader.uniforms.uCharge={value:materials.lit.color}
        shader.uniforms.uWet=wet
        shader.fragmentShader=tailoredShader(shader.fragmentShader,
          material===materials.cloth ? 'cloth' : material===materials.skin ? 'skin' : 'hard')
      }
    }
    root.updateMatrixWorld()
    const skeleton = new Skeleton(joints)
    const slots:ReturnType<typeof headSlot>[]=[]
    const meshes = (Object.keys(this.batches) as Surface[]).map(surface => {
      const build=(b:Batch)=>b.geometry(surface==='cloth'||surface==='hard',surface==='cloth')
      const geometry=build(this.batches[surface])
      const piece=(m:Sculpt)=>{
        const batch=m.batches[surface]
        return {geometry:build(batch),dye:(id:Palette)=>batch.dye(id)}
      }
      slots.push(headSlot(geometry,{
        capuz:piece(heads.capuz),trancas:piece(heads.trancas),lenco:piece(heads.lenco),visor:piece(heads.visor),
      },{
        mascara:piece(faces.mascara),livre:piece(faces.livre),filtro:piece(faces.filtro),
      }))
      const mesh = new SkinnedMesh(geometry, materials[surface])
      mesh.name = 'Íris • ' + surface
      mesh.castShadow = mesh.receiveShadow = surface !== 'lit'
      mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 1.7)
      root.add(mesh)
      mesh.bind(skeleton, root.matrixWorld)
      return mesh
    })
    return {
      energy: materials.lit.color,
      gaze, wet,
      dusk,
      setPalette: (id: Palette) => {
        for (const b of Object.values(this.batches)) b.dye(id)
        for(const slot of slots)slot.tint(id)
      },
      setHeadStyle: (style:HeadStyle)=>{ for(const slot of slots)slot.select(style) },
      setFaceStyle: (style:FaceStyle)=>{ for(const slot of slots)slot.face(style) },
      setPattern: (id: Pattern) => { pattern.value=patternIndex(id) },
      dispose() {
        for(const slot of slots)slot.dispose()
        for (const mesh of meshes) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
        skeleton.dispose()
        map.dispose()
        alloy.dispose()
        root.clear()
      },
    }
  }
}
