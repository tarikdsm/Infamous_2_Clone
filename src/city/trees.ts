import {
  DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshDepthMaterial,
  MeshStandardMaterial, RGBADepthPacking, type Texture, type Vector3,
} from 'three'
import type { Quality } from '../contracts.ts'
import { palmCrown, streetCrown, type CrownLevel } from './fronds.ts'
import { randomStream, type Fixture, type Site } from './layout.ts'
import type { Weather } from './materials.ts'

type Clock = { value: number }
const ranges: Record<Quality, number> = { low: 12, medium: 19, high: 27, ultra: 37 }
const belts: Record<Quality, number> = { low: 54, medium: 61, high: 76, ultra: 89 }

export function flowering(s: Site<Fixture>) {
  return s.type === 'tree' && ((s.x > -35 && s.x < 10 && s.z > -9 && s.z < 35) ||
    (s.x < -75 && s.z > 75) || s.solid.id % 4 === 0)
}

// All render passes use the same phase, cutout and deformation. The wind
// travels across blocks in world space. The trunk and branch roots stay put.
const wind = `
  uniform float treeTime;
  uniform vec2 treeWeather;
  attribute vec4 flex;
  attribute vec4 botany;
`
const bend = `
  #include <begin_vertex>
  float storm = treeWeather.x;
  vec2 root = instanceMatrix[3].xz;
  float wave = dot(root,vec2(.126,.061)) - treeTime * 1.73;
  float gust = sin(wave + .61 * sin(wave * .551 + treeTime * .75));
  float current = sin(1.98 * wave + botany.y) * .048 + (.06 + .208*storm) * gust + .12*storm;
  vec2 windAxis = vec2(.961,.278);
  vec2 windLocal = vec2(dot(normalize(instanceMatrix[0].xz),windAxis),
                        dot(normalize(instanceMatrix[2].xz),windAxis));
  float ripple = sin(flex.z + botany.y + 4.16*treeTime - 2.3*flex.x);
  float lift = sin(flex.z + 7.35*treeTime - 1.56*position.z + position.y);
  transformed.xz += windLocal * (current * flex.x + ripple * flex.y * (.021 + .044*storm));
  transformed.y += flex.y * (ripple + .43*lift) * (.057 + .082*storm);
`

