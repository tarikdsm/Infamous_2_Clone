import { rainLookup } from './rainField.ts'

/**
 * Local reflections from the HDR color and depth already rendered this frame.
 * Only horizontal wet paving writes the mask (1 - wet) into the alpha channel.
 * Camera motion and changing the field of view need no history buffer.
 */
export const reflectionShader = rainLookup+`
uniform mat4 viewToWorld;
uniform vec2 tanHalfFov;
uniform vec2 rainNight;

vec2 projectView(vec3 pos) {
  return .5 - pos.xy / (2. * tanHalfFov * pos.z);
}
float dropAt(vec2 grid, float seconds) {
  vec2 tile = floor(grid);
  float seed = rand(tile + vec2(17., 111.));
  vec2 center = vec2(rand(tile.yx + 56.),rand(tile - 3.)) * .34 + .33;
  float radius = length(fract(grid) - center);
  float life = fract(seconds + seed);
  float width = (radius - life * .32) * 56.;
  float shape = (1. - smoothstep(.0, 3., abs(width))) * sin(width);
  return shape * smoothstep(0., .15, life) * (1. - life) * (1.-smoothstep(.21,.33,radius));
}

// Conservative bracket around the first crossing. Reject deep discontinuities,
// e.g. a foreground character whose depth is in front of the entire ray.
vec3 roadReflection(vec3 surface, vec2 p, float z, float wet) {
  float weather = rainNight.x + rainNight.y * .76;
  if (weather < .012 || effects < 1.5 || z > 46. || wet < .23) return surface;
  vec3 up = vec3(viewToWorld[0].y,viewToWorld[1].y,viewToWorld[2].y);
  vec3 v = vec3((p * 2. - 1.) * tanHalfFov, -1.);
  float incidence = -dot(up,normalize(v));
  if (incidence < .018 || incidence > .95) return surface;
  vec3 origin = v*z;
  vec3 reflected = reflect(normalize(v),up);
  float amount = smoothstep(.23,1.,wet) * (1.-smoothstep(23.,46.,z)) * weather;
  float fresnel = .14 + .61*pow(1.-incidence,2.8);
  vec3 point = (viewToWorld * vec4(origin,1.)).xyz;
  vec2 world = point.xz;
  float ripple = 0.;
  if (rainNight.x>.09 && z<16.) {
    // Keep the glossy film under a bridge, but disturb it only where the
    // same wind ray used by the particles actually reaches this surface.
    uint hit=rainHit(world+rainWind*point.y);
    if((hit&1u)!=0u && abs(rainHeight(hit)-point.y)<.11)
      ripple = (dropAt(world*1.84,time*1.8) + dropAt(world.yx*2.51+2.,time*1.62))
        * (1.-smoothstep(6.,16.,z)) * rainNight.x;
  }
  float fleck = rand(gl_FragCoord.xy);
  vec2 waves = vec2(sin(world.x*72.+world.y*42.),sin(world.x*17.-91.*world.y));
  vec2 drift = vec2(.0012,.0021) * (waves*.48 + (fleck-.5)*2. + ripple*4.);
  surface += vec3(.12,.155,.2)*abs(ripple)*amount;
  float prev = .052;
  float distance = 0.;
  vec2 hit = vec2(0.);
  float valid = 0.;
  // Squared stride concentrates samples at the feet and vehicle tires.
  for(int i=0;i<19;i++) {
    float fi = float(i) + 1.;
    float t = .068 + fi*(.073+fi*.085);
    vec3 q = origin + reflected*t;
    if(q.z>-.12) break;
    vec2 coord = projectView(q);
    if(any(greaterThan(abs(coord-.5),vec2(.5)))) break;
    float dz = -q.z - viewDistance(coord);
    if(dz>0.) {
      if(dz < .38 + (t-prev)*2.5 + .075*z) {
        float low=prev, high=t;
        for(int j=0;j<4;j++) {
          float mid = .5*(low+high);
          vec3 m = origin + reflected*mid;
          if(-m.z < viewDistance(projectView(m))) low=mid;
          else high=mid;
        }
        vec3 where = origin + reflected*high;
        hit = projectView(where);
        float gap = -where.z - viewDistance(hit);
        valid = 1. - smoothstep(.15+.009*z,.56+.038*z,gap);
        distance = high;
        if(valid>.01) break;
      }
    }
    prev = t;
  }
  if (valid <= .01) return surface;
  float edge = max(abs(hit.x-.5),abs(hit.y-.5));
  valid *= (1.-smoothstep(.405,.492,edge))*(1.-smoothstep(21.,31.,distance));
  float blur = .0011 + .00008*distance + (1.-wet)*.005;
  hit += drift * (.68 + .41*smoothstep(0.,7.,distance));
  vec3 color = textureLod(image,hit,0.).rgb*.44;
  color += textureLod(image,hit+vec2(0.,blur),0.).rgb*.28;
  color += textureLod(image,hit-vec2(0.,blur),0.).rgb*.28;
  return mix(surface,min(color,vec3(3.5)),fresnel*valid*amount);
}
`
