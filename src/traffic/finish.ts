import { DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Vector3 } from 'three'

export const skyReflection=`
  uniform vec3 weather; // storm, night, elapsed time
  // Low-frequency reflection of the waterfront. World-space projection lets
  // highlights slide along the flanks when a car or the observer moves.
  vec3 port(vec3 p,vec3 r) {
    float wet=weather.x,night=weather.y;
    vec2 q=p.xz+r.xz*(11./max(.36,max(abs(r.x),abs(r.z))));
    float a=q.x*.741+q.y*.671;
    float t=p.y*.143+r.y*2.;
    float h=.59+.17*sin(.389*a)+.12*sin(.79*a)+.07*sin(.042*a);
    float warm=clamp(.5-.39*r.x-.35*r.z,0.,1.);
    vec3 horizon=mix(vec3(.39,.68,.90),vec3(1.58,1.01,.52),warm);
    horizon=mix(horizon,vec3(.25,.366,.43),wet);
    horizon=mix(horizon,vec3(.045,.116,.218),night);
    vec3 sky=mix(horizon,horizon*vec3(.19,.43,.69),smoothstep(.04,1.,r.y));
    float panes=smoothstep(.44,.91,sin(2.67*a))*smoothstep(.18,.5,sin(t*26.));
    vec3 block=vec3(.12,.15,.18)*(.56+.41*cos(1.14*a));
    block+=vec3(.35,.192,.074)*panes*(.13+night);
    vec3 road=vec3(.055,.067,.084)*(.91+wet*.33);
    return mix(road,mix(block,sky,smoothstep(h-.169,h+.17,t)),smoothstep(-.42,.07,t));
  }
`

export const suspension=`
  attribute vec4 stance;
  mat2 spin(float a) {
    float s=sin(a),c=cos(a);
    return mat2(c,s,-s,c);
  }
  vec3 lean(vec3 p) {
    p.xy=spin(stance.y)*p.xy;
    p.yz=spin(-stance.z)*p.yz;
    return p;
  }
  vec3 spring(vec3 p) {
    return lean(p-vec3(0.,.38,0.))+vec3(0.,.38+stance.x,0.);
  }
`

export type Climate={value:Vector3}

// Keep projected shadows on the moving tyres and pitching body.
const articulated=suspension+`
  attribute vec4 feature;
  attribute vec3 enamel;
  attribute vec4 motion;
  uniform vec3 weather;
  vec3 drive(inout vec3 objectNormal) {
    vec3 point=position;
    float joint=floor(feature.x/16.);
    if(joint==1.) {
      point-=feature.yzw;
      point.yz=spin(-motion.x)*point.yz;
      objectNormal.yz=spin(-motion.x)*objectNormal.yz;
      if(feature.w < 0.) {
        point.xz=spin(.317*motion.y)*point.xz;
        objectNormal.xz=spin(.317*motion.y)*objectNormal.xz;
      }
      point+=feature.yzw;
    } else {
      if(joint>1.) {
        point-=feature.yzw;
        if(joint==2.) {
          float glance=.37*motion.y+.032*sin(weather.z*1.28+enamel.r*8.);
          point.xz=spin(glance)*point.xz;
          objectNormal.xz=spin(glance)*objectNormal.xz;
        } else {
          float tilt=joint==4. ? stance.w : -.415;
          float sweep=joint==4. ? .661*weather.x*(1.-cos(weather.z*7.14+enamel.b*4.)) : .59*motion.y;
          if(joint==3.) sweep*=1.-smoothstep(.11,.23,abs(point.z));
          point.yz=spin(-tilt)*point.yz;
          point.xy=spin(-sweep)*point.xy;
          point.yz=spin(tilt)*point.yz;
          objectNormal.yz=spin(-tilt)*objectNormal.yz;
          objectNormal.xy=spin(-sweep)*objectNormal.xy;
          objectNormal.yz=spin(tilt)*objectNormal.yz;
        }
        point+=feature.yzw;
      }
      point=spring(point);
      objectNormal=lean(objectNormal);
    }
    return point;
  }
`

