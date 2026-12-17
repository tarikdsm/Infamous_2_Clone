import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Joint } from './sculpt.ts'

// Rig-space (root-relative) analytic two-link solve. The pole points toward the bend.
// Solving in this frame keeps planted feet stable while the pelvis twists.
export class LimbSolver {
  private readonly direction = new Vector3()
  private readonly normal = new Vector3()
  private readonly bend = new Vector3()
  private readonly axisY = new Vector3()
  private readonly axisZ = new Vector3()
  private readonly basis = new Matrix4()
  private readonly upper = new Quaternion()
  private readonly lower = new Quaternion()

  solve(parent: Quaternion, upper: Joint, lower: Joint, end: Joint, target: Vector3, pole: Vector3,
    isArm: boolean, endOrientation?: Quaternion) {
    const a = -lower.position.y, b = -end.position.y
    const len = Math.min(a+b-.0001, Math.max(Math.abs(a-b)+.0001, target.length()))
    const dir = this.direction.copy(target).normalize()
    if (dir.lengthSq() < .5) dir.set(0,-1,0)
    const normal = this.normal.crossVectors(dir,pole)
    if (normal.lengthSq() < 1e-6) normal.set(1,0,0).addScaledVector(dir,-dir.x)
    if (normal.lengthSq() < 1e-6) normal.set(0,1,0).addScaledVector(dir,-dir.y)
    normal.normalize()
    const bend = this.bend.crossVectors(normal,dir)
    if (isArm) normal.negate()
    const along = (a*a-b*b+len*len)/(2*len)
    const away = Math.sqrt(Math.max(0,a*a-along*along))
    const y = this.axisY.copy(dir).multiplyScalar(-along).addScaledVector(bend,-away).normalize()
    this.upper.setFromRotationMatrix(this.basis.makeBasis(normal,y,this.axisZ.crossVectors(normal,y)))
    upper.quaternion.copy(parent).invert().multiply(this.upper)
    y.copy(dir).multiplyScalar(along-len).addScaledVector(bend,away).normalize()
    this.lower.setFromRotationMatrix(this.basis.makeBasis(normal,y,this.axisZ.crossVectors(normal,y)))
    lower.quaternion.copy(this.upper).invert().multiply(this.lower)
    if (endOrientation) end.quaternion.copy(this.lower).invert().multiply(endOrientation)
  }
}
