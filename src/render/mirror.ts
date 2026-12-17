import {
  BackSide, HalfFloatType, Light, LinearMipmapLinearFilter, MathUtils, Matrix4,
  Mesh, PerspectiveCamera, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget,
  type BufferGeometry, type Scene, type WebGLRenderer,
} from 'three'

// The main camera uses layer zero. Do not reflect the water itself, HUD,
// actors, spray, or the close-up decoration inside each city block.
export const harborLayer = 27

/** Conservative reach of the view cone in the direction of each quay.
 * Also fade out before the water drops below the bottom of the frame.
 * Gameplay and photo cameras are both unparented. */
export function harborWeight(eye: PerspectiveCamera, level: number) {
  const { x, y, z } = eye.position
  const edge = Math.max(Math.abs(x), Math.abs(z))
  if (edge <= 128 || y <= level + .04) return 0
  eye.updateMatrixWorld()
  const m = eye.matrixWorld.elements, p = eye.projectionMatrix.elements
  const spread = (i: number) => Math.abs(m[i]/p[0]) + Math.abs(m[i+4]/p[5])
  const down = m[9] + spread(1) - (y-level)/160
  const reach = Math.max(Math.abs(x-96*m[8]) + 96*spread(0),
                         Math.abs(z-96*m[10]) + 96*spread(2), edge)
  return MathUtils.smoothstep(edge,128,164) * MathUtils.smoothstep(reach,158,173)
    * MathUtils.smoothstep(down,0,.12) * MathUtils.smoothstep(y-level,.04,.24)
}

/** Mirror the eye about a horizontal plane. Reflecting camera-local Y as
 * well preserves handedness, including with the photo camera rolled. */
export class MirrorView {
  readonly camera = new PerspectiveCamera()
  readonly projection = new Matrix4()
  private plane = new Vector4()
  private corner = new Vector4()
  constructor() { this.camera.layers.set(harborLayer) }

  update(eye: PerspectiveCamera, level: number) {
    const camera = this.camera
    camera.position.copy(eye.position).setY(2*level-eye.position.y)
    const q = eye.quaternion
    camera.quaternion.set(-q.x,q.y,-q.z,q.w)
    camera.updateMatrixWorld()
    const m = camera.matrixWorld.elements
    const p = camera.projectionMatrix.copy(eye.projectionMatrix).elements
    // Overscan leaves room for wave distortion along all four edges.
    p[0] *= .91
    p[5] *= .91
    // Transform (0,1,0,-level) by the inverse transpose of the view.
    // Make it the near plane using the opposite far corner for depth scale.
    const plane = this.plane.set(m[1],m[5],m[9],m[13]-level)
    const inverse = camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const corner = this.corner.set(Math.sign(plane.x),Math.sign(plane.y),1,1).applyMatrix4(inverse)
    const depth = plane.dot(corner)
    if (depth <= .0001) return false
    plane.multiplyScalar(2/depth)
    p[2] = plane.x
    p[6] = plane.y
    p[10] = plane.z + 1
    p[14] = plane.w
    inverse.copy(camera.projectionMatrix).invert()
    this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    return true
  }
}

export class HarborMirror {
  private view = new MirrorView()
  private surface?: Mesh<BufferGeometry,ShaderMaterial>
  private dome?: Mesh
  private skyPosition = new Vector3()
  private target?: WebGLRenderTarget

  private bind(scene: Scene) {
    scene.traverse(node => {
      // Keep the exact light set used by Film.compile. Changing the light
      // count would link a second copy of the city's shader at the coast.
      if (node instanceof Light) node.layers.enable(harborLayer)
      if (!(node instanceof Mesh) || !(node.material instanceof ShaderMaterial)) return
      if (node.material.uniforms.harborWeight) this.surface = node
      if (node.parent === scene && node.material.side === BackSide) {
        this.dome = node
        node.layers.enable(harborLayer)
      }
    })
  }

  render(gl: WebGLRenderer, scene: Scene, eye: PerspectiveCamera, enabled: boolean) {
    if (this.surface) this.surface.material.uniforms.harborWeight.value = 0
    if (!enabled || Math.max(Math.abs(eye.position.x),Math.abs(eye.position.z)) <= 128) return
    if (!this.surface) this.bind(scene)
    if (!this.surface?.visible) return
    const level = this.surface.position.y
    const weight = harborWeight(eye,level)
    if (!weight || !this.view.update(eye,level)) return

    const target = this.target ??= new WebGLRenderTarget(1,1,{
      type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
    })
    const {width,height} = gl.domElement
    const scale = Math.min(.6,1280/Math.max(width,height))
    target.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)))
    const previous = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel()
    const shadow = gl.shadowMap, { autoUpdate, needsUpdate } = shadow
    if (this.dome) {
      this.skyPosition.copy(this.dome.position)
      this.dome.position.copy(this.view.camera.position)
    }
    try {
      // Keep HDR linear. Film applies exposure and tone mapping only once.
      shadow.autoUpdate = shadow.needsUpdate = false
      gl.setRenderTarget(target)
      gl.render(scene,this.view.camera)
    } finally {
      if (this.dome) this.dome.position.copy(this.skyPosition)
      shadow.autoUpdate = autoUpdate
      shadow.needsUpdate = needsUpdate
      gl.setRenderTarget(previous,face,mip)
    }
    const u = this.surface.material.uniforms
    u.harborMap.value = target.texture
    u.harborMatrix.value = this.view.projection
    u.harborWeight.value = weight
  }
  dispose() { this.target?.dispose() }
}
