import { DataTexture, NearestFilter, RedIntegerFormat, UnsignedShortType, type Scene } from 'three'
import type { CityLayout } from '../contracts.ts'

// As a drop falls by one metre, it advances by the two horizontal offsets.
// Every point on its path has the same address q = xz + y * wind.
export const rainField = {
  extent:576, resolution:2048, windX:.132, windZ:.041, offset:4, units:256,
} as const

// Atmosphere owns the texture. Film also draws the wardrobe scene, which
// must never sample a city that might already have been disposed.
export const sceneShelters=new WeakMap<Scene,DataTexture>()

export const rainLookup=`
  uniform highp usampler2D shelters;
  const vec2 rainWind=vec2(${rainField.windX},${rainField.windZ});
  uint rainHit(vec2 q){
    return textureLod(shelters,.5+q/${rainField.extent}.,0.).r;
  }
  float rainHeight(uint hit){
    return float(hit>>1u)/${rainField.units}.-${rainField.offset}.;
  }
`

/** Upper fifteen bits: first contact in 1/256 m units. Low bit: a flat top
 * with room for a splash. Zero leaves the open bay to the ocean shader. */
function encode(height:number, splash:boolean) {
  const y=Math.round((height+rainField.offset)*rainField.units)
  return Math.min(32767,Math.max(1,y))*2 + +splash
}

export function rainShelters({solids}:Pick<CityLayout,'solids'>) {
  const {extent,windX,windZ}=rainField
  // An empty scene still needs a valid integer sampler.
  const size=solids.length?rainField.resolution:1
  const data=new Uint16Array(size*size)
  const cell=extent/size,half=extent*.5,margin=cell*.5
  const begin=(edge:number)=>Math.min(size,Math.max(0,Math.floor((edge+half)/cell)))
  const end=(edge:number)=>Math.min(size,Math.max(0,Math.ceil((edge+half)/cell)))
  // Paint low roofs first. The interior of every flat top then overwrites
  // a contiguous row without requiring any per-texel intersection tests.
  const layers=solids.filter(s=>s.kind!=='water').sort((a,b)=>a.max.y-b.max.y)
  for(const solid of layers){
    const {min,max,kind}=solid
    const flat=kind==='building' || kind==='bridge' || kind==='ground' || kind==='roof'
    const x0=begin(min.x+min.y*windX),x1=end(max.x+max.y*windX)
    const z0=begin(min.z+min.y*windZ),z1=end(max.z+max.y*windZ)
    const top=encode(max.y,true),rim=margin+.17
    const left=end(min.x+max.y*windX+.17),right=begin(max.x+max.y*windX-.17)
    for(let j=z0;j<z1;j++){
      const v=(j+.5)*cell-half
      const highest=Math.min(max.y,(v-min.z+margin)/windZ)
      const lowest=Math.max(min.y,(v-max.z-margin)/windZ)
      const z=v-max.y*windZ
      const wet=flat && left<right && z>min.z+rim && z<max.z-rim
      if(wet)data.fill(top,j*size+left,j*size+right)
      for(let i=x0;i<x1;i++){
        if(wet && i===left){i=right-1;continue}
        const index=j*size+i
        if(data[index]>=top)continue
        const u=(i+.5)*cell-half
        // Intersect the oblique ray with all three slabs of the box. Using
        // the projected roof alone would let rain emerge through a wall.
        const enter=Math.min(highest,(u-min.x+margin)/windX)
        const leave=Math.max(lowest,(u-max.x-margin)/windX)
        if(enter<leave)continue
        const code=encode(enter,false)
        if(code>data[index])data[index]=code
      }
    }
  }
  const texture=new DataTexture(data,size,size,RedIntegerFormat,UnsignedShortType)
  texture.name='Primeiro contato da chuva'
  texture.minFilter=texture.magFilter=NearestFilter
  texture.generateMipmaps=false
  texture.needsUpdate=true
  return texture
}
