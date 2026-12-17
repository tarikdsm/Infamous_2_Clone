import {
  Group, InstancedMesh, MathUtils, Matrix4, PlaneGeometry, PointLight, ShaderMaterial, Vector3,
} from 'three'
import type { Hero, MotionEvent, MotionState, Queries } from '../contracts.ts'
import type { BattleEvent, Combat } from '../combat/index.ts'
import { Wake } from './wake.ts'
import { skimHeight } from '../city/port.ts'
import type { DisplayMotion } from './pose.ts'
import { CYAN, GOLD, ICE, Particles, RED, Ribbons, type LightColor } from './particles.ts'

interface Trace {
  pos: Vector3
  end: Vector3
  color: LightColor
  life: number
  duration: number
  width: number
  seed: number
  hand: -1 | 0 | 1
  incoming: boolean
}
interface Ring { pickup?: boolean; pos: Vector3; color: LightColor; life: number; radius: number; duration: number }
const V = new Vector3(), B = new Vector3(), C = new Vector3()
const rightHand = new Vector3(), leftHand = new Vector3()
const linkNormal = new Vector3(), linkBinormal = new Vector3()
const MAX_SHADOWS = 22

/** Local occlusion on the ground and on the face currently being climbed. */
export class FootShadows {
  private plane = new PlaneGeometry(1,1).rotateX(-Math.PI / 2)
  private mat = new ShaderMaterial({
    depthWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: `
      varying vec2 st;
      varying float alpha;
      void main(){
        st=uv-.5;
        // The unused normal axis carries opacity on both floors and walls.
        vec3 axis=instanceMatrix[1].xyz;
        alpha=length(axis);
        // A wall contact becomes edge-on when the camera swings past a corner.
        if (axis.y == 0.) {
          vec3 eye=normalize(cameraPosition-instanceMatrix[3].xyz);
          alpha*=smoothstep(.15,.65,dot(eye,axis)/alpha);
        }
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 st;
      varying float alpha;
      void main(){
        float footprint = max(0., 1. - 4.*dot(st,st));
        gl_FragColor=vec4(.009,.007,.021, footprint*footprint*alpha);
        #include <colorspace_fragment>
      }
    `,
  })
  private inst = new InstancedMesh(this.plane, this.mat, MAX_SHADOWS)
  private transform = new Matrix4()
  private origin = new Vector3()
  private inward = new Vector3()
  constructor(group: Group) {
    this.inst.frustumCulled = false
    this.inst.count = 0
    this.inst.renderOrder = 3
    group.add(this.inst)
  }
  begin() { this.inst.count = 0 }
  stamp(at: Vector3, y: number, size: number, opacity: number, stretch = 1) {
    if (this.inst.count >= MAX_SHADOWS || opacity <= .001) return
    this.transform.makeScale(size,opacity,size*stretch).setPosition(at.x,y+.063,at.z)
    this.inst.setMatrixAt(this.inst.count++,this.transform)
  }
  wall(world: Queries, at: Vector3, support: Vector3, part: 'hand' | 'boot') {
    if (this.inst.count >= MAX_SHADOWS) return
    // Pull the ray out of the wall first. A palm can cross it during a reach.
    this.origin.copy(at).addScaledVector(support,.2)
    const hit = world.raycast(this.origin,this.inward.copy(support).negate(),.72)
    if (!hit || !hit.distance || hit.normal.dot(support) < .99) return
    // The boot socket is at the ankle, about 14 cm behind the toe.
    const boot = part === 'boot'
    const gap = Math.max(0, hit.distance - .2 - (boot ? .14 : .02))
    const opacity = .54 * Math.max(0, 1 - gap / .36) ** 2
    if (opacity <= .001) return
    const { x, z } = hit.normal
    const size = (boot ? .45 : .41) + gap * .36
    // The render mesh includes trim up to 11.5 cm in front of the collision face.
    const p = hit.point.addScaledVector(hit.normal,.12)
    this.transform.set(
      z*size, x*opacity, 0, p.x,
      0, 0, -size*(boot ? 1.18 : 1), p.y,
      -x*size, z*opacity, 0, p.z,
      0, 0, 0, 1,
    )
    this.inst.setMatrixAt(this.inst.count++,this.transform)
  }
  finish() { this.inst.instanceMatrix.needsUpdate = true }
  dispose() { this.inst.dispose(); this.mat.dispose(); this.plane.dispose() }
}

