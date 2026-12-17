import { Quaternion, Vector3 } from 'three'
import type { Joint } from './sculpt.ts'

/** The floor in each parent bone's coordinates. Only active while rolling
 * on the checked, level surface. Bend a free segment about its fixed end
 * without stretching it or removing the twist that is already on it. */
export class ClothFloor {
  private readonly up=new Vector3()
  private readonly axis=new Vector3()
  private readonly target=new Vector3()
  private readonly rotation=new Quaternion()
  private height=0

  begin(hip:Joint) {
    this.up.set(0,1,0)
    this.height=0
    this.enter(hip)
  }
  enter(joint:Joint) {
    this.height+=this.up.dot(joint.position)
    this.up.applyQuaternion(this.rotation.copy(joint.quaternion).invert())
  }
  clearance(x:number,y:number,z:number,rx:number,ry:number,rz:number) {
    const u=this.up
    return this.height+x*u.x+y*u.y+z*u.z-Math.hypot(rx*u.x,ry*u.y,rz*u.z)
  }
  compress(joint:Joint) {
    // The folded hood flattens against the top of the back. The base is
    // weighted to the jacket, leaving the rim free to move on contact.
    const rim=this.clearance(.011,.462,joint.position.z,.165,.021,.094)
    if(rim<.013)joint.position.addScaledVector(this.up,Math.min(.074,(.013-rim)*1.12))
  }
  lift(joint:Joint,x:number,y:number,z:number,margin:number) {
    const {up,axis,target,rotation}=this
    const h=this.height+up.dot(joint.position)
    axis.set(x,y,z).applyQuaternion(joint.quaternion)
    const length=axis.length()
    if(h+up.dot(axis)>=margin)return
    axis.divideScalar(length)
    const slope=Math.min(.999,(margin-h)/length)
    target.copy(axis).addScaledVector(up,-axis.dot(up))
    if(target.lengthSq()<1e-8){
      if(Math.abs(up.z)<.9)target.set(0,0,1).addScaledVector(up,-up.z)
      else target.set(1,0,0).addScaledVector(up,-up.x)
    }
    target.setLength(Math.sqrt(1-slope*slope)).addScaledVector(up,slope)
    joint.quaternion.premultiply(rotation.setFromUnitVectors(axis,target))
  }
}
