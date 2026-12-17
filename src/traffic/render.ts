import {
  Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3,
} from 'three'
import { districtLight } from './light.ts'
import { livery, registration, type Livery } from './livery.ts'
import { pool } from './road.ts'
import { roofHeight } from './roof.ts'
import { Suspension } from './suspension.ts'
import { depth, finish } from './finish.ts'
import { windows } from './windows.ts'
import type { CityLayout, Quality } from '../contracts.ts'
import { vehicle } from './models.ts'
import { models } from './catalog.ts'
import type { Vehicle } from './drivers.ts'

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
  const scheme=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const stance=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  g.setAttribute('edition',scheme)
  g.setAttribute('motion',state)
  g.setAttribute('enamel',paint)
  g.setAttribute('stance',stance)
  mesh.count=0
  return {
    mesh,
    add(car:Vehicle,mx:Matrix4,time:number,turn:number,heave:number,roll:number,pitch:number,style:Livery) {
      const i=mesh.count++
      mesh.setMatrixAt(i,mx)
      const {base:c,trim,serial,variant}=style
      paint.setXYZW(i,c.r,c.g,c.b,serial)
      scheme.setXYZW(i,trim.r,trim.g,trim.b,variant)
      stance.setXYZW(i,heave,roll,pitch,kind)
      state.setXYZW(i,(car.mileage/car.model.wheel)%(2*Math.PI),turn,+car.brakes,
        car.indicator && Math.sin(time*9.36+style.phase)>.1 ? 1 : 0)
      return style.phase
    },
    publish() {
      mesh.visible=mesh.count>0
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=state.needsUpdate=paint.needsUpdate=stance.needsUpdate=scheme.needsUpdate=true
    },
  }
}

export function vehicleScene(cars:Vehicle[],suspension=new Suspension(cars),city?:CityLayout) {
  const root=new Group()
  root.name='Trânsito'
  const illumination={value:0}
  const weather={value:new Vector3()}
  const district={map:{value:city?districtLight(city):null},strength:{value:0}}
  const coat=finish(illumination,weather,district)
  const shadow=depth(weather)
  const capacity=models.map((_,kind)=>cars.filter(c=>c.kind===kind).length)
  const body=Array.from({length:12},(_,i)=>batch(i%4,Math.floor(i/4),capacity[i%4],coat))
  const roofs=models.map((m,i)=>roofHeight(body[i].mesh.geometry,m))
  const styles=cars.map((c,j)=>livery(c.kind,c.paint,registration(j)))
  const levels=new Uint8Array(cars.length).fill(3)
  const pavement=pool(cars.length,illumination,weather)
  const {mesh:road,footprint}=pavement
  const pane=windows(cars.length,weather,district)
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
    rideFloor:(x:number,z:number)=>suspension.floor(roofs,x,z),
    present(time:number,camera:Vector3,quality:Quality,storm:number,night:number,fraction=1,reduced=false) {
      suspension.begin(fraction)
      const wet=storm>.13 && !reduced && quality!=='low'
      let spraying=false
      const max=far[quality]**2
      const detail=close[quality]**2,detailOut=(close[quality]+2.4)**2
      const mid=street[quality]**2,midOut=(street[quality]+4.1)**2
      district.strength.value=city && !reduced && (quality==='ultra'||quality==='high') ? 1 : 0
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
        const pose=suspension.sample(j,car,heave,roll,pitch)
        const phase=body[car.kind+lod*4].add(car,matrix,time,turn,pose.x,pose.y,pose.z,styles[j])
        if(near) pane.add(car.kind,matrix,pose.x,pose.y,pose.z,phase)
        if(dist<108*108){
          const m=car.model
          local.makeScale(m.width*.5,1,m.length*.5)
          local.elements[13]=.038
          const speed=wet&&dist<29**2 ? Math.min(1,Math.max(0,(car.speed-1.25)*.17)) : 0
          if(speed>0)spraying=true
          footprint.setXYZW(road.count,2*m.axle/m.length,+car.brakes,speed,j*.739113)
          road.setMatrixAt(road.count++,local.premultiply(matrix))
        }
      }
      for(let j=0;j<body.length;j++) body[j].publish()
      pavement.publish(quality,spraying)
      pane.publish(reduced)
    },
    dispose(){
      for (const b of body) {
        b.mesh.geometry.dispose()
        b.mesh.dispose()
      }
      district.map.value?.dispose()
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
