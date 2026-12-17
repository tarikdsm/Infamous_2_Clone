import { DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Vector3 } from 'three'

import { nearbyReflection, type DistrictLight } from './light.ts'
import { lettering, graphics } from './lettering.ts'
import { profiles } from './profile.ts'

function glassCurve(kind:number,end:number) {
  const p=profiles[kind]
  const [width,low,z0]=p.screen(end,1,0)
  const [top,high,z1]=p.screen(end,1,1)
  const data=[Math.atan2(z1-z0,high-low),high-low,width,top]
  return 'vec4('+data.map(v=>v.toFixed(8)).join(',')+')'
}

const glassCurves=profiles.map(p=>glassCurve(p.kind,-1)).join(', ')
const [,rearLow,rearZ]=profiles[0].screen(1,1,0)

export const skyReflection=`
  uniform vec3 weather; // storm, night, elapsed time
${nearbyReflection}
  // Low-frequency reflection of the waterfront. World-space projection lets
  // highlights slide along the flanks when a car or the observer moves.
  vec3 waterfront(vec3 p,vec3 r,float blur) {
    float wet=weather.x,night=weather.y;
    vec2 q=p.xz+r.xz*(11./max(.36,max(abs(r.x),abs(r.z))));
    float a=q.x*.741+q.y*.671;
    float t=p.y*.143+r.y*2.;
    float h=.59+.17*sin(.389*a)+.12*(1.-blur*.64)*sin(.79*a)+.07*sin(.042*a);
    float warm=clamp(.5-.39*r.x-.35*r.z,0.,1.);
    vec3 horizon=mix(vec3(.39,.68,.90),vec3(1.58,1.01,.52),warm);
    horizon=mix(horizon,vec3(.25,.366,.43),wet);
    horizon=mix(horizon,vec3(.045,.116,.218),night);
    vec3 sky=mix(horizon,horizon*vec3(.19,.43,.69),smoothstep(.04,1.,r.y));
    float panes=smoothstep(.44,.91,sin(2.67*a))*smoothstep(.18,.5,sin(t*26.));
    vec3 block=vec3(.12,.15,.18)*(.56+.41*(1.-.58*blur)*cos(1.14*a));
    block+=vec3(.35,.192,.074)*mix(panes,.11,blur)*(.13+night);
    vec3 road=vec3(.055,.067,.084)*(.91+wet*.33);
    float width=.169+blur*.26;
    vec3 environment=mix(road,mix(block,sky,smoothstep(h-width,h+width,t)),smoothstep(-.42,.07,t));
    return streetLight(p,r,blur,environment);
  }
  vec3 port(vec3 p,vec3 r) {
    return waterfront(p,r,0.);
  }
`

// Millimetre-scale strip lettering in the plate's own frame. Each
// instance supplies its route-stable number, also on the rear plate.
const registration=`
  uniform float lighting;
  float stamp(vec2 p,vec2 a,vec2 b) {
    vec2 q=b-a;
    return length(p-a-q*clamp(dot(p-a,q)/dot(q,q),0.,1.));
  }
  vec3 registration(vec3 point) {
    vec2 p=point.xy;
    if(p.y>.031) {
      float star=1.-smoothstep(.004,.006,length(vec2(abs(p.x)-.183,p.y-.047)));
      return mix(vec3(.012,.104,.227),vec3(.94,.77,.19),star);
    }
    float tag=p.x/.048+3.5;
    int i=int(floor(tag));
    vec3 base=vec3(.86,.843,.746);
    if(i<0 || i>6)return base;
    int segments=0;
    if(i==0)segments=115;
    else if(i==1)segments=119;
    else if(i==2)segments=64;
    else{
      int digit=int(mod(floor(floor(point.z+.5)/pow(10.,float(6-i))+.0001),10.));
      segments=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
        digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
    }
    vec2 uv=vec2(fract(tag)-.5,(p.y+.016)/.069);
    vec2 a=vec2(-.27,.431),b=vec2(.27,.431);
    vec2 c=vec2(-.27,0.),d=vec2(.27,0.);
    float z=1.;
    if((segments&1)!=0)z=min(z,stamp(uv,a,b));
    if((segments&2)!=0)z=min(z,stamp(uv,b,d));
    if((segments&4)!=0)z=min(z,stamp(uv,d,-a));
    if((segments&8)!=0)z=min(z,stamp(uv,-b,-a));
    if((segments&16)!=0)z=min(z,stamp(uv,c,-b));
    if((segments&32)!=0)z=min(z,stamp(uv,a,c));
    if((segments&64)!=0)z=min(z,stamp(uv,c,d));
    return mix(vec3(.011,.019,.026),base,smoothstep(.055,.102,z));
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

export const sweepAngle=`
  float bladeClock(bool rear,float phase) {
    float rate=(rear?3.81:7.14)*(.917+.147*fract(phase*2.1));
    return weather.z*rate+phase;
  }
  float bladeAngle(bool rear,float phase) {
    return (rear?1.298:.661)*weather.x*(1.-cos(bladeClock(rear,phase)));
  }
