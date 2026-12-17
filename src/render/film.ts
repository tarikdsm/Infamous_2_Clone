import {
  DepthTexture, HalfFloatType, LinearFilter, ShaderMaterial, UnsignedIntType, Vector2,
  Vector3, WebGLRenderTarget, type DirectionalLightShadow, type Object3D, type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { Quality } from '../contracts.ts'
import { sunDir } from './sky.ts'
import { reflectionShader } from './reflections.ts'
import { LocalOcclusion, occlusionShader } from './occlusion.ts'
import { rainShelters, sceneShelters } from './rainField.ts'
import { sunlightShader } from './sunlight.ts'

const screen = `
varying vec2 tex;
void main() { tex=uv; gl_Position=vec4(position.xy,0.,1.); }
`

// Kawase downsampling keeps the halo from becoming a costly full-resolution blur.
const down = `
varying vec2 tex;
uniform sampler2D image;
uniform vec2 stride;
uniform float first;
#ifdef SUNLIGHT
${sunlightShader}
#endif
void main() {
  vec3 s = texture2D(image, tex + stride).rgb + texture2D(image, tex - stride).rgb
    + texture2D(image, tex + vec2(stride.x,-stride.y)).rgb + texture2D(image,tex + vec2(-stride.x,stride.y)).rgb;
  s *= .25;
  if (first > .5) {
    float value = max(max(s.r,s.g),s.b);
    s *= smoothstep(.65,2.1,value);
    s = min(s,vec3(6.));
  }
  float scatter=0.;
  #ifdef SUNLIGHT
    scatter=sunlitAir(tex);
  #endif
  gl_FragColor = vec4(s,scatter);
}
`

const compose = `
varying vec2 tex;
uniform sampler2D image, depthMap, nearBlur, midBlur, farBlur;
uniform vec2 pixel;
uniform vec2 distanceRange;
uniform vec2 lens;
uniform vec3 sunSpot;
uniform float effects;
uniform float damage;
uniform float speed;
uniform float aspect;
uniform float time;
float lum(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
float viewDistance(vec2 loc) {
  float n = distanceRange.x, f = distanceRange.y;
  return (n * f) / (f - textureLod(depthMap, loc, 0.).r * (f - n));
}
float rand(vec2 p) {
  return fract(52.982 * fract(dot(p, vec2(.06711056,.00583715))));
}
${reflectionShader}
${occlusionShader}
// Pairwise horizon estimate. Opposing taps cancel depth changes from a flat, sloping surface.
float contact(vec2 p, float z) {
  if(z > 53. || effects < 1.5) return 1.;
  float turn = rand(gl_FragCoord.xy) * 3.14159;
  vec2 dir = vec2(cos(turn),sin(turn));
  float sum = 0.;
  for(int i=0; i<5; i++){
    float r = .12 + float(i) * .165;
    vec2 off = dir * vec2(1./aspect,1.) * min(.036, .35*r/z);
    vec2 dif = vec2(z-viewDistance(p+off), z-viewDistance(p-off));
    vec2 ao = clamp((dif - .019 - .027*r) / (.38*r),-1.,1.)
      * (1.-smoothstep(vec2(.66*r), vec2(1.9*r), abs(dif)));
    sum += max(ao.x + ao.y, 0.);
    dir = mat2(.362,.932,-.932,.362) * dir;
  }
  return 1. - min(.33,sum * .072) * (1.-smoothstep(27.,53.,z));
}
vec4 blur4(sampler2D source, vec2 p, vec2 d){
  return .25 * (texture2D(source,p+vec2(d.x,0.)) + texture2D(source,p-vec2(d.x,0.))
    + texture2D(source,p+vec2(0.,d.y)) + texture2D(source,p-vec2(0.,d.y)));
}
vec3 edgeAA(vec2 p, vec3 center) {
  vec3 ne = texture2D(image,p + pixel * vec2(1.,1.)).rgb;
  vec3 sw = texture2D(image,p + pixel * vec2(-1.,-1.)).rgb;
  vec3 nw = texture2D(image,p + pixel * vec2(-1.,1.)).rgb;
  vec3 se = texture2D(image,p + pixel * vec2(1.,-1.)).rgb;
  vec4 l = sqrt(max(vec4(0.),vec4(lum(ne),lum(sw),lum(nw),lum(se))));
  float high = max(max(l.x,l.y),max(l.z,l.w));
  float low = min(min(l.x,l.y),min(l.z,l.w));
  if(high-low < max(.042,.147*high)) return center;
  vec2 d = vec2(l.z+l.x-l.y-l.w, l.z+l.y-l.x-l.w);
  float m = max(abs(d.x),abs(d.y));
  if(m<.003) return center;
  d *= pixel * (.57 / m);
  return center * .4 + .3 * (texture2D(image,p+d).rgb + texture2D(image,p-d).rgb);
}
// A small disk of confusion in a frozen photo. Weight samples by depth
// so background lights do not leak over the silhouette in focus.
vec3 photoFocus(vec2 p, float z, vec3 original) {
  if (lens.y<=0.) return original;
  float blur = smoothstep(.048,.67,abs(1.-lens.x/max(.12,z))) * lens.y;
  if (blur<.015) return original;
  vec3 sum=original;
  float weight=1.;
  vec2 dir=vec2(0.,1.);
  for(int i=0;i<22;i++){
    float r = sqrt((float(i)+.4)/22.);
    vec2 coord=p + dir * vec2(1./aspect,1.) * (.013*r*blur);
    float depth=viewDistance(coord);
    vec3 sampleLight=textureLod(image,coord,0.).rgb;
    float nearObject=1.-smoothstep(.06,.25,abs(1.-depth/z));
    float w=nearObject*(1.+min(1.5,lum(sampleLight)));
    weight+=w;
    sum+=sampleLight*w;
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  return sum/weight;
}
void main() {
  vec2 p = tex;
  vec2 uv = p-.5;
  vec4 source = texture2D(image,p);
  vec3 c = source.rgb;
  float dist = viewDistance(p);
  if(effects < 2.5) c = edgeAA(p,c);
  // Keep the new contact term off the reflected light and bloom.
  if(pixelAngle > 0.) c *= localLight(dist,c);
  c = roadReflection(c,p,dist,1.-source.a);
  if(pixelAngle <= 0.) c *= contact(p,dist);
  c = photoFocus(p,dist,c);
  vec4 closeLight = blur4(nearBlur,p,pixel*2.7);
  vec3 halo = closeLight.rgb*.17 + blur4(midBlur,p,pixel*6.1).rgb*.12 + blur4(farBlur,p,pixel*13.).rgb*.12;
  c += halo + vec3(1.,.655,.312)*closeLight.a;
  if (sunSpot.z > 0.) {
    vec2 ds = (p - sunSpot.xy) * vec2(aspect,1.);
    float d = length(ds);
    float glare = .13 * exp(-d*3.1) + .09 * exp(-abs(ds.y)*110.-d*2.5);
    c += vec3(1.,.68,.31)*glare*sunSpot.z;
  }
  float edge = dot(uv,uv);
  if(speed > .1) {
    vec2 dr = uv * speed * edge * .075;
    vec3 tail = .5*(texture2D(image, p - dr).rgb + texture2D(image, p - dr * 1.72).rgb);
    c = mix(c,tail,speed*smoothstep(.04,.36,edge)*.46);
  }
  // A cool toe, softer highlights and a restrained vignette preserve the cyan guide lines.
  c = max(c,vec3(.0));
  c *= vec3(1.045,1.0,.967);
  float shadow = 1.-smoothstep(.0,.29,lum(c));
  c = mix(c,c*vec3(.79,1.0,1.15)+vec3(.001,.0035,.006),shadow*.84);
  c *= 1.0 - smoothstep(.06,.56,edge)*.31;
  c = mix(vec3(lum(c)),c,1.094);
  c = mix(c,vec3(.92,.047,.018),damage * smoothstep(.07,.56,edge)*.78);
  gl_FragColor=vec4(max(vec3(0.),c),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (rand(gl_FragCoord.xy + fract(time)*241.)-.5)*.009;
}
`

export type FilmState = { damage: number; speed: number; time: number; glare: number; storm?: number; night?: number }
function target(depth: boolean) {
  const dst = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: depth, minFilter: LinearFilter, magFilter: LinearFilter })
  if (depth) dst.depthTexture = new DepthTexture(1, 1, UnsignedIntType)
  return dst
}

