import {
  ACESFilmicToneMapping, MathUtils, PCFShadowMap, Scene, WebGLRenderer, Vector3,
  type PerspectiveCamera,
} from 'three'
import type { Quality, Queries } from '../contracts.ts'
import type { Settings } from '../save.ts'
import { Film, type FilmState } from './film.ts'
import { HarborMirror } from './mirror.ts'
import { Atmosphere, sunDir } from './sky.ts'

const qualityConfig = {
  low: { shadows: 1024, maxPixels: 921_600, floor: .75 },
  medium: { shadows: 1536, maxPixels: 1_600_000, floor: .7 },
  high: { shadows: 2048, maxPixels: 2_900_000, floor: .74 },
  ultra: { shadows: 3072, maxPixels: 8_294_400, floor: .78 },
}

export function autoQuality(adapter: string): Quality {
  if (/SwiftShader|llvmpipe|Intel.*\bU?HD\b|Microsoft Basic Render/i.test(adapter)) return 'low'
  if (/Iris|Adreno|Mali|Vega [0-9]|Radeon\(TM\) Graphics|Apple A[0-9]/i.test(adapter)) return 'medium'
  if (/\bRTX\s*(20[78]|30[6-9]|[4-9]0[5-9])0\b|\bRX\s*([67][7-9]|9[0-9])\d0\b/i.test(adapter)) return 'ultra'
  return 'high'
}

// Display just the device, never driver identifiers. Browsers can mask the model.
export function adapterLabel(adapter: string): string {
  if (/SwiftShader|llvmpipe|Microsoft Basic Render/i.test(adapter)) return 'Renderização por software'
  const name=adapter
    .replace(/^ANGLE\s*\([^,]+,\s*/i,'')
    .replace(/^ANGLE Metal Renderer:\s*/i,'')
    .split(/\s+Direct3D|,|\s+\(0x|\s+OpenGL|\s+vs_\d/i)[0]
    .replace(/\((R|TM)\)|\s*\)$/gi,'')
    .replace(/^NVIDIA\s+GeForce\s+/i,'GeForce ')
    .replace(/\s+Laptop GPU$/i,'')
    .replace(/\s+/g,' ').trim()
  return name.length>0 && name.length<55 ? name : 'WebGL 2'
}

export class Graphics {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly atmosphere: Atmosphere
  readonly film: Film
  private readonly mirror = new HarborMirror()
  readonly state: FilmState = { damage: 0, speed: 0, time: 0, glare: 0 }
  readonly adapter: string
  readonly gpu: string
  readonly fallback: Quality
  quality: Quality
  scale = 1
  width = 0
  height = 0
  private slowFrames = 0
  private avg = 16
  private samples = 0
  private sinceResize = 0
  private pixelRatio = 1
  private shadowOrigin=new Vector3()
  private shadowEye=new Vector3()
  private shadowAge=1
  constructor(canvas: HTMLCanvasElement, readonly settings: Settings) {
    this.renderer = new WebGLRenderer({
      canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false,
    })
    const r = this.renderer
    const ctx = r.getContext()
    const ext = ctx.getExtension('WEBGL_debug_renderer_info')
    this.adapter = ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'
    this.gpu = adapterLabel(this.adapter)
    this.fallback = autoQuality(this.adapter)
    this.quality = settings.quality === 'auto' ? this.fallback : settings.quality
    this.atmosphere = new Atmosphere(this.scene,r)
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    r.toneMapping = ACESFilmicToneMapping
    r.toneMappingExposure = 1.035
    r.info.autoReset = false
    this.film = new Film(r)
    this.resize()
  }
  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight)
    const config = qualityConfig[this.quality]
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(config.maxPixels / (w * h))) * this.scale
    this.width = Math.max(2, Math.round(w * this.pixelRatio))
    this.height = Math.max(2, Math.round(h * this.pixelRatio))
    this.renderer.setSize(this.width, this.height, false)
    this.atmosphere.shadows(config.shadows)
    this.film.resize(this.width, this.height, this.quality)
    this.shadowAge=1
    this.sinceResize = 0
    this.avg = 16
    this.samples = this.slowFrames = 0
  }
  configure() {
    const q = this.settings.quality === 'auto' ? this.fallback : this.settings.quality
    if (this.quality !== q || (!this.settings.dynamic && this.scale !== 1)) {
      this.quality = q
      this.scale = 1
      this.resize()
    }
  }
  /** Ignore loading stalls. Avoid reallocating targets in response to isolated bad frames. */
  sample(frameSeconds: number) {
    if (!this.settings.dynamic || frameSeconds > .19 || frameSeconds < .0015) return
    this.sinceResize += frameSeconds
    if (this.sinceResize < 1.25) return
    this.avg = this.avg * .957 + frameSeconds * 43
    this.samples++
    if (frameSeconds > .0204) this.slowFrames++
    if (this.samples < 60) return
    let next = this.scale
    if (this.slowFrames > 14 && this.avg > 20.1) next = Math.max(qualityConfig[this.quality].floor, next - (this.avg>31 ? .15 : .09))
    else if (this.slowFrames <= 2 && this.avg < 17.1 && this.sinceResize > 8) next = Math.min(1, next + .045)
    this.samples = this.slowFrames = 0
    if (Math.abs(this.scale - next) > .01) { this.scale = next; this.resize() }
  }
  render(camera: PerspectiveCamera, center: Vector3, world: Queries, dt: number) {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1)
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    this.renderer.info.reset()
    // Near-static scenes can reuse the directional depth map on a small GPU.
    // Rebuild immediately after travel, changes in view, or a long frame.
    const shadow=this.renderer.shadowMap
    this.shadowAge+=dt
    shadow.autoUpdate=this.quality!=='low'
    if (!shadow.autoUpdate && (dt===0 || this.shadowAge>=.06 ||
        this.shadowOrigin.distanceToSquared(center)>.14 || this.shadowEye.distanceToSquared(camera.position)>.22)) {
      shadow.needsUpdate=true
      this.shadowAge=0
      this.shadowOrigin.copy(center)
      this.shadowEye.copy(camera.position)
    }
    this.atmosphere.update(camera.position, center)
    this.state.storm = this.atmosphere.storm
    this.state.night = this.atmosphere.night
    this.state.glare = MathUtils.damp(this.state.glare, world.raycast(camera.position, sunDir, 190) ? 0 : 1-this.atmosphere.storm-this.atmosphere.night, 7, dt)
    this.mirror.render(this.renderer,this.scene,camera,this.quality==='ultra' && this.film.supportsFocus)
    this.film.draw(this.scene, camera, this.state, this.atmosphere.sun.shadow)
  }
  dispose() {
    this.mirror.dispose()
    this.atmosphere.dispose()
    this.film.dispose()
    this.renderer.dispose()
  }
}
