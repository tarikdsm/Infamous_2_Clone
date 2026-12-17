import {
  AdditiveBlending, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, RingGeometry, ShaderMaterial, Vector3,
} from 'three'
import type { Activities, Gate } from '../activities.ts'
import { CYAN, ICE, GOLD } from './particles.ts'
import type { Effects } from './effects.ts'

const mat4 = new Matrix4()
const temp = new Vector3()

function gate(color: number) {
  const group = new Group()
  const material = new ShaderMaterial({
    uniforms: { color: {value:new Color(color)}, clock:{value:0} },
    transparent:true, blending:AdditiveBlending, depthWrite:false, side:DoubleSide,
    vertexShader: `
      varying vec2 local;
      void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 local;
      uniform float clock;
      uniform vec3 color;
      void main(){
        float radius=length(local);
        float a = atan(local.y, local.x);
        float line = exp(-abs(radius-1.0)*52.)*2.8;
        float ghost = exp(-abs(radius-1.)*9.)*.38;
        float circuit = .15+.85*step(.25,fract(a*3.81972+clock*.63));
        float tick = exp(-abs(radius-1.074)*104.)*2.*circuit;
        float inner = smoothstep(.12,1.,radius)*step(radius,1.)*.085;
        vec3 shade=color*(line+ghost+inner+tick);
        gl_FragColor=vec4(shade,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  material.forceSinglePass = true
  const rim = new Mesh(new RingGeometry(.03,1.4,80),material)
  rim.renderOrder = 8
  group.add(rim)
  const shell = new Mesh(new RingGeometry(.95,1.038,80),new MeshBasicMaterial({color,side:DoubleSide,transparent:true,opacity:.51,depthWrite:false}))
  shell.renderOrder = 7
  group.add(shell)
  return {
    group,
    place(point: Gate | undefined, t: number, preview: boolean) {
      group.visible = !!point
      if (!point) return
      group.position.copy(point.pos)
      group.position.y += 1
      group.rotation.y = -point.yaw
      group.scale.setScalar(Math.min(point.radius,2.8) * (preview ? .84 : 1))
      material.uniforms.clock.value = t
    },
    dispose() { material.dispose(); rim.geometry.dispose(); shell.material.dispose(); shell.geometry.dispose() },
  }
}

export class Markers {
  readonly root = new Group()
  private cells = new InstancedMesh(new OctahedronGeometry(.355), new MeshStandardMaterial({
    color:0xffca3a,metalness:.61,roughness:.27,emissive:0xff7b0b,emissiveIntensity:.84,flatShading:true,
  }),32)
  private lattice = new InstancedMesh(new IcosahedronGeometry(.407),new MeshBasicMaterial({
    color:0xffea9a,wireframe:true,
  }),32)
  private main = gate(0xffc443)
  private next = gate(0x3eeeff)
  constructor() {
    this.root.name = 'Circuitos'
    this.cells.frustumCulled = this.lattice.frustumCulled = false
    this.root.add(this.cells,this.lattice,this.main.group,this.next.group)
  }
  // Share the particle batches. A rising pair of lights hints at the vertical
  // motion without obscuring jump landings, even from the lower channel.
  private induction(coils: Vector3[], effects: Effects, pos: Vector3, t: number, reduced: boolean){
    for(const p of coils){
      const distance=p.distanceToSquared(pos)
      if(distance>56**2)continue
      const phase=reduced?0:t*2.1
      const power=(1-distance/56**2)*(distance<2.56?1.15:.78)
      effects.lines.ring(p,.985,.05,power,CYAN,phase*2,.012)
      effects.lines.ring(p,1.49,.031,power*.64,CYAN,-phase,.004)
      temp.copy(p).setY(p.y+.15)
      effects.motes.light(temp,2.5,CYAN,power*.44)
      for(let i=0;i<12;i++){
        const u=(i*.25+phase*.32)%1,a=i*2.618+phase*.5
        temp.set(p.x+Math.cos(a),p.y+.14+u*1.26,p.z+Math.sin(a))
        effects.motes.light(temp,.089,ICE,power*(1-u)*2)
      }
    }
  }
  update(activities: Activities, effects: Effects, pos: Vector3, t: number, coils?:Vector3[],reduced=false) {
    const { running, cells, current } = activities
    if(coils) this.induction(coils,effects,pos,t,reduced)
    let visible = 0
    if (!running) for (let i=0; i<cells.length; i++) {
      const cell = cells[i]
      if (cell.collected || pos.distanceToSquared(cell.pos) > 81**2) continue
      const phase = t * 1.94 + i * 2.57
      temp.copy(cell.pos)
      temp.y += Math.sin(phase) * .128
      mat4.makeRotationY(phase).scale(tempScale).setPosition(temp)
      this.cells.setMatrixAt(visible,mat4)
      this.lattice.setMatrixAt(visible,mat4.makeRotationY(-phase * .61).setPosition(temp))
      effects.motes.light(temp,1.76,GOLD,.76)
      if (pos.distanceToSquared(temp)<26**2) {
        effects.lines.ring(temp,.488,.034,1.5,GOLD,phase,.018)
        for (let k=0;k<4;k++) {
          const a = phase + Math.PI * k * .5
          temp.set(cell.pos.x+Math.cos(a)*.42, cell.pos.y+Math.sin(a*2+phase)*.6,cell.pos.z+Math.sin(a)*.42)
          effects.motes.light(temp,.074,GOLD,1.6)
        }
      }
      visible++
    }
    this.cells.count = this.lattice.count = visible
    this.cells.instanceMatrix.needsUpdate = this.lattice.instanceMatrix.needsUpdate = true
    this.main.place(activities.next,t,false)
    this.next.place(running?.gates[current+1],t,true)
    const destination = activities.waypoint?.pos
    if (destination && !running) {
      temp.copy(destination).setY(destination.y+6+.17*Math.sin(t*3))
      effects.lines.segment(destination,temp,.22,GOLD,1.34,.035)
      effects.lines.ring(destination,1.31,.13,.95,GOLD,t*3)
    }
  }
  dispose() {
    this.main.dispose()
    this.next.dispose()
    for (const m of [this.cells,this.lattice]) { m.material.dispose(); m.geometry.dispose(); m.dispose() }
  }
}
const tempScale = new Vector3(.81,1.25,.81)
