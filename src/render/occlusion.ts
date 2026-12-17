import {
  HalfFloatType, NearestFilter, RGFormat, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget,
  type PerspectiveCamera, type Texture, type WebGLRenderer,
} from 'three'
import type { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Resolved opaque depth only. Reconstructing the plane with the nearer
// one-sided difference avoids bridging the outline of a foreground object.
const evaluate = `
uniform sampler2D surfaceDepth;
uniform vec2 rangeZ;
uniform vec4 rayGrid;

float metric(ivec2 p) {
  float depth=texelFetch(surfaceDepth,p,0).r;
  return rangeZ.x*rangeZ.y/(rangeZ.y-depth*(rangeZ.y-rangeZ.x));
}

float horizon(ivec2 p, ivec2 edge, vec3 ray, vec3 normal, float z, vec2 offset) {
  ivec2 q=clamp(p+ivec2(round(offset)),ivec2(0),edge);
  float d=metric(q);
  vec3 delta=ray*(d-z)+vec3(vec2(q-p)*rayGrid.xy*d,0.);
  float r2=dot(delta,delta);
  float cosine=(dot(delta,normal)-.0035-.00016*z)*inversesqrt(max(.000001,r2));
  // A large foreground jump is likely a silhouette, not a nearby corner.
  float weight=(1.-smoothstep(.04,.98,r2))*(1.-smoothstep(.11,.54,z-d));
  return max(0.,cosine-.065)*weight/(1.+2.*r2);
}

void main() {
  ivec2 cell=ivec2(gl_FragCoord.xy);
  ivec2 size=textureSize(surfaceDepth,0), edge=size-1;
  ivec2 p=min(cell*2+1,edge);
  float z=metric(p);
  gl_FragColor=vec4(0.,z,0.,1.);
  if(z>48. || any(lessThan(p,ivec2(1))) || any(greaterThanEqual(p,edge)))return;
  vec2 before=vec2(metric(p-ivec2(1,0)),metric(p-ivec2(0,1)));
  vec2 after=vec2(metric(p+ivec2(1,0)),metric(p+ivec2(0,1)));
  bvec2 reverse=lessThan(abs(z-before),abs(after-z));
  vec2 sampleZ=mix(after,before,reverse);
  vec2 slope=mix(after-z,z-before,reverse);
  if(max(abs(slope.x),abs(slope.y))>.04+.03*z)return;
  vec3 ray=vec3((vec2(p)+.5)*rayGrid.xy+rayGrid.zw,-1.);
  vec2 tilt=slope/(sampleZ*rayGrid.xy);
  vec3 normal=normalize(vec3(tilt,1.+dot(tilt,ray.xy)));
  float radius=clamp(.55/(rayGrid.y*z),4.,max(4.,float(size.y)*.084));
  // Four complementary orientations in a fixed 2x2 pattern. No time
  // seed or history, so pausing and a camera cut need no special handling.
  int phase=(cell.x&1)*2+(cell.y&1);
  float angle=(float(phase)+.5)*.26179939;
  vec2 dir=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int i=0;i<3;i++){
    float r=radius*(.7+.13*float((phase+i)&3));
    vec2 nearStep=dir*max(1.2,r*.13), midStep=dir*max(2.1,r*.43), farStep=dir*r;
    float positive=max(horizon(p,edge,ray,normal,z,nearStep),horizon(p,edge,ray,normal,z,midStep));
    float negative=max(horizon(p,edge,ray,normal,z,-nearStep),horizon(p,edge,ray,normal,z,-midStep));
    sum+=max(positive,horizon(p,edge,ray,normal,z,farStep));
    sum+=max(negative,horizon(p,edge,ray,normal,z,-farStep));
    dir=mat2(.5,.8660254,-.8660254,.5)*dir;
  }
  gl_FragColor.r=min(.39,sum*.151)*(1.-smoothstep(27.,48.,z));
}
`

// Four nearest RG16F texels. Reject incompatible depths before combining
// their occlusion, fading to unoccluded when a thin surface has no support.
export const occlusionShader = `
uniform sampler2D contactMap;
uniform float pixelAngle;
float localLight(float z, vec3 color) {
  float peak=max(color.r,max(color.g,color.b));
  if(z>48. || peak>1.45)return 1.;
  ivec2 pixelId=ivec2(gl_FragCoord.xy);
  ivec2 p=pixelId/2;
  ivec2 delta=ivec2(pixelId.x&1,pixelId.y&1)*2-1;
  ivec2 q=clamp(p+delta,ivec2(0),textureSize(contactMap,0)-1);
  vec2 a=texelFetch(contactMap,p,0).rg, b=texelFetch(contactMap,ivec2(q.x,p.y),0).rg;
  vec2 c=texelFetch(contactMap,ivec2(p.x,q.y),0).rg, d=texelFetch(contactMap,q,0).rg;
  float width=min(.12,.014+2.42*z*pixelAngle);
  vec4 w=1.-smoothstep(vec4(width),vec4(width*1.7),abs(vec4(a.g,b.g,c.g,d.g)-z));
  float shade=dot(w,vec4(a.r,b.r,c.r,d.r))/max(1.3,dot(w,vec4(1.)));
  return 1.-shade*(1.-smoothstep(.48,1.45,peak));
}
`

export class LocalOcclusion {
  readonly map = { value: null as Texture | null }
  readonly pixelAngle = { value: 0 }
  private active = false
  private target = new WebGLRenderTarget(1,1,{
    format:RGFormat, type:HalfFloatType, depthBuffer:false,
    minFilter:NearestFilter, magFilter:NearestFilter,
  })
  private material: ShaderMaterial
  constructor(screen: string, private source: WebGLRenderTarget) {
    this.material = new ShaderMaterial({
      name:'Oclusão local',
      uniforms: { surfaceDepth:{value:source.depthTexture}, rangeZ:{value:new Vector2()}, rayGrid:{value:new Vector4()} },
      vertexShader:screen, fragmentShader:evaluate, depthWrite:false, depthTest:false, toneMapped:false,
    })
  }
  resize(width:number, height:number, active:boolean) {
    this.active=active
    this.map.value=null
    this.pixelAngle.value=0
    this.target.setSize(active?Math.ceil(width/2):1,active?Math.ceil(height/2):1)
  }
  draw(gl:WebGLRenderer, quad:FullScreenQuad, camera:PerspectiveCamera, city:boolean) {
    if (!this.active || !city) {
      this.map.value=null
      this.pixelAngle.value=0
      return
    }
    const {width,height}=this.source
    const p=camera.projectionMatrix.elements
    const u=this.material.uniforms
    const angle=2/(height*p[5])
    u.rayGrid.value.set(2/(width*p[0]),angle,(p[8]-1)/p[0],(p[9]-1)/p[5])
    u.rangeZ.value.set(camera.near,camera.far)
    quad.material=this.material
    gl.setRenderTarget(this.target)
    quad.render(gl)
    this.map.value=this.target.texture
    this.pixelAngle.value=angle
  }
  dispose() {
    this.target.dispose()
    this.material.dispose()
  }
}
