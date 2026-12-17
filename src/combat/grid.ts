import { Vector3 } from 'three'
import type { CityLayout, Queries, RayHit } from '../contracts.ts'

const recovery = 2.4
export const shockRange = 11

/** Only real conductors participate. Screen visibility and clear fire from the
 * shoulder are separate tests, as the camera may see around a corner. */
export class GridTarget {
  private readonly points = new Map<number, Vector3>()
  private readonly cooldown = new Map<number, number>()
  private readonly ray = new Vector3()
  private now = 0
  id: number | null = null

  constructor(private world: Queries, city: CityLayout) {
    for (const {id, base, height} of city.poles) this.points.set(id,base.clone().setY(base.y+height))
    for (const s of city.solids) if (s.energized) {
      const center = s.max.clone().lerp(s.min,.5)
      this.points.set(s.id,center.setY(s.max.y))
    }
  }

  get remaining() {
    if (this.id===null) return 0
    return Math.max(0, (this.cooldown.get(this.id)??0)-this.now)
  }

  look(obstruction: RayHit | null, origin: Vector3, time: number) {
    this.now = time
    this.id = null
    if (!obstruction || !this.points.has(obstruction.solidId)) return
    const ray = this.ray.subVectors(obstruction.point,origin)
    const hit = this.world.raycast(origin,ray,ray.length()+.012)
    if (hit?.solidId===obstruction.solidId) this.id = hit.solidId
  }

  fire(id: number) {
    if (id!==this.id || this.remaining>0) return null
    this.cooldown.set(id,this.now+recovery)
    return this.points.get(id)!
  }

  reset() {
    this.id = null
    this.cooldown.clear()
  }
}