export class Effects {
  readonly root = new Group()
  readonly lines = new Ribbons(this.root)
  readonly motes = new Particles(this.root)
  readonly shadows = new FootShadows(this.root)
  private arcs: Trace[] = []
  private rings: Ring[] = []
  private wake = new Wake()
  private nextMist = 0
  private light = new PointLight(0x37dbff,0,5.6,1.65)
  private serial = 0
  private wireWait = 0
  private boostWait = 0
  private previousHands = [new Vector3(),new Vector3()]
  private takeoff = new Vector3()
  private first = true
  constructor(readonly world: Queries, private waterY: number) {
    this.root.name = 'Condutores'
    this.root.add(this.light,this.wake.mesh,this.wake.contact)
  }

  clear() {
    this.arcs.length = this.rings.length = 0
    this.wake.clear()
    this.motes.clear()
    this.light.intensity = 0
    this.first = true
  }
  private arc(pos: Vector3, end: Vector3, color: LightColor, width = .105, duration = .17, hand: -1|0|1 = 0, incoming = false) {
    if(this.arcs.length >= 56) return
    this.arcs.push({ pos: pos.clone(), end: end.clone(), color, width, duration, life: duration, seed: ++this.serial * 93613, hand, incoming })
  }
  connect(source:Vector3,via:Vector3,to:Vector3) {
    if(source.distanceToSquared(to)<.12)return
    if(source.distanceToSquared(via)>.04) this.arc(source,via,ICE,.134,.21)
    this.arc(via,to,CYAN,.149,.24)
    this.arc(via,to,ICE,.058,.17)
  }
  private flash(pos: Vector3, intensity: number, enemy = false) {
    this.light.position.copy(pos)
    this.light.intensity = intensity*this.lines.brightness
    this.light.color.setHex(enemy ? 0xff6624 : 0x3bdfff)
  }
  ripple(pos: Vector3, radius: number, color: LightColor = CYAN, duration = .41) {
    this.rings.push({ pos: pos.clone(), color, life: duration, radius, duration })
  }
  pickup(pos: Vector3, feetY:number) {
    const center=pos.clone().setY(MathUtils.clamp(feetY+.21,pos.y-1.26,pos.y+.12))
    this.motes.pickup(center)
    this.rings.push({pos:center,color:GOLD,life:.41,duration:.41,radius:2.23,pickup:true})
    this.flash(center,2.94)
  }
  award(pos: Vector3, big = false) {
    this.motes.burst(pos,big ? 86 : 35,big ? 12 : 6,GOLD,.67,.14,7)
    this.motes.burst(pos,big ? 46 : 23,4,ICE,.57,.13,2)
    this.ripple(pos,big ? 6 : 2.2,GOLD,.53)
    this.flash(pos,4.1)
  }
  motion(event: MotionEvent, body: MotionState) {
    const p = body.pos
    if ((event==='land' || event==='slam') && Math.abs(p.y-this.waterY-skimHeight)<.035) {
      this.ripple(p,event==='slam' ? 5.3 : 2.4,ICE,.73)
      V.set(0,3.6,0)
      this.motes.burst(p,event==='slam' ? 70 : 29,5.48,[.6,1.26,1.52],.47,.079,21,V)
      if(event==='land') return
    }
    switch(event) {
      case 'link':
        this.ripple(p,1.85,CYAN,.32)
        this.motes.burst(p,36,6.7,ICE,.27,.086,3)
        this.flash(p,6.7)
        break
      case 'launch':
        this.takeoff.copy(p).addScaledVector(body.vel,-1/120)
        this.ripple(this.takeoff,3.25,CYAN,.49)
        this.ripple(this.takeoff,1.46,ICE,.34)
        V.set(0,10,0)
        this.motes.burst(this.takeoff,48,7.2,ICE,.42,.102,17,V)
        this.motes.burst(this.takeoff,23,8.7,GOLD,.68,.073,22,V)
        this.flash(p,18)
        break
      case 'jump':
        this.motes.burst(p,13,3,CYAN,.29,.075)
        break
      case 'dash':
        this.motes.burst(V.copy(p).setY(p.y+.85),40,7,CYAN,.35,.12,1)
        this.ripple(p,1.35)
        this.flash(V,8)
        break
      case 'land':
        this.motes.burst(p,8,3.3,GOLD,.22,.04)
        break
      case 'wire': case 'wireSwitch':
        this.motes.burst(p,26,5.65,ICE,.29,.093,9)
        this.flash(p,4)
        break
      case 'glide':
        this.motes.burst(p,18,5,CYAN,.28,.1)
        break
    }
  }
  combat(event: BattleEvent) {
    const { pos, to, type, value } = event
    switch(type) {
      case 'bolt':
        this.arc(pos,to!,CYAN,.168,.186,1)
        this.arc(pos,to!,ICE,.069,.126,1)
        this.motes.burst(to!,21,6.7,ICE,.274,.114)
        this.flash(to!,9)
        break
      case 'overload':
        this.motes.burst(pos,39,9.3,GOLD,.64,.17,16)
        this.motes.burst(to!,24,4.8,CYAN,.48,.121,12)
        this.arc(pos,to!,ICE,.195,.33)
        this.arc(pos,to!,CYAN,.127,.44)
        this.ripple(pos,value!,CYAN,.62)
        this.ripple(to!,2.7,ICE,.34)
        this.flash(pos,14)
        break
      case 'chain':
        this.arc(pos,to!,CYAN)
        break
      case 'pulse': case 'slam': case 'enemyPulse': {
        const enemy = type === 'enemyPulse'
        const radius = value ?? 4.5
        const color = enemy ? RED : CYAN
        this.ripple(pos, radius, color, .44)
        this.ripple(pos, radius * .83, enemy ? GOLD : ICE, .57)
        this.motes.burst(pos,64,13,color,.5,.18)
        for(let i=0;i<10;i++){
          const a = i * 2.4
          const r = (.5+Math.random()*.48)*radius
          V.copy(pos).setY(pos.y+.4)
          B.set(pos.x+Math.sin(a)*r,pos.y+.13+Math.random()*.36,pos.z+Math.cos(a)*r)
          this.arc(V,B,color,.109,.15+Math.random()*.2)
        }
        this.flash(V, 25,enemy)
        break
      }
      case 'kill':
        this.motes.burst(pos,70,8.6,GOLD,.61,.165,14)
        this.motes.burst(pos,36,6,CYAN,.49,.12,17)
        this.flash(pos,12,true)
        break
      case 'hit':
        this.motes.burst(pos,16,6.3,GOLD,.29,.098,14)
        break
      case 'drain':
        this.arc(pos,to!,ICE,.072,.148,-1,true)
        this.arc(pos,to!,CYAN,.078,.124,1,true)
        this.motes.burst(pos,5,2.1,CYAN,.24,.094)
        break
      case 'block': case 'damage': case 'missile':
        this.motes.burst(to ?? pos,10,4,RED,.26,.115)
        if (type !== 'damage') this.flash(pos,3.2,true)
        break
      case 'clear':
        this.award(pos,true)
        break
    }
  }

