import { Vector3 } from 'three'
import type { CityLayout } from '../contracts.ts'

/** Dimensions in metres. Both the playable surfaces and the architecture
 * consume the same list. The channel runs from west to east at z = 204. */
export const sea = -2.5, hall = 4.68, gallery = 10.92, roof = 17.16, bell = 31.2
export const rise = .195, stairRun = 26 / 32
export const xWest = 42, xEast = 118, zNorth = 180, zSouth = 228
export const arrival = new Vector3(94,hall,219)
type Part = 'coast' | 'climb' | 'return' | 'quay' | 'walk' | 'stepRail' | 'rail' | 'mezzanine' |
  'ladder' | 'fin' | 'pontoon' | 'tie' | 'tower' | 'pile' | 'column' | 'shell' | 'veranda' | 'booth' | 'seat' | 'garden'
export interface Piece {
  role: Part
  min: Vector3
  max: Vector3
}
export const pieces: Piece[] = []
const v = (x:number,y:number,z:number) => new Vector3(x,y,z)
export const coils=[v(71,sea,204),v(92,hall,196),v(80,hall,196)]
const block = (role:Part,a:number,b:number,c:number,d:number,lo:number,hi:number) =>
  pieces.push({role,min:v(a,lo,c),max:v(b,hi,d)})
type Rect = [left:number,right:number,north:number,south:number]

// A gap around the tower lets a climber clear each floor from all four
// directions. Only the main deck meets the tower flush.
const tower:Rect = [51.2,56.8,183.2,188.8]
const lightwell:Rect = [49.9,58.1,181.9,190.1]
function plate(role:Part,area:Rect,lo:number,hi:number) {
  const [x0,x1,z0,z1]=area
  const [l,r,n,s]=role==='quay'?tower:lightwell
  if (x0>=r || x1<=l || z0>=s || z1<=n) {
    block(role,...area,lo,hi)
    return
  }
  if (x0<l) block(role,x0,l,z0,z1,lo,hi)
  if (x1>r) block(role,r,x1,z0,z1,lo,hi)
  if (z0<n) block(role,Math.max(x0,l),Math.min(x1,r),z0,n,lo,hi)
  if (z1>s) block(role,Math.max(x0,l),Math.min(x1,r),s,z1,lo,hi)
}
block('tower',...tower,sea,bell)

// Open the middle of the north floor to the rising promenade. The first
// eight treads sit on a solid breakwater so there is no low trap underneath.
for (let i=0;i<24;i++) {
  const z=168+.75*i, y=rise*(i+1)
  block('coast',76,84,z,z+.75,i<8?sea:y-.59,y)
  for (const x of [76,83.82])block('stepRail',x,x+.18,z,z+.75,y,y+.96)
}
for (const a of [[42,76,180,186],[84,118,180,186],[42,118,186,197],[42,118,211,228]] as Rect[])
  plate('quay',a,hall-.74,hall)
for (const x of [51,101])block('walk',x,x+6,197,211,hall-.74,hall)
for (const x of [63,87]) {
  block('ladder',x-.68,x+.68,197,197.19,sea,hall)
  block('ladder',x-.68,x+.68,210.81,211,sea,hall)
}

// A double flight at the eastern end. The landing continues into the
// mezzanine. Both flights span the channel without support in the water.
for (let i=0;i<32;i++) {
  const z=191+stairRun*i, a=hall+rise*(i+1), b=roof-rise*i
  if (z<197 && z+stairRun>197) {
    block('climb',108,112.6,z,197,hall,a)
    block('climb',108,112.6,197,z+stairRun,a-.54,a)
  } else block('climb',108,112.6,z,z+stairRun,z<197?hall:a-.54,a)
  block('return',112.6,117.2,z,z+stairRun,b-.54,b)
  block('stepRail',117.02,117.2,z,z+stairRun,b,b+.96)
}

// The two inner platforms terminate exactly on the axes of the lower
// conductors. A small notch at the south crossing leaves the sag free.
for(const a of [
  [42,74.5,184,192], [94,106,184,192],
  [42,106,221.65,227], [42,74.5,220,221.65], [102,106,220,221.65],
  [106,118,217,227], [42,43,192,220],
] as Rect[]) plate('mezzanine',a,gallery-.56,gallery)

// Six increasing heights including the landing. The three middle
// pontoons hang from the maintenance spine on the west wall.
export const jumps = Array.from({length:7},(_,i)=>v(45.5,hall+1.04*i,186+i*5.96))
for (const {y,z} of jumps.slice(1,-1)) {
  block('pontoon',43,48,z-1.8,z+1.8,y===jumps[1].y?hall:y-.46,y)
  block('fin',42.14,43,z-.78,z+.78,y-.46,gallery-.56)
  // The eastern corners hang from the roof. At the first pad one tie
  // lands on the north gallery instead of passing through the slab.
  for(const a of [z-1.38,z+1.38]) {
    block('tie',47.49,47.79,a-.15,a+.15,y,a<192?gallery-.56:roof-1.12)
  }
}

