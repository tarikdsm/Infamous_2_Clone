import {
  CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter,
  MeshDepthMaterial, MeshStandardMaterial, RepeatWrapping, RGBADepthPacking, type Vector2
} from 'three'
import type { CityLayout } from '../contracts.ts'
import { visibilityGLSL, type CableVisibility } from '../motion/visibility.ts'
import { makeAtlas, margin, rows } from './atlas.ts'
import { Tile } from './geometry.ts'
import { randomStream, type Plan } from './layout.ts'
import { carClearcoat, carRoughness, laneSign } from './vehicle-finish.ts'

export interface Weather { value: Vector2 }

/** Bake diffuse light footprints and use the same field for rain reflections.
 * No additional light sources or shadow maps are needed for night mode. */
function makeLightField({ layout, fixtures, buildings }: Plan) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  c.fillStyle = '#000'
  c.fillRect(0,0,1024,1024)
  c.globalCompositeOperation = 'lighter'
  const scale = 1024 / 336
  c.setTransform(scale,0,0,scale,512,512)
  function lamp(x: number, z: number, w: number, d: number, color: string) {
    c.save()
    c.translate(x,z)
    c.scale(w,d)
    const falloff = c.createRadialGradient(0,0,0,0,0,1)
    falloff.addColorStop(0,color)
    falloff.addColorStop(.38,color+'85')
    falloff.addColorStop(1,color+'00')
    c.fillStyle = falloff
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  for (const {base} of layout.poles) if(!base.y) lamp(base.x+2.53,base.z,8.1,8.7,'#ffb154')
  for (const {x,z,w,d,type,solid} of fixtures) {
    if (type === 'lamp') lamp(x-1.79,z,7.9,8.6,'#ffd082')
    if (solid.kind !== 'vehicle') continue
    const size = Math.max(w,d)/2
    for(const tail of [-1,1]){
      const side = tail < 0 ? 1.8 : 2.7
      const span = tail < 0 ? 2.4 : 4.3
      const offset = laneSign(x,z,w,d)*tail*(size+1.24)
      lamp(x+(w>d?offset:0),z+(w>d?0:offset),w>d?span:side,w>d?side:span,tail<0?'#cc2818':'#d7efff')
    }
  }
  for(const {x,z,w,d,solid,type} of buildings){
    if(solid.min.y!==0 || type==='mill') continue
    for(const side of [-1,1]){
      lamp(x+side*w*.5,z,3.1,d*.58,'#763f21')
      lamp(x,z+side*d*.5,w*.56,3.1,'#763f21')
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.name = 'Luz de rua e reflexos'
  texture.flipY = false
  return texture
}

export function roughNoise() {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  const random = randomStream(364)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = random() * 255
    data[i + 1] = random() * 255
    data[i + 2] = random() * 255
    data[i + 3] = 255
  }
  const texture = new DataTexture(data, size, size)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.needsUpdate = true
  return texture
}

// A small static contact mask for the island floor keeps buildings, cars and
// trunks seated even outside the moving local shadow frustum.
function makeContacts({ solids, poles }: CityLayout) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 1024, 1024)
  const scale = 1024 / 336
  c.setTransform(scale, 0, 0, scale, 512, 512)
  function occlude(x: number, z: number, w: number, d: number, blur: number) {
    c.fillStyle = '#282222'
    c.shadowColor = '#120c0d'
    c.shadowBlur = blur * scale
    c.fillRect(x, z, w, d)
  }
  for (const { min, max, kind } of solids) {
    if (min.y !== 0) continue
    const w = max.x - min.x, d = max.z - min.z
    occlude(min.x, min.z, w, d, kind === 'building' ? 4 : 1.15)
    if (kind === 'building') occlude(min.x, min.z, w, d, 1.2)
  }
  for (const { base } of poles) if(!base.y) occlude(base.x - 0.2, base.z - 0.2, 0.4, 0.4, 0.8)
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  return texture
}

