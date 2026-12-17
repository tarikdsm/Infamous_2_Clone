import { DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, type Matrix4 } from 'three'
import { Shell } from './shapes.ts'
import { skyReflection, suspension, sweepAngle, type Climate } from './finish.ts'
import { profiles, type Profile } from './profile.ts'

// Project the two swept sectors into the glass coordinates. The front
// blades and the hatch's rear arm use the same phase as their metalwork.
const sectors=profiles.map(p=>{
  const {left,right,origin,cos}=p.wash(-1)
  return 'vec4('+[left,right,origin,cos].map(v=>v.toFixed(8)).join(',')+')'
}).join(', ')
const reach=profiles.map(p=>p.wash(-1).reach.toFixed(8)).join(', ')
const rear=profiles[0].wash(1)

/** All cars share one transparent draw. Each of the four sets of positions
 * and smooth normals is baked from the same grid as the painted shell.
 * Selecting the instance's profile avoids re-implementing it in GLSL. */
export function panes(p:Profile) {
  const s=new Shell(),coords:number[]=[]
  for(const face of [0,1,2,3]){
    const n=face<2?16:18
    s.surface(0,n,8,(i,j)=>{
      const u=i/n,v=j/8
      coords.push(u,v,face)
      if(face<2)return p.screen(face===0?-1:1,2*u-1,v)
      return p.sideGlass(face===2?-1:1,u,v)
    },false,face===0||face===3)
  }
  const g=s.finish()
  g.setAttribute('panel',new Float32BufferAttribute(coords,3))
  g.deleteAttribute('color')
  g.deleteAttribute('feature')
  return g
}

