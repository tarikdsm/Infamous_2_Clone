import type { Vector3 } from 'three'
import type { CityLayout, MotionState, Quality, Queries } from '../contracts.ts'
import { trafficState } from './drivers.ts'
import { vehicleScene } from './render.ts'

export function createTraffic(city:CityLayout,world:Queries) {
  const state=trafficState(city,world)
  const scene=vehicleScene(state.cars)
  return {
    root:scene.root,
    colliders:state.colliders,
    update(dt:number,time:number,camera:Vector3,player:MotionState,quality:Quality,storm:number,night:number) {
      state.advance(dt,player,storm)
      scene.present(time,camera,quality,storm,night)
    },
    dispose() {
      state.colliders.length=0
      scene.dispose()
    },
  }
}
