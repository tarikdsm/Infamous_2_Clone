import {
  BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, EquirectangularReflectionMapping,
  FogExp2, HemisphereLight, LineSegments, Mesh, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace,
  PMREMGenerator, TextureLoader, Vector3, type Texture, type WebGLCubeRenderTarget, type WebGLRenderer,
} from 'three'
import type { Settings } from '../save.ts'
import { resource } from '../resources.ts'

export const sunDir = new Vector3(-.62, .56, -.55).normalize()
const cross = new Vector3().crossVectors(new Vector3(0, 1, 0), sunDir).normalize()
const up = new Vector3().crossVectors(sunDir, cross).normalize()
const colorDay = [0xffd492,0x9ccaff,0xc7ab95,0xadc6cb].map(c=>new Color(c))
const colorRain = [0xbad6f9,0x8db5ed,0x787c98,0x7a99ac].map(c=>new Color(c))
const colorDark = [0x8fb8fa,0x869ff4,0x987499,0x27395f].map(c=>new Color(c))
const tmp = new Color()

function rainfall() {
  const geo = new BufferGeometry()
  const coords = new Float32Array(5800*6)
  for (let i=0;i<coords.length;i+=6) {
    coords[i] = coords[i+3] = Math.random()*44
    coords[i+1] = coords[i+4] = Math.random()*26
    coords[i+2] = coords[i+5] = Math.random()*44
  }
  geo.setAttribute('position',new BufferAttribute(coords,3))
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{progress:{value:0}, amount:{value:0}},
    vertexShader:`
      uniform float progress;
      varying float fade;
      void main(){
        float t = mod(float(gl_VertexID),2.);
        vec3 area=vec3(44.,26.,44.);
        vec3 drop=vec3(2.8,-20.5+position.z*.09,.82);
        vec3 rel=mod(position+drop*progress-cameraPosition+area*.5,area)-area*.5;
        rel+=drop*(t*.028);
        fade=(1.-smoothstep(6.,22.,length(rel)))*smoothstep(.9,3.,length(rel))*(.42+.58*t);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+rel,1.);
      }
    `,
    fragmentShader:`
      varying float fade;
      uniform float amount;
      void main() {
        gl_FragColor=vec4(.68,.86,1.,.29*fade*amount);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const rain = new LineSegments(geo,mat)
  rain.frustumCulled = false
  rain.renderOrder = 6
  rain.visible = false
  return rain
}

export class Atmosphere {
  readonly sun = new DirectionalLight(0xffd492, 3.87)
  readonly hemisphere = new HemisphereLight(0x9ccaff, 0xc7ab95, 1.04)
  readonly fog = new FogExp2(0xadc6cb, .0035)
  private size = 0
  private span = 48
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>
  private readonly rain = rainfall()
  private readonly maps: Texture[] = []
  private readonly probes: WebGLCubeRenderTarget[] = []
  storm = 0
  night = 0
  private initialized = false
  readonly ready: Promise<void>
  constructor(private scene: Scene, renderer: WebGLRenderer) {
    scene.fog = this.fog
    scene.background = new Color(0xffe3c0)
    const loader = new TextureLoader()
    this.ready = Promise.all(['ceu','tempestade','noite'].map(n=>loader.loadAsync(resource('art/'+n+'.webp')))).then(maps => {
      this.maps.push(...maps)
      for (const tex of maps) tex.colorSpace = SRGBColorSpace
      const u = this.dome.material.uniforms
      u.sky.value=maps[0]
      u.skyStorm.value=maps[1]
      u.skyNight.value=maps[2]
      this.dome.visible = true
      if(renderer.extensions.has('EXT_color_buffer_float')) this.bakeSkies(renderer)
      else maps[0].mapping = EquirectangularReflectionMapping
      scene.environment = this.probes[0]?.texture ?? maps[0]
      scene.environmentIntensity = .42
    }).catch(() => { /* The directional and hemisphere lights still light the city offline. */ })
    this.dome = new Mesh(new SphereGeometry(680, 48, 24), new ShaderMaterial({
      uniforms: {
        sky: { value: null }, lightDirection: { value: sunDir },
        skyStorm:{value:null}, skyNight:{value:null}, storm:{value:0}, night:{value:0},
        flash:{value:0}, strike:{value:new Vector3(0,0,-1)}, probe:{value:false},
      },
      side: BackSide, depthWrite: false,
      vertexShader: `
        varying vec3 ray;
        void main(){
          ray = position;
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          gl_Position = p.xyww;
        }
      `,
      fragmentShader: `
        uniform sampler2D sky,skyStorm,skyNight;
        uniform float storm,night,flash;
        uniform bool probe;
        uniform vec3 lightDirection, strike;
        varying vec3 ray;
        vec3 pano(sampler2D source, float u, float v) {
          vec3 c=texture2D(source,vec2(clamp(u,.002,.998),clamp(v,.02,.997))).rgb;
          float seam = min(u,1.-u);
          vec3 other=texture2D(source,vec2(1.-u, v)).rgb;
          return mix(c,other,.5*(1.-smoothstep(.0,.045,seam)));
        }
        void main(){
          vec3 d = normalize(ray);
          vec2 sun = normalize(lightDirection.xz);
          float compass = atan(d.x * sun.y - d.z * sun.x, dot(d.xz, sun));
          float u = .5 - compass * .159154943;
          float angle = asin(clamp(d.y,-1.,1.));
          vec3 color = pano(sky,u,.420 + angle * .381);
          float alignment = max(dot(d,lightDirection),0.);
          color *= 1.01 + .52 * pow(alignment, 7.);
          color += vec3(2.4, 1.55, .62) * pow(alignment, 320.);
          color += vec3(7.,5.,2.9) * smoothstep(.9989,.9996,alignment);
          color = mix(vec3(1.0,.75,.5),color,smoothstep(-.09,.16,d.y));
          vec3 cloud = pano(skyStorm,u,.412+angle*.38);
          vec3 moon = pano(skyNight,u,.441+angle*.423);
          cloud = mix(vec3(.27,.36,.48),cloud,smoothstep(-.04,.135,d.y));
          if(flash>.001) {
            float falloff = pow(max(0.,dot(d,strike)),12.);
            cloud += vec3(.43,.6,.95)*falloff*flash;
          }
          moon = mix(vec3(.022,.051,.122),mix(moon,vec3(dot(moon,vec3(.21,.72,.07))),.19),smoothstep(-.04,.105,d.y));
          color = color*(1.-storm-night)+cloud*storm+moon*night;
          if(probe) {
            // A dark lower hemisphere keeps undersides from reflecting a bright horizon.
            vec3 ground = vec3(.142,.116,.088)*(1.-storm-night)
              + vec3(.071,.088,.105)*storm+vec3(.013,.022,.044)*night;
            color = mix(ground, color, smoothstep(-.12,.18,d.y));
          }
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }))
    this.dome.visible = false
    this.dome.frustumCulled = false
    this.dome.renderOrder = 995
    this.sun.castShadow = true
    this.sun.shadow.bias = -.00023
    this.sun.shadow.normalBias = .034
    this.sun.shadow.radius = 1.55
    scene.add(this.dome, this.hemisphere, this.sun, this.sun.target, this.rain)
  }

  /** Capture the same sky angles as the eye, including the sun, before play.
   * One prefiltered cube is bound at any time. Weather changes never bake a map. */
  private bakeSkies(renderer: WebGLRenderer) {
    const generator = new PMREMGenerator(renderer)
    const sky = new Scene(), dome = new Mesh(this.dome.geometry,this.dome.material)
    dome.frustumCulled=false
    sky.add(dome)
    const u=dome.material.uniforms
    u.probe.value=true
    try {
      for(let i=0;i<3;i++) {
        u.storm.value=+(i===1)
        u.night.value=+(i===2)
        this.probes.push(generator.fromScene(sky,0,.1,1000,{size:256}))
      }
    } finally {
      u.probe.value=false
      u.storm.value=u.night.value=0
      generator.dispose()
    }
  }

  weather(kind: Settings['weather'], dt: number, time: number) {
    const k = this.initialized ? 1-Math.exp(-2.4*dt) : 1
    this.initialized = true
    this.storm += (+(kind==='storm')-this.storm)*k
    this.night += (+(kind==='night')-this.night)*k
    const {storm:s, night:n} = this
    const d = 1-s-n
    const blend = (color: Color, i: number) => {
      color.copy(colorDay[i]).multiplyScalar(d)
      color.add(tmp.copy(colorRain[i]).multiplyScalar(s))
      color.add(tmp.copy(colorDark[i]).multiplyScalar(n))
    }
    blend(this.sun.color,0)
    blend(this.hemisphere.color,1)
    blend(this.hemisphere.groundColor,2)
    blend(this.fog.color,3)
    this.fog.density = .0035*d+.0052*s+.0042*n
    this.sun.intensity = 3.87*d+1.45*s+.81*n
    this.hemisphere.intensity = 1.04*d+1.02*s+.58*n
    this.scene.environmentIntensity = .42*d+.29*s+.13*n
    if(this.probes.length===3) {
      // Cross through a matching diffuse fill while no sky dominates. The
      // cube switch happens at zero specular weight, without extra samples.
      const dominant=Math.max(d,s,n)
      const x=Math.min(1,Math.max(0,(dominant-.5)/.34))
      const detail=x*x*(3-2*x)
      this.scene.environment=this.probes[dominant===d?0:dominant===s?1:2].texture
      const intensity=.40*d+.37*s+.32*n
      this.hemisphere.intensity+=(1-detail)*(.71*d+.35*s+.058*n)
      this.scene.environmentIntensity=intensity*detail
    }
    this.dome.material.uniforms.storm.value = s
    this.dome.material.uniforms.night.value = n
    this.rain.visible = s>.004
    this.rain.material.uniforms.progress.value = time
    this.rain.material.uniforms.amount.value = s
  }

  lightning(flash: number, origin: Vector3, eye: Vector3) {
    const u=this.dome.material.uniforms
    u.flash.value=flash
    if(flash<=0) return
    u.strike.value.copy(origin).setY(113).sub(eye).normalize()
    this.hemisphere.intensity+=flash*.78
    this.sun.intensity+=flash*.52
  }

  shadows(size: number) {
    const { shadow } = this.sun
    if (this.size === size) return
    this.size = size
    this.span = size > 2048 ? 58 : size >= 2048 ? 49 : 38
    shadow.mapSize.set(size, size)
    if (shadow.map) { shadow.map.dispose(); shadow.map = null }
    const camera = shadow.camera
    camera.left = camera.bottom = -this.span
    camera.top = camera.right = this.span
    camera.near = 1
    camera.far = 265
    camera.updateProjectionMatrix()
  }

  update(cameraPos: Vector3, player: Vector3) {
    this.dome.position.copy(cameraPos)
    const step = this.span * 2 / Math.max(1, this.size)
    const target = this.sun.target.position.copy(player)
    // Anchor the moving shadow frustum to texels in the light's basis.
    const dx = player.dot(cross), dy = player.dot(up)
    target.addScaledVector(cross, Math.round(dx / step) * step - dx)
    target.addScaledVector(up, Math.round(dy / step) * step - dy)
    this.sun.position.copy(target).addScaledVector(sunDir, 137)
  }
  dispose() {
    this.scene.environment=null
    for(const probe of this.probes) probe.dispose()
    for(const map of this.maps) map.dispose()
    this.rain.geometry.dispose()
    this.rain.material.dispose()
    this.dome.geometry.dispose()
    this.dome.material.dispose()
    this.sun.shadow.dispose()
  }
}