export class Film {
  private emptyShelters=rainShelters({solids:[]})
  private hdr = target(true)
  private occlusion = new LocalOcclusion(screen,this.hdr)
  private pyramid = [target(false), target(false), target(false)]
  private filter = new ShaderMaterial({
    uniforms: { image: { value: this.hdr.texture }, stride: { value: new Vector2() }, first: { value: 0 } },
    vertexShader: screen, fragmentShader: down, depthWrite: false, depthTest: false, toneMapped: false,
  })
  private scattering=new ShaderMaterial({
    defines:{SUNLIGHT:1},
    uniforms:{
      ...this.filter.uniforms,
      occluders:{value:null}, surfaceDepth:{value:this.hdr.depthTexture},
      worldToShadow:{value:null}, fromView:{value:null}, fromClip:{value:null},
      sunDirection:{value:sunDir}, daylight:{value:1},
    },
    vertexShader:screen, fragmentShader:down, depthTest:false, depthWrite:false, toneMapped:false,
  })
  private output = new ShaderMaterial({
    uniforms: {
      image: { value: this.hdr.texture }, depthMap: { value: this.hdr.depthTexture },
      nearBlur: { value: this.pyramid[0].texture }, midBlur: { value: this.pyramid[1].texture },
      farBlur: { value: this.pyramid[2].texture }, pixel: { value: new Vector2() }, effects: { value: 2 },
      distanceRange: { value: new Vector2() }, sunSpot: { value: new Vector3() }, damage: { value: 0 },
      speed: { value: 0 }, aspect: { value: 1 }, time: { value: 0 },
      rainNight: { value: new Vector2() }, tanHalfFov: { value: new Vector2() }, viewToWorld: { value: null },
      shelters: { value: this.emptyShelters },
      contactMap:this.occlusion.map, pixelAngle:this.occlusion.pixelAngle,
      lens: { value: new Vector2() },
    },
    vertexShader: screen, fragmentShader: compose, depthTest: false, depthWrite: false,
  })
  private quad = new FullScreenQuad(this.output)
  private direct = false
  private sun = new Vector3()
  private front = new Vector3()
  constructor(private renderer: WebGLRenderer) {}

