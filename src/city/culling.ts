import { Box3, Frustum, Matrix4, type Camera, type Mesh } from 'three'

// Keep the original index order and one draw per sector. A run always
// contains whole triangles, including those spanning two streets.
const stride = 256 * 3
// materials.ts displaces flags and leaves by up to (0.088, 0.065, 0.045) m.
const margin = .2
const clip = new Matrix4(), identity = new Matrix4(), view = new Frustum()

/** For the city's immutable, indexed batches authored in world space.
 * Each mesh owns its geometry. Moving actors and the ferry use their own LOD. */
export function clipStaticBatch(mesh: Mesh) {
  const geometry = mesh.geometry, index = geometry.index
  if (!index || index.count <= stride) return
  const positions = geometry.attributes.position.array, indices = index.array
  const boxes: Box3[] = []
  for (let start=0; start<index.count; start+=stride) {
    const box = new Box3(), {min,max} = box
    const end = Math.min(start+stride,index.count)
    for (let i=start; i<end; i++) {
      const k = 3*indices[i], x = positions[k], y = positions[k+1], z = positions[k+2]
      min.x=Math.min(min.x,x)
      min.y=Math.min(min.y,y)
      min.z=Math.min(min.z,z)
      max.x=Math.max(max.x,x)
      max.y=Math.max(max.y,y)
      max.z=Math.max(max.z,z)
    }
    boxes.push(box.expandByScalar(margin))
  }
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()
  const sphere = geometry.boundingSphere!.clone()
  sphere.radius += margin

  // The main render list is built before the shadow pass. Visibility
  // queries must never leave a draw range behind for another camera.
  mesh.intersectsFrustum = frustum => {
    if (!mesh.matrixWorld.equals(identity)) return frustum.intersectsObject(mesh)
    if (!frustum.intersectsSphere(sphere)) return false
    for (const box of boxes) if (frustum.intersectsBox(box)) return true
    return false
  }
  function select(camera: Camera) {
    if (!mesh.frustumCulled || !mesh.matrixWorld.equals(identity)) return
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    view.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    let first=0, last=boxes.length-1
    while (first<=last && !view.intersectsBox(boxes[first])) first++
    while (last>first && !view.intersectsBox(boxes[last])) last--
    const start=first*stride, end=Math.min((last+1)*stride,indices.length)
    geometry.setDrawRange(start,Math.max(0,end-start))
  }
  mesh.onBeforeRender = (_renderer,_scene,camera) => select(camera)
  mesh.onBeforeShadow = (_renderer,_scene,_camera,shadowCamera) => select(shadowCamera)
  mesh.onAfterRender = mesh.onAfterShadow = () => geometry.setDrawRange(0,Infinity)
}
