import {
  BufferGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshLambertMaterial,
} from 'three'
import type { Person } from './walks.ts'

const hair = 0x211925, sole = 0x212735, linen = 0xefe5cd, canvas = 0x503a2f
const skin = 1, shirt = 2, trousers = 3
const tones = [0x613422,0x91492f,0xd28753,0xf0b17f,0x462724,0xba6741]
const tops = [0x207577,0xeab75b,0xd95136,0xc4d8bf,0x77b1ca,0x696985,0x974d70,0xf4e8d1]
const lower = [0x39445d,0x594941,0xb5a485,0x283445,0x25737a]
const colors = (list: number[]) => list.map(c => new Color(c))
const faces = colors(tones), textiles = colors(tops), cottons = colors(lower)

type Row = [height:number, rx:number, rz:number, z?:number]
type Paint = number

// All the walkers share the same pivot locations. Their profiles and clothes differ.
function pedestrian(kind: number, near: boolean) {
  const xyz: number[] = [], index: number[] = [], paint: number[] = [], channels: number[] = []
  const tint = new Color()
  const slim = kind===0 || kind===2, worker = kind===1, shorts = kind===3
  const sides = near ? 10 : 5
  function shape(part: number, x: number, dye: Paint, levels: Row[], segments = sides, shade=1) {
    const first = xyz.length/3
    tint.set(dye<=3 ? 0xffffff : dye)
    for (let i=0;i<levels.length;i++) {
      const [y,w,d,z=0] = levels[i]
      for (let j=0;j<segments;j++) {
        const a = j*Math.PI*2/segments
        xyz.push((x+Math.sin(a)*w)*.01,y*.01,(z-Math.cos(a)*d)*.01)
        channels.push(part,dye<=3?dye:0)
        const c = shade*(i===0 ? .66 : i===1 ? .88 : 1)
        paint.push(tint.r*c,tint.g*c,tint.b*c)
        if (!i) continue
        const v = first+(i-1)*segments+j, u = first+(i-1)*segments+(j+1)%segments
        index.push(v,v+segments,u,u,v+segments,u+segments)
      }
    }
  }
  function oval(part: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, color: Paint, n=7) {
    shape(part,x,color,[[y-ry,0,0,z],[y-ry*.43,rx*.89,rz*.89,z],[y+ry*.34,rx,rz,z],[y+ry,0,0,z]],n)
  }

  // Head, neck, ears, eyes and distinct hair silhouettes.
  shape(1,0,skin,near ? [[143,6,6],[149,5.6,6,-1],[150,4.5,6,-5],[154,7.3,8,-3],
    [160,9,10,-1],[165,9.2,10,-1],[169,8,9,-1],[172,1,1]] : [[143,5,6],[151,6.5,7,-3],[161,9.1,10,-1],[171,6,6]])
  const hairColor = kind===2 ? 0x553021 : kind===3 ? 0x473636 : hair
  shape(1,0,hairColor,[[155,8.6,6.5,4],[162,9.6,9.1,1],[166,10,11,-.42],[172.8,8.16,9],[174,0,0]])
  if (near) {
    oval(1,0,158,-10.7,1.51,2.34,1.47,skin)
    oval(1,0,154.67,-11.14,1.93,.5,.36,0x78423d)
    for (const s of [-1,1]) {
      oval(1,8.9*s,158.5,-.66,1.61,2.71,1.57,skin)
      oval(1,3.82*s,160.61,-10.08,1.64,.78,.47,linen,5)
      oval(1,3.81*s,160.65,-10.53,.82,.84,.48,hair,5)
      oval(1,3.86*s,162.49,-10.24,2.17,.43,.59,hair,5)
      if (slim) oval(1,s*9.25,156,-1.4,1.04,1.03,1.18,0xd89745)
    }
  }
  if (worker || shorts) {
    const cap = worker ? 0xeeac2b : 0x374a67
    shape(1,0,cap,[[164,10.45,11.88,-.41],[169,10.33,11.41],[174,7.43,8.4],[175,0,0]])
    shape(1,0,cap,[[164,10.18,12,-7.1],[165,10.29,12,-6.91],[165,0,0,-6]],near?9:5)
  } else if (kind===0) {
    oval(1,0,171,8,7.5,7.59,8,hair,near?10:5)
    if (near) shape(1,0,shirt,[[166,7,7,8],[168,7.6,8,8]],10)
  } else {
    shape(1,0,hairColor,[[145,10,5.71,6],[151,12.43,7.17,5.53],[163,11.6,10.38,1.8],[172,9.6,10],[175,0,0]])
  }

  const w = slim ? 16.76 : worker ? 21.4 : 19.8
  const hem = slim ? 90 : 87
  shape(0,0,trousers,[[81,13.5,9.27],[89,17.73,11.74],[97,16.61,10.84]])
  shape(0,0,shirt,near ? [[hem,18.77,12.43],[hem+2,18.97,12.63],[103,slim?13.6:18.11,10.89],
    [116,w*.85,11.34],[128,w*.95,12.64,-1.24],[135,w,12],[139,w+1,9.77],[144,w*.79,8.36],[146,6.8,6.87]]
    : [[hem,18,12],[108,slim?14:18,10.8],[128,w,12.5,-.82],[139,w,10],[146,5,6]])
  if (near) {
    shape(0,0,shorts ? 0x374a67 : shirt,[[143,10.36,9.68],[146,8,8],[147,6,6]],10,.67)
    shape(0,0,shirt,[[hem,19.02,12.71],[hem+1.93,19.21,12.95]],10,.58)
    if (worker) {
      for (const y of [114,121]) shape(0,0,0xffe786,[[y,20.21,12.74,-.76],[y+2,20.31,12.89,-.82]])
      for (const s of [-1,1]) shape(0,10*s,canvas,[[90,3.88,3.4,10],[104,3.29,3.34,10],[105,0,0,10]],6)
    } else if (kind===2) {
      shape(0,-14,canvas,[[81,4.46,3.89,-4],[83,6,6,-4],[96,6.66,6,-4],[97,0,0,-4]],8)
      shape(0,-12,canvas,[[94,1.8,2.3,-7.6],[127,1.8,2.37,-10.6],[145,1.87,2,-3.7]],6)
    } else if (kind===0) {
      shape(0,0,canvas,[[99,8,4,12],[103,13.56,6,12],[130,13.11,6.26,12],[135,4,1,12],[135,0,0,12]],9)
      shape(0,0,0x936443,[[103,9.26,2.1,17],[113,9.33,2.34,17],[114,0,0,17]],8)
      for (const s of [-1,1]) shape(0,12*s,canvas,[[107,2.22,2.1,-6],[130,1.81,2.23,-10.6],[143,2.19,6.2,-2]],7)
    } else {
      shape(0,0,0x374a67,[[121.5,18.43,12.39,-.61],[126,19,12.83,-1.06]],10)
      shape(0,0,0xad5937,[[127,19.06,12.9,-1.22],[128.7,19.33,12.97,-1.09]],10)
    }
  }
  for (const s of [-1,1]) {
    const ax = (w+.3)*s, lx = 9.1*s
    shape(s*2,ax,shirt,near ? [[117,6.09,6.29],[118,6.32,6.53],[130,6.61,7.71],[137,6.4,7.27],[141,4.79,5.33],[142,0,0]]
      : [[116,5.95,6.19],[139,6.8,7.11],[142,.02,.02]], near?8:4)
    shape(s*2,ax,skin,near ? [[72,.1,.1,-2],[74,2.42,3.89,-2],[81,3.46,4.29,-1],[85,2.88,3.01],
      [101,4.61,4.99],[109,4.31,4.61],[121,5.13,5.51]] : [[72,2.19,3.48],[98,4.04,4.25],[122,5.31,5.2]], near?7:4)
    if (near) {
      oval(s*2,ax-1.67*s,79,-3.49,1.71,3.43,1.57,skin,5)
      shape(s*2,ax,shorts?0x374a67:shirt,[[117,6.41,6.64],[119,6.61,6.81]],8,.79)
    }
    const cuff = shorts ? 51 : worker ? 13 : 9
    shape(s*3,lx,trousers,near ? [[cuff,shorts?7.75:5.55,shorts?7.81:6.12],
      [cuff+3,shorts?7.93:5.61,shorts?7.96:6.22],[shorts?61:33,7.4,7.15,.82],[shorts?67:50,7.12,7.37],
      [shorts?76:72,8.93,9.54],[82,9.33,10.06],[87,8.61,9.57],[91,4.42,5.26]] :
      [[cuff,shorts?7.73:5.49,shorts?7.73:6.04],[shorts?61:50,7.31,7.53],[86,9.7,10.35],[94,7.85,8.51]],near?8:5)
    if (shorts) shape(s*3,lx,skin,[[7,4.06,4.12],[29,6.31,6.59,.72],[54,5.65,6.11]],near?7:4)
    shape(s*4,lx,worker ? canvas : linen,[[.13,6.06,13.57,-5],[4.1,6.28,13.37,-5],[9.71,5.94,8.21,-1],[12,5.19,5.98]],near?8:4)
    if (near && shorts) shape(s*3,lx,linen,[[8,4.61,5.12],[16,5.31,5.89]],7)
    if (near) shape(s*4,lx,sole,[[0,.1,.1,-5],[0,6.37,13.77,-5],[2.41,6.49,13.8,-5]],8)
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new Float32BufferAttribute(paint,3))
  g.setAttribute('anatomy',new Float32BufferAttribute(channels,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const deform = `
attribute vec2 anatomy;
attribute vec3 stepState;
attribute vec3 tone;
attribute vec3 topColor;
attribute vec3 trouserColor;
mat2 roll(float a) {
  float s=sin(a), c=cos(a);
  return mat2(c,s,-s,c);
}
void pose(inout vec3 p, inout vec3 n) {
  float part = abs(anatomy.x), side=sign(anatomy.x);
  float pace = stepState.x, run=stepState.y;
  float swing = side*cos(pace), rise=max(0.,-side*sin(pace));
  float push = -0.025*cos(2.*pace) - .018 + run*(-.012*cos(2.*pace)-.04);
  if (part>2.5) {
    float angle=((.36+.34*run)*swing + rise*(.32+.33*run))*(1.-smoothstep(.76,.91,p.y));
    float flex=-(.06+(.59+.73*run)*rise);
    float knee = 1.-smoothstep(.437,.555,p.y);
    if (part>3.5) {
      p.yz=roll(-(angle+flex)*.84)*(p.yz-vec2(.09,0.))+vec2(.09,0.);
      n.yz=roll(-(angle+flex)*.84)*n.yz;
    }
    p.yz=roll(flex*knee)*(p.yz-vec2(.5,0.))+vec2(.5,0.);
    n.yz=roll(flex*knee)*n.yz;
    p.yz=roll(angle)*(p.yz-vec2(.915,0.))+vec2(.915,0.);
    n.yz=roll(angle)*n.yz;
    float heel=.915-.415*cos(angle)-.41*cos(angle+flex)-.09*cos(.16*(angle+flex));
    p.y+=(rise*(.121+run*.148)-heel-push)*(1.-smoothstep(.27,.91,position.y));
  } else {
    if (part>1.5) {
      float elbow=(.18+.96*run)*(1.-smoothstep(1.,1.16,p.y));
      float shoulder=-(.34+.43*run)*swing - .19*run;
      p.yz=roll(elbow)*(p.yz-vec2(1.09,0.))+vec2(1.09,0.);
      n.yz=roll(elbow)*n.yz;
      p.yz=roll(shoulder)*(p.yz-vec2(1.38,0.))+vec2(1.38,0.);
      n.yz=roll(shoulder)*n.yz;
      p.x+=side*(.054+.028*run)*(1.-smoothstep(.81,1.38,p.y));
    }
    float twist=part>.5 && part<1.5 ? stepState.z : cos(pace)*(.096+.06*run)*smoothstep(.92,1.27,p.y);
    p.xz=roll(twist)*p.xz; n.xz=roll(twist)*n.xz;
    float lean=-.034-.29*run;
    p.yz=roll(lean)*(p.yz-vec2(.915,0.))+vec2(.915,0.);
    n.yz=roll(lean)*n.yz;
  }
  p.y+=push;
}
`

export function walkerMaterial() {
  const m = new MeshLambertMaterial({vertexColors:true})
  m.onBeforeCompile = shader => {
    shader.vertexShader = deform+shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        vec3 body = position;
        pose(body, objectNormal);
        if (anatomy.y==1.) vColor.xyz*=tone;
        if (anatomy.y==2.) vColor.xyz*=topColor;
        if (anatomy.y==3.) vColor.xyz*=trouserColor;
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed=body;')
  }
  return m
}

export function walkers(kind: number, near: boolean, material: MeshLambertMaterial, capacity: number) {
  const geo = pedestrian(kind,near)
  const mesh = new InstancedMesh(geo,material,capacity)
  mesh.name='Moradores '+kind+(near ? ' • perto' : ' • longe')
  mesh.receiveShadow=true
  mesh.frustumCulled=false
  const matrix = new Matrix4()
  const attr = (name: string) => {
    const a = new InstancedBufferAttribute(new Float32Array(capacity*3),3)
    geo.setAttribute(name,a)
    return a
  }
  const state = attr('stepState'), skin = attr('tone'), shirt = attr('topColor'), pants = attr('trouserColor')
  mesh.count=0
  return {
    mesh,
    add(p: Person,time: number) {
      const i=mesh.count++
      matrix.makeRotationY(p.yaw).scale(p.size).setPosition(p.position)
      mesh.setMatrixAt(i,matrix)
      const a=faces[p.colors%faces.length], b=textiles[p.colors%textiles.length], c=cottons[(p.colors+kind)%cottons.length]
      skin.setXYZ(i,a.r,a.g,a.b)
      shirt.setXYZ(i,b.r,b.g,b.b)
      pants.setXYZ(i,c.r,c.g,c.b)
      state.setXYZ(i,p.phase,p.sprint,.21*Math.sin(time*.89+p.seed))
    },
    commit() {
      mesh.visible=mesh.count>0
      if (!mesh.visible) return
      mesh.instanceMatrix.needsUpdate=state.needsUpdate=skin.needsUpdate=shirt.needsUpdate=pants.needsUpdate=true
    },
  }
}
