export interface Model {
  width:number
  length:number
  roof:number
  bonnet:number
  cabinFront:number
  cabinRear:number
  wheel:number
  axle:number
}

// Forward distances from the centre are positive. The front of each visual mesh points down -Z.
export const models:Model[]=[
  {width:1.62,length:3.72,roof:1.48,bonnet:.79,cabinFront:.68,cabinRear:-1.31,wheel:.291,axle:1.16},
  {width:1.72,length:4.36,roof:1.43,bonnet:.78,cabinFront:.69,cabinRear:-1.19,wheel:.315,axle:1.37},
  {width:1.79,length:4.71,roof:2.14,bonnet:1.11,cabinFront:1.27,cabinRear:-2.28,wheel:.342,axle:1.52},
  {width:1.74,length:4.41,roof:1.67,bonnet:.92,cabinFront:.83,cabinRear:-.53,wheel:.34,axle:1.43},
]
