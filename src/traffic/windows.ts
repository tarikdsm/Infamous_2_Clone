import { DoubleSide, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, type Matrix4 } from 'three'
import { Shell } from './shapes.ts'
import { skyReflection, suspension, type Climate } from './finish.ts'
import { windshield } from './cabin.ts'
import { models } from './drivers.ts'

export function windows(capacity:number,weather:Climate) {
  // The two front side windows and windshield use one curved parametric mesh
  // for all four body types. Only the dimensions and suspension are instanced.
  const s=new Shell()
  s.surface(0,10,4,(i,j)=>[i/5-1,j/4,0])
  for(const a of [-1,1]) s.surface(0,4,3,(i,j)=>[i/4,j/3,a])
  const g=s.finish()
  const widths=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const lengths=new InstancedBufferAttribute(new Float32Array(capacity*3),3)
  const stance=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  g.setAttribute('widths',widths)
  g.setAttribute('lengths',lengths)
  g.setAttribute('stance',stance)
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,uniforms:{weather},
    vertexShader:suspension+`
      attribute vec4 widths;
      attribute vec3 lengths;
      varying vec3 world;
      varying vec3 orientation;
      varying vec2 coords;
      void main() {
        float u=position.x,v=position.y,a=position.z;
        float w=mix(widths.x,widths.y,v);
        float z=mix(lengths.x,lengths.y,v);
        float h=mix(widths.z,widths.w,v);
        vec3 p,n;
        if(a==0.) {
          float bow=.057*(u*u-1.);
          p=vec3(w*u,h,z+bow);
          n=vec3(.114*u/w,(lengths.y-lengths.x)/(widths.w-widths.z),-1.);
          coords=p.xy;
        } else {
          p=vec3(a*(w+.043*v*(1.-v)),h,mix(z,lengths.z,u));
          n=vec3(a,(widths.x-widths.y-.043*(1.-2.*v))/(widths.w-widths.z),.054*(u-.5));
          coords=p.zy;
        }
        world=(instanceMatrix*vec4(spring(p),1.)).xyz;
        orientation=mat3(instanceMatrix)*lean(n);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:skyReflection+`
      varying vec3 world;
      varying vec3 orientation;
      varying vec2 coords;
      void main() {
        vec3 eye=normalize(cameraPosition-world);
        vec3 n=normalize(orientation);
        vec3 r=reflect(-eye,n);
        float fresnel=pow(1.-abs(dot(n,eye)),2.);
        vec3 reflected=port(world,r);
        vec3 shade=mix(vec3(.025,.063,.092),vec3(.003,.016,.041),weather.y);
        float wet=weather.x*(1.-smoothstep(3.,12.,length(cameraPosition-world)));
        float droplet=0.;
        if(wet>.02) {
          vec2 uv=coords*68.;
          uv.x+=.17*sin(floor(uv.y)*34.);
          uv.y+=sin(floor(uv.x)*17.)+weather.z*.87;
          float mask=fract(sin(dot(floor(uv),vec2(17.4,61.8)))*3829.);
          vec2 d=(fract(uv)-.5)*vec2(1.,.71);
          droplet=wet*smoothstep(.71,.96,mask)*(1.-smoothstep(.055,.189,length(d)));
        }
        gl_FragColor=vec4(shade+reflected*(.42+.33*fresnel)+droplet*.48,.24+.52*fresnel+.122*wet+.18*droplet);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh=new InstancedMesh(g,mat,capacity)
  mesh.name='Vidros dianteiros'
  mesh.frustumCulled=false
  const panes=models.map(windshield)
  return {
    mesh,
    add(kind:number,matrix:Matrix4,heave:number,roll:number,pitch:number) {
      const i=mesh.count++,p=panes[kind]
      widths.setXYZW(i,p.bottom,p.top,p.low,p.high)
      lengths.setXYZ(i,p.z0,p.z1,p.pillar)
      stance.setXYZW(i,heave,roll,pitch,0)
      mesh.setMatrixAt(i,matrix)
    },
    publish(){
      mesh.visible=!!mesh.count
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=widths.needsUpdate=lengths.needsUpdate=stance.needsUpdate=true
    },
  }
}