  get supportsFocus() { return !this.direct }
  setFocus(distance: number, strength: number) {
    this.output.uniforms.lens.value.set(distance,strength)
  }

  /** Start shader work for the same color output used by draw. The GL target
   * is only borrowed while issuing the compile, never while awaiting the GPU. */
  compile(scene: Scene, camera: PerspectiveCamera, caster?: Object3D) {
    const gl=this.renderer, restore=gl.getRenderTarget(), fog=scene.fog
    try {
      gl.setRenderTarget(this.direct ? null : this.hdr)
      const main=gl.compileAsync(scene,camera)
      if(!caster||this.direct)return main
      // Shadow draws use the city's light setup but no scene fog. The third
      // argument borrows the lights while compiling only the detached caster.
      scene.fog=null
      return Promise.all([main,gl.compileAsync(caster,camera,scene)])
    } finally {
      scene.fog=fog
      gl.setRenderTarget(restore)
    }
  }

  resize(w: number, h: number, quality: Quality) {
    const gl = this.renderer
    this.direct = quality === 'low' || !gl.extensions.has('EXT_color_buffer_float')
    const fx = this.output.uniforms
    fx.effects.value = quality === 'ultra' ? 3 : quality === 'high' ? 2 : 1
    const samples = quality === 'ultra' ? Math.min(4, gl.capabilities.maxSamples)
      : quality === 'high' ? Math.min(2, gl.capabilities.maxSamples) : 0
    if (this.hdr.samples !== samples) {
      this.hdr.dispose()
      this.hdr.samples = samples
    }
    this.hdr.setSize(this.direct ? 1 : w, this.direct ? 1 : h)
    this.occlusion.resize(w,h,!this.direct && quality==='ultra')
    for (let i = 0; i < 3; i++) {
      const scale = [3, 6, 12][i]
      this.pyramid[i].setSize(this.direct ? 1 : Math.ceil(w/scale), this.direct ? 1 : Math.ceil(h/scale))
    }
    fx.pixel.value.set(1/w, 1/h)
  }

