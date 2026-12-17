import { Mesh, Vector2, type MeshStandardMaterial, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { ferryPlan } from '../ferry/plan.ts'
import { Batch, Tile } from './geometry.ts'
import { roughNoise, type Weather } from './materials.ts'
import { Cargo, cargoMaterial, prowStrips } from './cargo.ts'
import { finishQuay, quay, rails } from './cargoDeck.ts'
import { rainLookup, rainShelters, sceneShelters } from '../render/rainField.ts'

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
  const emptyShelters = rainShelters({ solids: [] })
  const material = new ShaderMaterial({
    uniforms: {
      shelters: { value: emptyShelters }, ferry: { value: new Vector2(ferryPlan.east,0) },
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
    fragmentShader: rainLookup + `
      varying vec3 p;
      uniform mat4 harborMatrix;
      varying vec4 harborClip;
      uniform float harborWeight;
      uniform sampler2D harborMap;
      uniform float tick;
      uniform vec2 weather;
      uniform vec2 ferry;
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
        vec2 dHull = uv-vec2(ferry.x,${ferryPlan.z});
        vec2 halfHull = vec2(${ferryPlan.halfLength.toFixed(1)},${ferryPlan.halfWidth});
        boats += berth(dHull+(q-uv)*.38,halfHull);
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
          // The swell continues beneath a bridge, but drops land on its deck.
          if (weather.x > .001 && close > .0 && rainHit(uv + rainWind*p.y) == 0u) {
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
        // Wave trains follow both bow shoulders. Foam breaks up in the
        // same world-space wind field as the water, including the reflection.
        if (abs(dHull.x)<40. && abs(dHull.y)<18.) {
          float speed = min(1.,abs(ferry.y)*.146);
          float aft = halfHull.x-dHull.x*sign(ferry.y);
          float flank = abs(dHull.y)-halfHull.y;
          float trail = aft-2.*halfHull.x;
          float eddy = .42*capillary.g+.41*a.b+.17*b.r;
          float chop = eddy-.5;
          float edge = max(abs(dHull.x)-halfHull.x,flank);
          float line = 1.-smoothstep(.02,.54+.26*speed,edge-.44*chop);
          float bow = smoothstep(-.86,.6,aft)*(1.-smoothstep(4.,31.,aft));
          float breakAt = flank-.284*aft-chop*(1.2+.06*aft);
          float curl = 1.-smoothstep(.04,1.12+.015*aft,abs(breakAt));
          float wave = bow*(.38+.62*curl)*(1.-smoothstep(.25,3.7,abs(breakAt)));
          float churn = smoothstep(-.26,.33,trail)*(1.-smoothstep(1.,21.,trail))
                     *(1.-smoothstep(-.7,1.3,flank-.17*trail+chop*1.5));
          float wash = line*(.18+.71*speed)+speed*(wave+.76*churn);
          float lace = smoothstep(.24,.8,eddy+chop*.73+.19*wash);
          vec3 spume = mix(vec3(.085,.38,.38),vec3(.82,1.04,.97),lace);
          spume *= mix(vec3(1.),vec3(.14,.29,.4),dusk);
          color = mix(color,spume,min(.88,wash*(.26+.74*lace)));
        }
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  material.addEventListener('dispose', () => {
    noise.dispose()
    emptyShelters.dispose()
  })
  const mesh = new Mesh(new PlaneGeometry(1800,1800),material)
  mesh.onBeforeRender = (_renderer, scene) => {
    material.uniforms.shelters.value = sceneShelters.get(scene) ?? emptyShelters
  }
  mesh.name = 'Baía do Farol'
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = level
  mesh.renderOrder = 1
  return mesh
}

function wharf(batch:Batch, cargo:Cargo, terminal:typeof terminals[number], sector:number) {
  const [x,z,w,d]=terminal.dock
  const iron=0x515f61, amber=0xf4ba4c, ivory=0xfdf0c3
  const signedX=[134,207.97,-205.97][sector],signedZ=[-194.97,-20,116][sector]
  const faceX=[0,-1,1][sector],faceZ=sector===0?1:0
  batch.box(x,-2,z,w,4.4,d,0x9b958b,Tile.Slab,Math.max(w,d)/7,1,false,.36)
  batch.box(x,.14,z,w+.4,.45,d+.4,0xc2b29c,Tile.Slab,Math.max(w,d)/5,1)
  batch.box(x,-2.24,z,w+.032,.71,d+.032,0x656555,Tile.Stucco,15)
  quay(batch,terminal)
  cargo.terminal(sector,signedX,-1.82,signedZ,faceX,faceZ)
  for (const side of [-1,1]) {
    batch.floor(x,.381,z+side*(d/2-.47),w-.9,.21,0xffedbe,Tile.Warning,w/1.25)
    batch.floor(x+side*(w/2-.47),.381,z,d-.9,.21,0xffedbe,Tile.Warning,d/1.25,1,Math.PI/2)
    // Fenders end at the cap. The pedestrian surface remains unobstructed.
    for(const alongX of [true,false]){
      const length=alongX?w:d
      for(let i=0;i<length-1;i+=6.4){
        const a=alongX?x-w*.5+i+.7:x+side*w*.5
        const b=alongX?z+side*d*.5:z-d*.5+i+.7
        if(Math.hypot(a-signedX,b-signedZ)<2.71)continue
        const sx=alongX?0:side,sz=alongX?side:0
        batch.box(a,-1.28,b,.64,3.24,.64,iron,Tile.Stucco)
        batch.box(a,.19,b,.68,.19,.68,amber)
        batch.box(a+.345*sx,-.24,b+.345*sz,alongX?.34:.05,.11,alongX?.05:.34,
          i%2<1?0xffcb71:0xfed9a2,Tile.Luminaire)
      }
    }
  }

  // Painted service lanes follow the clear aisles of each pier.
  const [cx,cz,length]=[[47,-205.35,51],[229,-34,60],[-221,87,24]][sector]
  const east=sector===1
  for(const s of [-1,1]){
    batch.floor(cx+(east?s:0)*1.19,.384,cz+(east?0:s)*1.19,
      east?.103:length,east?length:.103,amber,Tile.Stucco,length*.5)
    const u=east?0:s,v=east?s:0,angle=Math.atan2(u,v)
    const end=length*.5-.16
    batch.floor(cx+u*end,.386,cz+v*end,2.27,.16,ivory,Tile.Stucco,1,1,angle)
    batch.floor(cx+u*(end-1.02),.386,cz+v*(end-1.02),2.01,1.35,ivory,Tile.Stop,1,1,angle)
  }
  for(let i=3;i<length-2.8;i+=3.6){
    const offset=i-length*.5
    batch.floor(cx+(east?0:offset),.384,cz+(east?offset:0),east?.12:1.53,east?1.53:.12,ivory,Tile.Stucco)
  }
  let id=sector*128
  for(const [a,b,rows] of terminal.cargo){
    for(const s of [-1,1])for(const t of [-1,1]){
      batch.floor(a+3.3*s,.387,b+2.53+t*3.44,.12,1.16,ivory,Tile.Stucco)
      batch.floor(a+2.76*s,.387,b+2.53+t*3.96,1.02,.12,ivory,Tile.Stucco)
    }
    for(let j=0;j<rows;j++) for(let i=0;i<3;i++) {
      const h=.4+2.61*j,pz=b+i*2.53
      const paint=cargo.container(a,h,pz,6,2.56,2.39,id++,i===2,i===0)
      batch.box(a,h+1.28,pz,5.96,2.56,2.35,paint,Tile.Corrugated,1,1,false,.81)
      batch.box(a,h+.025,pz,6.12,j===0?.105:.152,2.42,iron)
      batch.box(a,h+2.51,pz,6.12,.1,2.42,paint)
      if(j===rows-1)batch.floor(a,h+2.565,pz,5.92,2.25,paint,Tile.Corrugated,1.31)
      for(const s of [-1,1])for(const t of [-1,1]){
        // Flush corner posts, a cam rod seated between both beams and the
        // latch. The two outer locking bars are printed on the door skin.
        batch.box(a+s*2.986,h+1.28,pz+t*1.153,.134,2.42,.108,paint)
        batch.box(a+s*3.022,h+1.28,pz+t*.232,.052,2.41,.049,0xc5c3b3)
        batch.box(a+s*3.032,h+.95,pz+t*.385,.05,.073,.38,0xabb2b4)
      }
    }
  }
  for(const [i,[a,b,height]] of terminal.silos.entries()){
    const ring=(y:number,h:number,r:number,color:number)=>
      batch.tube([a,y,b],[a,y+h,b],r,color,48)
    cargo.silo(a,b,height,sector,[0,1,4][sector]+i)
    batch.tube([a,.27,b],[a,height,b],5.31,0xe4d7b8,48,5.31,false,Tile.Stucco)
    batch.tube([a,height,b],[a,height+1.62,b],5.37,0xb6b8ab,48,1.62,true,Tile.Corrugated)
    for(let j=0;j<16;j++){
      const u=Math.cos(Math.PI*j/8),v=Math.sin(Math.PI*j/8)
      batch.tube([a+5.37*u,height+.025,b+5.37*v],[a+1.62*u,height+1.64,b+1.62*v],.043,0x919d99,4)
    }
    ring(.32,.38,5.382,iron)
    ring(.7,.24,5.345,0x944936)
    ring(.94,.065,5.35,amber)
    ring(height-.31,.32,5.376,0xb35738)
    ring(height-.08,.093,5.39,iron)
    for(const s of [-1,1]){
      // Inspection pipes and brackets occupy the edge of the tank.
      const px=a+s*1.79,pz=b+s*5.05
      batch.tube([px,.49,pz],[px,height,pz],.113,0x9ca6a1,8)
      for(let j=1;j<height;j+=3.4)batch.box(px,j,pz,.32,.095,.35,iron)
      batch.box(a,height*.5+.35,b+s*5.344,.73,height-.7,.079,0xfff4d8,Tile.Ladder,1,height/2.26)
      batch.box(a,height-.31,b+s*5.381,.94,.17,.17,0xffc975,Tile.Luminaire)
      batch.box(a+s*5.272,2.25,b,.15,1.39,1.74,iron)
      batch.box(a+s*5.347,3.008,b,.18,.125,1.68,0xffd484,Tile.Luminaire)
    }
    batch.tube([a,height+1.62,b],[a,height+3,b],.64,iron,20,.64,true,Tile.Pipe)
    batch.tube([a,height+2.72,b],[a,height+2.91,b],.666,0xc64c32,20)
  }
  for(const side of [-1,1]){
    const a=x+(w*.5-2)*side,b=z+(d*.5-2)*side
    batch.tube([a,.31,b],[a,15,b],.21,iron,5,.13)
    batch.box(a,15,b,3.1,.21,.47,iron)
    for(const s of [-1,1]) batch.box(a+s,14.58,b,.82,.72,.43,0xfdda9c,Tile.Luminaire)
  }
}

function crane(batch:Batch, cargo:Cargo, sector:number, x:number, z:number, span:number, h:number) {
  const rust=0xe3693c,amber=0xf3a441,wire=0x545964
  batch.box(x,-2,z,span*0.78,5,19,0x989183,Tile.Slab,span*.14,1,false,.47)
  batch.box(x,0.52,z,span*0.8,0.48,19.4,0xbfb19a,Tile.Slab,span*.18,.48)
  rails(batch,x,z,span)
  for (let i = -4; i <= 4; i++) {
    const a=x+i*span*.085
    for (const s of [-1,1]){
      batch.box(a,-1.07,z+s*9.56,.76,3.4,.77,wire)
      batch.box(a,.38,z+s*9.56,.78,.23,.81,amber)
      batch.box(a,.38,z+s*9.978,.53,.1,.05,0xffda8f,Tile.Luminaire)
    }
  }
  for (const s of [-1,1]) {
    batch.floor(x,.782,z+s*9.29,span*.79,.32,0xffe9ae,Tile.Warning,span*.4)
    cargo.apron(sector,x,.786,z+s*6.07,s)
    const px=x+s*6.2
    batch.floor(x+s*9,.782,z,18.7,.22,0xffdb8a,Tile.Warning,13,1,Math.PI/2)
    for(const t of [-1,1]){
      batch.box(px+t*1.5,.821,z,.21,.102,18.87,0x837767,Tile.Stucco)
      batch.box(px+t*1.5,.889,z,.115,.06,18.87,0xb1b1a3)
      for(const v of [-1,1])batch.box(px+t*1.5,.943,z+8.65*v,.3,.18,.31,rust)
    }
    for(let j=-2;j<=2;j++) batch.floor(px,3.138,z+j*2.81,3.37,2.65,0xede3cd,Tile.Grate)
    for (const side of [-1,1]) {
      const leg=(z0:number,w:number,d:number,lo:number,hi:number)=>{
        batch.box(px,(lo+hi)/2,z0,w,hi-lo,d,rust,Tile.Terrace,1,(hi-lo)/4)
        batch.box(px,(lo+hi)/2,z0+side*d*.5,.74,hi-lo,.094,0xfff2c2,Tile.Ladder,1,(hi-lo)/2.6)
        for(const t of [.14,.47,.94]) batch.box(px,lo+(hi-lo)*t,z0,w+.078,.23,d+.078,wire,Tile.Plain,1,1,true)
        // The outer ±Z faces connect both climbing stages. Mark the clear
        // route beside each ladder, leaving the horizontal braces unmarked.
        const mark=(u:number,v:number):[number,number,number]=>[px+side*u,lo+v,z0+side*(d*.5+.008)]
        for(const sign of [-1,1]){
          const left=sign*.59-.136,right=left+.272
          for(const rise of [.26,.57,.88]){
            batch.quad(mark(left,rise),mark(left+.136,rise+.134),mark(left+.136,rise+.27),mark(left,rise+.136),0xffdd65)
            batch.quad(mark(left+.136,rise+.134),mark(right,rise),mark(right,rise+.136),mark(left+.136,rise+.27),0xffdd65)
          }
        }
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
    batch.box(px,2.18,z,3.54,.97,14.62,0x718993,Tile.Stucco,2)
    batch.box(px,1.3,z,3.21,.86,14.7,0x596b73)
    for(const v of [-1,1]){
      cargo.vents(px+v*1.789,z,v)
      batch.box(px,1.74,z+v*7.38,3.27,1.63,.15,0x98b0b2,Tile.Grid,1,.54)
      batch.box(px,1.28,z+v*7.46,3.58,.174,.073,rust)
      batch.box(px,2.23,z+v*7.46,2.16,.166,.073,0xffcd72,Tile.Luminaire)
      batch.box(px+v*1.77,1.89,z,.11,.087,14.61,rust)
    }
    for(let j=-3;j<=3;j++) {
      const spot=z+j*2.05
      batch.tube([px-1.77,1.44,spot],[px+1.77,1.44,spot],.57,0x485662,12,.57,true)
      for(const v of [-1,1]) {
        const side=px+v*1.78
        batch.tube([side-v*.02,1.44,spot],[side+v*.039,1.44,spot],.33,0xca8346,16,.33,true)
        batch.tube([side+v*.036,1.44,spot],[side+v*.072,1.44,spot],.124,0xc4c3ad,6,.124,true)
        if(j%2===0)batch.box(side,1.872,spot,.13,.088,.75,0xf9bf62,Tile.Luminaire)
      }
    }
    batch.box(px,2.873,z,3.72,.504,15,amber,Tile.Stucco,5)
    batch.box(px,2.86,z,3.723,.316,15.01,0xfff3e5,Tile.Warning,6)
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
    batch.box(x,py-.57,z+s*6.02,3.29,1.11,.13,wire)
    cargo.terminal(sector,x,py-1.09,z+s*6.096,0,s,1.03)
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
    cargo.apron(sector,edge-side*2.59,h+.83,z,side)
    batch.floor(edge-side*.41,h+.83,z,.16,5.87,0xfcf4d3,Tile.Warning,1,8)
    batch.box(x,h+1.6,z+side*2.36,.45,.21,.13,0xfeae49,Tile.Luminaire)
  }
  for(let i=0;i<=8;i++)
    batch.box(x+span*(i/8-.38),h+.49,z,.53,.63,6.52,rust,Tile.Plain,1,1,true)
  batch.box(x,h+12,z,.91,.91,4.75,rust,Tile.Plain,1,1,true)
  batch.box(x-span*0.28,h+2,z,6,3.8,7,0xf6dcac,Tile.Corrugated,1,1,true)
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

function freighter(batch:Batch, cargo:Cargo, id:number, x:number, z:number) {
  const hull=0x345363,rail=0xefe1bd,boot=0xb04637,trim=[0xeb9c45,0x38a79b,0xea7235][id]
  batch.box(x-3,-2,z,59,6.7,12,hull)
  batch.box(x-3,1.355,z,59,.49,12.1,trim,Tile.Stucco,7)
  batch.box(x-3,1.433,z,59,.076,12.116,rail)
  batch.box(x-3,-2.08,z,59.06,1.24,12.09,boot,Tile.Stucco,10)
  batch.box(x-3,-1.48,z,59.07,.081,12.11,0xba7754)
  for(const s of [-1,1]){
    const pz=z+s*6,a=x+26.5
    const bow=(lo:number,hi:number,color:number)=>{
      prowStrips(x,z,s,lo,hi,(p,q,r,t)=>batch.quad(p,q,r,t,color,Tile.Stucco))
    }
    bow(-3,-1.46,boot)
    bow(-1.46,1.11,hull)
    bow(1.11,1.395,trim)
    bow(1.395,1.471,rail)
    bow(1.471,1.61,trim)
    cargo.hull(x,z,s,id)
    for(const t of [.27,.66])batch.box(a+8.5*t,2.05,pz-s*6*t,.058,.95,.058,rail)
    batch.tube([a,2.53,pz],[x+35,2.53,z],.046,rail,4)
    batch.tube([a,2.04,pz],[x+35,2.04,z],.022,rail,4)
    // Boarding gaps in the deck rail and recessed openings in the bulwark.
    for(const [l,r] of [[-32,-27],[-24,-14],[-11,5],[8,19],[23,26.5]]){
      batch.tube([x+l,2.53,pz],[x+r,2.53,pz],.046,rail,4)
      batch.tube([x+l,2.04,pz],[x+r,2.04,pz],.022,rail,4)
      const steps=Math.ceil((r-l)/2.42)
      for(let j=0;j<=steps;j++)batch.box(x+l+(r-l)*j/steps,2.04,pz,.061,.99,.061,rail)
    }
    for(const u of [-30,-13,4,16]){
      batch.tube([x+u,.63,pz],[x+u,.63,pz+s*.064],.289,0x9d9988,12,.289,true)
      batch.tube([x+u,.63,pz+s*.061],[x+u,.63,pz+s*.074],.215,0x172531,12,.215,true)
    }
    for(let j=0;j<9;j++) {
      const u=x-29+j*6.4
      batch.box(u,1.22,pz+s*.056,.84,.19,.05,hull)
      batch.box(u,1.23,pz+s*.088,.59,.089,.022,0xffc382,Tile.Luminaire)
    }
    for(const u of [-32,16])for(let j=0;j<11;j++)
      batch.box(x+u,-2.37+j*.193,pz+s*.05,j%2?.22:.38,.047,.018,rail)
  }
  batch.quad([x+26.5,1.61,z+6],[x+35,1.61,z+.1],[x+35,1.61,z-.1],[x+26.5,1.61,z-6],rail)
  batch.box(x-21,6,z,10,9,10,0xf0e2c8,Tile.Stucco,2,2)
  batch.floor(x-3,1.61,z,58.99,12,0xb38159,Tile.Terrace,16,3)
  batch.floor(x+22,1.619,z,7,6.71,0xe4d3b4,Tile.FlightDeck)
  batch.box(x-21,9.6,z,11,1.42,11,0x8ebbc3,Tile.Glass,4,1,true)
  batch.box(x-21,10.8,z,11.4,.83,11.4,0xe7ddc9)
  batch.box(x-26,7,z,4,13,4,0xd65934,Tile.Terrace,1,2)
  batch.box(x-21,8.99,z,11.17,.27,11.17,hull)
  batch.box(x-21,10.41,z,11.36,.21,11.36,trim)
  batch.box(x-21,4.77,z,10.09,.23,10.09,trim)
  batch.box(x-21,7.84,z,10.08,.13,10.08,hull)
  for(const s of [-1,1]){
    // Fore is +X. The starboard light (+Z) is green, port is red, and
    // the stern and masthead lights are white.
    const nav=s>0?0x35fa83:0xff3529
    for(let j=0;j<6;j++){
      const u=x-24.87+j*1.54
      for(const k of [0,1]){
        const py=3.65+k*2.81
        batch.box(u,py,z+s*5.04,1.02,1.01,.12,hull)
        batch.box(u,py,z+s*5.11,.803,.77,.054,j%3===k?0xffd696:0x70a2b1,
          j%3===k?Tile.Luminaire:Tile.Glass)
      }
      batch.box(u,9.68,z+s*5.51,.094,1.13,.08,rail)
      if(j%2===0)batch.box(u+.75,9.58,z+s*5.52,1.33,.69,.044,0xf6c881,Tile.Luminaire)
    }
    for(const t of [-1,1]){
      batch.box(x+5*t-21,6.43,z+s*2.62,.13,1,1.49,hull)
      batch.box(x+5.09*t-21,6.43,z+s*2.62,.091,.79,1.21,0xffcf8b,Tile.Luminaire)
      batch.box(x+5.506*t-21,9.67,z+s*2.62,.058,1.03,.11,rail)
    }
    batch.box(x-21,8.35,z+s*5.05,6.84,.51,.09,0x59747b,Tile.Glass,5)
    batch.box(x-26,7.2,z+s*2.13,.61,11,.07,0xad9b84,Tile.Ladder,1,4)
    batch.floor(x+22,1.622,z+s*5.57,4.4,.29,0xfacf71,Tile.Warning,2)
    batch.floor(x+1,1.621,z+s*.48,30,.126,0xffdb76,Tile.Stucco)
    batch.box(x-21,11.105,z+s*5.5,11.3,.21,.21,rail)
    batch.box(x-16.22,10.78,z+s*5.696,1.33,.58,.18,hull)
    batch.box(x-16.22,10.78,z+s*5.826,.92,.33,.12,nav,Tile.Luminaire)
    batch.box(x-32.528,1.29,z+s*4.8,.076,.246,.74,0xffefc2,Tile.Luminaire)
    batch.tube([x-19,17.72,z],[x-18.14,11.22,z+s*5.02],.032,hull,4)
  }
  batch.box(x-15.94,5.4,z,.12,7.2,.97,0xa89784,Tile.Ladder,1,3)
  batch.floor(x-21,11.224,z,11.3,11.3,0xc9c1a5,Tile.Grate,5,5)
  batch.box(x-19,13,z,.54,10,.54,0x38373a)
  batch.box(x-19,17.89,z,.56,.34,.56,0xfff6d1,Tile.Luminaire)
  batch.box(x-26,12.5,z,4.13,1.1,4.13,hull)
  batch.box(x-26,11.87,z,4.08,.19,4.08,rail)
  batch.box(x-19,15.3,z,4,.23,.3,rail)
  let number=512+id*100
  for(let i=0;i<6;i++)for(const s of [-1,1]){
    const px=x-11+i*6, count=2+i%2, dy=count===2?2.05:6.1/3
    for(let j=0;j<count;j++){
      const bottom=1.61+j*dy
      for(const t of [-1,1]){
        const pz=z+s*3+t*1.15
        const paint=cargo.container(px,bottom,pz,5.68,dy,2.27,number++,t>0,t<0)
        batch.box(px,bottom+dy*.5,pz,5.63,dy,2.22,paint,Tile.Corrugated)
        if(j===count-1)batch.floor(px,bottom+dy+.004,pz,5.54,2.19,paint,Tile.Corrugated)
      }
      batch.box(px,bottom+.033,z+s*3,5.7,.079,4.6,hull)
    }
    for(const t of [-1,1])batch.box(px+t*2.79,1.61+count*dy*.5,z+s*5.26,.12,count*dy,.083,hull)
  }
}

export function skyline(mat: MeshStandardMaterial) {
  const paint=cargoMaterial(mat), batch=new Batch(), cargo=new Cargo()
  for(const [id,ship] of ships.entries())freighter(batch,cargo,id,...ship)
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
  cargo.mount(mesh,paint)
  return [mesh,...terminals.map((terminal,index)=>{
    const sector = new Batch()
    const markings=new Cargo()
    wharf(sector,markings,terminal,index)
    for(const coords of terminal.cranes)crane(sector,markings,index,...coords)
    const port = new Mesh(finishQuay(sector,terminal),mat)
    port.castShadow=port.receiveShadow=true
    port.name = portNames[index]
    markings.mount(port,paint)
    return port
  })]
}