`

// Keep projected shadows on the moving tyres and pitching body.
const articulated=suspension+`
  // The four profiles are constant for all instances. Follow the bow of
  // the curved windscreen at every blade station, including a full sweep.
  const mat4 windshield=mat4(${glassCurves});
  const vec4 hatchGlass=${glassCurve(0,1)};
  attribute vec4 feature;
  attribute vec4 enamel;
  attribute vec4 motion;
  uniform vec3 weather;
  ${sweepAngle}
  vec3 drive(inout vec3 objectNormal) {
    vec3 point=position;
    float joint=floor(feature.x/16.);
    if(joint==1. || joint==5.) {
      point-=feature.yzw;
      if(joint==1.) {
        point.yz=spin(-motion.x)*point.yz;
        objectNormal.yz=spin(-motion.x)*objectNormal.yz;
      }
      if(feature.w < 0.) {
        point.xz=spin(.317*motion.y)*point.xz;
        objectNormal.xz=spin(.317*motion.y)*objectNormal.xz;
      }
      point+=feature.yzw;
      point.y-=.018;
    } else {
      if(joint>1.) {
        point-=feature.yzw;
        if(joint==2.) {
          float glance=.37*motion.y+.032*sin(weather.z*1.28+enamel.w*.37);
          point.xz=spin(glance)*point.xz;
          objectNormal.xz=spin(glance)*objectNormal.xz;
        } else {
          bool rear=joint==4. && feature.w>0.;
          float tilt=rear ? hatchGlass.x : joint==4. ? windshield[int(stance.w)].x : -.415;
          float sweep=joint==4. ? (rear?-1.:1.)*bladeAngle(rear,mod(enamel.w,997.)*(6.28318530718/997.)) : .59*motion.y;
          if(joint==3.) sweep*=1.-smoothstep(.11,.23,abs(point.z));
          point.yz=spin(-tilt)*point.yz;
          point.xy=spin(-sweep)*point.xy;
          point.yz=spin(tilt)*point.yz;
          objectNormal.yz=spin(-tilt)*objectNormal.yz;
          objectNormal.xy=spin(-sweep)*objectNormal.xy;
          objectNormal.yz=spin(tilt)*objectNormal.yz;
        }
        point+=feature.yzw;
        if(joint==4.) {
          bool rear=feature.w>0.;
          vec4 profile=rear ? hatchGlass : windshield[int(stance.w)];
          float slope=tan(profile.x);
          float localY=rear ? point.y-${rearLow.toFixed(8)} : point.y-feature.z+.021*cos(profile.x)-.013;
          float z0=rear ? ${rearZ.toFixed(8)} : feature.w-.021*sin(profile.x)+.098;
          float offset=point.z-feature.w-(point.y-feature.z)*slope;
          float v=localY/profile.y;
          float curve=0.;
          for(int j=0;j<2;j++) {
            float u=point.x/(mix(profile.z,profile.w,v)+.084*v*(1.-v));
            curve=1.-u*u;
            v=(localY+(rear?.008:.031)*curve)/(profile.y+(rear?.055:.078)*curve);
          }
          float bow=rear ? .117*v*(1.-v)+.079*curve+.009 : -.125*v*(1.-v)-curve*(.098-.021*v)-.009;
          point.z=z0+v*profile.y*slope+bow+offset;
        }
      }
      point=spring(point);
      objectNormal=lean(objectNormal);
    }
    return point;
  }
`

export function depth(weather:Climate) {
  const m=new MeshDepthMaterial({depthPacking:RGBADepthPacking,side:DoubleSide})
  // The GLSL for the articulation is closed over, outside onBeforeCompile.
  m.customProgramCacheKey=()=> 'linha-viva-traffic-depth-3'
  m.onBeforeCompile=shader=>{
    shader.uniforms.weather=weather
    shader.vertexShader=articulated+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 unused=normal;
      vec3 transformed=drive(unused);
    `)
  }
  return m
}

