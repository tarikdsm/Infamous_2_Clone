import {
  BackSide, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, RGBADepthPacking,
} from 'three'
import { figure } from './figure.ts'
import { distant } from './distant.ts'
import { hipHeight, leg, pose } from './gait.ts'
import type { Person } from './walks.ts'

const colors = (list:number[])=>list.map(c=>new Color(c))
const faces=colors([0x7f4932,0x9d593d,0xd28b61,0xecad82,0x60372d,0xb7744e])
const textiles=colors([0x207577,0xeab75b,0xd95136,0xc4d8bf,0x77b1ca,0x696985,0x974d70,0xf4e8d1])
const cottons=colors([0x39445d,0x594941,0xb5a485,0x283445,0x25737a])

const vary=`
  varying vec4 pigment;
  varying vec2 panels;
`

export function walkerMaterial(near:boolean) {
  const m=near ? new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.76}) :
    new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  m.shadowSide=BackSide
  m.onBeforeCompile=shader=>{
    shader.vertexShader=pose+vary+`
      attribute vec3 tone;
      attribute vec3 topColor;
      attribute vec3 trouserColor;
    `+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 body=position;
        pose(body,objectNormal);
        float dye=anatomy.y;
        pigment=vec4(position,dye);
        panels=anatomy.xz;
        if(dye==1.) vColor.rgb*=tone;
        if(dye==2.) vColor.rgb*=topColor;
        if(dye==3.) vColor.rgb*=trouserColor;
        if(dye==4.) vColor.rgb*=vec3(.009,.006,.009)+vec3(.083,.038,.019)*tone.r;
        if(dye==5.) vColor.rgb*=tone*vec3(.76,.38,.46)+vec3(.038,.008,.012);
        if(dye==7.) vColor.rgb*=mix(vec3(.096,.041,.026),vec3(.237,.117,.058),tone.r);
      `)
      .replace('#include <begin_vertex>','vec3 transformed=body;')
    if(!near) {
      shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(abs(panels.x-1.)<.1 && abs(pigment.w-1.)<.1 && pigment.z<-.048) {
          vec2 q=vec2(abs(pigment.x)-.035,pigment.y-1.605);
          float eyes=1.-smoothstep(.008,.018,length(q*vec2(.88,1.45)));
          float lips=1.-smoothstep(.007,.019,length(vec2(pigment.x*.69,pigment.y-1.548)));
          diffuseColor.rgb*=1.-eyes*.72-lips*.39;
        }
      `)
      return
    }
    // Interpolation can nudge a constant material tag by an ulp. Use a
    // tolerance in the fragment stage to keep shade and fibre masks stable.
    shader.fragmentShader=vary+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=pigment.xyz;
        float dye=pigment.w;
        bool iris=abs(dye-6.)<.1;
        bool skin=abs(dye-1.)<.1;
        bool cloth=abs(panels.y-6.)<.1;
        if(iris) {
          vec2 q=vec2(abs(p.x)-.0354,p.y-1.6046);
          float r=length(q);
          vec3 sclera=vec3(.558,.484,.391);
          vec3 brown=mix(vec3(.012,.008,.009),vec3(.117,.048,.014),smoothstep(.002,.0047,r));
          brown*=1.-.77*smoothstep(.005,.0066,r);
          diffuseColor.rgb=mix(brown,sclera,smoothstep(.0061,.0068,r));
          diffuseColor.rgb*=1.-.64*smoothstep(.0005,.0056,q.y);
          diffuseColor.rgb+=vec3(.63,.86,1.)*(1.-smoothstep(.00055,.00167,length(q-vec2(.0022*sign(p.x),.00152))));
        } else if(skin && abs(panels.x-1.)<.1) {
          float cheek=length(vec2(abs(p.x)-.05,p.y-1.571));
          diffuseColor.rgb*=mix(vec3(1.08,.845,.817),vec3(1.),smoothstep(0.,.034,cheek));
          diffuseColor.rgb*=mix(.55,1.,smoothstep(1.492,1.537,p.y));
        } else if(abs(dye-4.)<.1 && abs(panels.y-5.)<.1) {
          float locks=atan(p.x,p.z)*73.+p.y*66.;
          diffuseColor.rgb*=1.+(.15*sin(locks)+.19*cos(locks*.53))*(1.-smoothstep(2.,5.4,length(vViewPosition)));
        } else if(cloth) {
          vec2 uv=vec2(p.x+p.z*.74,p.y);
          float fade=1.-smoothstep(3.,6.5,length(vViewPosition));
          float yarn=sin((uv.x+uv.y)*1249.)*sin((uv.x-uv.y)*1003.);
          float fold=sin(p.y*65.+p.x*23.+p.z*17.)*.042+sin(p.y*113.-p.x*24.)*.019;
          diffuseColor.rgb*=1.+fade*(yarn*.076+fold*1.32);
        }
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(iris) roughnessFactor=.38;
        if(skin) roughnessFactor=.632;
        if(abs(dye-4.)<.1) roughnessFactor=.564;
        if(cloth) roughnessFactor=.881;
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*(iris ? .169 : skin ? .128 : .046);
      `)
  }
  return m
}

export function walkerDepth() {
  // Match walkerMaterial.shadowSide before the first PCF shadow pass.
  const m=new MeshDepthMaterial({depthPacking:RGBADepthPacking,side:BackSide})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=pose+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 unused=normal;
      vec3 transformed=position;
      pose(transformed,unused);
    `)
  }
  return m
}

