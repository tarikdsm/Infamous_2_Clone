import { Mesh, type MeshStandardMaterial, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { Batch, Tile } from './geometry.ts'
import { roughNoise, type Weather } from './materials.ts'

import { terminals, ships, portNames, bayRadius } from './port.ts'
export { terminals } from './port.ts'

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
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog), tick: { value: 0 }, noiseMap: { value: noise }, weather,
      harborWeight: { value: 0 }, harborMap: { value: null }, harborMatrix: { value: new Float32Array(16) },
    },
    fog: true,
    vertexShader: `
      varying vec3 p;
      uniform mat4 harborMatrix;
      varying vec4 harborClip;
      #include <fog_pars_vertex>
      void main() {
        p = (modelMatrix * vec4(position, 1.)).xyz;
        harborClip = harborMatrix * vec4(p,1.);
        vec4 mvPosition = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      varying vec3 p;
      uniform mat4 harborMatrix;
      varying vec4 harborClip;
      uniform float harborWeight;
      uniform sampler2D harborMap;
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
        // The wind breaks the backwash against the quay into individual
        // patches. A continuous band here looks like a white pipe at eye level.
        float backwash = .23+.16*sin(tick*1.72+c.r*15.+b.g*6.)+.53*capillary.g;
        float edge = 1.-smoothstep(.0,.23+capillary.b*.25,pier-backwash+.54*(a.r-.4));
        float foam = edge*smoothstep(.36,.79,capillary.b*.41+a.g*.43+b.g*.16-.2*pier);
        sea = mix(sea, vec3(.38,.64,.63), foam * (.22 + a.g * .58));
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
                    + berth(q-vec2(202.,-113.),vec2(33.,6.));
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
        if (harborWeight > .0 && harborClip.w > .0) {
          float distanceToEye = length(cameraPosition-p);
          float close = 1.-smoothstep(5.,26.,distanceToEye);
          // Short wind ripples run across the long swell. Their coordinates
          // are world anchored, including while the photo camera rolls.
          vec2 shortWave = texture2D(noiseMap,wind*uv*vec2(.019,.064)+tick*vec2(.017,-.041)).rg-.5;
          vec2 slope = n.xz*.68 + (capillary.rb-.5)*.097 + shortWave*close*(.11+.08*weather.x);
          float ring = 0.;
          if (weather.x > .001 && close > .0) {
            vec2 cell = wind*uv*1.69;
            vec3 seed = textureLod(noiseMap,(floor(cell)+.5)/256.,.0).rgb;
            vec2 drop = (fract(cell)-.5-(seed.xy-.5)*.36)*wind;
            float age = fract(tick*(1.46+.76*seed.y)+seed.z);
            float radius = age*(.19+.09*seed.x);
            float wave = abs(length(drop)+.019*shortWave.r-radius);
            ring = weather.x*close*(1.-age)*smoothstep(.0,.09,age)*(1.-smoothstep(.007,.027,wave));
            slope += drop*ring*1.55;
          }
          vec3 ripple = normalize(vec3(slope.x,1.,slope.y));
          vec3 bounced = reflect(-v,ripple);
          vec3 delta = bounced - vec3(-v.x,v.y,-v.z);
          float incidence = clamp(v.y,.0,1.);
          float bend = (.09+.061*weather.x)*(.41+.59*smoothstep(.0,.29,incidence));
          // Anchor the image to the waterline. Pulling a distorted sample
          // below the clipped hull would reveal the bright shore behind it.
          float contact = clamp(reflection+shore,.0,1.);
          vec3 offset = delta*bend*(1.-.89*contact);
          offset.y += .0022*contact;
          vec4 reflectedRay = harborClip/harborClip.w + harborMatrix*vec4(offset,.0);
          vec2 sampleAt = reflectedRay.xy/reflectedRay.w*.5+.5;
          float border = max(abs(sampleAt.x-.5),abs(sampleAt.y-.5));
          float useMirror = harborWeight*(1.-smoothstep(.468,.5,border))
                            *(1.-smoothstep(96.,185.,distanceToEye));
          float roughness = .39 + weather.x*.62 + .46*(1.-incidence) + .39*abs(b.g-.5);
          vec3 image = textureLod(harborMap,sampleAt,roughness*(1.-.52*contact)).rgb;
          float bright = max(max(image.r,image.g),image.b);
          float fresnel = .14+.68*pow(1.-incidence,2.2);
          vec3 body = sea*mix(vec3(1.1,1.02,1.),vec3(.055,.117,.246),dusk);
          body *= 1.-.48*reflection;
          body *= 1.+.13*(capillary.r-.5)+.24*shortWave.g*close;
          image *= vec3(.78,.88,.94) + dusk*.54*smoothstep(.35,1.5,bright);
          vec3 harbor = mix(body,image,fresnel);
          harbor += vec3(.04,.068,.09)*ring*(.35+capillary.b);
          // Keep sun glitter narrow. Buildings between the water and the sun
          // attenuate the glitter instead of inheriting the open sky highlight.
          float sunlit = smoothstep(.13,.82,bright);
          float sparkle = max(0.,dot(bounced,sun));
          harbor += glint * sunlit*(1.-dusk)*(.44*pow(sparkle,37.)+8.*pow(sparkle,385.));
          harbor += vec3(.35,.54,.52)*foam*(.3+.5*a.g)*(1.-dusk*.9);
          color = mix(color,harbor,useMirror);
        }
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

function wharf(batch: Batch, terminal: typeof terminals[number]) {
  const [x,z,w,d]=terminal.dock
  const iron = 0x3c4444
  batch.box(x,-2,z,w,4.4,d,0x70685f,Tile.Slab,1,1,false,.31)
  batch.box(x,.14,z,w+.4,.45,d+.4,0xa3927e,Tile.Slab)
  batch.floor(x,.373,z,w,d,0xb6ac95,Tile.Slab,w/4,d/4)
  for (const side of [-1,1]) {
    batch.floor(x,.381,z+side*(d/2-.47),w-.9,.21,0xffe2a9,Tile.Warning,w/1.9)
    batch.floor(x+side*(w/2-.47),.381,z,d-.9,.21,0xffe2a9,Tile.Warning,d/1.9,1,Math.PI/2)
    for(let i=0;i<w-5;i+=8.6) {
      const px=x+i-w*.5+2
      batch.tube([px,-2.69,z+side*(d*.5+.18)],[px,.26,z+side*(d*.5+.18)],.36,iron,8,.36,true)
      batch.box(px,.13,z+side*(d*.5+.54),.24,.084,.13,0xffc16b,Tile.Luminaire)
    }
  }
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
      if(j===rows-1) batch.floor(a,h+2.565,b+i*2.53,6.06,2.38,paint,Tile.Corrugated,2)
      for(const side of [-1,1]) {
        batch.box(a+side*3.068,h+1.25,b+i*2.53,.055,2.34,2.24,paint,Tile.Gate)
        for(const dx of [-1,1]) batch.box(a+side*3.112,h+1.26,b+i*2.53+dx*.69,.05,2.22,.064,0xc3bfae)
      }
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
  for (const row of terminal.cargo) store(...row)
  for (const row of terminal.silos) silo(...row)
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
  batch.floor(x,.77,z,span*.79,19.14,0xafa593,Tile.Slab,span*.185,5)
  for (let i = -4; i <= 4; i++) {
    for (const s of [-1,1]) batch.box(x+i*span*.085,-.77,z+s*9.64,.76,3.7,1.1,wire)
  }
  for (const s of [-1,1]) {
    batch.box(x,.782,z+s*9.29,span*.79,.018,.32,amber,Tile.Stripe)
    const px=x+s*6.2
    batch.box(px,.788,z,5,.02,18,0x443e38)
    batch.box(px,.834,z,1.52,.14,18.87,0x696157)
    batch.box(x+s*9,.79,z,.22,.025,18.7,0xffde78,Tile.Warning,1,7)
    for(let j=-2;j<=2;j++) batch.floor(px,3.138,z+j*2.81,3.37,2.65,0xede3cd,Tile.Grate)
    for (const side of [-1,1]) {
      const leg=(z0:number,w:number,d:number,lo:number,hi:number)=>{
        batch.box(px,(lo+hi)/2,z0,w,hi-lo,d,rust,Tile.Terrace,1,(hi-lo)/4)
        batch.box(px,(lo+hi)/2,z0+side*d*.5,.74,hi-lo,.094,0xfff2c2,Tile.Ladder,1,(hi-lo)/2.6)
        for(const t of [.05,.47,.94]) batch.box(px,lo+(hi-lo)*t,z0,w+.078,.23,d+.078,wire,Tile.Plain,1,1,true)
      }
      leg(z+side*4.8,1.8,1.8,3.125,h*.67-.6)
      leg(z+side*3.05,1.77,1.1,h*.67+.6,h-.7)
      batch.tube([px,h*.67-.61,z+side*4.8],[px-s*12.4,3.17,z+side*4.8],.26,amber,6)
    }
    batch.tube([x-5,h,z+s*4],[x,h+12,z+s*2],0.63,rust,5)
    batch.tube([x+5,h,z+s*4],[x,h+12,z+s*2],0.63,rust,5)
    batch.tube([x,h+12,z+s*2],[x+span*0.52,h+1,z+s*3],0.12,wire,4)
    batch.tube([x,h+12,z+s*2],[x-span*0.31,h+1,z+s*3],0.12,wire,4)
    batch.box(x+span*0.12,h,z+s*3,span,1.4,1.2,amber,Tile.Plain,1,1,true)
    batch.box(x+span*0.12,h+.72,z+s*3.37,span,.13,.36,0xffcd66,Tile.Warning,span*.5)
    for (let i = 0; i < 16; i++) {
      const start = x + span * (i/16 - .38)
      batch.box(start,h-.64,z+s*3.35,.39,.31,.57,wire)
      if(i%2===0) batch.box(start,h+.84,z+s*3.37,.65,.06,.19,0xffe69d,Tile.Luminaire)
    }
    batch.box(px,1.98,z,3.54,1.42,14.62,0x929bad,Tile.Grate,2)
    batch.box(px,1.18,z,3.41,.82,14.7,wire,Tile.Plain)
    for(let j=-3;j<=3;j++) {
      const spot=z+j*2.05
      batch.tube([px-1.77,1.44,spot],[px+1.77,1.44,spot],.57,0x313944,12,.57,true)
      for(const v of [-1,1]) {
        const side=px+v*1.78
        batch.tube([side,1.44,spot],[side+v*.05,1.44,spot],.24,0xaa7654,10,.24,true)
        batch.box(side,2.27,spot,.13,.13,1.65,0xf9bf62,Tile.Luminaire)
      }
    }
    batch.box(px,2.86,z,3.72,.53,15,amber,Tile.Warning,5)
    batch.box(x+span*0.24,h-1,z+s*2.43,3.15,1.93,.1,0x375057)
    for (const a of [-1,1]) batch.tube([x+span*.38+a*1.93,h,z+s*1.42],
      [x+span*.38+a*1.42,h-12,z+s*1.2],.085,wire,4)
  }
  batch.box(x,h*0.67,z,14.3,1.2,12,rust,Tile.Plain,1,1,true)
  batch.floor(x,h*.67+.607,z,14.24,11.94,0xe1ddd5,Tile.Grate,6,6)
  for(const s of [-1,1]){
    // Maintenance gantries and flash beacons across the upper beams.
    const py=h*.67+.61
    for(const x0 of [-2.4,2.4]){
      batch.box(x+x0,py+.98,z+s*5.93,4.72,.084,.086,wire)
      batch.box(x+x0,py+.49,z+s*5.93,4.72,.064,.063,amber)
      for(let i=-1;i<=1;i++) batch.box(x+x0+i*2.31,py+.49,z+s*5.93,.089,1,.089,wire)
    }
    batch.box(x,py-.57,z+s*6.02,5.1,.78,.13,0xf5ab49,Tile.Stripe)
    batch.box(x+s*7.1,h*.67,z,.73,.64,2.61,0xf6cc81,Tile.Luminaire)
  }
  const mid=x+span*.12
  batch.box(mid,h+.45,z,span,.625,5.8,0x494b49,Tile.Plain,1,1,true)
  batch.floor(mid,h+.815,z,span,5.73,0xfff2df,Tile.Grate,span/2,3)
  for(const s of [-1,1]) {
    batch.floor(mid,h+.819,z+s*2.22,span,.19,0xfbcd7e,Tile.Warning,span*.6)
    batch.box(x+s*.43,h+6.51,z,.14,11.5,4.65,rust,Tile.Ladder,5,4)
  }
  batch.box(x,h+6.51,z,.94,11.5,4.65,rust,Tile.Terrace,2,4)
  for(const side of [-1,1]) {
    batch.box(x,h+6.54,z+side*2.338,.91,11.45,.062,0xdbc8a9,Tile.Ladder,1,4)
    const edge=x+span*(side<0?-.38:.62)
    batch.floor(edge-side*2.59,h+.83,z,3.88,3.8,0xfceaca,Tile.Service)
    batch.floor(edge-side*.41,h+.83,z,.16,5.87,0xfcf4d3,Tile.Warning,1,8)
    batch.box(x,h+1.6,z+side*2.36,.45,.21,.13,0xfeae49,Tile.Luminaire)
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
  batch.floor(x-3,1.607,z,58.99,12,0xbb8357,Tile.Terrace,16,3)
  batch.floor(x+22,1.614,z,7,6.71,0xe4d3b4,Tile.FlightDeck)
  batch.box(x - 21,9.6,z,11,1.42,11,0x374549,Tile.Glass,4,1,true)
  batch.box(x - 21,10.8,z,11.4,0.83,11.4,0xd4d0b4)
  batch.box(x - 26,7,z,4,13,4,0xb34323,Tile.Slab,1,2)
  for(const s of [-1,1]){
    batch.box(x-21,5.94,z+s*5.02,9.9,6.01,.04,0xf5dcc7,Tile.Gate,3,2)
    batch.box(x-20,8.51,z+s*5.05,6.84,.51,.09,0x1e2f37,Tile.Glass,5)
    batch.box(x-26,7.2,z+s*2.13,.61,11,.07,0xad9b84,Tile.Ladder,1,4)
    batch.box(x+22,1.64,z+s*5.57,4.4,.05,.29,0xfacf71,Tile.Warning,2)
    batch.box(x-21,11.15,z+s*5.5,11.3,.23,.21,0xe6c58e)
  }
  batch.box(x-15.94,5.4,z,.12,7.2,.97,0xa89784,Tile.Ladder,1,3)
  batch.floor(x-21,11.224,z,11.3,11.3,0xc9c1a5,Tile.Grate,5,5)
  batch.box(x - 19,13,z,0.54,10,0.54,0x38373a)
  batch.box(x-26,12.5,z,4.13,1.1,4.13,hull)
  batch.box(x-19,15.3,z,4,.23,.3,rail)
  for (let i = 0; i < 6; i++) for (const s of [-1,1]) {
    const px = x - 11 + i * 6, high = 4.1 + (i % 2) * 2
    batch.box(px,1.61+high/2,z + s*3,5.7,high,4.6,
      [0x496b71,0xc65732,0xc08a44][(i + 1 + s) % 3],Tile.Container,1,2)
    batch.floor(px,1.615+high,z+s*3,5.64,4.53,[0x496b71,0xc65732,0xc08a44][(i + 1 + s) % 3],Tile.Corrugated,2)
    for (let j = 0; j < 9; j++) batch.box(px-2.41+j*.6,1.61+high/2,z+s*5.33,.1,high,.1,hull)
    batch.box(px,3.67,z+s*5.37,5.78,.17,.15,rail)
  }
}

export function skyline(mat: MeshStandardMaterial) {
  const batch = new Batch()
  for(const ship of ships) freighter(batch,...ship)
  // Navigation lights just outside the playable water. They remain visible
  // behind the spray when the camera is down at boot height.
  for(let i=0;i<112;i++){
    const angle=i*(Math.PI/56)
    const x=Math.sin(angle)*(bayRadius+1.6), z=Math.cos(angle)*(bayRadius+1.6)
    const lamp=i%4===0 ? 0xffad53 : 0xff582c
    batch.tube([x,-3.26,z],[x,-2.21,z],.62,0xac391e,8,.61,true)
    batch.tube([x,-2.21,z],[x,-2.05,z],.62,0xf8e4a8,8,.51,true)
    batch.tube([x,-2.04,z],[x,-1.57,z],.52,0xa4462e,8,.22,true)
    batch.tube([x,-1.57,z],[x,-.73,z],.096,0x2d4853,5,.08)
    batch.tube([x,-.78,z],[x,-.47,z],.184,lamp,8,.16,true,Tile.Luminaire)
  }
  const mesh = new Mesh(batch.finish()!,mat)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name = 'Cargueiros'
  return [mesh,...terminals.map((terminal,index)=>{
    const sector = new Batch()
    wharf(sector,terminal)
    for(const coords of terminal.cranes) crane(sector,...coords)
    const port = new Mesh(sector.finish()!,mat)
    port.castShadow=port.receiveShadow=true
    port.name = portNames[index]
    return port
  })]
}
