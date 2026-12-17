import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { Quality, Queries } from '../contracts.ts'

const { clamp } = MathUtils

/** Bound exports by area and longest edge, while preserving the current framing. */
export function exportSize(width: number,height: number,quality: Quality) {
  const area=quality==='ultra' ? 3840*2160 : quality==='high' ? 2560*1440 : width*height
  const scale=Math.min(4096/Math.max(width,height),Math.sqrt(area/(width*height)))
  return [Math.max(1,Math.round(width*scale)), Math.max(1,Math.round(height*scale))] as const
}

/** The pause camera owns its entire transform. Gameplay yaw, zoom and collision
 * smoothing stay as they were when the player stopped the clock. */
export class PhotoRig {
  readonly camera=new PerspectiveCamera(56,1,.05,850)
  readonly anchor=new Vector3()
  private target=new Vector3()
  private axis=new Vector3()
  private ray=new Vector3()
  yaw=0
  pitch=0
  radius=4
  height=0
  lateral=0
  roll=0
  exposure=0
  aperture=0
  focalDistance=4

  constructor(private world: Pick<Queries,'raycast'>, private original: PerspectiveCamera,feet: Vector3) {
    this.anchor.copy(feet).y+=1.12
    this.reset()
  }
  reset() {
    const eye=this.original.position
    const forward=this.original.getWorldDirection(this.ray)
    this.yaw=Math.atan2(forward.x,-forward.z)
    this.pitch=Math.asin(clamp(forward.y,-1,1))
    this.radius=clamp(this.axis.subVectors(this.anchor,eye).dot(forward),.96,18)
    this.target.copy(eye).addScaledVector(forward,this.radius).sub(this.anchor)
    this.lateral=clamp(this.target.x*Math.cos(this.yaw)+this.target.z*Math.sin(this.yaw),-2,2)
    this.height=clamp(this.target.y,-.9,2)
    this.roll=this.exposure=this.aperture=0
    this.camera.fov=Math.round(this.original.fov)
    this.camera.aspect=this.original.aspect
    this.camera.updateProjectionMatrix()
  }
  orbit(x: number,y: number) {
    this.yaw+=x
    this.pitch=clamp(this.pitch+y,-1.48,1.48)
  }
  pan(x: number,y: number) {
    this.lateral=clamp(this.lateral+x,-4,4)
    this.height=clamp(this.height+y,-.99,4)
  }
  zoom(amount: number) {
    this.radius=clamp(this.radius*Math.exp(amount),.78,18)
  }
  lens(fov: number) {
    this.camera.fov=clamp(Math.round(fov),24,86)
    this.camera.updateProjectionMatrix()
  }
  private clip(eye: Vector3,from: Vector3) {
    const ray=this.ray.subVectors(eye,from)
    const distance=ray.length()
    if(distance<.001) return
    const hit=this.world.raycast(from,ray.multiplyScalar(1/distance),distance,.14)
    if(hit) eye.copy(from).addScaledVector(ray,Math.max(0,hit.distance-.025))
  }
  update() {
    const c=this.camera
    const x=Math.sin(this.yaw),z=Math.cos(this.yaw)
    const v=Math.cos(this.pitch)
    this.target.set(z*this.lateral,this.height,x*this.lateral).add(this.anchor)
    this.clip(this.target,this.anchor)
    this.axis.set(x*v,Math.sin(this.pitch),-z*v)
    c.position.copy(this.target).addScaledVector(this.axis,-this.radius)
    this.clip(c.position,this.target)
    this.clip(c.position,this.anchor)
    this.focalDistance=Math.max(.15,this.ray.subVectors(this.anchor,c.position).dot(this.axis))
    c.rotation.set(this.pitch,-this.yaw,MathUtils.degToRad(this.roll),'YXZ')
    c.updateMatrixWorld()
  }
}