export function windows(capacity:number,weather:Climate) {
  const g=panes(profiles[0])
  for(let i=1;i<profiles.length;i++) {
    const shape=panes(profiles[i])
    g.setAttribute('p'+i,shape.getAttribute('position'))
    g.setAttribute('n'+i,shape.getAttribute('normal'))
  }
  const widths=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  const stance=new InstancedBufferAttribute(new Float32Array(capacity*4),4)
  g.setAttribute('widths',widths)
  g.setAttribute('stance',stance)
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,uniforms:{weather},
    vertexShader:suspension+`
      uniform vec3 weather;
      ${sweepAngle}
      const mat4 sectors=mat4(${sectors});
      const vec4 reach=vec4(${reach});
      attribute vec4 widths;
      attribute vec3 p1,p2,p3,n1,n2,n3,panel;
      varying vec3 world,orientation,frame;
      varying vec3 coord;
      varying vec4 wash;
      varying float blade;
      void main() {
        vec3 p=position,n=normal;
        if(widths.x==1.) {p=p1;n=n1;}
        if(widths.x==2.) {p=p2;n=n2;}
        if(widths.x==3.) {p=p3;n=n3;}
        frame=panel;
        // Rear quarter glass is smoke tinted. Front doors remain clear.
        float tint=panel.z==0.?0.:panel.z==1.?widths.z:
          widths.w*smoothstep(widths.y-.023,widths.y+.023,panel.x);
        coord=vec3(panel.z<1.5?p.x:p.z,p.y,tint);
        wash=vec4(0.);
        blade=0.;
        if(weather.x>.02) {
          if(panel.z==0.) {
            vec4 sector=sectors[int(widths.x)];
            wash=vec4(sector.xy-p.xx,(p.y-sector.z)/sector.w,reach[int(widths.x)]);
            blade=bladeAngle(false,stance.w);
          } else if(panel.z==1.&&widths.x==0.) {
            wash=vec4(p.xx,(p.y-${rear.origin.toFixed(8)})/${rear.cos.toFixed(8)},${rear.reach});
            blade=bladeAngle(true,stance.w);
          }
        }
        world=(instanceMatrix*vec4(spring(p),1.)).xyz;
        orientation=mat3(instanceMatrix)*lean(n);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:skyReflection+`
      varying vec3 world,orientation,frame;
      varying vec3 coord;
      varying vec4 wash;
      varying float blade;
      float swept(vec2 q) {
        float radius=length(q);
        float angle=q.x/max(radius,.001);
        float edge=cos(.163+(frame.z<.5?1.322:2.596)*weather.x);
        float sector=smoothstep(.028,.069,q.y)*smoothstep(edge-.024,edge+.035,angle);
        float pressure=1.-smoothstep(wash.w-.01,wash.w+.009,radius);
        float recent=1.-smoothstep(.026,.33,abs(angle-cos(.164+blade)));
        return sector*pressure*(.73+.25*recent);
      }
      void main() {
        vec3 eye=normalize(cameraPosition-world);
        vec3 n=normalize(orientation);
        vec3 r=reflect(-eye,n);
        float fresnel=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
        float border=min(min(frame.x,1.-frame.x),min(frame.y,1.-frame.y)*.41);
        float seal=1.-smoothstep(.002,.021,border);
        float frit=frame.z<.5?.58*smoothstep(.74,.975,frame.y):0.;
        float tint=clamp(coord.z+frit,0.,1.);
        vec3 shade=mix(vec3(.012,.035,.05),vec3(.002,.011,.025),weather.y);
        float distanceToEye=length(cameraPosition-world);
        float wet=weather.x*(1.-smoothstep(3.,13.,distanceToEye));
        // The same world-space projection and parallax as the clear coat.
        // A tinted rear window and rain suppress high frequencies gradually.
        float blur=clamp(.128+.37*tint+.31*weather.x+.21*smoothstep(8.,29.,distanceToEye),.0,.96);
        vec3 reflected=waterfront(world,r,blur);
        float droplet=0.;
        if(wet>.02) {
          vec2 uv=coord.xy*79.;
          uv.x+=.18*sin(floor(uv.y)*34.);
          uv.y+=sin(floor(uv.x)*17.)+weather.z*.87;
          float mask=fract(sin(dot(floor(uv),vec2(17.4,61.8)))*3829.);
          vec2 d=(fract(uv)-.5)*vec2(1.,.651+.21*mask);
          float rim=length(d);
          droplet=wet*smoothstep(.71,.96,mask)*(1.-smoothstep(.082,.215,rim));
          droplet*=.25+.75*smoothstep(-.056,.152,d.y-.49*d.x);
          if(wash.w>0.)droplet*=1.-max(swept(wash.xz),swept(wash.yz));
        }
        float alpha=.215+.48*fresnel+.115*wet+.19*droplet+.386*tint;
        vec3 color=shade+reflected*(.38+.31*fresnel-.085*tint)+droplet*.273;
        // Rear heater filaments are sub-millimetre copper ribbons. Fade
        // them with projected width before individual wires can shimmer.
        float wire=abs(fract(10.*frame.y)-.5);
        float pixel=max(.0001,fwidth(frame.y)*10.);
        float conductor=1.-smoothstep(.0,.008+pixel,wire);
        conductor*=.008/(.008+pixel);
        conductor*=smoothstep(.036,.084,border)*(1.-smoothstep(3.,11.,distanceToEye));
        if(abs(frame.z-1.)<.1)color=mix(color,vec3(.201,.101,.049),conductor*.69);
        color=mix(color,vec3(.004,.01,.021),seal*.92);
        // Two panes in the ray must still reveal the seats through the car.
        if(!gl_FrontFacing){color*=.43;alpha=.39+.27*tint;}
        gl_FragColor=vec4(color,clamp(alpha+.69*seal,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh=new InstancedMesh(g,mat,capacity)
  mesh.name='Vidros panorâmicos'
  mesh.frustumCulled=false
  return {
    mesh,
    add(kind:number,matrix:Matrix4,heave:number,roll:number,pitch:number,phase:number) {
      const i=mesh.count++,p=profiles[kind]
      const cut=(p.glass.post-p.glass.nose)/(p.glass.back-p.glass.nose)
      widths.setXYZW(i,kind,cut,p.hatch?.89:.65,p.pickup||p.van?0:p.hatch?.9:.66)
      stance.setXYZW(i,heave,roll,pitch,phase)
      mesh.setMatrixAt(i,matrix)
    },
    publish(){
      mesh.visible=!!mesh.count
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=widths.needsUpdate=stance.needsUpdate=true
    },
  }
}