function crownMaterial(atlas: Texture, time: Clock, weather: Weather) {
  const color = new MeshStandardMaterial({
    map: atlas, side: DoubleSide, vertexColors: true, roughness: .71, alphaTest: .33,
  })
  const depth = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking, side: DoubleSide, map: atlas, alphaTest: .33,
  })
  color.name = 'Copas de Porto Âmbar'
  color.shadowSide = DoubleSide
  for (const material of [color,depth]) {
    material.onBeforeCompile = shader => {
      shader.uniforms.treeTime = time
      shader.uniforms.treeWeather = weather
      shader.vertexShader = wind + shader.vertexShader
        .replace('#include <uv_vertex>', `
          #include <uv_vertex>
          vMapUv.x += .5 * flex.w * botany.x;
        `)
        .replace('#include <begin_vertex>', bend)
      if (material === depth) return
      shader.vertexShader = 'varying vec3 crownEye;\n' + shader.vertexShader.replace('#include <color_vertex>', `
        #include <color_vertex>
        vColor.rgb *= vec3(botany.z, 1., botany.w);
        crownEye = -(viewMatrix * vec4(instanceMatrix[3].xyz + vec3(0.,.86,0.),1.)).xyz;
      `)
      shader.fragmentShader = 'uniform vec2 treeWeather; varying vec3 crownEye;\n' + shader.fragmentShader
        .replace('#include <alphatest_fragment>', `
          #include <alphatest_fragment>
          // Only the colour pass opens a small sightline when a climbing
          // camera enters the crown. Shadows remain attached to the tree.
          float nearEye = length(vViewPosition);
          if (nearEye < 4.5) {
            float cone = length(vViewPosition.xy*vec2(1.63,1.)) / max(.18,vViewPosition.z);
            float extent = (1.-smoothstep(3.91,5.1,length(crownEye))) *
              (1.-smoothstep(.74,1.5,length(crownEye.xy))) * smoothstep(.16,.55,crownEye.z-vViewPosition.z);
            float view = smoothstep(.56,.83,nearEye) * smoothstep(.32*extent,.32*extent+.063,cone+.068*(1.-extent));
            float pattern = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if (view < pattern) discard;
          }
        `)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .71 - .22*treeWeather.x;')
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          vec3 sun = mat3(viewMatrix) * vec3(-.62,.56,-.55);
          float through = max(0.,-dot(normal,sun));
          float rim = 1. - abs(dot(normal,normalize(vViewPosition)));
          float day = 1. - treeWeather.y - .79*treeWeather.x;
          totalEmissiveRadiance += diffuseColor.rgb * (vec3(.026,.047,.049) +
            vec3(1.22,1.08,.48) * day * (.085 + through*.42 + rim*rim*.135));
        `)
    }
  }
  return { color, depth }
}

/** Two species, three shared geometries each. Refresh instance data only
 * when a camera crosses a detail threshold, not while the leaves flutter. */
export function streetTrees(fixtures: Site<Fixture>[], atlas: Texture, time: Clock, weather: Weather) {
  const { color, depth } = crownMaterial(atlas, time, weather)
  const plants = fixtures.filter(f => f.type === 'palm' || f.type === 'tree').map(f => {
    const rng = randomStream(f.solid.id * 71401)
    const angle = rng() * 6.283185, x = Math.cos(angle), z = Math.sin(angle)
    const w = .89 + rng()*.16, d = .91 + rng()*.14
    // Keep 2.09 m of pavement clearance under the shortest trees. The
    // broadleaf profile reaches 1.96 m below its origin plus .20 m of wind.
    const ceiling = f.type === 'tree' ? (f.h - 2.09) / 2.16 : 1.07
    const h = Math.min(.88 + rng()*.19, ceiling)
    const matrix = new Matrix4().set(x*w,0,z*d,f.x, 0,h,0,f.h, -z*w,0,x*d,f.z, 0,0,0,1)
    return {
      f, matrix, level: -1, bloom: +flowering(f), seed: rng()*6.28,
      warm: .81 + rng()*.36, blue: .73 + rng()*.41,
    }
  })
  const batches = Array.from({length: 6}, (_, i) => {
    const level = (i % 3) as CrownLevel, palm = i < 3
    const capacity = plants.filter(p => (p.f.type === 'palm') === palm).length
    const geometry = palm ? palmCrown(level) : streetCrown(level)
    const data = new InstancedBufferAttribute(new Float32Array(capacity * 4),4)
    geometry.setAttribute('botany', data)
    const mesh = new InstancedMesh(geometry, color, capacity)
    mesh.name = (palm ? 'Palmeiras ' : 'Copas e ipês ') + level
    mesh.customDepthMaterial = depth
    mesh.castShadow = level < 2
    mesh.receiveShadow = true
    mesh.count = 0
    mesh.visible = false
    return { mesh, data }
  })

  return {
    meshes: batches.map(b => b.mesh),
    update(eye: Vector3, quality: Quality) {
      let moved = false
      for (const p of plants) {
        const f = p.f
        const d2 = (f.x-eye.x)**2 + (f.h-eye.y)**2 + (f.z-eye.z)**2
        const near = ranges[quality] + (p.level === 0 ? 4 : 0)
        const mid = belts[quality] + (p.level === 1 ? 6 : 0)
        const level = d2 < near*near ? 0 : d2 < mid*mid ? 1 : 2
        if (level !== p.level) moved = true
        p.level = level
      }
      if (!moved) return
      for (const {mesh} of batches) mesh.count = 0
      for (const p of plants) {
        const { mesh, data } = batches[(p.f.type === 'palm' ? 0 : 3) + p.level]
        data.setXYZW(mesh.count,p.bloom,p.seed,p.warm,p.blue)
        mesh.setMatrixAt(mesh.count++,p.matrix)
      }
      for (const {mesh,data} of batches) {
        mesh.visible = mesh.count > 0
        if (!mesh.visible) continue
        mesh.instanceMatrix.needsUpdate = data.needsUpdate = true
        mesh.computeBoundingBox()
        mesh.computeBoundingSphere()
      }
    },
    dispose() {
      for (const {mesh} of batches) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
      color.dispose()
      depth.dispose()
      atlas.dispose()
    },
  }
}