  /** The tail follows the actual takeoff vector, including lateral momentum.
   * Freeze both its phase and the bolt noise when the photo shutter pauses time. */
  private ascent(age:number,hero:Hero) {
    const fade=Math.max(0,1-age/.74)
    if(!fade || !hero.root.visible) return
    const phase=Math.floor(age*36)
    for(let i=0;i<2;i++) {
      const foot=(i?hero.sockets.rightFoot:hero.sockets.leftFoot).getWorldPosition(V)
      const length=foot.distanceTo(this.takeoff)
      B.copy(foot).lerp(this.takeoff,Math.min(1,6*fade/Math.max(.01,length)))
      this.lines.bolt(foot,B,.094*fade+.018,1.84*fade,ICE,29+i*717+phase*417,false)
      this.motes.light(foot,.86*fade,CYAN,1.6*fade)
    }
    if(this.lines.brightness<.5) return
    const reach=Math.min(1,age*8)*fade
    B.copy(rightHand)
    B.y+=1.85*reach
    B.x+=.26*reach*Math.cos(phase)
    this.lines.bolt(rightHand,B,.074,.93*reach,ICE,phase*113)
    this.motes.light(rightHand,.52*fade,CYAN,1.4*reach)
    const height=hero.root.position.y-this.takeoff.y
    if(height<.2) return
    const span=Math.min(height,5.7*fade)
    for(let i=0;i<2;i++) {
      for(let j=0;j<=18;j++) {
        const t=j/18, a=i*Math.PI+age*9+t*4.72
        const r=.2+t*.73
        B.copy(hero.root.position).lerp(this.takeoff,span*t/height)
        B.x+=r*Math.cos(a)
        B.z+=r*Math.sin(a)
        if(j) this.lines.segment(V,B,.056*(1.06-t),CYAN,1.68*fade*(1-t*.86))
        V.copy(B)
      }
    }
  }

