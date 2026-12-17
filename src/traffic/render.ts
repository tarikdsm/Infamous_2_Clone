import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedMesh, Matrix4, MeshStandardMaterial, ShaderMaterial, Vector3,
} from 'three'
import { depth, finish } from './finish.ts'
import { windows } from './windows.ts'
import type { Quality } from '../contracts.ts'
import { vehicle } from './models.ts'
import { models, type Vehicle } from './drivers.ts'

const colors=[0xe7754c,0x73a5ad,0xcac4b5,0x194160,0x9e3336,0x52876d,0x495362,0xa4c2cb,0xe7dac4,0x416795].map(n=>new Color(n))
const taxi=new Color(0xfdb423), cargo=new Color(0xf4dfc2)
const names=['Compactos','Táxis','Entregas','Picapes']
const close:Record<Quality,number>={low:9,medium:13,high:17,ultra:20}
const street:Record<Quality,number>={low:25,medium:34,high:43,ultra:52}
const far:Record<Quality,number>={low:73,medium:100,high:134,ultra:161}

// Filter road curvature over the wheelbase with one sample of look-ahead.
function steering(car:Vehicle) {
  const {turn,length}=car.track,n=turn.length
  const d=car.d*n/length,i=Math.floor(d),u=d-i
  let bend=0
  for(let j=-3;j<=5;j++){
    const k=(i+n+j)%n
    bend+=(turn[k]*(1-u)+turn[(k+1)%n]*u)*(5-Math.abs(j-1))
  }
  return bend/25
}

function batch(kind:number,lod:number,capacity:number,material:MeshStandardMaterial) {
  const g=vehicle(kind,lod===1?'street':lod===0)
  const mesh=new InstancedMesh(g,material,capacity)
  mesh.name=names[kind]+[' • perto',' • rua',' • longe'][lod]
  mesh.frustumCulled=false
  mesh.castShadow=lod!==2
  mesh.receiveShadow=true
  const state=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const paint=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const stance=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  g.setAttribute('motion',state)
  g.setAttribute('enamel',paint)
  g.setAttribute('stance',stance)
  mesh.count=0
  return {
    mesh,
    add(car:Vehicle,mx:Matrix4,time:number,turn:number,heave:number,roll:number,pitch:number,serial:number) {
      const i=mesh.count++
      mesh.setMatrixAt(i,mx)
      const c=kind===1 ? taxi : kind===2 && car.paint<7 ? cargo : colors[car.paint]
      paint.setXYZW(i,c.r,c.g,c.b,serial)
      stance.setXYZW(i,heave,roll,pitch,kind)
      state.setXYZW(i,(car.mileage/car.model.wheel)%(2*Math.PI),turn,+car.brakes,
        car.indicator && Math.sin(time*9.36)>.1 ? 1 : 0)
      return c.b*4
    },
    publish() {
      mesh.visible=mesh.count>0
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=state.needsUpdate=paint.needsUpdate=stance.needsUpdate=true
    },
  }
}