export function walkers(kind:number,near:boolean,material:ReturnType<typeof walkerMaterial>,capacity:number) {
  const geo=near ? figure(kind) : distant(kind)
  const mesh=new InstancedMesh(geo,material,capacity)
  mesh.name='Moradores '+kind+(near ? ' • perto' : ' • longe')
  mesh.castShadow=near
  mesh.receiveShadow=true
  mesh.frustumCulled=false
  const matrix=new Matrix4()
  const attr=(name:string,n=3)=>{
    const a=new InstancedBufferAttribute(new Float32Array(capacity*n),n)
    geo.setAttribute(name,a)
    return a
  }
  const state=attr('stepState',4),behavior=attr('behavior',4)
  const left=attr('leftLeg',4),right=attr('rightLeg',4)
  const skin=attr('tone'),shirt=attr('topColor'),pants=attr('trouserColor')
  const contacts=new Float32Array(4)
  mesh.count=0
  return {
    mesh,contacts,
    add(p:Person,time:number) {
      const i=mesh.count++
      matrix.makeRotationY(p.yaw).scale(p.size).setPosition(p.position)
      mesh.setMatrixAt(i,matrix)
      const a=faces[p.colors%faces.length],b=textiles[p.colors%textiles.length],c=cottons[(p.colors+kind)%cottons.length]
      skin.setXYZ(i,a.r,a.g,a.b)
      shirt.setXYZ(i,b.r,b.g,b.b)
      pants.setXYZ(i,c.r,c.g,c.b)
      const hip=hipHeight(p)
      contacts[0]=leg(p,hip,-1,left.array as Float32Array,i*4,contacts)
      contacts[1]=leg(p,hip,1,right.array as Float32Array,i*4,contacts)
      const turn=Math.sin(time*.99+p.seed)
      const glance=.055*turn+.244*turn**5+.028*Math.cos(p.phase)
      const cycle=(time+p.seed)%(2.85+.193*p.seed)
      const blink=near ? Math.max(0,1-Math.abs(cycle-.084)/.081) : 0
      const mood=.54+.33*Math.sin(time*.74+p.seed)-1.31*p.sprint
      const tilt=.038*Math.sin(time*.89+p.seed)+.014*Math.sin(2*p.phase)
      state.setXYZW(i,p.phase,p.sprint*p.effort,glance,hip-.915)
      behavior.setXYZW(i,blink,mood,tilt,p.effort)
    },
    commit() {
      mesh.visible=mesh.count>0
      if(!mesh.visible) return
      mesh.instanceMatrix.needsUpdate=state.needsUpdate=skin.needsUpdate=shirt.needsUpdate=pants.needsUpdate=true
      behavior.needsUpdate=left.needsUpdate=right.needsUpdate=true
    },
  }
}
