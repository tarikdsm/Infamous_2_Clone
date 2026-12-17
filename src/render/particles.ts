import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh,
  Points, ShaderMaterial, Vector3,
} from 'three'
import type { Group } from 'three'

export type LightColor = readonly [number, number, number]
export const CYAN: LightColor = [.08, 1.72, 2.75]
export const ICE: LightColor = [.71, 1.75, 2.55]
export const GOLD: LightColor = [3, 1.3, .22]
export const RED: LightColor = [3.4, .16, .033]
const maxLines = 2850, maxPoints = 1350
const side = new Vector3(), view = new Vector3()
const tail = new Vector3(), lead = new Vector3()
const TAU = 2 * Math.PI

function dynamic(length: number, components: number) {
  return new BufferAttribute(new Float32Array(length * components), components).setUsage(DynamicDrawUsage)
}
function update(a: BufferAttribute, count: number) {
  a.clearUpdateRanges()
  if (count > 0) {
    a.addUpdateRange(0, count * a.itemSize)
    a.needsUpdate = true
  }
}

/** A single dynamic mesh for the cores, halos, trails, shock rings and secondary forks. */
export class Ribbons {
  brightness = 1
  private vertices = dynamic(maxLines * 4, 3)
  private colors = dynamic(maxLines * 4, 3)
  private geometry = new BufferGeometry()
  private material = new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    vertexShader: `
      attribute vec3 radiance;
      varying vec3 vLight;
      varying vec2 vUV;
      void main(){
        vLight=radiance;
        vUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 vLight;
      varying vec2 vUV;
      void main(){
        float d=abs(vUV.x);
        float core=1.-smoothstep(.03,.17,d);
        float corona=pow(max(0.,1.-d),3.);
        vec3 color=vLight*(core*1.7+corona*.72);
        color+=vec3(core*core*.38)*max(vLight.r,max(vLight.g,vLight.b));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  private count = 0
  private eye = new Vector3()
  private points = Array.from({length: 90}, () => new Vector3())
  private branch = new Vector3()
  private aux = new Vector3()
  private seed = 0

  constructor(group: Group) {
    this.material.forceSinglePass = true
    const idx = new Uint16Array(maxLines * 6)
    const uv = new Float32Array(maxLines * 8)
    for (let i = 0; i < maxLines; i++) {
      const k = i * 4
      idx.set([k,k+1,k+2,k+2,k+1,k+3], i*6)
      uv.set([-1,0,1,0,-1,1,1,1], i*8)
    }
    this.geometry.setAttribute('position', this.vertices)
    this.geometry.setAttribute('radiance', this.colors)
    this.geometry.setAttribute('uv', new BufferAttribute(uv,2))
    this.geometry.setIndex(new BufferAttribute(idx,1))
    this.geometry.setDrawRange(0,0)
    const mesh = new Mesh(this.geometry, this.material)
    mesh.frustumCulled = false
    mesh.renderOrder = 12
    group.add(mesh)
  }
  begin(eye: Vector3) { this.count = 0; this.eye.copy(eye) }
  segment(a: Vector3, b: Vector3, width: number, color: LightColor, power: number, taper = 1) {
    power*=this.brightness
    if (this.count === maxLines || power <= .0001) return
    const i = this.count++ * 4
    view.subVectors(this.eye, a)
    side.subVectors(b, a).cross(view).normalize().multiplyScalar(width)
    const {x,y,z} = side
    this.vertices.setXYZ(i,   a.x-x, a.y-y, a.z-z)
    this.vertices.setXYZ(i+1, a.x+x, a.y+y, a.z+z)
    this.vertices.setXYZ(i+2, b.x-x*taper, b.y-y*taper, b.z-z*taper)
    this.vertices.setXYZ(i+3, b.x+x*taper, b.y+y*taper, b.z+z*taper)
    for (let k = 0; k < 4; k++) this.colors.setXYZ(i+k,color[0]*power,color[1]*power,color[2]*power)
  }
  private noise() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296 - .5
  }
  bolt(a: Vector3, b: Vector3, width: number, power: number, color: LightColor, seed: number, fork = true) {
    this.seed = seed
    const distance = a.distanceTo(b)
    if (distance < .008 || power <= .01) return
    const n = Math.min(87, 4 + Math.ceil(distance * 3.4))
    const amplitude = Math.min(.93, distance * .235)
    const points = this.points
    points[0].copy(a)
    points[n].copy(b)
    this.aux.set(0,0,0)
    for (let i = 1; i < n; i++) {
      const t = i/n
      const fade = Math.sin(Math.PI * t) ** .6 * amplitude
      this.aux.set(this.aux.x * .63 + this.noise()*.53, this.aux.y * .63 + this.noise()*.53, this.aux.z * .63 + this.noise()*.53)
      points[i].lerpVectors(a,b,t).addScaledVector(this.aux,fade)
    }
    for (let i = 1; i <= n; i++) {
      const p = points[i-1], q = points[i]
      const w = width * (.91 + this.noise() * .32)
      this.segment(p, q, w, color, power)
      if (fork && n>6 && i>1 && i<n && this.noise()>.27) {
        this.branch.copy(q)
        for (let j=0;j<4;j++) {
          this.aux.copy(this.branch)
          this.branch.x += (q.x-p.x)*.58 + this.noise()*amplitude*.88
          this.branch.y += (q.y-p.y)*.58 + this.noise()*amplitude*.88
          this.branch.z += (q.z-p.z)*.58 + this.noise()*amplitude*.88
          this.segment(this.aux, this.branch, w * (.68-j*.12), color, power * (.66-j*.13),.68)
        }
      }
    }
  }
  ring(pos: Vector3, radius: number, width: number, power: number, color: LightColor, wave: number, jitter = .025) {
    const steps = Math.max(20, Math.min(88,Math.ceil(radius * 20)))
    for (let i=0;i<=steps;i++) {
      const t = i/steps*TAU
      const r = radius + Math.sin(t * 11 + wave) * jitter
      this.aux.set(pos.x+Math.cos(t)*r,pos.y+.11+jitter*Math.sin(t*9+wave),pos.z+Math.sin(t)*r)
      if (i) this.segment(this.branch,this.aux,width,color,power)
      this.branch.copy(this.aux)
    }
  }
  finish() {
    update(this.vertices,this.count*4)
    update(this.colors,this.count*4)
    this.geometry.setDrawRange(0,this.count*6)
  }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}

const rng = () => Math.random() * 2 - 1
export class Particles {
  brightness = 1
  private pos = dynamic(maxPoints, 3)
  private glow = dynamic(maxPoints, 4)
  private geo = new BufferGeometry()
  private mat = new ShaderMaterial({
    uniforms: { height: { value: 800 } },
    blending: AdditiveBlending, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float height;
      attribute vec4 glow;
      varying vec3 rgb;
      void main(){
        vec4 viewPos = modelViewMatrix * vec4(position,1.);
        rgb = glow.rgb;
        gl_PointSize = clamp(glow.w * height * projectionMatrix[1][1] / max(.35,-2.*viewPos.z),1.,265.);
        gl_Position = projectionMatrix * viewPos;
      }
    `,
    fragmentShader: `
      varying vec3 rgb;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        float glow=exp(-4.9*d)*.45+exp(-19.*d)*.55+exp(-65.*d);
        gl_FragColor=vec4(rgb*glow*(1.-smoothstep(.6,1.,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  private sparks = Array.from({length: 900}, () => ({
    p: new Vector3(), v: new Vector3(), color: CYAN,
    life: 0, duration: 1, width: .05, gravity: 0, streak: false,
  }))
  private cursor = 0
  private count = 0
  constructor(group: Group) {
    this.geo.setAttribute('position', this.pos)
    this.geo.setAttribute('glow', this.glow)
    this.geo.setDrawRange(0,0)
    const mesh = new Points(this.geo,this.mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 13
    group.add(mesh)
  }
  clear() { for (const p of this.sparks) p.life = 0 }
  begin(height: number) { this.count = 0; this.mat.uniforms.height.value = height }
  light(p: Vector3, diameter: number, color: LightColor, intensity: number) {
    if (this.count >= maxPoints) return
    intensity*=this.brightness
    const i = this.count++
    this.pos.setXYZ(i,p.x,p.y,p.z)
    this.glow.setXYZW(i,color[0]*intensity, color[1]*intensity, color[2]*intensity,diameter)
  }
  /** Scatter a pickup around the rider, leaving the centre of the frame open. */
  pickup(center:Vector3) {
    const count=this.brightness>.5?30:12
    for(let i=0;i<count;i++) {
      const s=this.sparks[this.cursor++ % this.sparks.length]
      const a=(i+.36*rng())*TAU/count,x=Math.cos(a),z=Math.sin(a)
      const reach=.69+.16*rng(),speed=3.9+1.72*rng()
      s.p.set(x*reach,.13+.12*rng(),z*reach).add(center)
      s.v.set(speed*x,1.86+1.07*rng(),speed*z)
      s.gravity=6.4
      s.width=.081+.027*rng()
      s.streak=i%3!==0
      s.color=s.streak?GOLD:ICE
      s.duration=s.life=.43+.16*rng()
    }
  }
  burst(from: Vector3, count: number, speed: number, color: LightColor, duration = .38, size = .109, gravity = 12, bias?: Vector3) {
    for (let i=0;i<count;i++) {
      const s = this.sparks[this.cursor++ % this.sparks.length]
      s.p.copy(from)
      s.v.set(rng(),rng()+.47,rng()).normalize().multiplyScalar(speed * (.7+rng()*.5))
      if (bias) s.v.add(bias)
      s.color = color
      s.duration = s.life = duration * (1+rng()*.56)
      s.gravity = gravity
      s.streak = speed > 3 && i % 3 !== 0
      s.width = size * (1+rng()*.46)
    }
  }
  finish(dt: number, lines: Ribbons) {
    for (const s of this.sparks) {
      if (s.life <= 0) continue
      s.life -= dt
      const decay = Math.max(0, s.life / s.duration)
      s.v.y -= dt * s.gravity
      s.p.addScaledVector(s.v,dt)
      if (s.streak) {
        tail.copy(s.p).addScaledVector(s.v,-.033)
        lead.copy(s.p)
        lines.segment(lead,tail,s.width*.43,s.color,decay*1.9,.06)
      }
      this.light(s.p,s.width*(1+decay),s.color,1.22*decay)
    }
    update(this.pos,this.count)
    update(this.glow,this.count)
    this.geo.setDrawRange(0,this.count)
  }
  dispose() { this.geo.dispose(); this.mat.dispose() }
}
