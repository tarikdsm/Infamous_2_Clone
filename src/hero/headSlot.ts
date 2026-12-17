import { BufferAttribute, type BufferGeometry, type TypedArrayConstructor } from 'three'
import type { Palette } from '../contracts.ts'
import type { FaceStyle, HeadStyle } from '../wardrobe.ts'

interface Piece {
  geometry:BufferGeometry
  dye:(palette:Palette)=>void
}

// Keep two disjoint vertex ranges at the end of the same material batch.
// The active index lists are packed together so switching either accessory
// still takes one draw, even when an uncovered face has no fabric at all.
function region<S extends string>(offset:number,pieces:Record<S,Piece>,initial:S) {
  const variants:Piece[]=Object.values(pieces)
  const end=offset+Math.max(...variants.map(p=>p.geometry.attributes.position.count))
  const capacity=Math.max(...variants.map(p=>p.geometry.index!.count))
  for(const {geometry} of variants) {
    const a=geometry.index!.array
    for(let i=0;i<a.length;i++)a[i]+=offset
  }
  return {offset,end,capacity,variants,active:pieces[initial]}
}

type Region=ReturnType<typeof region>

export function headSlot(base:BufferGeometry,heads:Record<HeadStyle,Piece>,faces:Record<FaceStyle,Piece>) {
  const offset=base.attributes.position.count
  const head=region(offset,heads,'capuz')
  const face=region(head.end,faces,'mascara')
  const start=base.index!.count
  const indices=new BufferAttribute(new Uint16Array(start+head.capacity+face.capacity),1)
  indices.array.set(base.index!.array)
  base.setIndex(indices)
  const keys=Object.keys(base.attributes)
  const baseColor=base.attributes.color
  for(const key of keys) {
    const src=base.attributes[key]
    const Ctor=src.array.constructor as TypedArrayConstructor
    const attr=new BufferAttribute(new Ctor(face.end*src.itemSize),src.itemSize,src.normalized)
    attr.array.set(src.array)
    base.setAttribute(key,attr)
  }
  let palette:Palette='ambar'

  function copy(slot:Region,key:string) {
    if(slot.end===slot.offset)return
    const dst=base.attributes[key] as BufferAttribute
    const src=slot.active.geometry.attributes[key]
    dst.array.set(src.array,slot.offset*src.itemSize)
    // Unused space must still have valid weights for precise CPU bounds.
    // Doubling a valid sample avoids thousands of copyAt calls per switch.
    const i=slot.offset+src.count
    if(i<slot.end) {
      dst.copyAt(i,dst,0)
      const k=dst.itemSize
      for(let n=1;i+n<slot.end;n*=2)
        dst.array.copyWithin((i+n)*k,i*k,Math.min(slot.end-n,i+n)*k)
    }
    // A player can switch both slots before the next render. Include both
    // regions in the range so a second change never drops a pending update.
    if(key!=='color') {
      dst.clearUpdateRanges()
      dst.addUpdateRange(offset*src.itemSize,(face.end-offset)*src.itemSize)
    }
    dst.needsUpdate=true
  }

  function draw() {
    const first=head.active.geometry.index!,second=face.active.geometry.index!
    indices.array.set(first.array,start)
    indices.array.set(second.array,start+first.count)
    const count=first.count+second.count
    if(count) {
      indices.clearUpdateRanges()
      indices.addUpdateRange(start,count)
      indices.needsUpdate=true
    }
    base.setDrawRange(0,start+count)
  }

  function select(slot:Region,next:Piece) {
    if(next===slot.active || !next)return
    slot.active=next
    if(slot.end===slot.offset)return
    next.dye(palette)
    for(const key of keys)copy(slot,key)
    draw()
  }
  for(const key of keys) {
    copy(head,key)
    copy(face,key)
  }
  draw()
  return {
    select:(id:HeadStyle)=>select(head,heads[id]),
    face:(id:FaceStyle)=>select(face,faces[id]),
    tint(id:Palette) {
      palette=id
      const color=base.attributes.color
      color.array.set(baseColor.array)
      head.active.dye(id)
      face.active.dye(id)
      copy(head,'color')
      copy(face,'color')
    },
    dispose() {
      for(const {geometry} of [...head.variants,...face.variants])geometry.dispose()
    },
  }
}
