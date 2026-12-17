import { Tile } from './geometry.ts'

// The atlas takes fract(v), leaving the integer part available for the finish.
// Negative V on a blank tile is reserved for these opaque car surfaces.
// U, including the utility-visibility bit, remains unchanged.
export const enamel = -3, glass = -5, chrome = -7, windshield = -9, saloon = -11
export const tyre = -13, tread = -15, sidePort = -17, sideStarboard = -19, rotor = -21

export { laneSign } from './vehicle-profile.ts'

export const carRoughness = `
  bool automotive = tile == ${Tile.Plain}. && vMapUv.y < -1.5;
  if (automotive && vMapUv.y < -19.5) {
    // Vented cast-iron rotor. Only the open spokes reveal the two
    // staggered rows of drillings and the honed radial wear bands.
    vec2 hub=fract(vMapUv);
    float holes=length((fract(hub*vec2(23.,2.)+vec2(floor(2.*hub.y)*.5,0.))-.5)*vec2(1.,1.81));
    float cut=1.-smoothstep(.092,.167,holes);
    float sweep=.92+.08*sin(hub.y*109.);
    diffuseColor.rgb=vColor.rgb*sweep*(1.-.89*cut);
    roughnessFactor=.38+cut*.43;
    automotive=false;
  }
  if (automotive && vMapUv.y < -11.5 && vMapUv.y > -15.5) {
    vec2 coord = fract(vMapUv);
    float shoulder = abs(coord.y-.5);
    float rubberNoise = .031 * fine.g;
    if (vMapUv.y < -13.5) {
      float tread = fract(coord.x*39. + shoulder*.61);
      rubberNoise += .099 * step(.69,tread) + .11 * step(.923,fract(coord.y*4.));
    } else {
      float stamp = smoothstep(.51,.56,coord.y) * (1.-smoothstep(.68,.75,coord.y));
      rubberNoise -= stamp * step(.38,fract(coord.x*103.))*.47;
      float badges=smoothstep(.17,.29,coord.y)*(1.-smoothstep(.371,.429,coord.y));
      rubberNoise -= badges*step(.722,fract(coord.x*5.))*step(.34,fract(coord.x*159.-coord.y*.23))*.51;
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
      vec3 leather=vec3(.044,.085,.111)*shade;
      // Warm line of the opposite sill and backlit glass. The far
      // side moves faster than the near seat when looking into a door.
      vec2 farPane=cabin-.155*ray;
      bool sideGlass=vMapUv.y < -15.5;
      float ambient=smoothstep(.264,.364,farPane.y)*(1.-smoothstep(.717,.802,farPane.y));
      float stanchion=sideGlass?abs(farPane.x-.48):abs(abs(farPane.x-.5)-.367);
      float opposite=ambient*smoothstep(.013,.051,stanchion)*(1.-smoothstep(.83,.97,n.y));
      float sunbeam=smoothstep(.43,.65,farPane.y+.049*cos(18.*farPane.x));
      leather+=mix(vec3(.052,.064,.078),vec3(.134,.096,.054),sunbeam)*opposite*(1.-switchedOn*.91);
      if(vMapUv.y < -15.5) {
        // Parallax of the seat and its headrest. The near and far window
        // frames shift in opposite directions as the camera passes.
        float u = vMapUv.y < -17.5 ? cabin.x : 1.-cabin.x;
        float y = cabin.y;
        float x = u-.245+.121*y;
        vec2 back = abs(vec2(x,y-.093));
        float seat = length(max(back-vec2(.054,.251),vec2(0.)));
        vec2 rest = abs(vec2(x+.016,y-.494));
        float head = length(max(rest-vec2(.037,.059),vec2(0.)));
        float trim = 1.-smoothstep(.016,.039,min(seat,head));
        trim=max(trim,step(y,.088+.09*u));
        trim=max(trim,(1.-smoothstep(.025,.033,abs(x)))*step(y,.437));
        trim=max(trim,.41*(1.-smoothstep(.015,.042,abs(u-.709-.102*y))));
        leather = mix(leather*1.35,vec3(.008,.014,.019),trim);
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
        float x = abs(abs(cabin.x-.5)-.219);
        float back = length(max(vec2(x-.083,cabin.y-.313),vec2(0.)));
        float head = length(max(vec2(x-.044,abs(cabin.y-.478)-.069),vec2(0.)));
        float mask = min(smoothstep(.04,.077,back),smoothstep(.013,.032,head));
        float rods=step(.34,cabin.y)*step(cabin.y,.42)*(1.-smoothstep(.004,.008,abs(x-.026)));
        mask *= 1.-rods;
        mask *= smoothstep(.132,.146,cabin.y);
        vec2 mirror = abs(q-vec2(.5,.849));
        mask *= smoothstep(.023,.031,length(max(mirror-vec2(.058,.017),vec2(0.))));
        mask *= 1.-step(.861,q.y)*(1.-smoothstep(.008,.011,mirror.x));
        vec2 steering=(q-.073*ray-vec2(.703,.223))*vec2(1.,.644);
        float wheel = 1.-smoothstep(.005,.014,abs(length(steering)-.104));
        wheel=max(wheel,1.-smoothstep(.023,.032,length(steering)));
        wheel=max(wheel,step(abs(steering.y),.008)*step(abs(steering.x),.103));
        mask *= 1.-wheel;
        leather += vec3(.022,.035,.043)*wheel;
        leather *= .191+.809*mask;
        float dash=1.-smoothstep(.012,.024,abs(cabin.y-.128-.012*cabin.x));
        leather+=vec3(.097,.065,.026)*dash*(1.-wheel);
        float piping=1.-smoothstep(.004,.009,abs(back-.03));
        leather+=vec3(.022,.022,.017)*piping*(1.-wheel);
        float rivet=1.-smoothstep(.015,.018,length(q-vec2(.833,.145)));
        leather+=vec3(.119,.373,.249)*rivet;
      }
      float border=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
      float frame = smoothstep(.007,.021,border);
      diffuseColor.rgb = leather*.32*frame;
      totalEmissiveRadiance += (coast*(.129+.312*edge)*shade + leather*(.637-.286*weather.y))*frame;
    }
  }
`