const atlasVertex = `
  #include <uv_vertex>
  vMapUv.x = abs(vMapUv.x);
  cityTile = floor(vMapUv.x / 128.);
  vMapUv.x -= cityTile * 128.;
`
const sway = `
  #include <begin_vertex>
  if (cityTile == ${Tile.Palm}. || cityTile == ${Tile.Canopy}. || cityTile == ${Tile.Flag}. ||
      cityTile == ${Tile.Pennants}. || cityTile == ${Tile.Ipe}. || cityTile == ${Tile.Bromeliad}.) {
    float gust = .5 + .5 * sin(1.4 * cityTime + position.z*.484 + position.x*.23);
    float flutter = sin(cityTime*3.11 + position.x*1.59 + position.y*2.26);
    float weight = cityTile == ${Tile.Palm}. || cityTile == ${Tile.Bromeliad}. ? vMapUv.y :
      cityTile == ${Tile.Flag}. || cityTile == ${Tile.Pennants}. ? 1. - vMapUv.y : .36;
    transformed.xz += vec2(.176,.09) * (gust-.5) * weight;
    transformed.y += weight * .065 * flutter;
  }
`
const atlasSample = `
  float tile = floor(cityTile + .5);
  const float inset = ${margin / 256};
  const vec2 scale = vec2(.125,1./${rows}.);
  vec2 base = vec2(mod(tile, 8.), ${rows-1}. - floor(tile / 8.));
  vec2 coords = (base + inset + fract(vMapUv) * (1. - 2. * inset)) * scale;
  vec4 cell = textureGrad(map, coords, dFdx(vMapUv)*.96*scale, dFdy(vMapUv)*.96*scale);
  if (cell.a < .39) discard;
`

// Trace the viewer's ray into a shallow room behind a façade bay. The
// front blind stays in the window, furniture and walls move in parallax.
const interior = `
  if (facade && length(vViewPosition)<58.) {
    vec3 look = cityP-cameraPosition;
    vec2 tangent = vec2(facadeN.y,-facadeN.x);
    vec2 angle = vec2(dot(look.xz,tangent),look.y) / max(.035,-dot(look.xz,facadeN));
    vec2 ray = angle*vec2(.84,.89);
    vec2 hit = (.5+(vec2(.5)-q)*sign(ray)) / max(vec2(.0001),abs(ray));
    float reach = min(1.,min(hit.x,hit.y));
    vec2 wall = q+ray*reach;
    bool side = hit.x<min(hit.y,1.);
    bool horizontal = hit.y<min(hit.x,1.);
    vec2 panel = vec2(side?reach:wall.x,wall.y);
    float soft = .009 + length(vViewPosition)*.00043;
    float edge = min(min(panel.x,1.-panel.x),min(panel.y,1.-panel.y));
    float depth = .61 + .39*smoothstep(.0,.19,edge);
    float radiance = side ? .46 + .32*wall.x : horizontal ? .36+.43*wall.y : 1.;
    if (!horizontal) {
      // Art frame on the back wall, a cabinet and a low shelf.
      vec2 frame = abs(panel - vec2(.38+pattern.r*.27,.61));
      float pic = max(frame.x,frame.y*1.48);
      float mount = 1.-smoothstep(.127-soft,.127+soft,pic);
      float canvas = 1.-smoothstep(.105-soft,.105+soft,pic);
      float shelf = 1.-smoothstep(.29-soft,.29+soft,panel.y);
      float door = smoothstep(.019,.029,abs(fract(panel.x*6.)-.5));
      float cabinet = smoothstep(.68,.72,panel.x) * (1.-smoothstep(.67,.71,panel.y));
      radiance *= (1.-.79*mount+.39*canvas) * (1.-.68*cabinet);
      radiance *= 1.-shelf*(.85-.17*door);
      radiance *= 1.-.43*smoothstep(.857,.88,panel.y);
    } else if(wall.y<.5) {
      radiance *= .83+.17*step(.09,fract(panel.x*10.));
    }
    float pool = 1.-smoothstep(.0,.58,length((panel-vec2(.43,.69))*vec2(1.1,1.36)));
    radiance = radiance*depth*(.72+pool*.71);
    float wide = tile==${Tile.Arcade}. ? .37 : panes>1. || tile==${Tile.Iron}. ? .455 : .197;
    float curtain = smoothstep(wide*(.44+pattern.g*.36),wide*.86,abs(q.x-.5)) * step(.56,pattern.b);
    float pleats = .55+.44*sin(q.x*135.+q.y*.8);
    float openness = 1.-curtain*.79;
    float nearRoom = 1.-smoothstep(30.,58.,length(vViewPosition));
    float pass = mix(1.,radiance*openness,nearRoom);
    tint *= pass;
    roomShade *= pass;
    tint += vec3(.161,.122,.084)*curtain*pleats*nearRoom;
    float skyline = smoothstep(-.08,.12,angle.y-.09*stain.g);
    float glaze = .045 + .27*min(1.,dot(angle,angle)*.34);
    tint += mix(vec3(.044,.111,.169),vec3(.16,.23,.28),skyline)*glaze*nearRoom;
  }
`