  draw(scene: Scene, camera: PerspectiveCamera, state: FilmState, shadow?: DirectionalLightShadow) {
    const gl = this.renderer
    if (this.direct) {
      gl.setRenderTarget(null)
      gl.render(scene, camera)
      return
    }
    gl.setRenderTarget(this.hdr)
    gl.render(scene, camera)
    // The wardrobe uses a separate scene without the city's sun shadow.
    this.occlusion.draw(gl,this.quad,camera,!!shadow)
    // Borrow the alpha of the first bloom level. No additional framebuffer
    // or scene pass is needed, and the studio can use its own lighting.
    const daylight=1-(state.storm??0)-(state.night??0)
    const scatter=daylight>.005 && this.output.uniforms.effects.value>2.5 && shadow?.map?.depthTexture
    if (scatter) {
      const s=this.scattering.uniforms
      s.occluders.value=scatter
      s.worldToShadow.value=shadow!.matrix
      s.fromClip.value=camera.projectionMatrixInverse
      s.fromView.value=camera.matrixWorld
      s.daylight.value=daylight
    }
    let prev = this.hdr
    for (const target of this.pyramid) {
      this.quad.material=prev===this.hdr && scatter ? this.scattering : this.filter
      const f = this.filter.uniforms
      f.image.value = prev.texture
      f.first.value = +(prev === this.hdr)
      f.stride.value.set(.94 / prev.width, .94 / prev.height)
      gl.setRenderTarget(target)
      this.quad.render(gl)
      prev = target
    }
    const u = this.output.uniforms
    const spot = this.sun.copy(sunDir).multiplyScalar(200).add(camera.position).project(camera)
    u.sunSpot.value.set(spot.x * .5 + .5, spot.y * .5 + .5, camera.getWorldDirection(this.front).dot(sunDir) > .3 ? state.glare : 0)
    u.distanceRange.value.set(camera.near, camera.far)
    u.aspect.value = camera.aspect
    u.damage.value = state.damage
    u.speed.value = state.speed
    u.time.value = state.time
    u.rainNight.value.set(state.storm ?? 0, state.night ?? 0)
    u.shelters.value=sceneShelters.get(scene) ?? this.emptyShelters
    const projection = camera.projectionMatrix.elements
    u.tanHalfFov.value.set(1/projection[0],1/projection[5])
    u.viewToWorld.value = camera.matrixWorld
    this.quad.material = this.output
    gl.setRenderTarget(null)
    this.quad.render(gl)
  }
  dispose() {
    this.emptyShelters.dispose()
    this.occlusion.dispose()
    this.hdr.dispose()
    for (const level of this.pyramid) level.dispose()
    this.quad.dispose()
    this.filter.dispose()
    this.scattering.dispose()
    this.output.dispose()
  }
}
