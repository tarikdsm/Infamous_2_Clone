import { Tile } from './geometry.ts'

// The atlas takes fract(v), leaving the integer part available for the finish.
// Negative V on a blank tile is reserved for these opaque car surfaces.
// U, including the utility-visibility bit, remains unchanged.
export const enamel = -3, glass = -5, chrome = -7, windshield = -9, saloon = -11
export const tyre = -13, tread = -15, sidePort = -17, sideStarboard = -19

/** +Z or +X facing, with right-hand parking relative to each road centreline. */
export function laneSign(x: number,z: number,w: number,d: number) {
  const offset = d>w ? x : z
  return (d>w ? -1 : 1)*Math.sign(offset-40*Math.round(offset/40))
}

export const carRoughness = `
  bool automotive = tile == ${Tile.Plain}. && vMapUv.y < -1.5;
  if (automotive && vMapUv.y < -11.5 && vMapUv.y > -15.5) {
    vec2 coord = fract(vMapUv);
    float shoulder = abs(coord.y-.5);
    float rubberNoise = .031 * fine.g;
    if (vMapUv.y < -13.5) {
      float tread = fract(coord.x*39. + shoulder*.61);
      rubberNoise += .099 * step(.69,tread) + .11 * step(.923,fract(coord.y*4.));
    } else {
      float stamp = smoothstep(.51,.56,coord.y) * (1.-smoothstep(.68,.75,coord.y));
      rubberNoise -= stamp * step(.38,fract(coord.x*103.))*.35;
      rubberNoise += .31 * step(.94,fract(coord.y*4.));
    }
    diffuseColor.rgb *= 1.-rubberNoise;
    roughnessFactor = .81-.26*weather.x;
    automotive = false;
  }
  if (automotive) {
    bool paint = vMapUv.y > -3.5;
    bool metal = vMapUv.y < -5.5 && vMapUv.y > -7.5;
    roughnessFactor = paint ? .32 - .12*weather.x : metal ? .235 : .165;
    diffuseColor.rgb = vColor.rgb * (.85 + .15*mix(1.,contact,onStreet));
  }
  if (tile == ${Tile.Bus}.) totalEmissiveRadiance += cell.rgb * .38;
`

