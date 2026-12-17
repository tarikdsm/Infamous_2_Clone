import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshLambertMaterial, Sphere, Vector3, type Frustum,
} from 'three'
import type { CityLayout, Queries, Quality } from '../contracts.ts'
import { randomStream } from '../city/layout.ts'

const tau = 2*Math.PI
const range: Record<Quality,number> = {low:95,medium:142,high:185,ultra:226}

function seagull() {
  const pos: number[] = [], colors: number[] = [], index: number[] = [], wing: number[] = []
  const c = new Color()
  function vertex(x: number,y: number,z: number,hue: number, part=0) {
    pos.push(x,y,z)
    c.set(hue)
    colors.push(c.r,c.g,c.b)
    wing.push(part)
  }
  // A longitudinal keel and four swept, tapered sections per wing.
  const body = [
    [-.365,.146,.002,.002,0xee9c24],[-.26,.153,.023,.021,0xffbb32],[-.21,.157,.057,.057,0xfffcf2],
    [-.154,.148,.061,.061,0xf6efe4],[-.121,.094,.084,.068,0xf5f1e4],
    [.032,.088,.089,.066,0xdbdde1],[.161,.103,.058,.031,0xa6adb9],
    [.314,.147,.09,.013,0xdae0e3],[.324,.147,0,0,0x404755],
  ]
  const sides=8
  for (let i=0;i<body.length;i++) {
    const [z,y,w,h,color] = body[i]
    for (let j=0;j<sides;j++) {
      const a=j*tau/sides
      vertex(w*Math.sin(a),y+h*Math.cos(a),z,color)
      if (!i) continue
      const p=(i-1)*sides+j,q=(i-1)*sides+(j+1)%sides
      index.push(p,p+sides,q,q,p+sides,q+sides)
    }
  }
  for (const side of [-1,1]) {
    const offset = pos.length/3
    const rows = [[.04,.13,-.132,.139],[.23,.184,-.139,.095],[.39,.168,-.09,.089],
      [.57,.124,.008,.137],[.71,.142,.191,.193]]
    for (let i=0;i<rows.length;i++) {
      const [x,y,f,b] = rows[i]
      const hue = i>=3 ? 0x303947 : i===2 ? 0x8795a7 : 0xb6c1c9
      vertex(side*x,y,f,hue,side)
      vertex(side*x,y+.021,(f+b)*.5,hue,side)
      vertex(side*x,y-.018,b,i===3 ? 0x465369 : 0xf1f3f3,side)
      if (!i) continue
      for (let k=0;k<2;k++) {
        const p = offset + (i-1)*3+k
        index.push(p,p+3,p+1,p+1,p+3,p+4)
      }
    }
    const e=pos.length/3
    for (let j=0;j<6;j++) {
      const a=j*tau/6
      vertex(.061*side,.173+.009*Math.sin(a),-.206+.009*Math.cos(a),0x131923)
      if (j>1) index.push(e,e+j-1,e+j)
    }
    const foot = pos.length/3
    vertex(.041*side,.049,-.029,0xdc8227,2)
    vertex(.041*side,.049,.001,0xdc8227,2)
    vertex(.042*side,-.021,.009,0xe69827,2)
    vertex(.043*side,-.021,-.008,0xe69827,2)
    vertex(.073*side,-.021,-.054,0xffbb33,2)
    vertex(.021*side,-.021,-.054,0xffbb33,2)
    index.push(foot,foot+1,foot+2,foot,foot+2,foot+3,foot+2,foot+4,foot+5)
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.setAttribute('wingSide',new Float32BufferAttribute(wing,1))
  g.setIndex(index)
  g.computeVertexNormals()
  const material = new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 flight; attribute float wingSide;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if (wingSide==2.) {
          transformed.y+=.069*flight.z;
          transformed.z+=.071*flight.z;
        } else if (wingSide!=0.) {
          float d=abs(position.x)-.04;
          float flex=flight.x+max(0.,d-.32)*flight.y;
          float extent=flight.z;
          transformed.x=wingSide*mix(.081+.014*sin(d*7.),.04+d*cos(flex),extent);
          transformed.y=mix(.124+(position.y-.143)*.32-(position.z+.05)*.24,position.y+d*sin(flex),extent);
          transformed.z=mix(position.z*.63+d*.197,position.z,extent);
        } else if(position.z<-.14) {
          transformed.y+=.016*flight.y*(1.-flight.z);
          transformed.x+=.28*flight.x*(position.z+.14)*(1.-flight.z);
        }
      `)
  }
  return {g,material}
}

type Gull = {
  x:number
  z:number
  h:number
  radius:number
  phase:number
  flight:number
  speed:number
  scale:number
  perched:boolean
}

export function gulls(layout: CityLayout,world: Queries) {
  const random=randomStream(175)
  const flock: Gull[]=[]
  const at = new Vector3()
  const bounds=new Sphere(at,1.36)
  function soaring(x:number,z:number,r:number,n:number,h:number) {
    const clearance = r+8
    for (const s of layout.solids) {
      const dx=Math.max(0,s.min.x-x,x-s.max.x)
      const dz=Math.max(0,s.min.z-z,z-s.max.z)
      if (dx*dx+dz*dz<clearance*clearance) h=Math.max(h,s.max.y+4)
    }
    const start=random()*tau
    for (let i=0;i<n;i++) {
      flock.push({x,z,h:h+random()*2.9,radius:r+random()*4,phase:start-.159*i,
        flight:1,speed:(6.2+random()*.48)/r,scale:.81+random()*.31,perched:false})
    }
  }
  soaring(-12,23,11,6,14.4)
  soaring(15,-58,23,8,22)
  soaring(-81,93,18,6,23)
  soaring(94,-104,17,6,21)
  for (const side of [-1,1]) {
    soaring(203*side,-51,23,9,8)
    soaring(12,203*side,22,10,7)
    soaring(-102,202*side,21,6,11)
  }
  // Small roosts have a clear vertical escape path. Their take-off is local to each flat roof.
  for (const b of layout.solids) {
    if (b.kind!=='building' || b.max.y>24 || b.max.x-b.min.x<16 || b.max.z-b.min.z<14) continue
    const initial = b.min.x<layout.spawn.x && b.max.x>layout.spawn.x &&
      b.min.z<layout.spawn.z && b.max.z>layout.spawn.z
    if (!initial && random()>.39) continue
    const y=b.max.y+.042
    const x=initial ? layout.spawn.x-2.77 : (b.min.x+b.max.x)*.5
    const z=b.min.z+(initial ? .55 : .97)
    for (let i=0;i<3;i++) {
      at.set(x-.94*i,y,z+random()*(initial ? .076 : .38))
      if (world.groundAt(at.x,at.z,y)?.solidId!==b.id || !world.canStand(at,.81,26)) continue
      const radius=3.31+i*.51
      // At 2.4 m above the roost the spiral is still narrower than a metre.
      // Check the whole subsequent turning envelope, including adjoining taller roofs.
      at.y+=2.4
      if (!world.canStand(at,radius+.79,7.1)) continue
      flock.push({x:at.x,z:at.z,h:y,radius,phase:random()*tau,flight:0,speed:1.1+i*.073,
        scale:.93+random()*.2,perched:true})
    }
  }
  const {g,material}=seagull()
  const mesh=new InstancedMesh(g,material,flock.length)
  const matrix=new Matrix4()
  const flight=new InstancedBufferAttribute(new Float32Array(flock.length*3),3)
  g.setAttribute('flight',flight)
  mesh.name='Gaivotas'
  mesh.frustumCulled=false
  mesh.count=0
  return {
    mesh,
    update(dt:number,time:number,player:Vector3,camera:Vector3,quality:Quality,view?:Frustum) {
      mesh.count=0
      const limit=range[quality]**2
      for (let i=0;i<flock.length;i++) {
        const b=flock[i]
        let x=b.x,z=b.z,y=b.h,yaw=b.phase,bank=0,extent=1
        const t=time*b.speed+b.phase
        if (b.perched) {
          const dx=x-player.x, dy=y-player.y,dz=z-player.z
          const danger=dx*dx+dy*dy+dz*dz<(b.flight>0 ? 100 : 28)
          b.flight=Math.min(1,Math.max(0,b.flight+dt*(danger ? .73+.19*b.speed : -.48)))
          const f=b.flight, orbit=f*f*(3-2*f)
          extent=Math.min(1,f*5)
          x+=b.radius*Math.cos(t)*orbit*orbit
          z+=b.radius*Math.sin(t)*orbit*orbit
          y+=f*(8+.8*Math.sin(t))
          yaw+=Math.atan2(Math.sin(Math.PI-t-yaw),Math.cos(Math.PI-t-yaw))*extent
          bank=-.19*orbit
        } else {
          x+=Math.cos(t)*b.radius
          z+=Math.sin(t)*b.radius
          y+=1.38*Math.sin(t*1.61)+.36*Math.sin(t*3.12)
          yaw=Math.PI-t
          bank=-.23+.082*Math.sin(t*1.3)
        }
        at.set(x,y,z)
        if (at.distanceToSquared(camera)>limit || (view && !view.intersectsSphere(bounds))) continue
        const k=mesh.count++
        const beat=time*(14.3+b.scale)+b.phase, strength=b.perched ? .71 : Math.max(0,Math.sin(t*3.34+i))*.61
        const tilt=.16+strength*Math.sin(beat)
        const flex=-.57+strength*1.08*Math.sin(beat-.94)
        if (b.perched && extent<1) {
          const glance=Math.sin(t*1.37)+.35*Math.sin(t*3.51)
          flight.setXYZ(k,tilt*extent+glance*(1-extent),flex*extent+Math.sin(2*t)*(1-extent),extent)
        } else flight.setXYZ(k,tilt,flex,extent)
        matrix.makeRotationY(yaw)
        const e=matrix.elements, c=Math.cos(bank)*b.scale, s=Math.sin(bank)*b.scale
        const xx=e[0], xz=e[2]
        e[0]=xx*c; e[1]=s; e[2]=xz*c
        e[4]=-xx*s; e[5]=c; e[6]=-xz*s
        e[8]*=b.scale; e[10]*=b.scale
        matrix.setPosition(at)
        mesh.setMatrixAt(k,matrix)
      }
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=flight.needsUpdate=true
    },
    dispose() { mesh.dispose(); material.dispose(); g.dispose() },
  }
}
