import { Color, MathUtils, ShaderMaterial, Skeleton, SkinnedMesh, type Vector3 } from 'three'
import type { Hero } from '../contracts.ts'
import { animate } from '../hero/motion.ts'
import { buildCharacter } from '../hero/rig.ts'
import { Pose, type Tape } from './tape.ts'

// A single translucent surface with a brighter silhouette. No lights, shadow
// passes, screen-space buffers or material variants per quality setting.
function hologram() {
  return new ShaderMaterial({
    name: 'Íris • recorde', transparent: true, depthWrite: false,
    uniforms: { fade: { value: 0 } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vEye;
      varying float vHeight;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vNormal = normalMatrix * objectNormal;
        vEye = -mvPosition.xyz;
        vHeight = transformed.y;
      }
    `,
    fragmentShader: `
      uniform float fade;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying float vHeight;
      void main() {
        vec3 n = normalize(vNormal);
        float rim = 1.0 - abs(dot(n, normalize(vEye)));
        rim *= rim;
        float light = clamp(0.48 + dot(n, vec3(-0.31,0.52,0.16)), 0.0, 1.0);
        float line = (0.5 + 0.5 * cos(vHeight * 127.0)) * (1.0 - smoothstep(0.008,0.034,fwidth(vHeight)));
        vec3 color = mix(vec3(0.014,0.15,0.26),vec3(0.11,1.15,1.38),light);
        color += vec3(0.64,1.38,1.18) * rim + vec3(0.04,0.12,0.12) * line;
        gl_FragColor = vec4(color,fade * (0.34 + 0.31 * rim + 0.06 * line));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export class GhostModel {
  private readonly character = buildCharacter()
  private readonly rig = this.character.rig
  readonly root = this.rig.root
  private readonly skeleton: Skeleton
  private readonly surface = hologram()
  private readonly pose = new Pose()
  private readonly update = animate(this.rig, new Color())
  private time = 0

  constructor(private readonly hero: Hero) {
    this.root.name = 'Íris • melhor volta'
    this.root.visible = false
    this.root.updateMatrixWorld()
    this.skeleton = new Skeleton(this.rig.bones)
    for (const source of hero.root.children) {
      if (!(source instanceof SkinnedMesh)) continue
      const mesh = new SkinnedMesh(source.geometry, this.surface)
      mesh.boundingSphere = source.boundingSphere?.clone() ?? null
      mesh.bind(this.skeleton, this.root.matrixWorld)
      this.root.add(mesh)
    }
  }

  draw(tape: Tape, time: number, player: Vector3, eye: Vector3) {
    const { root, pose } = this
    root.visible = false
    if (!tape.sample(time, pose)) return
    const pos = pose.pos
    const cameraDistance = Math.hypot(eye.x - pos.x, eye.y - pos.y - 1, eye.z - pos.z)
    const fade = MathUtils.smoothstep(cameraDistance, 1.85, 3.4)
      * MathUtils.smoothstep(pos.distanceTo(player), 0.75, 2.2)
      * MathUtils.smoothstep(time, 0, 0.22)
    if (fade <= 0.005) return
    this.surface.uniforms.fade.value = fade
    root.visible = true
    root.position.copy(pos)
    root.rotation.y = pose.yaw
    const dt = time - this.time
    // After a restart or a hidden interval, settle the rig into the sampled
    // action before showing it. A paused clock always leaves the pose still.
    const elapsed=dt > 0.2 || dt < 0 ? 0.1 : dt
    this.update(elapsed, pose)
    this.character.tail.update(elapsed,pose,this.hero.headStyle==='trancas')
    this.character.cloth.update(elapsed,pose)
    this.character.expression.update(elapsed,pose,this.hero.faceStyle==='livre')
    for(const hand of this.character.hands) hand.update()
    this.time = time
  }

  dispose() {
    this.root.removeFromParent()
    this.root.clear()
    this.skeleton.dispose()
    this.surface.dispose()
  }
}
