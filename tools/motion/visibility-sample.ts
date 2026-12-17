import { MathUtils, Vector3 } from 'three'
import { type CableVisibility, sight } from '../../src/motion/visibility.ts'

const ray = new Vector3(), spine = new Vector3(), centre = new Vector3(), across = new Vector3()
const { smoothstep, clamp, lerp } = MathUtils

/** CPU reference for the coverage before dithering, in [0,1]. The production
 * material only needs the three packed uniforms and the fragment program. */
export function coverage(mask: CableVisibility, eye: Vector3, point: Vector3) {
  const p = mask.points.value
  const distance = point.distanceTo(eye)
  if (distance ** 2 >= p[3] || centre.fromArray(p).distanceToSquared(eye) > .0001) return 0
  if (distance <= sight.lens) return 1
  const lens = 1 - smoothstep(distance ** 2, sight.lens ** 2, sight.lensEdge ** 2)
  ray.subVectors(point, eye).normalize()
  centre.fromArray(p, 4)
  spine.fromArray(p, 8)
  across.copy(spine).projectOnPlane(ray)
  const u = clamp(-centre.dot(across) / Math.max(.000001, across.lengthSq()), 0, 1)
  centre.addScaledVector(spine, u)
  const depth = centre.dot(ray)
  if (depth <= distance) return lens
  const radius = lerp(p[7], p[11], smoothstep(u, 0, .45))
  const gap2 = centre.projectOnPlane(ray).lengthSq()
  const opacity = 1 - smoothstep(gap2, radius ** 2, (radius + sight.edge) ** 2)
  return Math.max(lens, opacity * smoothstep(depth - distance, 0, sight.front))
}
