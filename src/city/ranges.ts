import { BufferGeometry, Float32BufferAttribute } from 'three'
import { TAU, type Point } from './geometry.ts'
import { randomStream } from './layout.ts'

export const arcs = 12

// The opposing shore, middle range and high sierra occupy independent arcs.
// Angles are measured from north. Each range has its own valleys and headlands.
const peaks = [
  [-.19,.116,98], [.08,.198,52], [.54,.18,84], [1.08,.27,70],
  [1.91,.33,73], [2.36,.19,105], [3.24,.34,76], [3.7,.17,112],
  [4.38,.24,59], [4.76,.15,82], [5.1,.23,85], [5.47,.19,58],
]

export function coastline(angle: number) {
  return 309 + 14*Math.sin(7*angle) + 12*Math.sin(11*angle+.62) + 4*Math.sin(23*angle)
}

// Smooth, non-repeating changes in slope near the coves leave room for houses.
export function landPoint(a: number, layer: number, t: number): Point {
  let r: number, h: number
  const sunken = Math.cos(a*11 + t*2.8)
  const ridge = Math.sin(a*24 + t*2.4) + .72*Math.cos(a*41 - t*3.8)
    + .44*Math.sin(a*57+t*7.3) + .29*Math.cos(a*88+t*2.4)
  const scree = Math.cos(a*121 - t*11.2) + .74*Math.sin(a*237 + t*8)
    + .54*Math.sin(a*319 - t*13) + .48*Math.sin(a*451 + t*6)
  if (layer===0) {
    r = coastline(a) + t*(77 + Math.sin(a*9)*13) + Math.sin(t*Math.PI)*ridge*3.2
    const slope = Math.pow(Math.sin(t * 1.71),1.45)
    const rise = 22 + 14*Math.sin(a*6 + .31) + 9*Math.cos(a*9+t) + 6*sunken
    h = -3.7 + 5.45 * (1-Math.exp(-t*14)) + slope * (Math.max(3,rise) + 4.9*ridge + 1.43*scree)
  } else {
    r = (layer===1 ? 370 : 474) + t*93 + 13*Math.cos(a*8+layer*2) + sunken*8
    let mass = 0
    for (const [theta, width, size] of peaks) {
      const angle = a - theta - (layer-1)*.24 + .046*Math.sin(t*3+theta*5)
      const delta = Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))) / width
      mass += Math.exp(-Math.pow(delta, 2.4)) * size
    }
    const contour = Math.sin(Math.PI * Math.pow(t,1.25 + Math.sin(18*a+t)*.4) * .56)
    const rise = 10 + mass*(layer===1 ? .88 : .87) + (layer-1)*38
    h = -5 + contour * (rise + 9.2*sunken + 5.67*ridge + 1.68*scree)
  }
  return [r * Math.sin(a), h, -r * Math.cos(a)]
}

interface Strip {
  positions: number[]
  codes: number[]
  index: number[]
}

// Interpolate on the very same triangles as the terrain. Sampling the
// continuous height function here would lift trees above narrow crests.
function rootAt(vertices: number[], start: number, cols: number, rows: number,
  u: number, v: number): Point {
  const column = Math.floor(u*cols), row = Math.floor(v*rows)
  const x = u*cols-column, y = v*rows-row
  const w = (column+row)%2===0 ? Math.min(x,y) : Math.max(0,x+y-1)
  const first = (start+column*(rows+1)+row)*3, next = first+3*(rows+1)
  const root: Point = [0,0,0]
  for(let k=0;k<3;k++) root[k] = vertices[first+k]*(1-x-y+w)
    + vertices[first+k+3]*(y-w) + vertices[next+k]*(x-w) + vertices[next+k+3]*w
  return root
}

/** A patch of trees grows directly out of the sampled terrain. The tree
 * silhouette and its irregular lighting are completed in the fragment shader. */
function grove(mesh: Strip, a: number, base: Point, scale: number, kind: number, rng: () => number) {
  const [x,y,z] = base
  const k = mesh.positions.length / 3
  const w = scale*(.42 + rng()*.22), h = scale*(.85 + rng()*.54)
  const bend = (rng()-.5)*.42*scale
  const phase = rng()
  for (const side of [-1,1]) for (const top of [0,1]) {
    const u = side*w + top*bend
    mesh.positions.push(x + Math.cos(a)*u,y + (top-.37)*h,z + Math.sin(a)*u)
    mesh.codes.push(side,top*2-1,kind,phase)
  }
  mesh.index.push(k,k+2,k+3,k,k+3,k+1)
}

export function rangeGeometry(arc: number) {
  const mesh: Strip = { positions: [], codes: [], index: [] }
  const rng = randomStream(1743+arc*37)
  const { positions, codes, index } = mesh
  for (let layer=0;layer<3;layer++) {
    const columns = [78,78,54][layer], rows = [15,17,10][layer]
    const first = positions.length/3
    for(let i=0;i<=columns;i++) {
      const a = (arc+i/columns)/arcs*TAU
      for(let j=0;j<=rows;j++) {
        const t = j/rows
        positions.push(...landPoint(a,layer,t))
        codes.push(0,0,layer,-1)
        if (i===columns || j===rows) continue
        const n = first + i*(rows+1) + j, next = n+rows+1
        if ((i+j)%2===0) index.push(n,next,next+1,next+1,n+1,n)
        else index.push(n,next,n+1,n+1,next,next+1)
      }
    }
    if (layer>1) continue
    for(let j=0;j<(layer===0 ? 840 : 520);j++) {
      const u = rng(), a = (arc+u)/arcs*TAU
      const t = j%5===0 ? .92+rng()*.08 : .08+rng()*.89
      const p = rootAt(positions,first,columns,rows,u,t)
      const slope = (landPoint(a,layer,t+.02)[1]-landPoint(a,layer,t)[1])/1.62
      if (p[1]<1.4 || slope>1.24 || slope<-.32 || (layer===1 && p[1]<17)) continue
      if (layer===1) {
        const contour = landPoint(a-.007,layer,t)[1] - landPoint(a+.007,layer,t)[1]
        if (Math.abs(contour)>2.2) continue
      }
      const size = layer===0 ? 3.5+rng()*2.8 : 1.8+rng()*2.1
      grove(mesh,a,p,size,layer,rng)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('patchInfo',new Float32BufferAttribute(codes,4))
  g.setIndex(index)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