export function cityDepth(time: { value: number }) {
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  depth.onBeforeCompile = shader => {
    const fields = 'varying float cityTile;\n'
    shader.uniforms.cityTime = time
    shader.vertexShader = fields + 'uniform float cityTime;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', atlasVertex)
      .replace('#include <begin_vertex>',sway)
    shader.fragmentShader = fields + shader.fragmentShader.replace('#include <map_fragment>', atlasSample)
  }
  return depth
}

export function cityMaterial(plan: Plan, time: { value: number }, weather: Weather, faults:{ value: Float32Array }, sight:CableVisibility) {
  const atlas = makeAtlas(), noise = roughNoise(), contacts = makeContacts(plan.layout)
  const lights = makeLightField(plan)
  const material = new MeshStandardMaterial({
    map: atlas, roughness: 0.78, vertexColors: true,
  })
  material.name = 'Porto Âmbar · pigmentos e chuva'
  material.onBeforeCompile = shader => {
    shader.uniforms.grain = { value: noise }
    shader.uniforms.contacts = { value: contacts }
    shader.uniforms.cityTime = time
    shader.uniforms.lightField = { value: lights }
    shader.uniforms.localFault = faults
    shader.uniforms.cableSight = sight.points
    shader.uniforms.weather = weather
    const fields = 'varying float cableMarked; varying vec3 cityP; varying float cityTile; varying vec2 facadeN; varying float surfaceUp;\n'
    shader.vertexShader = fields + 'uniform float cityTime;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', atlasVertex + 'cableMarked = uv.x < 0. ? 1. : 0.; cityP = position; facadeN = normal.xz; surfaceUp = normal.y;')
      .replace('#include <begin_vertex>',sway)
    shader.fragmentShader = fields + visibilityGLSL + 'uniform sampler2D grain, contacts, lightField; uniform vec2 weather; uniform float cityTime; uniform vec4 localFault[3];\n' +
      shader.fragmentShader.replace('#include <map_fragment>', atlasSample + `
      if (cableMarked > .5 && hideCable(cityP)) discard;
      vec3 tint = vColor.rgb;
      float switchedOn = weather.x*.53 + weather.y;
      float powerLoss = 0.;
      float chargeRing = 0.;
      if (localFault[0].w > 0.) {
        for (int i=0; i<3; i++) {
          vec4 fault = localFault[i];
          float d = length(fault.xy-cityP.xz);
          float age = cityTime-fault.z-.015625*d;
          float strength = fault.w*(1.-smoothstep(18.,33.,d));
          powerLoss = max(powerLoss,strength*smoothstep(.045,.22,age)*(1.-smoothstep(.91,1.9,age)));
          chargeRing = max(chargeRing,strength*(1.-smoothstep(.008,.098,abs(age-.041))));
        }
        switchedOn *= 1.-powerLoss*.985;
      }
      bool facade = tile >= ${Tile.Sash}. && tile <= ${Tile.Arcade}.;
      if (facade) {
        float mask = max(0., cell.g - max(cell.r,cell.b));
        tint = tint * mask + cell.rgb - vec3(0.,mask,0.);
      } else {
        tint *= cell.rgb;
      }
      // Fine plaster, salt stains, wet patches and darker streaks at street level.
      vec2 uvCity = cityP.xz + vec2(.42, .83) * cityP.y;
      if (facade) uvCity = vec2(dot(cityP.xz,vec2(facadeN.y,-facadeN.x)),cityP.y);
      vec3 fine = texture2D(grain, uvCity * .19).rgb;
      vec3 stain = texture2D(grain, uvCity * .0021).rgb;
      float pores = fine.r * .29 + fine.g * .21 + stain.g * .22;
      float onStreet = 1. - smoothstep(.04,1.1,cityP.y);
      float contact = texture2D(contacts, .5 + cityP.xz / 336.).r;
      tint *= (.64 + pores) * mix(1., contact, onStreet * .75);
      if (tile == ${Tile.Asphalt}. && cityP.y < .045) {
        float wear = texture2D(grain,cityP.xz*.027).r*.58 + fine.g*.42;
        if (cityP.y > .019 && wear>.86) discard;
        tint *= cityP.y > .019 ? .41 + .91*wear : .74 + .4*wear;
      }
      // A stable per-window key breaks repetition without spawning glass meshes.
      if (facade || tile == ${Tile.Windows}.) {
        vec2 bay = floor(vMapUv) + vec2(tile * 7.,tile);
        if (facade) bay += floor(vec2(dot(facadeN,cityP.xz),dot(facadeN,vec2(71.,-39.)))+.01);
        float key = fract(52.982 * fract(dot(bay, vec2(.06711056,.00583715))));
        vec2 q = fract(vMapUv);
        float panes = (tile == ${Tile.Modern}. || tile == ${Tile.Curtain}. ||
          tile == ${Tile.Hotel}. || tile == ${Tile.Windows}.) ? 3. : 1.;
        float pane = fract(q.x * panes);
        key = fract(key + floor(q.x * panes)*.327);
        vec2 room = vec2(bay.x * panes + floor(q.x * panes),bay.y);
        vec3 pattern = textureLod(grain,(room+.5)/256.,0.).rgb;
        bool inside = cell.a > .65 && (
          (cell.b > cell.r * 1.29 && cell.r < .105 && cell.g < cell.b * 1.01) ||
          (cell.r > cell.g * 1.38 && cell.g > cell.b * 1.36));
        if (tile==${Tile.Arch}. || tile==${Tile.Shutters}.) inside = inside && abs(q.x-.5)<.213;
        if (inside) {
          float light = max(smoothstep(.83,.98,key),smoothstep(.83,.98,pattern.r+switchedOn*.31)*switchedOn);
          light *= 1.-powerLoss;
          tint = mix(vec3(.023,.069,.104),vec3(.39,.21,.089),light)
            * (.39 + q.y * .85 + .27*stain.g + .17*key);
          tint += vec3(.026,.042,.06) * step(pane,.37) * (.32 + stain.b);
          if (key < .28 && q.y > .26 + key*2.24)
            tint = vec3(.183,.162,.142) * (.83 + .25 * sin(q.y*71.));
          else if (key > .38 && key < .62 && pane < .37)
            tint *= .43;
          float lowerShade = smoothstep(.02,.36,q.y);
          tint *= .63 + .47 * lowerShade;
          vec3 warmRoom = vec3(.22,.091,.017) + vec3(.69,.27,.054)*switchedOn;
          vec3 coolRoom = vec3(.26,.51,.82)*switchedOn;
          float blind = step(pane,.15+pattern.g*.18) * step(.38,pattern.b);
          float roomShade = (.44+.56*pattern.g) * (1.-blind*.61) * (.74+.26*q.y);
          ${interior}
          totalEmissiveRadiance += light * mix(warmRoom,coolRoom,step(.952,key)*switchedOn)
            * lowerShade * mix(1.,roomShade,switchedOn);
        }
        float rain = texture2D(grain,vec2(cityP.x+cityP.z,cityP.y*.044)*.025).g;
        tint *= .88 + stain.g*.21 - .28 * smoothstep(.56,.88,rain) * (1. - q.y);
      }
      if (tile == ${Tile.Route}.) totalEmissiveRadiance += cell.rgb * vec3(.2,1.45,1.7);
      if (tile == ${Tile.Cable}.) {
        // Around the tube, u = .75 is the upper conductor. Filtering the
        // filament here prevents thin glowing geometry from flashing at range.
        float dist = abs(fract(vMapUv.x) - .75);
        float aa = clamp(fwidth(vMapUv.x) * .62,.004,.19);
        float width = .038;
        float strip = 1. - smoothstep(width-aa,width+aa,dist);
        float fade = 1. - .81*smoothstep(22.,101.,length(vViewPosition));
        totalEmissiveRadiance += vec3(.16,1.98,2.24) * strip * fade * min(1.,.092/aa);
      }
      if (tile == ${Tile.Luminaire}.) totalEmissiveRadiance += tint * (5.3*switchedOn);
      if (tile >= ${Tile.Coffee}. && tile <= ${Tile.MarinaSign}.) {
        float signLight = tile >= ${Tile.Stationers}. ? 1.15 : 1.63;
        totalEmissiveRadiance += cell.rgb * (.19 + signLight*switchedOn);
      }
      if ((tile >= ${Tile.Print}. && tile <= ${Tile.HotelSign}.) || tile == ${Tile.Shop}. || tile == ${Tile.Bus}.)
        totalEmissiveRadiance += cell.rgb * (1.28*switchedOn);
      if (tile == ${Tile.Clock}.) {
        float rim = 1. - smoothstep(.416,.444,length(fract(vMapUv)-.5));
        totalEmissiveRadiance += cell.rgb * vec3(.9,.57,.19) * switchedOn * rim;
      }
      if (tile == ${Tile.Plain}. && vColor.g > .89 && vColor.b > .85 && vColor.r < .34)
        totalEmissiveRadiance += vColor.rgb * 1.7;
      if (chargeRing>0.) {
        float contactGlow=tile == ${Tile.Luminaire}. || tile == ${Tile.Cable}. ? .93 : .082;
        totalEmissiveRadiance += chargeRing*vec3(.066,.84,1.26)*contactGlow;
      }
      diffuseColor.rgb *= tint;
    `).replace('#include <color_fragment>', '')
        .replace('#include <roughnessmap_fragment>', `
      bool pavement = tile == ${Tile.Asphalt}. || tile == ${Tile.Slab}. || tile == ${Tile.Terrace}. || tile == ${Tile.DarkRoof}.
        || tile == ${Tile.Cobble}. || tile == ${Tile.Plaza}.;
      // After the shower, damp paving stays dark but only hollows hold a glossy film.
      float basin = stain.r * .57 + texture2D(grain, uvCity * .011).b * .31 + fine.b * .12;
      float damp = smoothstep(.47,.63,basin);
      float pools = smoothstep(.565,.69,basin);
      float wet = mix(.34*damp + .65*pools,damp,weather.x + weather.y);
      wet = mix(wet,1.,weather.x*.51 + weather.y*.19);
      bool glazing = (tile >= ${Tile.Sash}. && tile <= ${Tile.Arcade}. || tile == ${Tile.Windows}. || tile == ${Tile.Glass}.)
        && tint.b > tint.r * 1.2 && tint.r < .11;
      float roughnessFactor = glazing ? .25 : pavement ? mix(.71,.23,wet) : tile == ${Tile.Blueprint}. ? .31 : .79;
      ${carRoughness}
      if(tile == ${Tile.FlightDeck}.) roughnessFactor = .47-.19*cell.r;
      diffuseColor.rgb *= (pavement ? 1. - mix(max(damp,wet),wet,.46) * .23 : 1.);
      if (glazing) totalEmissiveRadiance += vec3(.026,.05,.069) * (.4 + stain.g) * (1.-switchedOn*.86);
    `).replace('#include <normal_fragment_maps>', `
      vec3 grainNormal = (fine - .5) * .058;
      if (pavement) {
        // Anchor the relief to the street as the camera turns. Water softens its fine grain.
        float detail = 1. - smoothstep(6.,24.,length(vViewPosition));
        grainNormal = mat3(viewMatrix) * (fine - .5) * detail * (.13 - wet*.06);
      }
      normal = normalize(normal + grainNormal);
      ${carClearcoat}
      if(tile == ${Tile.FlightDeck}. || tile == ${Tile.Cobble}. || tile == ${Tile.Walk}. || tile == ${Tile.Slab}.) {
        vec2 relief = vec2(dFdx(cell.r),dFdy(cell.r));
        float strength = tile == ${Tile.FlightDeck}. ? .48 : .24;
        float fade = 1.-smoothstep(4.,17.,length(vViewPosition));
        normal = normalize(normal-vec3(relief,0.)*strength*fade);
      }
      if (pavement) {
        float edge = 1. - abs(dot(normalize(vViewPosition),normal));
        totalEmissiveRadiance += vec3(.25,.3,.34) * edge * edge * (.04 + wet * .31) * (1.-switchedOn*.84);
      }
      if (switchedOn > .001 && cityP.y < 6.5) {
        vec3 local = texture2D(lightField,.5+cityP.xz/336.).rgb;
        float heightWeight = 1.-smoothstep(.0,6.5,cityP.y);
        vec3 spill = local*local * heightWeight * tint * 2.31;
        if (pavement && cityP.y < .075) {
          vec3 view = normalize(cityP-cameraPosition);
          vec2 reflected = cityP.xz + view.xz * 2.8 + .82 * (fine.rg-.5);
          vec3 reflection = texture2D(lightField,.5+reflected/336.).rgb;
          spill += reflection*reflection * wet * (.27+fine.r*.44) * (.46+stain.r);
        }
        totalEmissiveRadiance += spill * switchedOn;
      }
    `).replace('#include <opaque_fragment>', `
      #include <opaque_fragment>
      // Reserved HDR channel for Film's wet-surface reflections. This material
      // stays opaque. The mesh is authored in world axes and never rotated.
      gl_FragColor.a = pavement && surfaceUp > .999 ? 1. - wet : 1.;
    `)
  }
  material.addEventListener('dispose', () => {
    atlas.dispose()
    contacts.dispose()
    lights.dispose()
    noise.dispose()
  })
  return material
}
