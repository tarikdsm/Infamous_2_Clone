import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial,
} from 'three'
import type { Vector3 } from 'three'
import type { Quality } from '../contracts.ts'
import { vehicle, windshield } from './models.ts'
import { models, type Vehicle } from './drivers.ts'

const colors=[0xe7754c,0x73a5ad,0xcac4b5,0x194160,0x9e3336,0x52876d,0x495362,0xa4c2cb,0xe7dac4,0x416795].map(n=>new Color(n))
const taxi=new Color(0xfdb423), cargo=new Color(0xf4dfc2)
const names=['Compactos','Táxis','Entregas','Picapes']
const near:Record<Quality,number>={low:25,medium:34,high:43,ultra:52}
const far:Record<Quality,number>={low:73,medium:100,high:134,ultra:161}

function finish(lighting:{value:number}) {
  const m=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,metalness:.19,roughness:.43})
  m.onBeforeCompile=shader=>{
    shader.uniforms.lighting=lighting
    shader.vertexShader=`
      attribute vec4 feature;
      attribute vec3 enamel;
      attribute vec4 motion;
      uniform float lighting;
      varying vec3 lamps;
      mat2 spin(float a) {
        float s=sin(a),c=cos(a);
        return mat2(c,s,-s,c);
      }
    `+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 point=position;
        lamps=vColor.rgb*.024;
        if (feature.x==1.) {
          vColor.rgb*=enamel;
          lamps=enamel*.05;
        }
        if (feature.x==2.) {
          vColor.rgb=vec3(.95,.87,.65);
          lamps=vec3(1.,.911,.682)*(.12+lighting*3.1);
        }
        if (feature.x==3.) {
          vColor.rgb=vec3(.49,.018,.013);
          lamps=vec3(1.,.018,.009)*(.05+.49*lighting+1.82*motion.z);
        }
        if (feature.x==4.) {
          vColor.rgb=vec3(.87,.23,.024);
          if (position.x>0.) lamps=vec3(2.6,.86,.043)*motion.w;
        }
        if (feature.x==5.) {
          vColor.rgb=vec3(.034,.072,.097)+enamel*.41;
          lamps=.051*vColor.rgb;
        }
        if (abs(feature.w)>.5) {
          point-=feature.yzw;
          point.yz=spin(-motion.x)*point.yz;
          objectNormal.yz=spin(-motion.x)*objectNormal.yz;
          if (feature.w < 0.) {
            point.xz=spin(.314*motion.y)*point.xz;
            objectNormal.xz=spin(.314*motion.y)*objectNormal.xz;
          }
          point+=feature.yzw;
        }
      `)
      .replace('#include <begin_vertex>','vec3 transformed=point;')
    shader.fragmentShader='varying vec3 lamps;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lamps;')
  }
  return m
}

function batch(kind:number,close:boolean,capacity:number,material:MeshStandardMaterial) {
  const g=vehicle(kind,close)
  const mesh=new InstancedMesh(g,material,capacity)
  mesh.name=names[kind]+(close?' • perto':' • longe')
  mesh.frustumCulled=false
  mesh.castShadow=close
  mesh.receiveShadow=true
  const state=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const paint=new InstancedBufferAttribute(new Float32Array(capacity*3),3)
  g.setAttribute('motion',state)
  g.setAttribute('enamel',paint)
  mesh.count=0
  return {
    mesh,
    add(car:Vehicle,mx:Matrix4,time:number) {
      const i=mesh.count++
      mesh.setMatrixAt(i,mx)
      const c=kind===1 ? taxi : kind===2 && car.paint<7 ? cargo : colors[car.paint]
      paint.setXYZ(i,c.r,c.g,c.b)
      state.setXYZW(i,car.mileage/car.model.wheel,car.turn,+car.brakes,
        car.indicator && Math.sin(time*9.36)>.1 ? 1 : 0)
    },
    publish() {
      mesh.visible=mesh.count>0
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=state.needsUpdate=paint.needsUpdate=true
    },
  }
}

function pool(capacity:number,lighting:{value:number}) {
  // A single projected quad covers the soft contact shadow and the two lamp footprints.
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,uniforms:{lighting},
    vertexShader:`
      varying vec2 local;
      void main() {
        local=position.xz;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float lighting;
      varying vec2 local;
      void main() {
        float d=length(max(abs(local)-vec2(.74,.82),0.));
        float under=.81*(1.-smoothstep(.04,.57,d));
        float reach=-local.y-1.;
        float spread=abs(abs(local.x)-.72)-.18;
        float beam=(1.-smoothstep(0.,.46+.62*max(0.,reach),max(0.,spread)))*
          smoothstep(.0,.32,reach)*(1.-smoothstep(.13,2.68,reach))*lighting;
        float alpha=under+beam*.39;
        if (alpha<.004) discard;
        vec3 tint=mix(vec3(.008,.011,.022),vec3(1.,.81,.41),smoothstep(.07,.45,reach));
        gl_FragColor=vec4(tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([-3,0,-4,3,0,-4,3,0,1.6,-3,0,1.6],3))
  g.setIndex([0,3,2,0,2,1])
  const mesh=new InstancedMesh(g,mat,capacity)
  mesh.name='Reflexos no asfalto'
  return mesh
}

export function vehicleScene(cars:Vehicle[]) {
  const root=new Group()
  root.name='Trânsito'
  const illumination={value:0}
  const coat=finish(illumination)
  const body=Array.from({length:8},(_,i)=>batch(i%4,i<4,cars.filter(c=>c.kind===i%4).length,coat))
  const road=pool(cars.length,illumination)
  const glass=new InstancedMesh(new PlaneGeometry(),new MeshBasicMaterial({
    color:0x56849c,opacity:.285,transparent:true,side:DoubleSide,depthWrite:false,forceSinglePass:true,
  }),cars.length)
  glass.name='Para-brisas'
  glass.count=road.count=0
  glass.frustumCulled=road.frustumCulled=false
  const panes=models.map(m=>{
    const {low,high,z0,z1,width}=windshield(m)
    const dy=high-low,dz=z1-z0
    return new Matrix4().set(width+.117,0,0,0,0,dy,0,(high+low)*.5,0,dz,1,(z1+z0)*.5,0,0,0,1)
  })
  for (const b of body) root.add(b.mesh)
  root.add(road,glass)
  const matrix=new Matrix4(), local=new Matrix4()
  return {
    root,
    present(time:number,camera:Vector3,quality:Quality,storm:number,night:number) {
      const max=far[quality]**2,detail=near[quality]**2
      illumination.value=Math.min(1,.67*storm+night)
      for(let j=0;j<body.length;j++) body[j].mesh.count=0
      road.count=0
      glass.count=0
      for(let j=0;j<cars.length;j++){
        const car=cars[j]
        const x=car.x-camera.x,z=car.z-camera.z
        const dist=x*x+z*z+camera.y*camera.y
        if(dist>max) continue
        matrix.set(-car.dz,0,-car.dx,car.x,0,1,0,.022,car.dx,0,-car.dz,car.z,0,0,0,1)
        body[car.kind+(dist<detail?0:4)].add(car,matrix,time)
        if(dist<detail) glass.setMatrixAt(glass.count++,local.multiplyMatrices(matrix,panes[car.kind]))
        if(dist<108*108){
          const m=car.model
          local.makeScale(m.width*.5,1,m.length*.5)
          local.elements[13]=.038
          road.setMatrixAt(road.count++,local.premultiply(matrix))
        }
      }
      for(let j=0;j<body.length;j++) body[j].publish()
      road.visible=!!road.count
      glass.visible=!!glass.count
      road.instanceMatrix.needsUpdate=glass.instanceMatrix.needsUpdate=true
    },
    dispose(){
      for (const b of body) {
        b.mesh.geometry.dispose()
        b.mesh.dispose()
      }
      coat.dispose()
      for(const mesh of [road,glass]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
      root.clear()
    },
  }
}
