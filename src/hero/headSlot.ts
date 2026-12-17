import { BufferAttribute, type BufferGeometry, type TypedArrayConstructor } from 'three'
import type { Palette } from '../contracts.ts'
import type { HeadStyle } from '../wardrobe.ts'

interface Piece {
  geometry:BufferGeometry
  dye:(palette:Palette)=>void
}

// One append-only region per material. The GPU keeps the common body and
// enough room for the largest accessory. A change of style only uploads
// the region in use and never replaces meshes, skeletons or materials.
export function headSlot(base:BufferGeometry,pieces:Record<HeadStyle,Piece>) {
  const variants=Object.values(pieces)
  const offset=base.attributes.position.count
  const end=offset+Math.max(...variants.map(p=>p.geometry.attributes.position.count))
  const start=base.index!.count
  const max=start+Math.max(...variants.map(p=>p.geometry.index!.count))
  const indices=new BufferAttribute(new Uint16Array(max),1)
  indices.array.set(base.index!.array)
  base.setIndex(indices)
  const keys=Object.keys(base.attributes)
  const baseColor=base.attributes.color
  for(const key of keys) {
    const src=base.attributes[key]
    const Ctor=src.array.constructor as TypedArrayConstructor
    const attr=new BufferAttribute(new Ctor(end*src.itemSize),src.itemSize,src.normalized)
    attr.array.set(src.array)
    base.setAttribute(key,attr)
  }
  for(const {geometry} of variants) {
    const a=geometry.index!.array
    for(let i=0;i<a.length;i++) a[i]+=offset
  }
  let active:Piece
  let palette:Palette='ambar'

  function copy(key:string,full=false) {
    const dst=base.attributes[key] as BufferAttribute
    const src=active.geometry.attributes[key]
    dst.array.set(src.array,offset*src.itemSize)
    // Bounds and CPU deformation inspect every vertex, including spare
    // capacity. Keep the unused vertices on a real, weighted body point.
    for(let i=offset+src.count;i<end;i++)dst.copyAt(i,dst,0)
    if(full)dst.array.set(baseColor.array)
    if(key!=='color') {
      dst.clearUpdateRanges()
      if(src.count)dst.addUpdateRange(offset*src.itemSize,src.array.length)
    }
    dst.needsUpdate=true
  }

  function select(style:HeadStyle) {
    const next=pieces[style]
    if(next===active || !next)return
    active=next
    active.dye(palette)
    for(const key of keys)copy(key)
    const patch=active.geometry.index!
    indices.array.set(patch.array,start)
    if(patch.count) {
      indices.clearUpdateRanges()
      indices.addUpdateRange(start,patch.count)
      indices.needsUpdate=true
    }
    base.setDrawRange(0,start+patch.count)
  }
  select('capuz')
  return {
    select,
    tint(id:Palette) {
      palette=id
      active.dye(id)
      copy('color',true)
    },
    dispose() {
      for(const {geometry} of variants) geometry.dispose()
    },
  }
}
