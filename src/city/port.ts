import { Vector3 } from 'three'
import type { CityLayout, SolidKind } from '../contracts.ts'

export const bayRadius = 270
export const skimHeight = .1
export type Gantry = [x: number, z: number, span: number, height: number]
type Dock = [x: number, z: number, width: number, depth: number]
type Feature = [x: number, z: number, count: number]

const east: Feature[] = []
for(let i=0;i<4;i++) east.push([215,-58+13*i,i%2+2],[223,-58+13*i,3-i%2])
export const terminals: { dock: Dock; cranes: Gantry[]; cargo: Feature[]; silos: Feature[] }[] = [
  { dock:[84,-207,132,24], cranes:[[52,-194,55,32],[102,-204,65,45]],
    cargo:[[24,-213,3],[34,-213,2],[59,-215,3],[70,-215,1],[143,-205,2]], silos:[[141,-212,14]] },
  { dock:[224,-27,32,134], cranes:[[197,-78,52,37],[210,15,55,40]], cargo:east,
    silos:[[232,-85,22],[232,-73,16],[231,31,18]] },
  { dock:[-221,100,30,54], cranes:[[-198,99,51,32]],
    cargo:[[-224,78,2],[-216,78,3],[-218,115,2]], silos:[[-229,118,17],[-229,104,23]] },
]
export const ships:[number,number][] = [[25,-237],[-74,206],[202,-113]]
export const portNames = ['Terminal Norte','Terminal Leste','Terminal Oeste']

