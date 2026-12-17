import { DataTexture, LinearFilter } from 'three'
import type { CityLayout } from '../contracts.ts'

// The moving fleet stays on the island street grid. One 1.5 m texel stores
// the building height, facade tone, ground-level shop and nearby pole glow.
const width=256, metres=1.5
export function districtLight(city:CityLayout) {
  const pixels=new Uint8Array(width*width*4)
  const cell=(m:number)=>Math.min(width,Math.max(0,Math.round(width/2+m/metres)))
  for(const {min,max,id,kind} of city.solids) {
    if(kind!=='building')continue
    const h=Math.min(255,Math.round(max.y*4))
    const x1=cell(max.x),z1=cell(max.z)
    for(let z=cell(min.z);z<z1;z++)for(let x=cell(min.x);x<x1;x++){
      const i=(z*width+x)*4
      if(h>pixels[i]){
        pixels[i]=h
        pixels[i+1]=(id*149)&255
      }
      if(min.y===0)pixels[i+2]=255
    }
  }
  for(const {base} of city.poles){
    if(base.y!==0)continue
    const cx=base.x+2.53,cz=base.z
    const x1=cell(cx+9),z1=cell(cz+9)
    for(let z=cell(cz-9);z<z1;z++)for(let x=cell(cx-9);x<x1;x++){
      const dx=(x+.5-width/2)*metres-cx,dz=(z+.5-width/2)*metres-cz
      const light=Math.max(0,1-(dx*dx+dz*dz)/81)
      const i=(z*width+x)*4+3
      pixels[i]=Math.max(pixels[i],Math.round(255*light*light))
    }
  }
  const texture=new DataTexture(pixels,width,width)
  texture.magFilter=texture.minFilter=LinearFilter
  texture.name='Trânsito · fachadas e postes'
  texture.needsUpdate=true
  return texture
}

export type DistrictLight={map:{value:DataTexture|null},strength:{value:number}}

export const nearbyReflection=`
  uniform sampler2D district;
  uniform float districtGain;
  vec3 streetLight(vec3 p,vec3 ray,float blur,vec3 environment) {
    if(districtGain<.01)return environment;
    vec3 delta=cameraPosition-p;
    float d2=dot(delta,delta);
    if(d2>784.)return environment;
    float weight=districtGain*(1.-smoothstep(81.,784.,d2));
    vec3 dir=ray/max(.32,max(abs(ray.x),abs(ray.z)));
    vec3 q=p+dir*9.25;
    vec4 block=texture2D(district,.5+q.xz/384.);
    float street=texture2D(district,.5+p.xz/384.).a;
    float wall=smoothstep(.0,3.5,63.75*block.r-max(.0,q.y))*smoothstep(-.7,.64,q.y);
    float night=weather.y;
    float awning=1.-smoothstep(3.41,4.43,q.y);
    float edge=(q.x+q.z)*1.858+4.91*block.g;
    float column=smoothstep(-.98,-.58,cos(edge));
    float floorLine=smoothstep(-.62,-.21,cos(q.y*1.86-1.47));
    float pane=column*mix(floorLine,1.,awning);
    vec3 wallColor=mix(vec3(.089,.213,.242),vec3(.43,.281,.119),block.g);
    vec3 lit=mix(vec3(.418,.701,.817),vec3(1.31,.789,.306),smoothstep(.13,.46,block.g));
    float shop=awning*block.b;
    vec3 building=wallColor*mix(.73,.17,night);
    building+=lit*mix(pane,.49,blur)*(.098+.031*night+shop*(.11+.48*night));
    vec3 result=mix(environment,building,wall*weight*(.78-.29*blur));
    // Soft streetlight anchored to real poles. The bright part moves over
    // the clear coat as the angle changes, without lighting every car.
    float lamp=pow(max(ray.y,0.),4.)*.78+.13;
    result+=vec3(1.,.584,.219)*lamp*street*weight*(.046+.69*night);
    return result;
  }
`
