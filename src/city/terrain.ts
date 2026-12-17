import { Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { Tile } from './geometry.ts'
import { roughNoise, type Weather } from './materials.ts'
import { settlement } from './shore.ts'
import { arcs, rangeGeometry } from './ranges.ts'

const haze = `
  #include <fog_pars_fragment>
  uniform vec2 weather;
  vec3 atmosphere(vec3 rgb, vec3 v, float farMix) {
    vec3 sun = normalize(vec3(-.62,.56,-.55));
    vec3 dir = -normalize(v);
    float warm = pow(max(0.,dot(dir,sun)),3.) * (1.-weather.x-weather.y);
    float dist = length(v);
    float air = smoothstep(95.,646.,dist);
    vec3 fog = mix(vec3(.059,.163,.219),vec3(.179,.247,.329),farMix);
    fog += vec3(.282,.168,.071)*warm;
    #if defined(USE_FOG) && defined(FOG_EXP2)
      float d = fogDensity * dist;
      fog = mix(fog,fogColor,(.12+weather.x*.39)*(1.-exp(-d*d)));
    #endif
    float dark = weather.x*.53 + weather.y;
    rgb *= mix(vec3(1.),vec3(.058,.12,.29),dark);
    fog *= mix(vec3(1.),vec3(.092,.166,.342),dark);
    float density = .133 + air*.34 + farMix*.17 + weather.x*.21;
    return mix(rgb,fog,clamp(density,.07,.91));
  }
`

export function cliffs(weather: Weather) {
  const noise = roughNoise()
  const mat = new ShaderMaterial({
    fog: true,
    uniforms: {...UniformsUtils.clone(UniformsLib.fog),grain: {value:noise},weather},
    vertexShader: `
      varying vec3 p;
      varying vec3 n;
      attribute vec4 patchInfo;
      varying vec4 patchID;
      void main() {
        p = position;
        n = normal;
        patchID = patchInfo;
        gl_Position = projectionMatrix * viewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D grain;
      varying vec3 p;
      varying vec3 n;
      varying vec4 patchID;
      ${haze}

      void main() {
        vec3 sun = normalize(vec3(-.62,.56,-.55));
        vec3 eye = cameraPosition - p;
        vec3 face = normalize(n);
        float layer = patchID.z;
        vec2 st = p.xz + normalize(p.xz)*p.y*.72;
        vec3 micro = texture2D(grain,st*.0082).rgb;
        vec3 bushes = texture2D(grain,st*.00176).rgb;
        vec3 strata = texture2D(grain,st*.00043).rgb;
        float crown = dot(vec3(micro.r,bushes.b,strata.g),vec3(.51,.31,.18));
        vec3 color;
        if (patchID.w > -.5) {
          vec2 uv = patchID.xy;
          float rim = 1. - dot(uv,uv);
          if (rim + (micro.g-.56)*.79 + (bushes.b-.48)*.44 < .19) discard;
          vec3 tangent = vec3(face.z,0.,-face.x);
          vec3 leafNormal = normalize(tangent*uv.x + vec3(0.,uv.y+.43,0.) + face*(.43+.41*rim));
          float light = max(0.,dot(leafNormal,sun));
          float ao = (.48+.5*uv.y+.44*crown);
          float shade = .66 + patchID.w*.51;
          vec3 foliage = mix(vec3(.008,.048,.054),vec3(.105,.224,.083),crown);
          color = foliage * ao * shade * (.48+light*vec3(2.62,2.13,1.17));
          color += vec3(.039,.134,.135)*.2*(1.-max(0.,uv.y));
        } else {
          float grass = smoothstep(.27,.56,face.y + (bushes.g-.5)*.28 + (strata.r-.5)*.32);
          vec2 cracks = vec2(atan(p.x,-p.z)*443.,p.y*.29);
          vec3 mineral = texture2D(grain,cracks*.0029).rgb;
          float vein = smoothstep(.57,.67,mineral.g*.55+mineral.r*.32+micro.b*.13);
          vec3 stone = mix(vec3(.035,.056,.072), vec3(.35,.273,.222),.22*micro.g+.34*mineral.b+.44*strata.g);
          stone *= .57 + vein*.37 + bushes.r*.37;
          vec3 forest = mix(vec3(.006,.045,.058),vec3(.096,.236,.118),crown);
          forest *= .38+1.2*crown;
          vec3 facet = normalize(face + (micro-.5)*.43 + (bushes-.5)*.41 + (mineral-.5)*.24);
          float direct = max(0.,dot(facet,sun));
          float side = max(0.,dot(face,vec3(-.63,.62,.39)));
          float ambient = .34 + strata.r*.28 + .24*face.y;
          color = mix(stone,forest,grass) * (ambient + direct*vec3(2.35,1.83,1.04));
          color += vec3(.094,.064,.035)*side*side*strata.r;
          float ridge = smoothstep(.13,.91,strata.g*.65+strata.b*.35);
          color *= (.53 + smoothstep(1.,87.,p.y)*.53) * (.65 + ridge*.73);
          float beach = 1.-smoothstep(-1.2,2.4,p.y + micro.g*1.6);
          color = mix(color,vec3(.46,.335,.198)*(.51+.72*micro.r),beach);
        }
        float lowMist = (.59+strata.b*.41)*(1.-smoothstep(3.,82.,p.y));
        color += vec3(.074,.115,.127) * lowMist * (.27+layer*.43);
        gl_FragColor = vec4(atmosphere(color,eye,layer*.5),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  mat.addEventListener('dispose', () => noise.dispose())
  return Array.from({length:arcs},(_,i)=>{
    const mesh = new Mesh(rangeGeometry(i),mat)
    mesh.name = 'Serra e mata · setor '+i
    return mesh
  })
}


export function fishingVillage(weather: Weather) {
  const mat = new ShaderMaterial({
    vertexColors:true,
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), weather },
    vertexShader:`
      varying vec3 p;
      varying vec3 pigment;
      varying vec3 face;
      varying vec3 surface;
      void main(){
        p = position;
        pigment = color.rgb;
        face = normal;
        float tile = floor(uv.x/128.);
        surface = vec3(uv.x-tile*128.,uv.y,tile);
        gl_Position = projectionMatrix * viewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 p;
      varying vec3 pigment;
      varying vec3 face;
      varying vec3 surface;
      ${haze}
      void main() {
        float tile = floor(surface.z+.5);
        vec2 tex = surface.xy;
        vec2 q = fract(tex);
        float sun = max(0.,dot(normalize(face),normalize(vec3(-.62,.56,-.55))));
        float ambient = .31 + .27 * smoothstep(.05,16.,p.y);
        float key = fract(52.982 * fract(dot(floor(tex) + floor(pigment.rb*5.),vec2(.06711056,.00583715))));
        vec3 rgb = pigment * (ambient + sun*vec3(1.51,1.12,.69));
        float dark = weather.x*.41+weather.y;
        float glow = 0.;
        if (tile == ${Tile.Sash}. || tile == ${Tile.Shutters}. || tile == ${Tile.Modern}.) {
          bool hotel = tile == ${Tile.Modern}.;
          vec2 opening = abs(q-.5);
          vec2 shade = vec2(hotel?.34:.212,hotel?.28:.259);
          float pane = step(opening.x,shade.x)*step(opening.y,shade.y);
          float border = step(opening.x,shade.x+.066)*step(opening.y,shade.y+.045);
          rgb = mix(rgb,vec3(.61,.59,.43)*(.39+.6*sun),border);
          vec3 glass = mix(vec3(.023,.053,.074),vec3(.116,.227,.26),key);
          rgb = mix(rgb,glass,pane);
          glow = pane*max(.03,smoothstep(.63,.88,key)*dark);
          if(tile==${Tile.Shutters}. && opening.x>.29 && opening.x<.41 && opening.y<.29)
            rgb *= vec3(.19,.38,.41);
          if (q.y>.87) rgb*=.51;
          rgb *= .78 + .22*smoothstep(.0,.37,q.y);
        }
        if(tile==${Tile.Tiles}.) rgb *= .8 + .18*sin(tex.x*12.) + .09*cos(q.y*12.56);
        if(tile==${Tile.Luminaire}.) glow = dark*3.;
        rgb *= .42 + .58*smoothstep(-1.,7.,p.y);
        if(tile==${Tile.Plain}. && p.y<.6) {
          rgb *= .61+.36*smoothstep(-2.4,.59,p.y);
          rgb *= .82+.19*step(.065,fract((p.x+p.z)*.44));
        }
        vec3 color = atmosphere(rgb,cameraPosition-p,.19);
        #if defined(USE_FOG) && defined(FOG_EXP2)
          float d = fogDensity*length(cameraPosition-p);
          color = mix(color, fogColor, .19*smoothstep(210.,420.,length(cameraPosition-p))*(1.-exp(-d*d)));
        #endif
        float distanceFade = 1. - smoothstep(190.,547.,length(cameraPosition-p));
        color += vec3(.82,.41,.13)*glow*(.13 + distanceFade*.67);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const meshes: Mesh<NonNullable<ReturnType<typeof settlement>>,ShaderMaterial>[] = []
  for (let i=0;i<arcs;i++) {
    const g = settlement(i)
    if(!g) continue
    const mesh = new Mesh(g,mat)
    mesh.name = 'Vilas da baía · setor '+i
    meshes.push(mesh)
  }
  return meshes
}
