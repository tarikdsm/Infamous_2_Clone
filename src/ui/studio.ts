import {
  Color, DirectionalLight, FogExp2, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, RingGeometry, Scene, ShaderMaterial, Vector3
} from 'three'
import type { Graphics } from '../render/index.ts'
import { conductor } from './conductor.ts'
import { Rehearsal } from './rehearsal.ts'
import { createHero } from '../hero/index.ts'
import type { Palette } from '../contracts.ts'
import type { FaceStyle, HeadStyle, Pattern } from '../wardrobe.ts'

export const suits = [
  {id:'ambar',name:'Âmbar',color:'#ffad0c'},
  {id:'mare',name:'Maré',color:'#18d1bb'},
  {id:'brasa',name:'Brasa',color:'#ef3a41'},
  {id:'nevoa',name:'Névoa',color:'#d5ebff'},
] as const

/** A second scene shares the renderer, film and lighting environment with the city. */
export class Studio {
  private scene = new Scene()
  private camera = new PerspectiveCamera(34,1,.05,28)
  private hero = createHero()
  readonly motion = new Rehearsal()
  private stand=new Group()
  private rail=conductor()
  private subject=new Vector3()
  private lift=0
  private center=new Vector3()
  private state = {damage:0, speed:0, time:0, glare:0}
  private yaw = .48
  private close = 0
  private selected?: Palette
  private face = 0
  private outfitZoom = false
  private headZoom = true
  portrait = false
  rotation = .48
  get zoom() { return this.portrait ? this.headZoom : this.outfitZoom }
  set zoom(value:boolean) {
    if(this.portrait) this.headZoom=value
    else this.outfitZoom=value
  }
  reset() {
    this.portrait=this.outfitZoom=false
    this.headZoom=true
    this.face=this.close=0
    this.rotation=this.yaw=.48
    this.motion.reset()
    this.center.set(0,0,0)
    this.lift=0
  }
  constructor(private graphics: Graphics) {
    const s = this.scene
    s.background=new Color(0x0c2833)
    s.fog=new FogExp2(0x112731,.081)
    s.environment=graphics.scene.environment
    s.environmentIntensity=.26
    const ambient = new HemisphereLight(0xc3e7ff,0xffdabe,1.39)
    const sun = new DirectionalLight(0xffdda4,3.1)
    sun.position.set(3.2,4.5,-4)
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-2.1,right:2.1,top:4.38,bottom:-1.8,near:.1,far:14})
    sun.shadow.mapSize.set(1024,1024)
    sun.shadow.normalBias=.006
    sun.shadow.bias=-.0002
    const rim=new DirectionalLight(0x48eaff,4.8)
    rim.position.set(-1,1,2.33)
    const fill=new DirectionalLight(0xc2e6fb,.98)
    fill.position.set(-1.83,1.1,-2)
    const softbox = new Mesh(new PlaneGeometry(16,10),new ShaderMaterial({
      vertexShader:`varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader:`
        varying vec3 v;
        void main() {
          vec2 p=v.xy;
          vec3 cyan = vec3(.055,.195,.257)*exp(-.395*length(p));
          vec3 warm = vec3(.076,.029,.008)*exp(-.52*distance(p,vec2(1.,.2)));
          float slit = 1. - smoothstep(.001,.004,abs(fract(p.x-p.y*.25)-.5));
          gl_FragColor=vec4((vec3(.003,.009,.018)+cyan+warm)*(.8+.12*slit),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    }))
    softbox.position.set(0,1.46,2.83)
    softbox.rotation.y=Math.PI
    const floor = new Mesh(new PlaneGeometry(50,50),new MeshStandardMaterial({color:0x2a4045,roughness:.56,metalness:.49}))
    floor.rotation.x=-Math.PI/2
    floor.receiveShadow=true
    for (const [r,w,color] of [[.69,.013,0xffae0e],[.74,.003,0x78bcc2],[1.2,.004,0x558497],[1.29,.014,0x283e4d]]) {
      const band = new Mesh(new RingGeometry(r,r+w,120),new MeshBasicMaterial({color}))
      band.rotation.x=-Math.PI/2
      band.position.y=.002
      s.add(band)
    }
    this.stand.add(this.hero.root,this.rail)
    s.add(floor,softbox,ambient,sun,rim,fill,this.stand)
  }
  wear(palette: Palette, pattern: Pattern, head: HeadStyle, face: FaceStyle='mascara') {
    if (palette!==this.selected) this.hero.setPalette(palette)
    this.hero.setPattern(pattern)
    this.hero.setHeadStyle(head)
    this.hero.setFaceStyle(face)
    this.selected=palette
  }
  prepare() {
    return this.graphics.film.compile(this.scene,this.camera)
  }
  frame(dt: number) {
    const g=this.graphics, cam=this.camera
    this.close=MathUtils.damp(this.close,+this.zoom,9,dt)
    this.face=MathUtils.damp(this.face,+(this.portrait && this.zoom),9,dt)
    this.yaw=MathUtils.damp(this.yaw,this.rotation,17,dt)
    const {motion}=this
    // Rotate the platform rather than steering the character. Inspecting
    // a profile must not bank the runner or tug the cloth in a held frame.
    this.stand.rotation.y=this.yaw
    if(motion.advance(dt)) {
      this.rail.visible=motion.pose.mode==='wire'
      this.hero.root.position.y=motion.height
      this.hero.update(dt*motion.rate,motion.pose)
      this.state.time+=dt
    }
    this.hero.sockets.head.getWorldPosition(this.subject)
    this.subject.y-=motion.height+1.58
    const dip=this.subject.y
    this.subject.multiplyScalar(this.face)
    if(motion.pose.roll!==undefined) this.subject.y+=.82*dip*(this.close-this.face)
    this.center.lerp(this.subject,1-Math.exp(-dt*15))
    this.lift=MathUtils.damp(this.lift,motion.height,48,dt)
    const {innerWidth:w,innerHeight:h}=window
    const tight=w/h<1.14
    cam.fov=(tight?41:35)-this.close*17-this.face*(tight?2:5.4)
    // Keep both sides of the hood visible in a narrow split-screen window.
    if(w/h<.52) cam.fov=2*Math.atan(Math.tan(cam.fov*Math.PI/360)*.52*h/w)*180/Math.PI
    const shift=this.center
    const lift=this.lift+shift.y
    cam.position.set(shift.x,1.06+this.close*.49+lift,-3.57+this.close*.6+shift.z)
    cam.lookAt(shift.x,.832+this.close*.538+this.face*.143+lift,shift.z)
    cam.setViewOffset(w,h,-w*(tight?.218:.174),0,w,h)
    g.renderer.info.reset()
    g.renderer.shadowMap.autoUpdate=true
    g.film.draw(this.scene,cam,this.state)
  }
  dispose() {
    this.hero.dispose()
    this.stand.remove(this.hero.root)
    this.scene.traverse(o => {
      if(o instanceof Mesh) { o.geometry.dispose(); o.material.dispose() }
      if(o instanceof DirectionalLight) o.dispose()
    })
    this.scene.clear()
  }
}