  /** The hand is posed before the current is drawn. Its other end stays
   * attached to the exact physical foothold as the character approaches. */
  link(anchor:Vector3,progress:number,clock:number) {
    V.subVectors(anchor,rightHand)
    const distance=V.length()
    if(distance<.03)return
    const strength=1-MathUtils.smoothstep(progress,.83,1)
    V.multiplyScalar(1/distance)
    if(Math.abs(V.y)<.94)linkNormal.set(-V.z,0,V.x).normalize()
    else linkNormal.set(V.y,-V.x,0).normalize()
    linkBinormal.crossVectors(V,linkNormal)
    this.lines.segment(rightHand,anchor,.085,ICE,.75*strength,.53)
    this.lines.bolt(rightHand,anchor,.059,.39*strength,CYAN,2374+Math.floor(clock*29),false)
    this.motes.light(anchor,1.02,CYAN,1.32*strength)
    this.motes.light(rightHand,.45,ICE,.82*strength)
    if(this.lines.brightness<.5)return
    const turns=Math.min(5,1.7+distance*.14)
    const n=Math.ceil(12*turns)
    for (let strand=0;strand<2;strand++){
      C.copy(rightHand)
      for(let i=1;i<=n;i++){
        const t=i/n,a=(turns*t+progress*2.26)*Math.PI*2+strand*Math.PI
        const r=Math.min(1,distance/4)*(.062+.22*(1-progress))*Math.sin(Math.PI*t)**.65
        B.lerpVectors(rightHand,anchor,t).addScaledVector(linkNormal,r*Math.sin(a)).addScaledVector(linkBinormal,r*Math.cos(a))
        this.lines.segment(C,B,.045,CYAN,(.52+.38*Math.sin(a*.5))*strength)
        C.copy(B)
      }
    }
  }