// A small opaque reflection model. The projected skyline lives in world
// space. Both the glint and the dark cabin move as the camera passes by.
export const carClearcoat = `
  if (automotive) {
    normal = normalize(normal - grainNormal*.955);
    bool paint = vMapUv.y > -3.5;
    bool metal = vMapUv.y < -5.5 && vMapUv.y > -7.5;
    vec3 n = normalize(normal * mat3(viewMatrix));
    vec3 eye = normalize(cameraPosition-cityP);
    vec3 reflected = reflect(-eye,n);
    float edge = pow(1.-clamp(dot(eye,n),0.,1.),3.);
    vec2 hit = cityP.xz + 11.*reflected.xz / max(.6,max(abs(reflected.x),abs(reflected.z)));
    float street = dot(hit,vec2(.79,.61));
    float up = cityP.y*.11 + reflected.y;
    float block = floor(street*.28);
    float h = .37 + .15*sin(block*4.2) + .065*cos(street*.7);
    float sunlight = clamp(.55-.38*(reflected.x+reflected.z),0.,1.);
    vec3 sky = mix(vec3(.43,.69,.96),vec3(1.44,.96,.52),sunlight);
    sky = mix(sky,vec3(.25,.41,.55),weather.x);
    sky = mix(sky,vec3(.055,.108,.226),weather.y);
    sky *= mix(vec3(1.),vec3(.28,.45,.67),smoothstep(.09,.94,up));
    float lights = smoothstep(.17,.58,cos(street*3.7)) * smoothstep(.16,.57,sin(up*21.));
    vec3 city = vec3(.076,.109,.137)*(.83+.38*cos(street*1.37));
    city += vec3(.58,.28,.11)*lights*(.09+.78*weather.y);
    vec3 coast = mix(city,sky,smoothstep(h-.09,h+.09,up));
    coast = mix(vec3(.052,.061,.076),coast,smoothstep(-.16,.12,up));
    if(paint || metal) {
      totalEmissiveRadiance += coast * (metal ? .283 : .069+.19*edge);
    } else {
      vec2 q=fract(vMapUv);
      // Seat backs, rear-view mirror and bus rails, behind the tinted glass.
      vec2 ray=vec2(dot(eye.xz,vec2(n.z,-n.x)),eye.y);
      vec2 cabin = q - .185*ray / max(.53,dot(n,eye));
      float shade = .36+.53*smoothstep(.04,.685,q.y);
      vec3 leather=vec3(.044,.103,.132)*shade;
      if(vMapUv.y < -15.5) {
        // Parallax of the seat and its headrest. The near and far window
        // frames shift in opposite directions as the camera passes.
        float u = vMapUv.y < -17.5 ? cabin.x : 1.-cabin.x;
        float y = cabin.y;
        float x = u-.29+.126*y;
        vec2 back = abs(vec2(x,y-.093));
        float seat = length(max(back-vec2(.054,.251),vec2(0.)));
        vec2 rest = abs(vec2(x+.016,y-.494));
        float head = length(max(rest-vec2(.037,.059),vec2(0.)));
        float trim = 1.-smoothstep(.016,.039,min(seat,head));
        trim=max(trim,step(y,.088+.09*u));
        trim=max(trim,(1.-smoothstep(.025,.033,abs(x)))*step(y,.437));
        trim=max(trim,.41*(1.-smoothstep(.015,.042,abs(u-.709-.102*y))));
        leather = mix(leather*1.35,vec3(.006,.017,.024),trim);
        leather += vec3(.046,.043,.029)*step(.62,y)*smoothstep(.62,.97,y);
      } else if(vMapUv.y < -9.5) {
        float rail = 1.-smoothstep(.009,.017,abs(cabin.x-.168));
        float x = abs(fract(cabin.x*2.)-.5);
        float seats = smoothstep(.28,.305,cabin.y+.18*smoothstep(.266,.441,x));
        float strip = 1.-smoothstep(.016,.032,abs(cabin.y-.856));
        float loop = length((vec2(x,cabin.y-.604))*vec2(.39,1.));
        float strap = (1.-smoothstep(.004,.012,abs(loop-.039))) +
          step(x,.019)*step(.642,cabin.y)*step(cabin.y,.758);
        float interior = smoothstep(.34,.45,cabin.y)*(1.-smoothstep(.598,.674,cabin.y));
        leather = mix(vec3(.016,.045,.061),leather*1.27,seats);
        leather += vec3(.04,.111,.146)*interior;
        leather += vec3(.54,.237,.026)*(rail+strap) + vec3(.187,.163,.115)*strip;
        totalEmissiveRadiance += vec3(.77,.50,.23)*switchedOn*seats*(.048+.054*q.y+.59*strip+.11*strap);
      } else if(vMapUv.y < -7.5) {
        float x = abs(abs(cabin.x-.5)-.216);
        float back = length(max(vec2(x-.098,cabin.y-.284),vec2(0.)));
        float head = length(max(vec2(x-.045,abs(cabin.y-.44)-.071),vec2(0.)));
        float mask = min(smoothstep(.04,.077,back),smoothstep(.013,.032,head));
        mask *= smoothstep(.132,.146,cabin.y);
        vec2 mirror = abs(q-vec2(.5,.849));
        mask *= smoothstep(.023,.031,length(max(mirror-vec2(.058,.017),vec2(0.))));
        vec2 steering=(q-.073*ray-vec2(.703,.223))*vec2(1.,.644);
        float wheel = 1.-smoothstep(.005,.014,abs(length(steering)-.104));
        wheel=max(wheel,1.-smoothstep(.023,.032,length(steering)));
        wheel=max(wheel,step(abs(steering.y),.008)*step(abs(steering.x),.103));
        mask *= 1.-wheel;
        leather += vec3(.022,.035,.043)*wheel;
        leather *= .164+.836*mask;
      }
      float border=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
      float frame = smoothstep(.007,.021,border);
      diffuseColor.rgb = leather*.32*frame;
      totalEmissiveRadiance += (coast*(.146+.318*edge)*shade + leather*(.544-.19*weather.y))*frame;
    }
  }
`
