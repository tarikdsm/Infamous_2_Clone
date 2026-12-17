import {
  BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedMesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor,
} from 'three'
import type { Quality } from '../contracts.ts'
import type { Climate } from './finish.ts'

const layers:Record<Quality,number>={low:0,medium:4,high:8,ultra:12}

const vertexShader=`
  uniform vec3 weather;
  varying vec2 local;
  varying vec4 shape;
  attribute vec4 footprint;
  void main(){
    // Layer zero is the existing projected shadow and light pool.
    if(position.y==0.) {
      local=position.xz;
      shape=vec4(footprint.xy,weather.x,0.);
      gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      return;
    }
    float speed=footprint.z;
    if(speed<=0.) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }

    // Each corner stores its wheel (sign), quad UV (magnitude) and layer.
    // A few soft, short-lived clouds carry finer, brighter individual beads.
    local=abs(position.xz)-2.;
    vec2 wheel=sign(position.xz);
    float layer=position.y;
    float bead=step(4.5,layer);
    float rear=step(0.,wheel.y);
    float phase=footprint.w+dot(wheel,vec2(.123,.217));
    float seed=fract(phase+layer*.618034);
    float scatter=fract(19.31*seed);
    // Stratify the ages so the plume stays attached to the contact patch.
    float age=fract(phase+layer*mix(.25,.125,bead)+weather.z*(2.63+.4*fract(phase*13.)));

    vec3 side=normalize(instanceMatrix[0].xyz)*wheel.x;
    vec3 back=normalize(instanceMatrix[2].xyz);
    vec3 o=(instanceMatrix*vec4(wheel.x,0.,wheel.y*footprint.x,1.)).xyz;
    vec3 eye=cameraPosition-o;
    float d=length(eye);
    float size=(.55+.45*speed)*(.73+.27*rear);
    float spread=(.12+.22*scatter)*size;
    float run=(.68+.91*rear)*(.84+.32*seed)*size;
    float height=(.054+.089*scatter+.069*bead)*size;
    vec3 p=o+side*(-.081+spread*age)+back*(.084+run*age);
    p.y+=height*4.*age*(1.-age);
    vec3 tangent=side*spread+back*run;
    tangent.y=4.*height*(1.-2.*age);

    // Orient the billboards on the projected ballistic tangent. Depth test
    // hides front spray behind the tyres and bodywork from a trailing eye.
    vec3 view=mat3(viewMatrix)*(p-cameraPosition);
    vec3 ray=mat3(viewMatrix)*tangent;
    vec2 axis=view.xy*ray.z-ray.xy*view.z;
    axis*=inversesqrt(max(dot(axis,axis),.00001));
    vec2 radius=mix(vec2(.257+.271*age,.051+.114*age),
      vec2(.008+.007*seed,.0008+.0011*seed+.00037*d),bead)*size;
    view.xy+=mat2(axis,vec2(-axis.y,axis.x))*(radius*local);
    gl_Position=projectionMatrix*vec4(view,1.);

    float life=smoothstep(0.,.091,age)*(1.-smoothstep(.27,1.,age));
    float fade=(1.-smoothstep(10.,27.,d))*smoothstep(.21,1.1,d);
    float wet=smoothstep(.13,.73,weather.x);
    float opacity=life*fade*wet*speed*mix(.092,.29,bead);
    shape=vec4(opacity,rear*footprint.y,seed,1.+bead);
  }
`