  private trails(dt: number, clock: number, body: DisplayMotion, hero: Hero, combat: Combat, linking=false) {
    const { pos, vel, mode } = body
    this.wireWait -= dt
    this.boostWait -= dt
    const skim=(mode==='ground'||mode==='dash') && Math.abs(pos.y-this.waterY-skimHeight)<.04
    this.wake.update(clock,this.waterY,pos,vel,skim,this.lines.brightness)
    if (skim) {
      const speed=Math.hypot(vel.x,vel.z)
      const blend=Math.min(1,speed/19)
      if(this.light.intensity<.1) this.flash(pos,.84+blend*1.1)
      for(let i=0;i<2;i++) {
        const facing=body.facing
        ;(i ? hero.sockets.rightFoot : hero.sockets.leftFoot).getWorldPosition(V)
        B.copy(V)
        B.y=this.waterY+.045
        this.wake.boot(i,B)
        C.copy(B).addScaledVector(vel,-.092)
        C.y=B.y+.028
        C.x+=(i?1:-1)*(.14+blend*.41)*facing.z
        C.z-=(i?1:-1)*(.14+blend*.41)*facing.x
        this.lines.bolt(B,C,.056+blend*.019,.69,CYAN,Math.floor(clock*38)+i*84,false)
        if (clock>=this.nextMist && speed>2) {
          V.copy(vel).multiplyScalar(-.19).setY(1.55+blend*.52)
          V.x+=(i?1:-1)*facing.z*2.16
          V.z-=(i?1:-1)*facing.x*2.16
          this.motes.burst(B,3,1.8,[.42,.94,1.11],.35,.052,15,V)
        }
      }
      if(clock>=this.nextMist) this.nextMist=clock+.029
    }
    if(mode==='climb' && body.wallRunning && hero.root.visible) {
      // The loaded palm slides on the wall while the outside arm swings.
      // Leave the wake at the actual contact, clear of the player's torso.
      const hand=vel.x*body.support.z-vel.z*body.support.x>0 ? leftHand : rightHand
      this.motes.light(hand,.41,ICE,1)
      C.copy(hand).addScaledVector(vel,-.084)
      this.lines.segment(hand,C,.055,CYAN,.98,.04)
      if(this.lines.brightness>.5)this.lines.bolt(hand,C,.035,.54,CYAN,Math.floor(clock*29),false)
      if(this.wireWait<=0) {
        this.wireWait=1/36
        V.copy(vel).multiplyScalar(-.153).addScaledVector(body.support,.97).setY(.63)
        this.motes.burst(hand,3,1.67,CYAN,.195,.059,9,V)
      }
    }
    if (mode === 'wire' || mode === 'dash') {
      const wire = mode === 'wire' || body.wireId!=null
      const boost = mode === 'dash'
      const speed = vel.length()
      const spark = wire && body.wireTrail && hero.root.visible
        ? body.wireTrail.contact(hero,pos,body.support,C) : pos
      if (this.wireWait <= 0) {
        this.wireWait = wire && speed<.4 ? .19 : 1/44
        V.copy(vel).multiplyScalar(-.42).setY(1.8)
        this.motes.burst(spark,linking ? 3 : boost ? 7 : speed<.4 ? 1 : 4,3.2,CYAN,linking?.21:.34,linking?.064:.106,9,V)
        if (wire && speed > 5) this.motes.burst(spark,2,5,GOLD,.235,.083,10,V)
      }
      this.motes.light(spark,linking ? .51 : boost ? 1.28 : .66,ICE,linking?.52:1.2)
      if (wire && speed > .1) body.wireTrail?.draw(this.lines,pos,clock,boost)
    }
    const thrust = (mode === 'dash' && !linking) || mode === 'glide' || mode === 'slam'
    const emitting = combat.action === 'shoot' || combat.action === 'drain'
    const melee = combat.action === 'punch' || combat.action === 'kick'
    const burst = thrust && this.boostWait <= 0
    for (let i = 0; i < 2; i++) {
      const hand = i === 0 ? leftHand : rightHand
      const power = (emitting || thrust || melee ? 1.3 : .22 + .11*Math.sin(clock*6+i)) * (.32 + combat.energy*.0068)
      this.motes.light(hand, .23 + .26 * power, CYAN, power)
      const prev = this.previousHands[i]
      if (burst) {
        V.copy(vel).multiplyScalar(-.15)
        if (mode === 'glide') V.y -= 4
        this.motes.burst(hand,3,1.85,ICE,.25,.097,3,V)
        B.copy(hand).addScaledVector(V,.22)
        this.arc(hand,B,CYAN,.092,.105)
      }
      if ((thrust || melee) && !this.first && hand.distanceToSquared(prev) < 4) {
        this.lines.segment(hand,prev,.183,CYAN,.98,.71)
      }
      if (emitting) {
        B.copy(hand).addScaledVector(body.facing,-.24).setY(hand.y+.12)
        this.lines.bolt(hand,B,.052,.9,CYAN,Math.floor(clock*47)+i*273,false)
      }
      prev.copy(hand)
    }
    if (burst) this.boostWait = .024
    this.first = false

    if (mode === 'climb' && hero.root.visible) {
      this.shadows.wall(this.world,leftHand,body.support,'hand')
      this.shadows.wall(this.world,rightHand,body.support,'hand')
      this.shadows.wall(this.world,hero.sockets.leftFoot.getWorldPosition(V),body.support,'boot')
      this.shadows.wall(this.world,hero.sockets.rightFoot.getWorldPosition(V),body.support,'boot')
    }
    const ground = this.world.groundAt(pos.x,pos.z,pos.y+.17)
    if (ground && !skim) {
      const d = Math.max(0,pos.y-ground.y)
      this.shadows.stamp(pos,ground.y,1.02+d*.24,.49/(1+d*1.58),.8)
      if (d < .47) {
        for (const foot of [hero.sockets.leftFoot,hero.sockets.rightFoot]) {
          foot.getWorldPosition(V)
          const dist = Math.max(0,V.y - ground.y)
          if (dist < .42) this.shadows.stamp(V,ground.y,.38,.56/(1+dist*10),1.22)
        }
      }
    }
  }
  private weapons(clock: number, battle: Combat) {
    if (battle.disabled) return
    for (const arena of battle.encounters) {
      if (arena.distance > 77 || arena.completed) continue
      for (const u of arena.units) {
        if (!u.hp && u.progress >= 1) continue
        const floor = arena.mobile ? this.world.groundAt(u.pos.x,u.pos.z,u.pos.y+.05)?.y : arena.mark.pos.y
        if (floor!==undefined && u.pos.y-floor<6)
          this.shadows.stamp(u.pos,floor,u.kind === 'warden' ? 2.86 : 1.94,u.kind === 'wasp' ? .25 : .52)
        if (u.mode === 'windup') {
          const p = u.progress
          B.copy(u.target).addScaledVector(u.facing,.41)
          this.motes.light(B, .72+p*1.92, RED, p*1.8)
          this.lines.ring(u.pos,.85+p*.47,.078,.38+p,RED,clock*8)
          if (u.kind !== 'hunter') {
            C.copy(B).lerp(battle.chest, .95)
            this.lines.segment(B,C,.024,RED,p*.38)
          }
        }
        if (u.hit > 0) this.motes.light(u.target,1.6,ICE,u.hit*.68)
      }
    }
    for (const p of battle.projectiles) {
      this.motes.light(p.pos,p.heavy ? 1.88 : 1.1,RED,3.45)
      this.motes.light(p.pos,p.heavy ? .64 : .36,GOLD,2.8)
      B.copy(p.pos).addScaledVector(p.vel,-.068)
      this.lines.segment(p.pos,B,p.heavy ? .37 : .21,RED,1.62,.05)
    }
  }
  update(dt: number, clock: number, height: number, eye: Vector3, body: DisplayMotion, hero: Hero, combat: Combat, launch?:number, linking=false) {
    hero.sockets.rightHand.getWorldPosition(rightHand)
    hero.sockets.leftHand.getWorldPosition(leftHand)
    this.lines.begin(eye)
    this.motes.begin(height)
    this.shadows.begin()
    this.light.intensity *= Math.exp(-13 * dt)
    if (!this.first && this.light.intensity < .1 && (body.mode === 'wire' || body.mode === 'glide')) this.flash(body.pos,.94)
    this.trails(dt,clock,body,hero,combat,linking)
    if(launch!==undefined) this.ascent(launch,hero)
    this.weapons(clock,combat)
    for (let i = this.arcs.length-1; i >= 0; i--) {
      const a = this.arcs[i]
      const t = a.life / a.duration
      const hand = a.hand === 1 ? rightHand : leftHand
      const from = a.hand && !a.incoming ? hand : a.pos
      const to = a.hand && a.incoming ? hand : a.end
      this.lines.bolt(from,to,a.width*(.56+t*.44),t*1.72,a.color,a.seed+Math.floor(clock*30)*857)
      this.motes.light(to,.9,a.color,t*1.11)
      if ((a.life -= dt) <= 0) this.arcs.splice(i,1)
    }
    for (let i = this.rings.length-1; i >= 0; i--) {
      const r = this.rings[i]
      const t = r.life/r.duration
      if(r.pickup)this.lines.ring(r.pos,.48+(r.radius-.48)*(1-t*t),.042+t*.039,t*.84,r.color,clock*24,.017)
      else this.lines.ring(r.pos,r.radius*(1-t*t),.068+t*.16,t*1.49,r.color,clock*42,.044)
      if ((r.life -= dt) <= 0) this.rings.splice(i,1)
    }
  }
  finish(dt: number) {
    this.motes.finish(dt,this.lines)
    this.lines.finish()
    this.shadows.finish()
  }
  dispose() {
    this.lines.dispose()
    this.wake.dispose()
    this.motes.dispose()
    this.shadows.dispose()
    this.light.dispose()
    this.root.clear()
  }
}