export function depth(weather:Climate) {
  const m=new MeshDepthMaterial({depthPacking:RGBADepthPacking,side:DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.uniforms.weather=weather
    shader.vertexShader=articulated+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 unused=normal;
      vec3 transformed=drive(unused);
    `)
  }
  return m
}

export function finish(lighting:{value:number},weather:Climate) {
  const m=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,metalness:.095,roughness:.47})
  m.onBeforeCompile=shader=>{
    shader.uniforms.lighting=lighting
    shader.uniforms.weather=weather
    const vary=`
      varying vec3 lamps;
      varying vec3 portPosition;
      varying vec4 local;
    `
    shader.vertexShader=articulated+vary+'uniform float lighting;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 point=drive(objectNormal);
        float joint=floor(feature.x/16.);
        float id=mod(feature.x,16.);
        local=vec4(position,id);
        lamps=vColor.rgb*.035;
        if(id==1.) {
          vColor.rgb*=enamel;
          lamps=enamel*.085;
        } else if(id==2.) {
          vColor.rgb=vec3(.95,.87,.65);
          lamps=vec3(1.,.92,.734)*(.29+lighting*7.8);
        } else if(id==3.) {
          vColor.rgb=vec3(.49,.018,.013);
          lamps=vec3(1.,.02,.009)*(.18+.66*lighting+2.41*motion.z);
        } else if(id==4.) {
          vColor.rgb=vec3(.87,.23,.024);
          if(position.x>0.) lamps=vec3(3.72,.964,.043)*motion.w;
        } else if(id==5.) {
          vColor.rgb=vec3(.034,.072,.097)+enamel*.41;
          lamps=.155*vColor.rgb;
        } else if(id==8.) {
          lamps=vec3(.006,.006,.008);
        } else if(id==9.) {
          lamps=vec3(.8,1.,1.15)*(.47+lighting*2.);
        }
        if(joint==1.) {
          vec3 q=position-feature.yzw;
          local.xyz=vec3(q.x,q.yz/feature.z);
        }
        if(joint==2.) lamps+=vColor.rgb*.126;
        portPosition=(instanceMatrix*vec4(point,1.)).xyz;
      `)
      .replace('#include <begin_vertex>','vec3 transformed=point;')
    shader.fragmentShader=skyReflection+vary+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float surface=local.w;
        bool enamelled=abs(surface-1.)<.1;
        bool windowPane=abs(surface-6.)<.1;
        bool alloy=abs(surface-7.)<.1;
        bool tyre=abs(surface-8.)<.1;
        if(enamelled) {
          roughnessFactor=.284-weather.x*.101;
          diffuseColor.rgb*=mix(.66,1.,smoothstep(.21,.66,local.y));
        } else if(windowPane) {
          roughnessFactor=.127;
        } else if(alloy) {
          roughnessFactor=.272;
        } else if(tyre) {
          roughnessFactor=.76-weather.x*.19;
          float radial=length(local.yz);
          float angle=atan(local.z,local.y);
          float grooves=smoothstep(.55,.87,abs(sin(local.x*76.)));
          float blocks=smoothstep(.71,.94,sin(angle*43.+abs(local.x)*38.));
          float nearby=1.-smoothstep(3.,10.,length(vViewPosition));
          float tread=1.-smoothstep(.066,.086,abs(local.x));
          diffuseColor.rgb*=1.-nearby*tread*(grooves*.43+blocks*.38);
          float bead=1.-smoothstep(.002,.009,abs(radial-.89));
          float sidewall=smoothstep(.46,.9,sin(angle*96.))*smoothstep(.37,.64,cos(angle*3.))*
            (1.-smoothstep(.014,.029,abs(radial-.776)));
          totalEmissiveRadiance+=nearby*(1.-tread)*vec3(.012)*(sidewall+.62*bead);
        }
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        if(enamelled) metalnessFactor=.274;
        if(alloy) metalnessFactor=.691;
        if(tyre) metalnessFactor=.012;
      `)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lamps;')
      .replace('#include <opaque_fragment>',`
        if(enamelled || windowPane || alloy) {
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 eye=normalize(cameraPosition-portPosition);
          vec3 r=reflect(-eye,n);
          float f=pow(1.-max(0.,dot(n,eye)),3.);
          float amount=enamelled ? .074+.27*f+.069*weather.x : windowPane ? .39+.29*f : .265+.19*f;
          vec3 sheen=port(portPosition,r);
          outgoingLight+=sheen*amount;
        }
        #include <opaque_fragment>
      `)
  }
  return m
}
