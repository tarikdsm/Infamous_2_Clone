import { Mesh, MeshLambertMaterial, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { Batch, Tile } from './geometry.ts'
import { roughNoise, type Weather } from './materials.ts'

type Gantry = [x: number, z: number, span: number, height: number]
type Dock = [x: number, z: number, width: number, depth: number]
export const terminals: { dock: Dock; cranes: Gantry[] }[] = [
  { dock: [84,-207,132,24], cranes: [[52,-194,55,32],[102,-204,65,45]] },
  { dock: [224,-27,32,134], cranes: [[197,-78,52,37],[210,15,55,40]] },
  { dock: [-221,100,30,54], cranes: [[-198,99,51,32]] },
]

// Both quay and gantry foundations cast colour into the rough water.
function dockShadows() {
  const piers = terminals.flatMap(({dock, cranes}) => [dock,
    ...cranes.map(([x,z,span]) => [x,z,span*.8,19.4])])
  return piers.map(([x,z,w,d]) =>
    `berth(q-vec2(${x}.,${z}.),vec2(${(w/2).toFixed(1)},${(d/2).toFixed(1)}))`).join(' + ')
}

export function ocean(level: number, weather: Weather) {
  const noise = roughNoise()
  const material = new ShaderMaterial({
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), tick: { value: 0 }, noiseMap: { value: noise }, weather },
    fog: true,
    vertexShader: `
      varying vec3 p;
      #include <fog_pars_vertex>
      void main() {
        p = (modelMatrix * vec4(position, 1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      varying vec3 p;
      uniform float tick;
      uniform vec2 weather;
      uniform sampler2D noiseMap;
      #include <common>
      #include <fog_pars_fragment>
      float berth(vec2 q, vec2 extents) {
        vec2 d = abs(q) - extents;
        return 1. - smoothstep(.0, 6., length(max(d, .0)));
      }
      void main() {
        vec3 v = normalize(cameraPosition - p);
        vec2 uv = p.xz;
        mat2 wind = mat2(.86,.51,-.51,.86);
        vec3 capillary = texture2D(noiseMap, wind * uv * vec2(.014,.022) - tick*vec2(-.007,.016)).rgb;
        vec3 a = texture2D(noiseMap, uv * vec2(.005,.015) + tick * vec2(.001,-.006)).rgb;
        vec3 b = texture2D(noiseMap, uv * vec2(.00091,.0032) - tick * vec2(.0004,-.0018)).rgb;
        vec3 c = texture2D(noiseMap, uv * vec2(.00025,.00092) + tick * .0002).rgb;
        vec3 n = normalize(vec3(a.r * .23 + b.r * .18 + c.b * .22 - .315, 1.,
          a.g * .43 + b.g * .21 + c.g * .36 - .5));
        n = normalize(n * vec3(1.+weather.x*.41,1.,1.+weather.x*.57) + (capillary-.5)*.13);
        vec3 r = reflect(-v,n);
        vec3 sun = normalize(vec3(-.62,.56,-.55));
        float f = pow(1. - clamp(dot(n,v),0.,1.),3.);
        float glow = clamp(dot(r, sun),0.,1.);
        vec3 sky = mix(vec3(.44,.32,.25),vec3(.16,.34,.58),smoothstep(.0,.48,r.y));
        vec3 sea = mix(vec3(.012,.045,.073),vec3(.033,.192,.173), b.g*.28+c.g*.6);
        float pier = max(abs(p.x),abs(p.z)) - 168.;
        sea *= .42 + .58 * smoothstep(0.,7.,pier);
        float foam = 1. - smoothstep(.0,.46, pier - b.r * 1.14 + .26 * sin(tick + c.r*13.));
        sea = mix(sea, vec3(.53,.76,.74), foam * (.35 + a.g * .65));
        vec3 color = mix(sea,sky,.03 + .56 * f);
        // Intersect the reflected view with the approximate radius of the
        // opposite bank. Low rays catch the hills, steep rays reflect the sky.
        float range = length(uv);
        float shoreAngle = atan(uv.x,-uv.y);
        float shoreRadius = 309. + 14.*sin(7.*shoreAngle) + 12.*sin(11.*shoreAngle+.62)
          + 4.*sin(23.*shoreAngle);
        float remaining = max(0.,shoreRadius-range);
        float heightOnBank = remaining * max(.025,v.y+(a.g-.5)*.13) / max(.21,dot(-v.xz,normalize(uv)));
        float shimmer = dot(vec3(.24,.48,.28),vec3(capillary.g,a.r,b.b));
        float silhouette = 40.+11.*sin(6.*shoreAngle)+23.*sin(11.*shoreAngle+1.23)+49.*(shimmer-.5);
        float mountain = 1.-smoothstep(.21*silhouette,1.47*silhouette,heightOnBank);
        float coast = 1.-smoothstep(0.,14.,heightOnBank+shimmer*6.-2.);
        vec3 reflected = mix(vec3(.011,.087,.082),vec3(.132,.22,.241),shimmer);
        color = mix(color,reflected,mountain*(.42+f*.39));
        color *= 1. - .35*coast;
        float surf = 1.-smoothstep(.1,1.6,abs(remaining-2.+(b.r-.5)*2.4));
        color += vec3(.67,.68,.61)*surf*shimmer;
        vec2 q = uv + (a.gb - .5) * 1.8 + b.rg - .5;
        float docks = min(1., ${dockShadows()});
        float boats = berth(q-vec2(25.,-237.),vec2(33.,6.))
                    + berth(q-vec2(-74.,206.),vec2(33.,6.))
                    + berth(q-vec2(189.,-137.),vec2(33.,6.));
        float reflection = clamp(docks + boats,.0,1.);
        float dusk = weather.y + weather.x*.58;
        vec3 glint = mix(vec3(1.,.62,.24),vec3(.09,.15,.27),weather.y+weather.x);
        color += glint * (.48 * pow(glow,12.) + 2.3 * pow(glow,56.) + 14. * pow(glow,390.))
          * (1.-mountain*.74);
        color *= 1. - reflection * .71;
        color += vec3(.53,.64,.56) * (.04 + reflection) * smoothstep(.74,.93,a.r*b.g);
        color = mix(color,vec3(.18,.312,.387),smoothstep(145.,483.,length(cameraPosition-p))*.67);
        color *= mix(vec3(1.),vec3(.05,.113,.241),dusk);
        float shore = exp(-.13 * max(.0,pier));
        float flicker = smoothstep(.36,.68,b.g*.4+a.b*.6);
        color += vec3(1.,.45,.12)*dusk*flicker*(.08*shore+.22*docks+.09*boats);
        float smear = ((a.r-.5)*.011 + (b.b-.5)*.024 + (capillary.g-.5)*.012);
        vec2 lights = vec2(shoreAngle*1.48+smear,.034*shimmer);
        float cityLights = textureLod(noiseMap,lights,.42).r;
        float houses = cos(8.*shoreAngle+.45)+.76*sin(13.*shoreAngle+.61)+.43*cos(21.*shoreAngle);
        float windows = smoothstep(-.67,.26,houses)*smoothstep(.55,.88,cityLights);
        color += vec3(.75,.432,.162)*dusk*coast*flicker*windows;
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  material.addEventListener('dispose', () => noise.dispose())
  const mesh = new Mesh(new PlaneGeometry(1800,1800),material)
  mesh.name = 'Baía do Farol'
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = level
  mesh.renderOrder = 1
  return mesh
}

function wharf(batch: Batch, x: number, z: number, w: number, d: number) {
  const iron = 0x3c4444
  batch.box(x,-2,z,w,4.4,d,0x70685f,Tile.Slab,1,1,false,.31)
  batch.box(x,.14,z,w+.4,.45,d+.4,0xa3927e,Tile.Slab)
  batch.floor(x,.373,z,w,d,0x988a78,Tile.Slab)
  for (const side of [-1,1]) {
    for(let i=0;i<w;i+=6.4)
      batch.box(x+i-w*.5,-1.21,z+side*d*.5,.47,4.05,.77,iron)
    for(let i=0;i<d;i+=6.4)
      batch.box(x+side*w*.5,-1.23,z+i-d*.5,.77,4.05,.47,iron)
  }
  const store = (a: number,b: number, rows: number) => {
    batch.floor(a+.41,.386,b+3.,7.45,8.95,0x6a6156,Tile.Slab)
    batch.floor(a,.391,b+2.53,6.58,7.93,0x433d37,Tile.Slab)
    for(let j=0;j<rows;j++) for(let i=0;i<3;i++) {
      const h = .4 + 2.61*j
      const paint = [0x9b4935,0xe08c42,0x38737b,0xc6baa5,0x425c69][(i+2*j+rows)%5]
      batch.box(a,h+1.28,b+i*2.53,6.1,2.56,2.42,paint,Tile.Container,1,1,false,.57)
      batch.box(a,h+.08,b+i*2.53,6.14,.22,2.46,iron)
    }
  }
  const silo = (a: number,b: number,height: number) => {
    batch.tube([a,.29,b],[a,.41,b],5.97,iron,14,5.97,true)
    batch.tube([a,.21,b],[a,height,b],5.31,0xdbcfad,14,5.31,false,Tile.Slab)
    batch.tube([a,height,b],[a,height+1.62,b],5.47,0xb9a68d,14,1.62,true)
    for(const y of [1.12,height*.68,height-.15])
      batch.tube([a,y-.37,b],[a,y,b],5.38,y===1.12?iron:0x9f4934,14)
    batch.tube([a,height+1.62,b],[a,height+3,b],.68,iron,6,.68,true)
  }
  if (w>d) {
    store(24,-213,3)
    store(34,-213,2)
    store(59,-215,3)
    store(70,-215,1)
    store(143,-205,2)
    silo(141,-212,14)
  } else if(x>0) {
    for(let i=0;i<4;i++) {
      store(215,-58+13*i,i%2+2)
      store(223,-58+13*i,3-i%2)
    }
    silo(232,-85,22)
    silo(232,-73,16)
    silo(231,31,18)
  } else {
    store(-224,78,2)
    store(-216,78,3)
    store(-218,115,2)
    silo(-229,118,17)
    silo(-229,104,23)
  }
  for(const side of [-1,1]){
    const a=x+(w*.5-2)*side,b=z+(d*.5-2)*side
    batch.tube([a,.31,b],[a,15,b],.21,iron,5,.13)
    batch.box(a,15,b,3.1,.21,.47,iron)
    for(const s of [-1,1]) batch.box(a+s,14.58,b,.82,.72,.43,0xfdda9c,Tile.Luminaire)
  }
}

function crane(batch: Batch, x: number, z: number, span: number, h: number) {
  const rust = 0xdf693b, amber = 0xf39436, wire = 0x413e42
  batch.box(x,-2,z,span*0.78,5,19,0x625d59,Tile.Slab,1,1,false,.36)
  batch.box(x,0.52,z,span*0.8,0.48,19.4,0x9f917b,Tile.Slab)
  batch.floor(x,.77,z,span*.79,19.14,0x716d65,Tile.Slab)
  for (let i = -4; i <= 4; i++) {
    for (const s of [-1,1]) batch.box(x+i*span*.085,-.77,z+s*9.64,.76,3.7,1.1,wire)
  }
  for (const s of [-1,1]) {
    batch.box(x,.782,z+s*9.29,span*.79,.018,.32,amber,Tile.Stripe)
    batch.box(x+s*8,.788,z,5,.02,18,0x443e38)
    batch.box(x+s*8,.834,z,1.52,.14,18.87,0x696157)
    batch.box(x+s*11,.79,z,.15,.025,18.7,amber)
    for(let i=-3;i<=3;i++) batch.box(x+s*8,1.25,z+i*1.94,3.32,.86,1.3,wire)
    for (const a of [-1,1]) {
      batch.tube([x+a*8,0,z+s*6],[x+a*5,h,z+s*4],1.21,rust,5,0.94)
      batch.tube([x+a*6,h*0.65,z+s*5],[x-a*7,h*0.13,z+s*5],0.32,amber,4)
    }
    batch.tube([x-5,h,z+s*4],[x,h+12,z+s*2],0.63,rust,5)
    batch.tube([x+5,h,z+s*4],[x,h+12,z+s*2],0.63,rust,5)
    batch.tube([x,h+12,z+s*2],[x+span*0.52,h+1,z+s*3],0.12,wire,4)
    batch.tube([x,h+12,z+s*2],[x-span*0.31,h+1,z+s*3],0.12,wire,4)
    batch.box(x+span*0.12,h,z+s*3,span,1.4,1.2,amber,Tile.Plain,1,1,true)
    batch.box(x+span*0.12,h+2.43,z+s*3,span,.37,.43,rust)
    batch.box(x+span*0.12,h+3.51,z+s*3,span,.09,.09,wire)
    for (let i = 0; i < 16; i++) {
      const start = x + span * (i/16 - .38)
      batch.tube([start,h+.64,z+s*3],[start,h+3.5,z+s*3],.095,rust,4)
      batch.tube([start,h+(i%2?2.4:.64),z+s*3],[start+span/16,h+(i%2?.64:2.4),z+s*3],.14,rust,4)
    }
    batch.box(x+s*8,1.98,z,3.54,1.42,14.62,wire)
    batch.box(x+s*8,2.86,z,3.72,.53,15,amber)
    batch.box(x+span*0.24,h-1,z+s*2.43,3.15,1.93,.1,0x375057)
    for (const a of [-1,1]) batch.tube([x+span*.38+a*1.93,h,z+s*1.42],
      [x+span*.38+a*1.42,h-12,z+s*1.2],.085,wire,4)
  }
  batch.box(x,h*0.67,z,14,1.2,12,rust,Tile.Plain,1,1,true)
  for(const s of [-1,1]){
    // Maintenance gantries and flash beacons across the upper beams.
    const py=h*.67+.61
    batch.box(x,py+.99,z+s*5.93,14,.084,.086,wire)
    for(let i=-4;i<=4;i++) batch.box(x+i*1.68,py+.49,z+s*5.93,.089,1,.089,wire)
    batch.box(x+s*5.6,h*.69,z,1.43,1.61,9.13,amber)
    batch.box(x,py-.57,z+s*6.02,5.1,.78,.13,0xf5ab49,Tile.Stripe)
    batch.box(x+s*7.1,h*.67,z,.73,.64,2.61,0xf6cc81,Tile.Luminaire)
  }
  for(let i=0;i<=8;i++)
    batch.box(x+span*(i/8-.38),h+.49,z,.53,.63,6.52,rust,Tile.Plain,1,1,true)
  batch.box(x,h+12,z,.91,.91,4.75,rust,Tile.Plain,1,1,true)
  batch.box(x-span*0.28,h+2,z,6,3.8,7,0xe0c29e,Tile.Container,1,1,true)
  batch.box(x+span*.38,h-.16,z,5.37,.93,6.33,wire,Tile.Plain,1,1,true)
  batch.box(x+span*0.38,h-12,z,6,1.1,3.2,rust,Tile.Stripe,1,1,true)
  batch.box(x+span*0.24,h-1,z,3.8,3.6,4.8,0xf7e2b8,Tile.Plain,1,1,true)
  for (let i=0;i<10;i++) batch.box(x-span*.32+i*.43,h+2,z+3.56,.22,3.13,.2,wire)
  batch.tube([x,h+12,z],[x,h+15.5,z],.13,wire)
  batch.box(x,h+15.68,z,.42,.42,.42,0xf63a27,Tile.Luminaire)
  for(const sign of [-1,1]){
    batch.box(x+span*.12+sign*span*.5,h+1,z,.43,.37,.39,0xf74921,Tile.Luminaire)
    batch.box(x+span*.24,h-1.23,z+sign*2.52,2.71,.86,.12,0xffca7b,Tile.Luminaire)
  }
}

function freighter(batch: Batch, x: number, z: number) {
  const hull = 0x273943, rail = 0xcdc3a7
  batch.box(x-3,-2,z,59,6.7,12,hull)
  batch.box(x-3,1.26,z,59,0.67,12.1,0xc5804a)
  batch.box(x-3,-2.1,z,59.2,1,12.2,0x9f3228)
  for (const s of [-1,1]) {
    const pz = z + s*6
    const a = x+26.5
    if (s > 0) batch.quad([a,-3,pz],[x+32,-3,z],[x+35,1.6,z],[a,1.6,pz],hull)
    else batch.quad([x+32,-3,z],[a,-3,pz],[a,1.6,pz],[x+35,1.6,z],hull)
    batch.tube([x-32,2.53,pz],[a,2.53,pz],.046,rail,4)
    batch.tube([a,2.53,pz],[x+35,2.53,z],.046,rail,4)
    for (let i = 0; i < 25; i++) {
      batch.box(x-32+i*2.42,2,pz,.06,1.05,.06,rail)
      if (i<6) batch.box(x-25+i*1.55,6,z+s*5.04,.74,.77,.12,hull,Tile.Luminaire)
    }
  }
  batch.quad([x+26.5,1.61,z+6],[x+35,1.61,z+.1],[x+35,1.61,z-.1],[x+26.5,1.61,z-6],rail)
  batch.box(x - 21,6,z,10,9,10,0xe0c8a2)
  batch.box(x - 21,9.6,z,11,1.42,11,0x374549)
  batch.box(x - 21,10.8,z,11.4,0.83,11.4,0xd4d0b4)
  batch.box(x - 26,7,z,4,13,4,0xb34323)
  batch.box(x - 19,13,z,0.54,10,0.54,0x38373a)
  batch.box(x-26,12.5,z,4.13,1.1,4.13,hull)
  batch.box(x-19,15.3,z,4,.23,.3,rail)
  for (let i = 0; i < 6; i++) for (const s of [-1,1]) {
    const px = x - 11 + i * 6, high = 4.1 + (i % 2) * 2
    batch.box(px,1.61+high/2,z + s*3,5.7,high,4.6,
      [0x496b71,0xc65732,0xc08a44][(i + 1 + s) % 3])
    for (let j = 0; j < 9; j++) batch.box(px-2.41+j*.6,1.61+high/2,z+s*5.33,.1,high,.1,hull)
    batch.box(px,3.67,z+s*5.37,5.78,.17,.15,rail)
  }
}

export function skyline(weather: Weather) {
  const batch = new Batch()
  freighter(batch,25,-237)
  freighter(batch,-74,206)
  freighter(batch,189,-137)
  const mat = new MeshLambertMaterial({vertexColors:true})
  mat.onBeforeCompile = shader => {
    shader.uniforms.weather = weather
    shader.vertexShader = 'varying float fixture; varying vec3 loc;\n' + shader.vertexShader.replace('#include <fog_vertex>', `
      fixture = floor(uv.x/128.);
      loc = position;
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth *= .79;
      #endif
    `)
    shader.fragmentShader = 'varying float fixture; varying vec3 loc; uniform vec2 weather;\n' + shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if (abs(fixture - ${Tile.Slab}.) < .5) {
          vec2 grout = abs(fract(loc.xz*.222)-.5);
          float panel = smoothstep(.003,.025,min(grout.x,grout.y));
          float age = fract(sin(dot(floor(loc.xz*.222+.5),vec2(17.1,63.7)))*1771.);
          diffuseColor.rgb *= (.71+.29*panel) * (.84+.28*age) * smoothstep(-4.,.54,loc.y);
        } else if (abs(fixture - ${Tile.Container}.) < .5) {
          diffuseColor.rgb *= .8+.2*cos((loc.x+loc.z)*16.);
        } else if (abs(fixture - ${Tile.Stripe}.) < .5) {
          diffuseColor.rgb *= .23+.77*step(.5,fract((loc.x-loc.y)*.73));
        }
      `)
      .replace('#include <emissivemap_fragment>',`
        if (abs(fixture - ${Tile.Luminaire}.) < .5) {
          totalEmissiveRadiance += vec3(3.7,.98,.21) * (weather.x*.56+weather.y);
        }
      `)
  }
  const mesh = new Mesh(batch.finish()!,mat)
  mesh.name = 'Cargueiros'
  return [mesh,...terminals.map(({dock,cranes},index)=>{
    const sector = new Batch()
    wharf(sector,...dock)
    for(const coords of cranes) crane(sector,...coords)
    const port = new Mesh(sector.finish()!,mat)
    port.name = ['Terminal Norte','Terminal Leste','Terminal Oeste'][index]
    return port
  })]
}
