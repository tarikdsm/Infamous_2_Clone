import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Vector3, type BufferGeometry, type InstancedMesh } from 'three'
import { createCityLayout } from '../src/city/layout.ts'
import { CollisionWorld } from '../src/motion/collision.ts'
import { fleet, models } from '../src/traffic/drivers.ts'
import { vehicle } from '../src/traffic/models.ts'
import { profiles } from '../src/traffic/profile.ts'
import { vehicleScene } from '../src/traffic/render.ts'
import { roofHeight } from '../src/traffic/roof.ts'
import { panes } from '../src/traffic/windows.ts'
import { plate } from '../src/traffic/shapes.ts'

test('the curved window patches meet at every corner and face outwards',()=>{
  for(const profile of profiles) {
    const g=panes(profile), panel=g.getAttribute('panel')
    const normal=g.getAttribute('normal')
    assert.equal(g.index!.count/3,1088)
    for(let i=0;i<normal.count;i++) {
      const unit=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))
      assert.ok(Math.abs(unit-1)<1e-5)
      const face=panel.getZ(i)
      const outward=[-normal.getZ(i),normal.getZ(i),-normal.getX(i),normal.getX(i)][face]
      assert.ok(outward>.29)
    }
    for(const a of [-1,1])for(const end of [-1,1])for(let v=0;v<=8;v++){
      assert.deepEqual(profile.screen(end,a,v/8),profile.sideGlass(a,end<0?0:1,v/8))
    }
    // Tumblehome and windscreen bow distinguish the new cabin profiles.
    const base=profile.sideGlass(1,.5,0),top=profile.sideGlass(1,.5,1)
    assert.ok(base[0]-top[0]>.041)
    assert.ok(profile.screen(-1,0,.5)[2]+.061<profile.screen(-1,1,.5)[2])
    g.dispose()
  }
})

function maxHeight(g:BufferGeometry,x:number,z:number) {
  const indices=g.index!.array,p=g.getAttribute('position').array
  let top=-Infinity
  for(let j=0;j<indices.length;j+=3) {
    const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
    const bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2]
    const d=bx*cz-cx*bz
    if(Math.abs(d)<1e-10)continue
    const u=((x-p[a])*cz-(z-p[a+2])*cx)/d
    const v=((z-p[a+2])*bx-(x-p[a])*bz)/d
    if(u< -1e-6 || v< -1e-6 || u+v>1.000001)continue
    top=Math.max(top,p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]))
  }
  // Every rendered car is placed 22 mm over the asphalt.
  return top+.022
}

test('roof contact tables follow the near polygons, including pressed ribs and pickup rails',()=>{
  for(const [i,m] of models.entries()){
    const g=vehicle(i,true),height=roofHeight(g,m)
    const half=-(m.cabinFront+m.cabinRear)*.5
    for(const side of [-1,1])for(const x of [0,.099,.153,.2955,.389,.4925,.534]){
      for(const z of [half,half-.11,half+.124]){
        const visible=maxHeight(g,x*side,z)
        if(visible>m.roof+.078)continue
        const error=Math.abs(height(x*side,z)+m.roof-visible)
        assert.ok(error<.005,'roof '+i+' at '+[side*x,z]+' misses by '+error)
      }
    }
    if(i===3) {
      // The load rail sits several centimetres above the painted panel.
      const x=profiles[i].roof(.844,.5)[0]
      assert.ok(height(x,half)>.041)
      assert.ok(Math.abs(height(x,half)+m.roof-maxHeight(g,x,half))<.004)
    }
    g.dispose()
  }
})

test('wheel hubs, stationary calipers, registration and roof support keep physical dimensions',()=>{
  for(const [i,model] of models.entries()) {
    const g=vehicle(i,true),feature=g.getAttribute('feature')
    const wheels=new Set<string>(),brakes=new Set<string>(),plates=new Set<number>()
    for(let j=0;j<feature.count;j++){
      const id=feature.getX(j),joint=Math.floor(id/16)
      const pivot=[feature.getY(j),feature.getZ(j),feature.getW(j)].join('/')
      if(joint===1)wheels.add(pivot)
      if(joint===5)brakes.add(pivot)
      if(id===plate)plates.add(feature.getW(j))
    }
    assert.deepEqual(plates,new Set([-1,1]))
    assert.equal(wheels.size,4)
    assert.deepEqual(brakes,wheels)
    const z=-(model.cabinFront+model.cabinRear)/2
    const roof=Math.abs(maxHeight(g,0,z)-model.roof)
    assert.ok(roof<.042,'roof '+i+' error '+roof)
    if(i===1)assert.ok(Math.abs(maxHeight(g,0,-.24)-model.roof-.186)<.006)
    if(i===3)for(const x of [-.39,0,.39])assert.ok(Math.abs(maxHeight(g,x,1.02)-model.bonnet-.381)<.028)
    g.dispose()
  }
})

test('all three detail bands avoid collapsed triangles, including the arch and mirror returns',()=>{
  for(let kind=0;kind<models.length;kind++)for(const lod of [false,'street',true] as const) {
    const g=vehicle(kind,lod),indices=g.index!.array,p=g.getAttribute('position').array
    let minimum=Infinity
    for(let j=0;j<indices.length;j+=3) {
      const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
      const bx=p[b]-p[a],by=p[b+1]-p[a+1],bz=p[b+2]-p[a+2]
      const cx=p[c]-p[a],cy=p[c+1]-p[a+1],cz=p[c+2]-p[a+2]
      const area=Math.hypot(by*cz-bz*cy,bz*cx-bx*cz,bx*cy-by*cx)
      minimum=Math.min(area,minimum)
    }
    assert.ok(minimum>1e-9,'bad face in '+kind+' at '+lod)
    g.dispose()
  }
})

