// Integrate only the air between the eye and the visible surface. The orthogonal
// light camera makes the shadow coordinates affine along the entire sight line.
export const sunlightShader = `
uniform highp sampler2DShadow occluders;
uniform sampler2D surfaceDepth;
uniform mat4 fromClip, fromView, worldToShadow;
uniform vec3 sunDirection;
uniform float daylight;

float sunlitAir(vec2 uv) {
  float depth=textureLod(surfaceDepth,uv,0.).r;
  vec4 where=fromClip*vec4(uv*2.-1.,depth*2.-1.,1.);
  vec3 worldRay=mat3(fromView)*where.xyz;
  float along=length(worldRay);
  vec3 ray=worldRay/max(.00001,along);
  float cosine=dot(ray,sunDirection);
  float lengthInAir=min(39.,along/max(.00001,where.w));
  if(cosine<.04 || lengthInAir<.8) return 0.;

  vec3 start=(worldToShadow*fromView[3]).xyz;
  vec3 stepRay=(mat3(worldToShadow)*ray)*(lengthInAir/27.);
  // A single coherent dither avoids regular bands between shadow samples.
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 q=start+stepRay*(.08+jitter*.84);
  float lit=0.;
  // Unroll for D3D11, where a comparison sampler in a dynamic branch inside
  // a loop otherwise relies on partial derivatives across unlike fragments.
  #pragma unroll_loop_start
  for(int i=0;i<27;i++) {
    lit+=textureLod(occluders,q,0.)*(1.-smoothstep(.451,.497,max(abs(q.x-.5),abs(q.y-.5))));
    q+=stepRay;
  }
  #pragma unroll_loop_end
  // Most scatter is forward. Keep the architecture and black point intact
  // when looking away from the sun or walking through a fully shaded street.
  float forward=smoothstep(.04,.91,cosine)*(.097+pow(max(0.,cosine),7.));
  return daylight*forward*(lit/27.)*(1.-exp(-lengthInAir*.037))*.187;
}
`
