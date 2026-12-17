import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, type Vector3 } from 'three'

const count = 74
const lifetime = 1.64
const sample = 1/40

/** A strip stamped along the actual water contacts. Each pair of vertices
 * propagates outwards as it ages, even after a jump or change of direction. */
export class Wake {
  private readonly geometry = new BufferGeometry()
  private readonly positions = new BufferAttribute(new Float32Array(count*6),3).setUsage(DynamicDrawUsage)
  private readonly stream = new BufferAttribute(new Float32Array(count*8),4).setUsage(DynamicDrawUsage)
  private readonly ids = new BufferAttribute(new Uint16Array(count*6),1).setUsage(DynamicDrawUsage)
  private readonly knots = Array.from({length:count},()=>({x:0,z:0,dx:0,dz:0,speed:0,time:0,join:false}))
  private start=0
  private n=0
  private last=-Infinity
  private continuous=false
  private material=new ShaderMaterial({
    side:DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true,
    uniforms:{clock:{value:0},strength:{value:1}},
    vertexShader:`
      attribute vec4 stream;
      varying vec4 section;
      varying vec2 world;
      void main() {
        section=stream;
        world=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec4 section;
      varying vec2 world;
      uniform float clock, strength;
      float hash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1031,.1049,.0973));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float froth(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        float side=abs(section.x), age=section.y;
        float a=froth(world*2.06+clock*vec2(.48,-.36));
        float b=froth(world*9.76-clock*vec2(.34,.71));
        float grain=a*.64+b*.36;
        float v=abs(side-(.43+age*.27)-.23*(a-.5));
        float shoulder=1.-smoothstep(.025,.29,v);
        float mist=1.-smoothstep(.2,.89,side);
        float bleed=smoothstep(.13,.84,grain+.47*shoulder+.21*mist-.32*age);
        float bubbles=smoothstep(.42,.74,grain+.27*shoulder-.17*age);
        float alpha=bleed*(1.-smoothstep(.72,1.,side))*(1.-age)*section.z;
        float light=shoulder*(1.-smoothstep(0.,.36,age));
        vec3 surf=mix(vec3(.022,.34,.36),vec3(.88,1.13,1.09),bubbles);
        surf+=vec3(.04,.97,1.37)*light*strength;
        gl_FragColor=vec4(surf,alpha*.91);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  readonly mesh = new Mesh(this.geometry,this.material)

  constructor() {
    this.geometry.setAttribute('position',this.positions)
    this.geometry.setAttribute('stream',this.stream)
    this.geometry.setIndex(this.ids)
    this.mesh.name='Espuma da baía'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=3
    this.clear()
  }
  clear() {
    this.n=this.start=0
    this.continuous=false
    this.last=-Infinity
    this.mesh.visible=false
    this.geometry.setDrawRange(0,0)
  }
  update(time:number,level:number,at:Vector3,velocity:Vector3,skimming:boolean,strength:number) {
    while(this.n && time-this.knots[this.start].time>=lifetime) {
      this.start=(this.start+1)%count
      this.n--
    }
    const speed=Math.hypot(velocity.x,velocity.z)
    if(!skimming || speed<1.3) this.continuous=false
    else if(time-this.last>=sample && this.n<count) {
      const old=this.knots[(this.start+this.n+count-1)%count]
      const k=this.knots[(this.start+this.n++)%count]
      k.dx=-velocity.z/speed
      k.dz=velocity.x/speed
      // Do not bridge separate runs at a jump, warp or reversal.
      k.join=this.continuous && this.n>1 && time-this.last<.15 &&
        k.dx*old.dx+k.dz*old.dz>.27 && (at.x-old.x)**2+(at.z-old.z)**2<10
      k.x=at.x
      k.z=at.z
      k.speed=Math.min(1,speed/19)
      k.time=this.last=time
      this.continuous=true
    }
    this.mesh.visible=this.n>1
    if(!this.mesh.visible) return
    this.material.uniforms.clock.value=time
    this.material.uniforms.strength.value=strength
    let cursor=0
    for(let i=0;i<this.n;i++){
      const k=this.knots[(this.start+i)%count]
      const age=(time-k.time)/lifetime
      const radius=.56+(1.16+k.speed*3.7)*Math.pow(age,.75)
      const j=i*2
      for(let v=0;v<2;v++) {
        const sign=v*2-1,r=sign*radius
        this.positions.setXYZ(j+v,k.x+k.dx*r,level+.029,k.z+k.dz*r)
        this.stream.setXYZW(j+v,sign,age,Math.min(1,k.speed*1.83),0)
      }
      if(!i || !k.join) continue
      for(const offset of [-2,-1,0,0,-1,1]) this.ids.setX(cursor++,j+offset)
    }
    this.geometry.setDrawRange(0,cursor)
    this.positions.needsUpdate=this.stream.needsUpdate=this.ids.needsUpdate=true
  }
  dispose() {
    this.material.dispose()
    this.geometry.dispose()
  }
}