// The curved silhouette is made of real, walkable roof terraces. The
// underside will be lined with timber and edged with rolled copper ribs.
export const eaves:{left:number,right:number,y:number,base:number,north:boolean}[]=[]
for (const north of [true,false]) {
  const n=north?28:16, flat=north?6:8, run=north?.75:1.13
  const z0=north?180:214, z1=north?194:228
  const slice=(a:number,b:number,y:number)=>{
    const x=(a+b)/2
    const haunch=Math.min(Math.abs(x-65.5),Math.abs(x-(north?96.5:98.5)))
    // Variable depth at the bearings gives each shell its flared section.
    // Even the lowest cell leaves headroom for the conductor beneath it.
    const base=Math.max(15.96,y-1.12-2.84*Math.exp(-.071*haunch**2)-.92*Math.exp(-.012*(x-80)**2))
    eaves.push({left:a,right:b,y,base,north})
    // Opening of the high stair at the east side of the ring.
    if(b<=112.6)plate('shell',[a,b,z0,z1],base,y)
    else {
      plate('shell',[a,112.6,z0,z1],base,y)
      plate('shell',[112.6,118,north?z0:217,north?191:z1],base,y)
    }
  }
  const left=80-flat-n*run
  slice(42,left,roof)
  for(let i=0;i<n;i++)slice(left+i*run,left+(i+1)*run,roof+(i+1)*rise)
  slice(80-flat,80+flat,roof+n*rise)
  for(let i=0;i<n;i++)slice(80+flat+i*run,80+flat+(i+1)*run,roof+(n-i)*rise)
  slice(160-left,118,roof)
}
for (const [x0,x1] of [[42,66],[94,112.6]])block('veranda',x0,x1,194,214,roof-1.12,roof)

// Each pier is split only where floor plates pass through it. Builders
// can reuse the same bearing order for concrete collars and their trims.
export const pillars = [
  [49.3,185],[65.5,187],[96.5,187],[110,185],[115,185],
  [49.3,224.8],[54,224.8],[65.5,224.8],[98.5,224.8],[110,224.8],[115,224.8],
]
function above(x:number,z:number,r:number) {
  return pieces.filter(p=>p.min.y>=0 && p.min.x<x+r && p.max.x>x-r && p.min.z<z+r && p.max.z>z-r)
    .sort((a,b)=>a.min.y-b.min.y)
}
for (const [x,z] of pillars) {
  const r=x===110 || x===54 ? .89 : .59
  const deck=above(x,z,r)
  const foot=deck.find(p=>p.role==='quay')!,mid=deck.find(p=>p.role==='mezzanine')
  const top=deck.find(p=>p.role==='shell')!
  block('pile',x-r,x+r,z-r,z+r,sea,foot.min.y)
  block('column',x-r,x+r,z-r,z+r,foot.max.y,mid?.min.y??top.min.y)
  if(mid)block('column',x-r,x+r,z-r,z+r,mid.max.y,top.min.y)
}
for (const x of [73,86.5])for(const z of [191.7,216.3])
  block('pile',x-.78,x+.78,z-.78,z+.78,sea,hall-.74)

// Ticket islands, back-to-back timber seats and short lengths of handrail.
// Keep the entries from the shore, gallery, stairs and ladders open.
for (const x of [61,90])block('booth',x-2.4,x+2.4,181,184.2,hall,hall+3.48)
for (const x of [59,69,94])block('seat',x-1.94,x+1.94,194.1,194.88,hall,hall+.56)
for (const x of [60,72,101])block('seat',x-1.94,x+1.94,214.22,215,hall,hall+.56)
for(const [x0,x1] of [[51,51.16],[56.84,57],[101,101.16],[106.84,107]])
  block('rail',x0,x1,197,211,hall,hall+.96)
for (const [x0,x1] of [[42,66],[94,118]])block('rail',x0,x1,227.84,228,hall,hall+.96)
for (const [x0,x1] of [[48.5,51.16],[56.84,61],[65,70],[90,101.16],[106.84,108],[112.6,118]]) {
  block('rail',x0,x1,196.84,197,hall,hall+.96)
  block('rail',x0,x1,211,211.16,hall,hall+.96)
}
for(const x of [46.8,110.1])for(const z of [198.4,209.6])
  block('garden',x-.72,x+.72,z-2.25,z+2.25,roof,roof+.72)
for(const x of [50,109.4])block('garden',x-2.6,x+2.6,225,226.44,roof,roof+.72)
for(const [x,z] of [[48.6,215.7],[77,215.8],[108.75,222.8],[70.9,181.9],[95.8,181.9]])
  block('garden',x-2.31,x+2.31,z-.646,z+.646,hall,hall+.72)

export const high = [v(34.5,16,165.5),v(54,37.6,186),v(88,28.7,185),v(110,26.4,185),v(154.5,16,165.5)]
export const low = [v(74.5,16,165.5),v(74.5,11.055,192),v(74.5,11.055,220),
  v(102,11.055,220),v(102,11.055,192),v(114.5,16,165.5)]
export const lines = [high,low].flatMap(route=>route.slice(1).map((b,i)=>{
  const a=route[i]
  return {a,b,sag:a.distanceTo(b)*(route===high?.031:.019)}
}))

export function extendStation(city:CityLayout,next:()=>number) {
  for (const {min,max} of pieces)
    city.solids.push({id:next(),kind:'bridge',climbable:true,min:min.clone(),max:max.clone()})
  for (const p of high.slice(1,-1)) {
    const base=p.clone().setY(p.x===54?bell:above(p.x,p.z,.17).at(-1)!.max.y)
    city.poles.push({id:next(),base,height:p.y-base.y,radius:.17,cap:.6})
  }
  for (const {a,b,sag} of lines)
    city.wires.push({id:city.wires.length+1,a:a.clone(),b:b.clone(),sag})
  city.inductors=coils.map(p=>p.clone())
  city.landmarks.push({id:'estacao',kind:'port',name:'Estação das Marés',pos:arrival.clone(),radius:6})
}