const fragmentShader=`
  uniform float lighting;
  varying vec2 local;
  varying vec4 shape;

  vec4 spray(){
    float envelope=1.-smoothstep(.04,1.,dot(local,local));
    float bead=shape.w-1.;
    vec2 grid=local*vec2(39.,41.);
    vec2 cell=floor(grid);
    vec3 p=fract(vec3(cell.xyx)*vec3(.113,.197,.092)+shape.z);
    p+=dot(p,p.yzx+19.19);
    float grain=fract((p.x+p.z)*p.y);
    vec2 center=.14+.72*fract(p.xy+p.zz);
    vec2 q=(fract(grid)-center)*vec2(.89,1.17);
    float fleck=(1.-smoothstep(.012,.064,dot(q,q)))*smoothstep(.18,.98,grain);
    float opacity=shape.x*envelope*mix(.81+fleck*2.9,1.,bead);
    vec3 mist=mix(vec3(.38,.57,.68),vec3(.87,1.05,1.24),bead);
    mist=mix(mist,vec3(1.,.19,.11),.28*shape.y);
    return vec4(mist,opacity);
  }

  vec4 asphalt(){
    float d=length(max(abs(local)-vec2(.74,.78),0.));
    float wheel=length((abs(local)-vec2(.935,shape.x))*vec2(1.,1.86));
    float under=.67*(1.-smoothstep(.03,.57,d))+.22*(1.-smoothstep(.03,.29,d));
    under=max(under,.94*(1.-smoothstep(.05,.35,wheel)));
    float reach=-local.y-1.;
    float x=max(0.,reach);
    vec2 offset=local.x+vec2(-.72,.72);
    vec2 radial=offset/(.67+.56*x);
    vec2 cone=exp2(-2.44*radial*radial);
    float falloff=1./(1.+.36*x+.37*x*x);
    vec2 focus=offset/(.38+.16*x);
    vec2 core=exp2(-1.83*focus*focus);
    float beam=(.71*(cone.x+cone.y)+.64*(core.x+core.y))*falloff*smoothstep(.04,.46,x)*
      (1.-smoothstep(1.74,2.84,x))*lighting;
    float rear=local.y-.96;
    float tail=(1.-smoothstep(.0,.45,abs(abs(local.x)-.76)))*smoothstep(0.,.16,rear)*
      (1.-smoothstep(.12,.84,rear))*((.16+.4*lighting)*shape.y+.28*lighting);
    float alpha=under+beam*(.298+.086*shape.z)+tail*.49;
    if (alpha<.004) discard;
    vec3 tint=mix(vec3(.002,.004,.008),vec3(1.,.924,.734),smoothstep(.08,.42,reach));
    tint=mix(tint,vec3(1.,.027,.014),smoothstep(.05,.38,rear)*(.22+.78*lighting));
    return vec4(tint,alpha);
  }

  void main(){
    if(shape.w>0.)gl_FragColor=spray();
    else gl_FragColor=asphalt();
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function pool(capacity:number,lighting:{value:number},weather:Climate) {
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    uniforms:{lighting,weather},vertexShader,fragmentShader,
    // Preserve the HDR target's wet-pavement mask, as with rain impacts.
    blending:CustomBlending,blendSrc:SrcAlphaFactor,blendDst:OneMinusSrcAlphaFactor,
    blendSrcAlpha:ZeroFactor,blendDstAlpha:OneFactor,
  })
  const g=new BufferGeometry()
  const points=[-3,0,-4,3,0,-4,3,0,2,-3,0,2]
  const faces=[0,3,2,0,2,1]
  for(let i=1;i<=layers.ultra;i++)for(const side of [-1,1])for(const end of [-1,1]) {
    const j=points.length/3
    points.push(side,i,end,3*side,i,end,3*side,i,3*end,side,i,3*end)
    faces.push(j,j+1,j+2,j+2,j+3,j)
  }
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  const footprint=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  g.setAttribute('footprint',footprint)
  g.setIndex(faces)
  const mesh=new InstancedMesh(g,mat,capacity)
  mesh.name='Reflexos no asfalto'
  return {
    mesh,footprint,
    publish(quality:Quality,wet:boolean) {
      // Same draw as the shadow. Submit only its two triangles in dry weather.
      g.setDrawRange(0,6+(wet?24*layers[quality]:0))
      mesh.visible=!!mesh.count
      mesh.instanceMatrix.needsUpdate=footprint.needsUpdate=true
    },
  }
}