test('detail changes have hysteresis and keep a stable per-car registration',()=>{
  const city=createCityLayout()
  const cars=fleet(city,new CollisionWorld(city))
  const scene=vehicleScene(cars),eye=new Vector3()
  const bodies=(scene.root.children as InstancedMesh[]).filter(m=>m.geometry.hasAttribute('enamel'))
  const records=new Map<number,number>()
  const parts=new Set<number>()
  // Isolate one car in the same batches, with other cars culled.
  for(const car of cars){car.x=501;car.z=501}
  const probe=(i:number,d:number)=>{
    cars[i].x=0
    cars[i].z=0
    scene.present(1,eye.set(d,0,0),'ultra',0,0)
    const shown=bodies.filter(m=>m.visible)
    assert.equal(shown.length,1)
    const mesh=shown[0],serial=mesh.geometry.getAttribute('enamel').getW(0)
    assert.ok(Number.isInteger(serial) && serial>=1000 && serial<10000)
    if(records.has(i))assert.equal(serial,records.get(i))
    records.set(i,serial)
    parts.add(serial)
    cars[i].x=501
    cars[i].z=501
    const triangles=mesh.geometry.index!.count/3
    return triangles<600?'far':triangles<6200?'street':'close'
  }
  assert.deepEqual([18,21,24,21,19,53,58,53,51].map(d=>probe(0,d)),
    ['close','close','street','street','close','street','far','far','street'])
  for(let i=0;i<cars.length;i++){
    probe(i,12)
    probe(i,103)
  }
  assert.equal(parts.size,cars.length)
  scene.dispose()
})

test('the full street grid limits the close LOD to the vehicles that warrant it',()=>{
  const city=createCityLayout(),cars=fleet(city,new CollisionWorld(city))
  const scene=vehicleScene(cars),eye=new Vector3()
  const batches=scene.root.children as InstancedMesh[]
  let total=0,count=0,max=0
  for(let z=-160;z<160;z+=10)for(let x=-160;x<=160;x+=10) {
    scene.present(0,eye.set(x,1.6,z),'ultra',0,0)
    let triangles=0,calls=0,visible=0
    for(const mesh of batches){
      if(!mesh.visible)continue
      calls++
      triangles+=mesh.count*Math.min(mesh.geometry.index!.count,mesh.geometry.drawRange.count)/3
      if(mesh.geometry.hasAttribute('enamel'))visible+=mesh.count
    }
    const expected=cars.filter(car=>(x-car.x)**2+(z-car.z)**2+eye.y**2<=161**2)
    assert.equal(visible,expected.length)
    assert.ok(calls<=14)
    total+=triangles
    max=Math.max(max,triangles)
    count++
  }
  assert.equal(count,1056)
  assert.ok(max<143000 && total/count<56000)
  scene.dispose()
})

test('the front wipers and rear hatch blade stay within their curved window during a full sweep',()=>{
  for(const p of profiles) {
    const g=vehicle(p.kind,true)
    const f=g.getAttribute('feature'),v=g.getAttribute('position')
    const sweeps=new Map<string,number>()
    for(let i=0;i<v.count;i++) {
      if(Math.floor(f.getX(i)/16)!==4)continue
      const ax=f.getY(i),ay=f.getZ(i),az=f.getW(i)
      const dx=v.getX(i)-ax,dy=v.getY(i)-ay,dz=v.getZ(i)-az
      // Outer blade tips have the largest travel and the least margin.
      if(Math.abs(dx)<.33)continue
      const end=Math.sign(az),key=[ax,ay,az].join('/')
      const {cos,tilt,origin,left,right}=p.wash(end)
      assert.ok(Math.min(Math.abs(left-ax),Math.abs(right-ax))<1e-6)
      assert.ok(Math.abs(ay-origin)<1e-6)
      const [,low]=p.screen(end,1,0),[,high]=p.screen(end,1,1)
      const sin=Math.sin(tilt),t=dy*cos+dz*sin,d=dz*cos-dy*sin
      const clearance=end*d/cos+.009
      assert.ok(clearance>.002&&clearance<.031)
      for(let j=0;j<=24;j++){
        const a=(end<0?-1.322:2.596)*j/24
        const x=ax+dx*Math.cos(a)-t*Math.sin(a)
        const y=ay+(dx*Math.sin(a)+t*Math.cos(a))*cos-d*sin
        // Recover window-space coordinates independently from the GPU's
        // two-iteration approximation of the same curved panel.
        let u=0,h=(y-low)/(high-low)
        for(let k=0;k<6;k++){
          u=x/p.screen(end,1,h)[0]
          h+=(y-p.screen(end,u,h)[1])/(high-low)
        }
        assert.ok(Math.abs(u)<.98 && h>.04 && h<.91)
        sweeps.set(key,Math.max(h,sweeps.get(key)??0))
      }
    }
    assert.equal(sweeps.size,p.hatch?3:2)
    for(const highest of sweeps.values())assert.ok(highest>.438)
    g.dispose()
  }
})
