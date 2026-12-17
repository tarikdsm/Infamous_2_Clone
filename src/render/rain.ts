import {
  CustomBlending, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial,
  SrcAlphaFactor, ZeroFactor, type DataTexture,
} from 'three'
import type { CityLayout } from '../contracts.ts'
import type { Settings } from '../save.ts'
import { randomStream } from '../city/layout.ts'
import { rainLookup, rainShelters } from './rainField.ts'

const maximum=8200

// Both passes evaluate the same falling tip at the simulation time. Wrap a
// seed only beyond the faded volume. Changing camera or posing a photograph
// cannot drag the impact points around on the ground.
const flight=rainLookup+`
  uniform float waterLevel, clock, strength, reduced;
  attribute vec4 seed;
  const vec3 upwind=vec3(-rainWind.x,1.,-rainWind.y);
  void traceDrop(out vec3 tip, out float stop, out float speed, out bool splash){
    speed=16.5+5.*seed.w;
    float raw=seed.y*38.-speed*clock;
    float cycle=floor((raw-cameraPosition.y+19.)/38.);
    float y=raw-cycle*38.;
    vec2 cell=seed.xz*47.+mod(cycle,127.)*vec2(13.31,19.93);
    vec2 eye=cameraPosition.xz+rainWind*cameraPosition.y;
    vec2 q=cell-floor((cell-eye+23.5)/47.)*47.;
    tip=vec3(q.x,y,q.y)-vec3(rainWind.x,0.,rainWind.y)*y;
    uint hit=rainHit(q);
    stop=hit==0u?waterLevel:rainHeight(hit);
    splash=(hit&1u)!=0u;
  }
`

