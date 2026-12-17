import type { Person } from './walks.ts'

const tau=Math.PI*2
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const ease=(v:number)=>v*v*(3-2*v)
const cos=Math.cos,sin=Math.sin

/** A stride starts at heel strike. The contact phase uses metres travelled,
 * so the foot stays planted as the hip advances. Solve both leg angles once
 * per person, and share them between the colour pass and depth pass. */
export function leg(p:Person,hip:number,side:number,out:Float32Array,offset:number,contacts?:Float32Array) {
  const run=p.sprint*p.effort
  const phase=(p.phase/tau+(side>0?0:.5))%1
  const duty=.522-.224*run
  const stride=(1.38+1.11*run)*p.size.y/p.size.z
  const u=clamp((phase-duty)/(1-duty)),stance=clamp(phase/duty)
  const strike=.151-.077*run,launch=-.346-.412*run
  let z=phase<duty ? (phase-duty*.5)*stride :
    (.5-ease(u))*duty*stride+.044*sin(tau*u)+.18*run*sin(Math.PI*u)**2
  const rotation=phase<duty ?
    strike*(1-ease(clamp(stance*5)))+launch*ease(clamp((stance-.68)/.32)) :
    launch+(strike-launch)*ease(u)-(.22+.512*run)*sin(Math.PI*u)
  const foot=rotation*p.effort
  const swing=sin(Math.PI*u)**2
  if(contacts) contacts[side<0?2:3]=swing*p.effort
  const ankle=.09*cos(foot)+sin(foot)*(foot>0?.079:-.183)+swing*(.052+.219*run)*p.effort
  z*=p.effort
  const reach=Math.hypot(hip-ankle,z)
  const stretch=reach/.821
  const stretched=stretch<.967 ? 1 : stretch>1.033 ? stretch : 1+(stretch-.967)**2/.132
  const radius=reach/stretched
  const angle=Math.atan2(-z,hip-ankle)
  const thigh=angle+Math.acos(clamp((radius*radius+.415**2-.41**2)/(.83*radius)))
  const shin=angle-Math.acos(clamp((radius*radius+.41**2-.415**2)/(.82*radius)))
  out[offset]=thigh
  out[offset+1]=shin
  out[offset+2]=foot
  out[offset+3]=stretched
  return z
}

export function hipHeight(p:Person) {
  const motion=p.effort,run=p.sprint*motion
  return .911-motion*(.04+.028*run+(.033+.021*run)*cos(2*p.phase-.27-1.21*run))
}

export const pose=`
  attribute vec3 anatomy;
  attribute vec4 stepState;
  attribute vec4 behavior;
  attribute vec4 leftLeg;
  attribute vec4 rightLeg;
  mat2 roll(float a) {
    float s=sin(a),c=cos(a);
    return mat2(c,s,-s,c);
  }
  void pose(inout vec3 p,inout vec3 n) {
    float part=abs(anatomy.x),side=sign(anatomy.x),detail=anatomy.z;
    float pace=stepState.x,run=stepState.y,effort=behavior.w;
    float swing=cos(pace-.096+.39*run)*effort;
    float sway=sin(pace)*(.017-.009*run)*effort;
    float stride=position.y;
    if(part>2.5) {
      vec4 leg=side<0. ? leftLeg : rightLeg;
      if(part>3.5) {
        vec2 ankle=roll(leg.x)*vec2(-.415*leg.w,0.)+roll(leg.y)*vec2(-.41*leg.w,0.);
        p.yz=vec2(.915,0.)+ankle+roll(leg.z)*(p.yz-vec2(.09,0.));
        n.yz=roll(leg.z)*n.yz;
      } else {
        float thigh=leg.x*(1.-smoothstep(.813,.921,stride));
        float flex=(leg.y-leg.x)*(1.-smoothstep(.443,.534,stride));
        vec2 knee=vec2(.915-.415*leg.w,0.);
        p.y=.915+(p.y-.915)*leg.w;
        p.yz=knee+roll(flex)*(p.yz-knee);
        p.yz=vec2(.915,0.)+roll(thigh)*(p.yz-vec2(.915,0.));
        n.yz=roll(thigh+flex)*n.yz;
      }
      p.x+=sway*smoothstep(.18,.81,stride)-side*(.024+.017*run)*(1.-smoothstep(.16,.77,stride))*effort;
    } else {
      if(part>1.5) {
        float grip=(.009+.017*run)*(1.-smoothstep(.714,.773,stride));
        p.x-=side*grip;
        p.y+=grip*(.27+.58*run);
        float bend=(.21+.088*effort+run*.94+.061*side*swing)*(1.-smoothstep(1.015,1.155,stride));
        float shoulder=-(.37+.41*run)*side*swing-.114-.41*run;
        p.yz=roll(bend)*(p.yz-vec2(1.085,0.))+vec2(1.085,0.);
        p.yz=roll(shoulder)*(p.yz-vec2(1.389,0.))+vec2(1.389,0.);
        n.yz=roll(shoulder+bend)*n.yz;
        p.x+=side*(.036+.041*run)*(1.-smoothstep(.77,1.354,stride));
      }
      float lean=-.034-.23*run;
      if(part==1.) {
        if(detail==1.) p.y=mix(p.y,1.6026,behavior.x);
        if(detail==2.) p.y+=.0014*behavior.y+.003*run;
        if(detail==3.) p.y+=abs(p.x)*.055*behavior.y-.0018*run;
        if(detail==5.) p.z+=.018*sin(pace+.42)*effort*(1.-smoothstep(1.46,1.59,stride));
        p.yz=roll(behavior.z-lean*.73)*(p.yz-vec2(1.471,0.))+vec2(1.471,0.);
        n.yz=roll(behavior.z-lean*.73)*n.yz;
      }
      if(detail==7.) {
        p.z+=.011*sin(2.*pace-.18)*effort;
        p.y+=.013*cos(2.*pace-.64)*effort;
      }
      float twist=part==1. ? stepState.z : swing*(.092+.065*run)*smoothstep(.92,1.27,stride);
      p.xz=roll(twist)*p.xz;
      n.xz=roll(twist)*n.xz;
      p.yz=roll(lean)*(p.yz-vec2(.915,0.))+vec2(.915,0.);
      n.yz=roll(lean)*n.yz;
      p.x+=sway*(1.-.64*smoothstep(.97,1.64,stride));
    }
    p.y+=stepState.w;
  }
`
