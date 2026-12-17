import {
  ACESFilmicToneMapping, MathUtils, PCFShadowMap, Scene, WebGLRenderer,
  type PerspectiveCamera, type Vector3,
} from 'three'
import type { Quality, Queries } from '../contracts.ts'
import type { Settings } from '../save.ts'
import { Film, type FilmState } from './film.ts'
import { Atmosphere, sunDir } from './sky.ts'

const qualityConfig = {
  low: { shadows: 1024, maxPixels: 1_100_000, floor: .68 },
  medium: { shadows: 1536, maxPixels: 1_600_000, floor: .7 },
  high: { shadows: 2048, maxPixels: 2_900_000, floor: .74 },
  ultra: { shadows: 3072, maxPixels: 4_500_000, floor: .78 },
}

export class Graphics {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly atmosphere = new Atmosphere(this.scene)
  readonly film: Film
  readonly state: FilmState = { damage: 0, speed: 0, time: 0, glare: 0 }
  readonly adapter: string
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
  constructor(canvas: HTMLCanvasElement, readonly settings: Settings) {
    this.renderer = new WebGLRenderer({
      canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false,
    })
    const r = this.renderer
    const ctx = r.getContext()
    const ext = ctx.getExtension('WEBGL_debug_renderer_info')
    this.adapter = ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2'
    this.fallback = /SwiftShader|llvmpipe/i.test(this.adapter) ? 'low' :
      /Intel.*UHD|Iris|Adreno|Mali|Vega [0-9]/i.test(this.adapter) ? 'medium' : 'high'
    this.quality = settings.quality === 'auto' ? this.fallback : settings.quality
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
    this.sinceResize = 0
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
    if (this.sinceResize < 2) return
    this.avg = this.avg * .957 + frameSeconds * 43
    this.samples++
    if (frameSeconds > .0204) this.slowFrames++
    if (this.samples < 75) return
    let next = this.scale
    if (this.slowFrames > 17 && this.avg > 20.1) next = Math.max(qualityConfig[this.quality].floor, next - .09)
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
    this.atmosphere.update(camera.position, center)
    this.state.glare = MathUtils.damp(this.state.glare, world.raycast(camera.position, sunDir, 190) ? 0 : 1-this.atmosphere.storm-this.atmosphere.night, 7, dt)
    this.film.draw(this.scene, camera, this.state)
  }
  dispose() {
    this.atmosphere.dispose()
    this.film.dispose()
    this.renderer.dispose()
  }
}