const streakVertex=flight+`
  varying vec3 streak;
  void main() {
    vec3 tip;
    float stop,speed;
    bool splash;
    traceDrop(tip,stop,speed,splash);
    // Shorten the final streak instead of drawing its tip through the roof.
    float tail=speed*(.013+.012*seed.z)*(1.-.29*reduced);
    float cut=max(0.,stop+.017-tip.y);
    vec3 delta=tip-cameraPosition;
    float d=length(delta);
    if(cut>=tail || d>21. || abs(delta.y)>18.5){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec3 ray=mat3(viewMatrix)*upwind;
    vec3 p=mat3(viewMatrix)*delta+ray*mix(cut,tail,position.y);
    // Orient the narrow strip normal to its projected direction, including
    // for a rolled camera and for an almost straight-down photograph.
    vec2 tangent=p.xy*ray.z-ray.xy*p.z;
    vec2 side=vec2(-tangent.y,tangent.x)*inversesqrt(max(.0001,dot(tangent,tangent)));
    p.xy+=side*position.x*(.0021+.00105*d)*(.83+.34*seed.x);
    float fade=smoothstep(.75,2.7,d)*(1.-smoothstep(7.,21.,d));
    fade*=1.-smoothstep(15.,18.5,abs(delta.y));
    streak=vec3(position.xy,fade*strength*(.32+.31*seed.w)*(1.-.34*reduced));
    gl_Position=projectionMatrix*vec4(p,1.);
  }
`
const streakFragment=`
  varying vec3 streak;
  void main() {
    float taper=(1.-streak.x*streak.x)*(1.-streak.y*.84);
    taper*=smoothstep(0.,.09,streak.y)*(1.-smoothstep(.79,1.,streak.y));
    gl_FragColor=vec4(.68,.86,1.,taper*streak.z);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const impactVertex=flight+`
  varying vec4 pattern;
  varying float opacity;
  void main(){
    vec3 tip;
    float stop,speed;
    bool splash;
    traceDrop(tip,stop,speed,splash);
    float age=(stop-tip.y)/speed;
    bool jet=position.z>.5;
    float life=age/(jet?.132+.042*seed.x:.31+.13*seed.z);
    if(!splash || life<0. || life>1. || cameraPosition.y<stop){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec3 impact=tip+upwind*(stop-tip.y);
    vec3 toEye=cameraPosition-impact;
    float d=length(toEye);
    float limit=jet?8.5:13.;
    if(d>limit){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    float size=.72+.43*seed.w;
    opacity=strength*(1.-smoothstep(.48*limit,limit,d))*(1.-life);
    impact.y+=.026;
    if(jet){
      // A short vertical fan above the surface. The spray disappears when
      // looking straight down but the horizontal wave remains in place.
      vec2 right=vec2(viewMatrix[0].x,viewMatrix[2].x);
      impact.xz+=right*position.x*.114*size;
      impact.y+=position.y*.129*size;
      opacity*=1.-smoothstep(.65,.96,toEye.y/max(.01,d));
    }else{
      impact.xz+=vec2(position.x,2.*position.y-1.)*(.162*size);
    }
    pattern=vec4(position.xy,life,position.z);
    gl_Position=projectionMatrix*viewMatrix*vec4(impact,1.);
  }
`
const impactFragment=`
  varying vec4 pattern;
  varying float opacity;
  float bead(vec2 p,vec2 center){
    vec2 dist=(p-center)*vec2(1.,.56);
    return 1.-smoothstep(.018,.094,length(dist));
  }
  void main(){
    float t=pattern.z;
    vec2 q=pattern.xy;
    float alpha;
    if(pattern.w>.5){
      float lift=4.*t*(1.-t);
      float drops=bead(q,vec2(-.69*t,.45*lift))+
        bead(q,vec2(.19*t,.82*lift))+bead(q,vec2(.76*t,.38*lift));
      alpha=.67*min(1.,drops);
    }else{
      vec2 radial=vec2(q.x,2.*q.y-1.);
      float r=length(radial);
      float aa=clamp(fwidth(r),.012,.23);
      float width=abs(r-(.08+.77*sqrt(t)));
      float crest=1.-smoothstep(.008,.055+aa,width);
      float reflection=abs(dot(radial,vec2(.42,.91)))/max(.001,r);
      alpha=(.096+.164*reflection)*crest/(1.+aa*5.);
    }
    gl_FragColor=vec4(.65,.87,1.08,opacity*alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function geometry(seed:InstancedBufferAttribute,impact:boolean){
  const g=new InstancedBufferGeometry()
  const corners=[-1,0,0, 1,0,0, 1,1,0, -1,1,0]
  const faces=[0,1,2,2,3,0]
  if(impact){
    corners.push(-1,0,1, 1,0,1, 1,1,1, -1,1,1)
    faces.push(4,5,6,6,7,4)
  }
  g.setIndex(faces)
  g.setAttribute('position',new Float32BufferAttribute(corners,3))
  g.setAttribute('seed',seed)
  g.instanceCount=maximum
  return g
}

export class Rain extends Group {
  readonly drops:Mesh<InstancedBufferGeometry,ShaderMaterial>
  readonly impacts:Mesh<InstancedBufferGeometry,ShaderMaterial>
  private settings?:Pick<Settings,'reduced'>
  private density=maximum
  private uniforms={
    shelters:{value:null as DataTexture|null},waterLevel:{value:-2.6},
    clock:{value:0},strength:{value:0},reduced:{value:0},
  }
  constructor(){
    super()
    this.visible=false
    this.name='Chuva'
    const random=randomStream(8635)
    const seed=new InstancedBufferAttribute(Float32Array.from({length:maximum*4},random),4)
    const mesh=(label:string,vertexShader:string,fragmentShader:string,impact:boolean)=>{
      const material=new ShaderMaterial({
        name:label,uniforms:this.uniforms,vertexShader,fragmentShader,
        transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
        // Film reserves the HDR target's alpha channel for wet pavement.
        blending:CustomBlending,blendSrc:SrcAlphaFactor,blendDst:OneMinusSrcAlphaFactor,
        blendSrcAlpha:ZeroFactor,blendDstAlpha:OneFactor,
      })
      const layer=new Mesh(geometry(seed,impact),material)
      layer.name=label
      layer.frustumCulled=false
      layer.renderOrder=impact?5:6
      return layer
    }
    this.drops=mesh('Gotas',streakVertex,streakFragment,false)
    this.impacts=mesh('Respingos',impactVertex,impactFragment,true)
    this.add(this.drops,this.impacts)
  }
  shelters(city:Pick<CityLayout,'solids'|'waterY'>,settings?:Pick<Settings,'reduced'>){
    const map=this.uniforms.shelters
    map.value?.dispose()
    this.settings=settings
    this.uniforms.waterLevel.value=city.waterY
    map.value=rainShelters(city)
    return map.value
  }
  quality(shadowSize:number){
    this.density=shadowSize>2048?maximum:shadowSize>=2048?5900:shadowSize>=1536?4100:2800
  }
  weather(time:number,amount:number){
    const u=this.uniforms
    this.visible=amount>.004 && !!u.shelters.value
    if(!this.visible)return
    const quiet=!!this.settings?.reduced
    u.strength.value=amount
    u.clock.value=time
    u.reduced.value=+quiet
    this.drops.geometry.instanceCount=quiet?Math.floor(this.density*.69):this.density
    this.impacts.visible=!quiet && this.density>=5900
    this.impacts.geometry.instanceCount=this.density
  }
  dispose(){
    this.uniforms.shelters.value?.dispose()
    this.uniforms.shelters.value=null
    for(const layer of [this.drops,this.impacts]){
      layer.geometry.dispose()
      layer.material.dispose()
    }
    this.clear()
    this.removeFromParent()
  }
}