/** The same measurements drive the landing surfaces, the map and the geometry. */
export function extendHarbor(city: CityLayout, next: ()=>number, nodes: Map<number,Vector3>) {
  const water = city.waterY + skimHeight
  const block=(x:number,z:number,w:number,d:number,base:number,top:number,kind:SolidKind='bridge')=>{
    city.solids.push({id:next(),kind,climbable:kind!=='water',
      min:new Vector3(x-w*.5,base,z-d*.5),max:new Vector3(x+w*.5,top,z+d*.5)})
  }
  // Water remains below the quay. Keeping its four contact planes out of
  // the street grid also keeps raycasts in the dense centre unchanged.
  const shore=city.bounds.maxX, outer=bayRadius+2
  for(const sign of [-1,1]) {
    block(0,sign*(outer+shore)*.5,2*outer,outer-shore,water-.2,water,'water')
    block(sign*(outer+shore)*.5,0,outer-shore,2*shore,water-.2,water,'water')
  }
  for(const {dock:[x,z,w,d],cranes,cargo,silos} of terminals) {
    const deck=.373
    block(x,z,w+.4,d+.4,water,deck)
    for(const [a,b,n] of cargo) block(a,b+2.53,6.12,7.49,deck,.4+2.61*n-.05)
    for(const [a,b,h] of silos) {
      // Three strips approximate the round wall while retaining a continuous roof.
      block(a,b,10.4,4.6,deck,h)
      for(const s of [-1,1]) block(a,b+s*3.67,7.32,2.74,deck,h)
      block(a,b,7.25,7.25,h,h+.79)
      block(a,b,4.12,4.12,h+.79,h+1.62)
      block(a,b,1.24,1.24,h+1.62,h+3)
    }
    for(const s of [-1,1]) block(x+(w/2-2)*s,z+(d/2-2)*s,.39,.39,deck,15.1)
    for(const [a,b,span,h] of cranes) {
      const w1=span*.8, d1=19.4
      // A crane foundation can partly overlap its own pier. Partition the part
      // below the deck; no hidden walls or stacked collision faces at the join.
      const xmin=x-w/2-.2, xmax=x+w/2+.2, zmin=z-d/2-.2,zmax=z+d/2+.2
      const left=a-w1/2,right=a+w1/2,top=b-d1/2,bottom=b+d1/2
      const cut=(x0:number,x1:number,z0:number,z1:number)=>{
        if(x1>x0 && z1>z0) block((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,water,deck)
      }
      cut(left,Math.min(right,xmin),top,bottom)
      cut(Math.max(left,xmax),right,top,bottom)
      cut(Math.max(left,xmin),Math.min(right,xmax),top,Math.min(bottom,zmin))
      cut(Math.max(left,xmin),Math.min(right,xmax),Math.max(top,zmax),bottom)
      block(a,b,w1,d1,deck,.77)
      // Four vertical guide rails form uninterrupted climbing lines.
      for(const s of [-1,1]) {
        block(a+s*6.2,b,3.72,15,.77,3.125)
        for(const v of [-1,1]) {
          block(a+s*6.2,b+v*4.8,1.8,1.8,3.125,h*.67-.6)
          block(a+s*6.2,b+v*3.05,1.77,1.1,h*.67+.6,h-.7)
        }
      }
      block(a,b,14.3,12,h*.67-.6,h*.67+.6)
      block(a+span*.12,b,span,7.2,h-.7,h+.81)
      block(a-span*.28,b,6,7,h+.81,h+3.9)
      block(a+span*.24,b,3.8,4.8,h-2.8,h-.7)
      block(a+span*.38,b,6,3.2,h-12.55,h-11.45)
      block(a,b,1,4.65,h+.81,h+12.45)
      block(a,b,.32,.32,h+12.45,h+15.89)
    }
  }
  for(const [x,z] of ships) {
    block(x-3,z,59,12.1,water,1.61)
    for(let j=0;j<8;j++) block(x+26.5+(j+.5)*8.5/8,z,8.5/8,12*(7.5-j)/8,water,1.61)
    block(x-21,z,10,10,1.61,8.89)
    block(x-21,z,11.4,11.4,8.89,11.215)
    block(x-27,z,2,4,1.61,8.89)
    block(x-27.35,z,1.3,4,8.89,11.215)
    block(x-26,z,4,4,11.215,13.5)
    block(x-19,z,.54,.54,11.215,18)
    for(let i=0;i<6;i++) for(const s of [-1,1])
      block(x-11+i*6,z+s*3,5.7,4.6,1.61,5.71+(i%2)*2)
  }
  const mark=(id:string,name:string,x:number,y:number,z:number)=>{
    city.landmarks.push({id,kind:'port',name,pos:new Vector3(x,y,z),radius:6})
  }
  mark('guindaste','Guindaste Norte',114,45.81,-204)
  mark('terminal','Terminal Leste',224,.373,-7)
  mark('silos','Silos do Oeste',-222,.373,107)
  mark('cargueiro','Cargueiro Sul',-49,1.61,206)
  const link=(a:Vector3,b:Vector3,sag=1.05)=>city.wires.push({id:city.wires.length+1,a,b,sag})
  function pole(x:number,z:number,height:number) {
    city.poles.push({id:next(),base:new Vector3(x,0,z),radius:.17,height})
    return new Vector3(x,height,z)
  }
  // Finish the west and south sides of the grid before branching into the bay.
  let last:Vector3|undefined
  for(let j=-4;j<=3;j++){
    const n=pole(-165.5,j*40+5.5,15)
    link(nodes.get(j*10-3)!,n)
    if(last) link(last,n)
    last=n
  }
  const west=last!
  let south=west
  for(let i=-4;i<=4;i++){
    const n=pole(i*40-5.5,165.5,16)
    link(i===-4?west:nodes.get(30+i)!,n)
    if(i!==-4) link(last!,n)
    if(i===-2) south=n
    last=n
  }
  // Slightly raise the five landing insulators so a sliding boot clears
  // the edge even on the steepest approach. The last run ends at a ship mast.
  link(nodes.get(-38)!,new Vector3(74.5,33.31,-190.4),1.25)
  link(nodes.get(-37)!,new Vector3(122.5,46.31,-200.4),1.55)
  link(nodes.get(-16)!,new Vector3(177.24,38.48,-76),.88)
  link(nodes.get(4)!,new Vector3(189.1,41.38,14.7),1.22)
  link(nodes.get(17)!,new Vector3(-166.38,33.31,95.46),.48)
  link(south,new Vector3(-93,18.43,206),.88)
}