function pool(capacity:number,lighting:{value:number}) {
  // A single projected quad covers the soft contact shadow and the two lamp footprints.
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,uniforms:{lighting},
    vertexShader:`
      varying vec2 local;
      varying vec3 shape;
      attribute vec3 footprint;
      void main() {
        local=position.xz;
        shape=footprint;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float lighting;
      varying vec2 local;
      varying vec3 shape;
      void main() {
        float d=length(max(abs(local)-vec2(.74,.78),0.));
        float wheel=length((abs(local)-vec2(.935,shape.x))*vec2(1.,1.86));
        float under=.67*(1.-smoothstep(.03,.57,d))+.22*(1.-smoothstep(.03,.29,d));
        under=max(under,.94*(1.-smoothstep(.05,.35,wheel)));
        float reach=-local.y-1.;
        float spread=abs(abs(local.x)-.675-.097*reach);
        float cone=1.-smoothstep(.012,.61+.44*max(0.,reach),spread);
        float beam=cone*smoothstep(.0,.46,reach)*(1.-smoothstep(.28,2.71,reach))*lighting;
        float rear=local.y-.96;
        float tail=(1.-smoothstep(.0,.45,abs(abs(local.x)-.76)))*smoothstep(0.,.16,rear)*
          (1.-smoothstep(.12,.84,rear))*((.16+.4*lighting)*shape.y+.28*lighting);
        float alpha=under+beam*(.28+.078*shape.z)+tail*.49;
        if (alpha<.004) discard;
        vec3 tint=mix(vec3(.002,.004,.008),vec3(1.,.874,.567),smoothstep(.08,.42,reach));
        tint=mix(tint,vec3(1.,.027,.014),smoothstep(.05,.38,rear)*(.22+.78*lighting));
        gl_FragColor=vec4(tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([-3,0,-4,3,0,-4,3,0,2,-3,0,2],3))
  const footprint=new InstancedBufferAttribute(new Float32Array(capacity*3),3)
  g.setAttribute('footprint',footprint)
  g.setIndex([0,3,2,0,2,1])
  const mesh=new InstancedMesh(g,mat,capacity)
  mesh.name='Reflexos no asfalto'
  return {mesh,footprint}
}

export function vehicleScene(cars:Vehicle[]) {
  const root=new Group()
  root.name='Trânsito'
  const illumination={value:0}
  const weather={value:new Vector3()}
  const coat=finish(illumination,weather)
  const shadow=depth(weather)
  const capacity=models.map((_,kind)=>cars.filter(c=>c.kind===kind).length)
  const body=Array.from({length:12},(_,i)=>batch(i%4,Math.floor(i/4),capacity[i%4],coat))
  const levels=new Uint8Array(cars.length).fill(3)
  const {mesh:road,footprint}=pool(cars.length,illumination)
  const pane=windows(cars.length,weather)
  const glass=pane.mesh
  glass.count=road.count=0
  road.frustumCulled=false
  const compression=new Float32Array(cars.length)
  let lastTime=0
  for (const b of body) {
    if(b.mesh.castShadow) b.mesh.customDepthMaterial=shadow
    root.add(b.mesh)
  }
  root.add(road,glass)
  const matrix=new Matrix4(), local=new Matrix4()
  return {
    root,
    present(time:number,camera:Vector3,quality:Quality,storm:number,night:number) {
      const max=far[quality]**2
      const detail=close[quality]**2,detailOut=(close[quality]+2.4)**2
      const mid=street[quality]**2,midOut=(street[quality]+4.1)**2
      illumination.value=Math.min(1,.67*storm+night)
      weather.value.set(storm,night,time)
      const response=1-Math.exp(-10*Math.min(.1,Math.max(0,time-lastTime)))
      lastTime=time
      for(let j=0;j<body.length;j++) body[j].mesh.count=0
      road.count=0
      glass.count=0
      for(let j=0;j<cars.length;j++){
        const car=cars[j]
        const x=car.x-camera.x,z=car.z-camera.z
        const dist=x*x+z*z+camera.y*camera.y
        if(dist>max) {
          levels[j]=3
          continue
        }
        matrix.set(-car.dz,0,-car.dx,car.x,0,1,0,.022,car.dx,0,-car.dz,car.z,0,0,0,1)
        // Switch back at a slightly greater distance, so that a stopped
        // vehicle on the boundary never flickers as the camera breathes.
        const prev=levels[j]
        const lod=dist<(prev===0?detailOut:detail)?0:dist<(prev<2?midOut:mid)?1:2
        levels[j]=lod
        const near=lod!==2
        const turn=near ? steering(car) : car.turn
        const moving=near ? Math.min(1,car.speed*.25) : 0
        const heave=moving*(.0046*Math.sin(car.mileage*1.56)+.0024*Math.sin(car.mileage*3.19))
        const roll=turn*moving*moving*.023
        const load=car.brakes ? .014*moving : 0
        const pitch=compression[j]+(load-compression[j])*response
        compression[j]=pitch
        const phase=body[car.kind+lod*4].add(car,matrix,time,turn,heave,roll,pitch,1000+(j*137+617)%9000)
        if(near) pane.add(car.kind,matrix,heave,roll,pitch,phase)
        if(dist<108*108){
          const m=car.model
          local.makeScale(m.width*.5,1,m.length*.5)
          local.elements[13]=.038
          footprint.setXYZ(road.count,2*m.axle/m.length,+car.brakes,storm)
          road.setMatrixAt(road.count++,local.premultiply(matrix))
        }
      }
      for(let j=0;j<body.length;j++) body[j].publish()
      road.visible=!!road.count
      pane.publish()
      road.instanceMatrix.needsUpdate=footprint.needsUpdate=true
    },
    dispose(){
      for (const b of body) {
        b.mesh.geometry.dispose()
        b.mesh.dispose()
      }
      coat.dispose()
      shadow.dispose()
      for(const mesh of [road,glass]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
      root.clear()
    },
  }
}
