import { Color } from 'three'

const palette=(values:number[])=>values.map(n=>new Color(n))
const finishes=palette([
  0xd56237,0x4296a0,0xddd3b4,0x214f71,0xb62f39,0x387461,0x4b5360,0xa7c9cd,
  0xf4e8d5,0x316497,0x7c3645,0x296b7a,0xb9b1a7,0xa9bd72,0x793c30,0x293856,
])
const cabs=palette([0xfdb423,0xffc02c,0xf9a320,0xffc736])
const services=palette([0xf7ecd4,0xf1aa33,0xdce9cc,0x9bcad9])
const secondaries=[
  palette([0x14212c,0xf6e8c9,0x192638,0x162637]),
  palette([0x162e42,0x145456,0x2d374b,0x5d2a35]),
  palette([0x16405a,0x303e4a,0x20604a,0x205071]),
  palette([0xecd7ae,0x213b4e,0xd2753e,0x253039]),
]

export const registration=(slot:number)=>1000+(slot*137+617)%9000

/** A registration is immutable over a car's lifetime. Use its low bits
 * rather than a batch index, which changes when the camera crosses a LOD. */
export function livery(kind:number,paint:number,serial:number) {
  const variant=(serial+(serial>>2))&3
  const personal=finishes[(paint+((serial>>3)&15))&15]
  return {
    base:kind===1 ? cabs[variant] : kind===2 ? services[variant] : personal,
    trim:secondaries[kind][variant],
    variant,serial,
    phase:(serial%997)*(2*Math.PI/997),
  }
}

export type Livery=ReturnType<typeof livery>