export function finish(lighting:{value:number},weather:Climate,area:DistrictLight) {
  const m=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,metalness:.095,roughness:.47})
  const sheet=lettering()
  m.addEventListener('dispose',()=>sheet?.dispose())
  m.customProgramCacheKey=()=> 'linha-viva-traffic-coat-4'
  m.onBeforeCompile=shader=>{
    shader.uniforms.lighting=lighting
    shader.uniforms.fleetSheet={value:sheet}
    shader.uniforms.district=area.map
    shader.uniforms.districtGain=area.strength
    shader.uniforms.weather=weather
    const vary=`
      varying vec3 lamps;
      varying vec3 portPosition;
      varying vec3 badge;
      varying vec4 local;
    `
    shader.vertexShader=articulated+vary+'attribute vec4 edition; uniform float lighting;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 point=drive(objectNormal);
        float joint=floor(feature.x/16.);
        float id=floor(mod(feature.x,16.));
        float tag=fract(feature.x)*8.;
        badge=vec3(stance.w,edition.w,enamel.w);
        local=vec4(position,id);
        lamps=vColor.rgb*.035;
        if(id==1.) {
          vColor.rgb*=(tag==1. ? edition.rgb : enamel.rgb);
          lamps=vColor.rgb*.092;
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
          vColor.rgb=vec3(.034,.072,.097)+enamel.rgb*.41;
          lamps=.155*vColor.rgb;
        } else if(id==8.) {
          lamps=vec3(.006,.006,.008);
        } else if(id==9.) {
          lamps=vec3(.8,1.,1.15)*(.47+lighting*2.);
        } else if(id==11.) {
          local.xyz=vec3((position.x-feature.y)*feature.w,position.y-feature.z,enamel.w);
          lamps=vec3(.0);
        } else if(id==15.) {
          lamps=vec3(1.,.45,.079)*(.12+2.49*lighting);
        }
        if(tag>=2.){
          float style=edition.w;
          if(tag==2.)vColor.rgb*=style==0. ? vec3(.76,.88,1.) :
            style==1. ? vec3(1.66,1.12,.69) : style==2. ? vec3(.72,.59,.65) : vec3(.88,1.21,1.08);
          if(tag==3.) {
            vec3 fabric=style==0. ? vec3(.061,.219,.271) : style==1. ? vec3(.53,.116,.037) :
              style==2. ? vec3(.79,.796,.742) : vec3(.039,.082,.147);
            vColor.rgb=mix(vColor.rgb,fabric,.86);
          }
          if(tag==4.)vColor.rgb=style==0. ? vec3(.614,.102,.014) :
            style==1. ? vec3(.029,.217,.263) : style==2. ? vec3(.821,.562,.134) : vec3(.216,.049,.031);
          if(tag==5.)vColor.rgb*=style==0. ? vec3(1.) :
            style==1. ? vec3(.316,1.013,1.623) : style==2. ? vec3(1.321,1.142,.969) : vec3(.82,.503,.668);
          lamps=vColor.rgb*.039;
        }
        if(joint==1.) {
          vec3 q=position-feature.yzw;
          local.xyz=vec3(q.x,q.yz/feature.z);
        }
        if(joint==2. || joint==3.) {
          float light=max(.0,dot(objectNormal,vec3(-.34,.69,-.537)));
          lamps+=vColor.rgb*(.111+.152*light);
        }
        portPosition=(instanceMatrix*vec4(point,1.)).xyz;
      `)
      .replace('#include <begin_vertex>','vec3 transformed=point;')
    shader.fragmentShader=skyReflection+registration+graphics+vary+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float surface=local.w;
        bool enamelled=abs(surface-1.)<.1;
        float vinyl=0.;
        bool windowPane=abs(surface-6.)<.1;
        bool alloy=abs(surface-7.)<.1;
        bool tyre=abs(surface-8.)<.1;
        bool piano=abs(surface-13.)<.1;
        bool lens=abs(surface-12.)<.1;
        bool steel=abs(surface-14.)<.1;
        if(enamelled) {
          diffuseColor.rgb=livery(diffuseColor.rgb,local.xyz,badge,vinyl);
          roughnessFactor=.261-weather.x*.087+.186*vinyl;
          diffuseColor.rgb*=mix(.62,1.,smoothstep(.21,.67,local.y));
        } else if(windowPane) {
          roughnessFactor=.127;
        } else if(alloy) {
          roughnessFactor=.229;
        } else if(steel) {
          roughnessFactor=.348-weather.x*.072;
        } else if(piano || lens) {
          roughnessFactor=.17-weather.x*.052;
        } else if(abs(surface-11.)<.1) {
          diffuseColor.rgb=registration(local.xyz);
          totalEmissiveRadiance+=diffuseColor.rgb*(.08+lighting*.21);
          roughnessFactor=.266;
        } else if(tyre) {
          roughnessFactor=.76-weather.x*.19;
          float radial=length(local.yz);
          float angle=atan(local.z,local.y);
          float grooves=1.-smoothstep(.09,.27,abs(sin(local.x*84.+.27)));
          float blocks=smoothstep(.54,.97,sin(angle*55.+abs(local.x)*57.));
          float sipes=smoothstep(.84,.99,cos(angle*102.-abs(local.x)*84.));
          float nearby=1.-smoothstep(3.,10.,length(vViewPosition));
          float tread=1.-smoothstep(.066,.086,abs(local.x));
          diffuseColor.rgb*=1.-nearby*tread*clamp(grooves*.62+blocks*.44+sipes*.27,.0,.95);
          float curb=1.-smoothstep(.007,.025,abs(radial-.952));
          diffuseColor.rgb+=nearby*curb*.012;
          float bead=1.-smoothstep(.002,.009,abs(radial-.89));
          float sidewall=smoothstep(.46,.9,sin(angle*96.))*smoothstep(.37,.64,cos(angle*3.))*
            (1.-smoothstep(.014,.029,abs(radial-.776)));
          float sidePatch=smoothstep(.56,.63,cos(angle*6.))*(1.-smoothstep(.011,.024,abs(radial-.83)));
          float emboss=sidePatch*step(.17,sin(angle*132.));
          totalEmissiveRadiance+=nearby*(1.-tread)*vec3(.019)*(.31+sidewall+.91*bead+.48*emboss);
        }
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        if(enamelled) metalnessFactor=.308-.255*vinyl;
        if(alloy) metalnessFactor=.727;
        if(steel) metalnessFactor=.587;
        if(lens) metalnessFactor=.373;
        if(tyre) metalnessFactor=.012;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Droplets are attached to the moving panel in model space.
        if(enamelled || piano) {
          float closePaint=1.-smoothstep(2.,10.,length(vViewPosition));
          if(closePaint>0.) {
            vec2 p=local.xz+local.y*vec2(.68,-.91);
            float flake=fract(sin(dot(floor(p*462.),vec2(21.675,39.28)))*6851.119);
            roughnessFactor+=.026*closePaint*(flake-.5);
            float wet=weather.x*closePaint;
            if(wet>.02) {
              vec2 grid=p*123.;
              vec2 cell=floor(grid);
              float pick=fract(sin(dot(cell,vec2(21.675,39.28)))*6851.119);
              vec2 d=fract(grid)-.5;
              float drop=wet*smoothstep(.64,.97,pick)*(1.-smoothstep(.083,.309,length(d)));
              normal=normalize(normal+vec3(d*drop,0.));
              roughnessFactor-=.061*drop;
            }
          }
        }
      `)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(lamps,diffuseColor.rgb*.046,vinyl);')
      .replace('#include <opaque_fragment>',`
        if(enamelled || windowPane || alloy || piano || lens || steel) {
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 eye=normalize(cameraPosition-portPosition);
          vec3 r=reflect(-eye,n);
          float f=pow(1.-clamp(dot(n,eye),0.,1.),3.);
          float amount=enamelled ? .093+.32*f+.078*weather.x : windowPane ? .153+.189*f :
            piano ? .117+.27*f : steel ? .162+.18*f : .276+.23*f;
          vec3 sheen=port(portPosition,r)*(1.-.84*vinyl);
          outgoingLight+=sheen*amount;
          if(enamelled || piano) {
            float strip=1.-smoothstep(.021,.19,abs(r.y-.27));
            outgoingLight+=strip*(.091+.224*f)*sheen;
          }
        }
        #include <opaque_fragment>
      `)
  }
  return m
}
