import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Vector3 } from 'three'

const count = 74
const lifetime = 1.64
const sample = 1/40

/** A strip stamped along the actual water contacts. Each pair of vertices
 * propagates outwards as it ages, even after a jump or change of direction. */
export class Wake {
  private readonly geometry = new BufferGeometry()
  private readonly positions = new BufferAttribute(new Float32Array(count*6),3).setUsage(DynamicDrawUsage)
  private readonly stream = new BufferAttribute(new Float32Array(count*6),3).setUsage(DynamicDrawUsage)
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
      attribute vec3 stream;
      varying vec3 section;
      varying vec2 world;
      void main() {
        section=stream;
        world=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 section;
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
        float closeUp=1.-smoothstep(.012,.072,length(fwidth(world)));
        float lace=froth(world*29.76+clock*vec2(.63,-.86)+vec2(a,b)*.74);
        float grain=.49*a+.32*b+.19*mix(.5,lace,closeUp);
        float v=abs(side-(.39+age*.32)-.27*(a-.5)-.09*(b-.5));
        float shoulder=1.-smoothstep(.018,.27,v);
        float mist=1.-smoothstep(.2,.89,side);
        float flecks=smoothstep(.59,.74,grain+.16*shoulder-.17*age);
        float holes=(1.-smoothstep(.26,.58,b*.72+lace*.28))*(.73+.27*closeUp);
        float bleed=smoothstep(.23,.89,grain+.22*shoulder+.07*mist-.37*age);
        float fadeIn=smoothstep(0.,.021+.04*side,age);
        float alpha=(.74*bleed+.46*flecks)*(1.-holes*.65)*fadeIn*section.z;
        alpha*=(1.-smoothstep(.71,.98,side))*(1.-age);
        float light=shoulder*(1.-smoothstep(0.,.3,age));
        vec3 surf=mix(vec3(.021,.28,.31),vec3(1.01,1.27,1.19),min(1.,flecks+.25*shoulder));
        surf+=vec3(.025,.64,.86)*light*strength;
        gl_FragColor=vec4(surf,min(.9,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  readonly mesh = new Mesh(this.geometry,this.material)

  // Project the charge under both boots in a single plane. Unlike a view-facing
  // glow, this also touches the surface continuously in low and tilted shots.
  private feet=[new Vector2(),new Vector2()]
  readonly contact=new Mesh(new PlaneGeometry(3.1,3.1).rotateX(-Math.PI/2), new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,
    uniforms:{
      clock:this.material.uniforms.clock, strength:this.material.uniforms.strength,
      speed:{value:0}, left:{value:this.feet[0]}, right:{value:this.feet[1]},
    },
    vertexShader:`
      varying vec2 world;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec2 world;
      uniform float clock,strength,speed;
      uniform vec2 left,right;
      vec3 charge(vec2 p) {
        float d=length(p);
        float level=1.-smoothstep(.03,.91,d);
        float ripple=sin(31.*d-clock*12.+.41*sin(dot(p,vec2(11.8,16.7))+clock*1.85));
        float pulse=.13*smoothstep(.69,1.,ripple)*(1.-speed*.65);
        float halo=exp(-d*d*15.)*.43+exp(-d*d*46.)*.73;
        float hot=exp(-d*d*97.)*1.9;
        return (vec3(.021,1.14,1.66)*(halo+pulse)+vec3(.36,1.57,1.92)*hot)*level;
      }
      void main(){
        vec3 glow=charge(world-left)+charge(world-right);
        gl_FragColor=vec4(glow*strength*(.87+.26*speed),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  boot(index:number,at:Vector3) {
    this.feet[index].set(at.x,at.z)
  }

  constructor() {
    this.geometry.setAttribute('position',this.positions)
    this.geometry.setAttribute('stream',this.stream)
    this.geometry.setIndex(this.ids)
    this.contact.name='Carga nas botas'
    this.contact.renderOrder=4
    this.mesh.name='Espuma da baía'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=3
    this.clear()
  }
  clear() {
    this.n=this.start=0
    this.continuous=false
    this.last=-Infinity
    this.contact.visible=false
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
    this.contact.visible=skimming
    if(skimming){
      this.contact.position.set(at.x,level+.035,at.z)
      this.contact.material.uniforms.speed.value=Math.min(1,speed/19)
    }
    this.material.uniforms.clock.value=time
    this.material.uniforms.strength.value=strength
    if(!this.mesh.visible) return
    let cursor=0
    for(let i=0;i<this.n;i++){
      const k=this.knots[(this.start+i)%count]
      const age=(time-k.time)/lifetime
      const radius=.56+(1.16+k.speed*3.7)*Math.pow(age,.75)
      const j=i*2
      for(let v=0;v<2;v++) {
        const sign=v*2-1,r=sign*radius
        this.positions.setXYZ(j+v,k.x+k.dx*r,level+.029,k.z+k.dz*r)
        this.stream.setXYZ(j+v,sign,age,Math.min(1,k.speed*1.83))
      }
      if(!i || !k.join) continue
      for(const offset of [-2,-1,0,0,-1,1]) this.ids.setX(cursor++,j+offset)
    }
    this.geometry.setDrawRange(0,cursor)
    this.positions.needsUpdate=this.stream.needsUpdate=this.ids.needsUpdate=true
  }
  dispose() {
    this.contact.material.dispose()
    this.contact.geometry.dispose()
    this.material.dispose()
    this.geometry.dispose()
  }
}
