import type { Vector3 } from 'three'
import type { CityLayout, MotionState, Quality, Queries } from '../contracts.ts'
import { trafficState } from './drivers.ts'
import { vehicleScene } from './render.ts'
import { Suspension } from './suspension.ts'

export function createTraffic(city:CityLayout,world:Queries) {
  const state=trafficState(city,world)
  // These transforms are only read by the visual batches. Never interpolate
  // the simulation itself, its support surfaces or the driver's observation.
  const previous=state.cars.map(car=>({...car}))
  const visible=state.cars.map(car=>({...car}))
  const suspension=new Suspension(state.cars)
  const scene=vehicleScene(visible,suspension,city)
  function snapshot(){
    for(let i=0;i<state.cars.length;i++){
      const from=previous[i], now=state.cars[i]
      from.x=now.x; from.z=now.z; from.dx=now.dx; from.dz=now.dz; from.mileage=now.mileage
    }
  }
  function present(time:number,camera:Vector3,quality:Quality,storm:number,night:number,fraction=1,reduced=false) {
    const t=Math.min(1,Math.max(0,fraction))
    for(let i=0;i<state.cars.length;i++){
      const from=previous[i], now=state.cars[i], out=visible[i]
      out.x=from.x+(now.x-from.x)*t
      out.z=from.z+(now.z-from.z)*t
      out.dx=from.dx+(now.dx-from.dx)*t
      out.dz=from.dz+(now.dz-from.dz)*t
      out.mileage=from.mileage+(now.mileage-from.mileage)*t
      out.speed=now.speed; out.d=now.d; out.turn=now.turn
      out.indicator=now.indicator; out.brakes=now.brakes
    }
    scene.present(time,camera,quality,storm,night,t,reduced)
  }
  return {
    root:scene.root,
    colliders:state.colliders,
    /** Live poses in stable fleet order, borrowed by the spatial mixer. */
    get cars(): readonly Readonly<(typeof state.cars)[number]>[] { return state.cars },
    get riding(){ return state.riding },
    get rideVelocity(){ return state.rideVelocity },
    get rideFloor(){ return state.riding ? scene.rideFloor : undefined },
    /** Render-only position offset, sampled by present after animation. */
    get rideOffset(){ return suspension.offset },
    step(dt:number,player:MotionState,storm:number,allowRide=true){
      snapshot()
      state.step(dt,player,storm,allowRide)
      if(allowRide)suspension.step(dt,state.rideCar,player)
      else suspension.reset()
    },
    present,
    update(dt:number,time:number,camera:Vector3,player:MotionState,quality:Quality,storm:number,night:number) {
      state.advance(dt,player,storm)
      suspension.reset()
      snapshot()
      present(time,camera,quality,storm,night)
    },
    dispose() {
      state.colliders.length=0
      scene.dispose()
    },
  }
}
