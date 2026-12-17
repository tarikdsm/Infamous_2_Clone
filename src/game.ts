import { MathUtils, Vector3 } from 'three'
import { angleDelta, FollowCamera } from './camera.ts'
import { Controls, worldMove } from './input.ts'
import { type Save, hasPendingSave, syncProgress, watchProgress, writeSave } from './save.ts'
import type { City, Hero, HeroTerrain, Landmark, MotionEvent, MotionInput } from './contracts.ts'
import { AudioEngine } from './audio/index.ts'
import { Activities, timeString, splitString, type Route } from './activities.ts'
import { bayRadius, skimHeight } from './city/port.ts'
import { arrival, canPlaceReturn, landingYaw, overBridge, overStation, reached, type Landing, type ReturnPoint } from './free.ts'
import { createCity } from './city/index.ts'
import { createHero } from './hero/index.ts'
import { approach } from './hero/approach.ts'
import { RaceGhost } from './ghost/index.ts'
import { poseMode } from './motion/wires.ts'
import { landingWeight } from './motion/landing.ts'
import { linkCost } from './motion/link.ts'
import { CollisionWorld, MotionController } from './motion/index.ts'
import { createLife } from './life/index.ts'
import { deckOffset, ferryMark, followFerry, openWater } from './ferry/chart.ts'
import { ferryPlan } from './ferry/plan.ts'
import { FerryRide } from './ferry/ride.ts'
import { createTraffic } from './traffic/index.ts'
import { lockFocus, lockMovement } from './combat/lockMovement.ts'
import { Combat, launchCost, type BattleEvent, type BattleInput } from './combat/index.ts'
import { Effects } from './render/effects.ts'
import { Current } from './render/current.ts'
import { Markers } from './render/markers.ts'
import { Opponents } from './render/opponents.ts'
import { Graphics } from './render/index.ts'
import { DistantStorm } from './render/storm.ts'
import { Presentation } from './render/pose.ts'
import { equipped, patterns, patternProgress, type Pattern } from './wardrobe.ts'

const step = 1/120
export interface Notice {
  title: string
  text: string
  tone: 'gold' | 'danger' | 'blue'
  expires: number
}
const dir = new Vector3(), head = new Vector3(), chest = new Vector3()
const blank = { jumpPressed:false,jumpHeld:false,dashPressed:false,slamPressed:false,sprint:false,drop:false }

export class Game {
  readonly city: City = createCity()
  readonly world = new CollisionWorld(this.city)
  readonly player = new MotionController(this.world)
  readonly view = new Presentation(this.player)
  readonly hero: Hero = createHero()
  readonly ghost = new RaceGhost(this.hero)
  readonly camera = new FollowCamera(this.world)
  readonly battle = new Combat(this.world,this.city)
  readonly life = createLife(this.city,this.world)
  readonly traffic = createTraffic(this.city,this.world)
  readonly ferry = new FerryRide(this.world)
  readonly boat = ferryMark(this.ferry)
  readonly activities: Activities
  readonly effects = new Effects(this.world,this.city.waterY)
  readonly markers = new Markers()
  readonly current = new Current(this.world)
  readonly storm = new DistantStorm()
  readonly opponents = new Opponents()
  returnPoint?: ReturnPoint
  private checkpointWire?: number
  private checkpointFerry?: number
  readonly checkpoint = this.city.spawn.clone()
  readonly checkpointLook = new Vector3(0,0,-1)
  readonly hurtDirection = new Vector3()
  readonly notice: Notice = {title:'',text:'',tone:'gold',expires:0}
  readonly hitNumbers: { pos: Vector3; damage: number; start: number }[] = []
  time = 0
  realTime = 0
  visits = 0
  down = 0
  hideHud = false
  aiming = false
  ready = false
  active = false
  lastPickup = -1
  private cut = true
  private readonly terrain:HeroTerrain={
    supportAt:(x,z,y,r)=>this.world.supportAt(x,z,y,r),
    step:(side,speed,floor)=>this.audio.footstep(side,speed,floor,this.ferry.riding),
  }
  private freeze = 0
  private accumulator = 0
  private spin = 0
  private grounded = .5
  private lastMode = this.player.mode
  private landingSpeed = 0
  private launchedAt = -Infinity
  private dropConsumed = false
  private edgeChord = false
  careful = false
  private readonly stopWatching: () => void
  private unlocked=new Set<Pattern>()
  private earned=''
  private turn = 0
  private moveInput: MotionInput = { ...blank, move:new Vector3(),look:new Vector3() }
  private battleInput: BattleInput = {
    origin:new Vector3(), direction:new Vector3(), aim:false, shoot:false, melee:false,
    pulse:false, drain:false, lock:false, assist:true, pad:false,
  }
  constructor(readonly graphics: Graphics, readonly save: Save, readonly input: Controls, readonly audio: AudioEngine) {
    this.stopWatching=watchProgress(save)
    graphics.atmosphere.shelters(this.city,save.settings)
    audio.shelters(this.world,graphics.atmosphere)
    this.battle.selectArena(null)
    this.city.landmarks.push(this.boat)
    this.activities = new Activities(this.city,this.world,save)
    this.hero.setPalette(save.settings.palette)
    this.hero.setPattern(equipped(this))
    this.hero.setHeadStyle(save.settings.head)
    this.hero.setFaceStyle(save.settings.face)
    for (const {id} of patterns) if(patternProgress(id,this).open) this.unlocked.add(id)
    this.world.dynamic = this.traffic.colliders
    graphics.scene.add(this.city.root,this.life.root,this.traffic.root,this.hero.root,this.ghost.root,this.opponents.root,this.markers.root,this.effects.root)
    this.camera.snap(this.player.pos)
    for (const a of this.battle.arenas) a.distance = a.mark.pos.distanceTo(this.player.pos)
  }

  async prepare(status?: (label: string)=>void) {
    await this.graphics.atmosphere.ready
    status?.('Aquecendo os efeitos')
    await this.life.prepareShadows(caster=>this.graphics.film.compile(this.graphics.scene,this.camera.camera,caster))
    status?.('Entrando em Porto Âmbar')
    this.draw(0)
    this.ready = true
  }
  message(title: string, text = '', tone: Notice['tone'] = 'gold', duration = 2.6) {
    Object.assign(this.notice,{title,text,tone,expires:this.realTime+duration})
  }
  private checkReward(id: Pattern) {
    if(this.unlocked.has(id)||!patternProgress(id,this).open) return
    this.unlocked.add(id)
    this.earned=patterns.find(p=>p.id===id)!.name
  }
  get location() {
    const {x,z} = this.player.pos
    if (this.ferry.riding || deckOffset(this.world,this.ferry,this.player.pos)!==undefined) return ferryPlan.name
    let closest = Infinity
    let name = overStation(x,z) ? 'Estação das Marés' : overBridge(x,z) ? 'Ponte das Velas' : Math.max(Math.abs(x),Math.abs(z))>168 ? z < -224 ? 'Cargueiro Norte' :
      z < -174 ? 'Terminal Norte' : z>180 && x < -34 && x > -118 ? 'Cargueiro Sul' :
      x < -176 && z>70 && z < 140 ? 'Terminal Oeste' :
      x>169 && z < -101 && z>-123 ? 'Cargueiro Leste' :
      x>176 && z>=-101 && z < 46 ? 'Terminal Leste' : 'Baía do Farol' :
      x >= 88 && z < 22 ? 'Distrito das Docas' : z < -108 ? 'Ponta do Farol'
      : z > 77 ? (x < 0 ? 'Jardins do Sul' : 'Vila da Usina')
      : x < -53 ? 'Colinas de Aurora' : Math.abs(x) < 7 ? 'Avenida da Maré' : 'Centro Histórico'
    for (const p of this.city.landmarks) {
      if(p===this.boat)continue
      const d = (x-p.pos.x)**2 + (z-p.pos.z)**2
      if (d < closest && d < Math.max(15,p.radius+5)**2) {
        closest = d
        name = p.name
      }
    }
    return name
  }
  get currentTrack() {
    return this.activities.running ? 'pulso' : this.battle.encounter ? 'carga' : 'baia'
  }
  get isDown() { return this.down > 0 }
  private rumble(ms: number, low = .3, high = .45) {
    if (this.save.settings.vibrate) this.input.vibrate(ms,low,high)
  }
  resume() {
    this.active = true
    this.effects.lines.brightness=this.effects.motes.brightness=this.save.settings.reduced?.41:1
    // Preserve the sample between physics steps when returning from pause.
    this.visits++
    this.audio.setPaused(false)
    this.input.setPlaying(true)
    // L1 can still be held from a grip or from changing tabs in a menu.
    this.dropConsumed=this.input.held('drop')
    this.graphics.configure()
  }
  pause() {
    this.active = false
    this.careful = this.edgeChord = false
    this.battle.clearQueuedAttacks()
    this.input.setPlaying(false)
    this.audio.setPaused(true)
    this.retrySave()
  }
  get savePending() {
    return hasPendingSave(this.save) || this.ghost.hasPending(this.save)
  }
  retrySave() {
    if (!this.savePending) return
    // Reconcile records across tabs before persisting their matching replays.
    syncProgress(this.save)
    this.ghost.retryPending(this.save)
  }
  landingAt(pos:Vector3) {
    return arrival(this.world,pos,this.traffic.cars) ?? openWater(this.world,this.ferry,pos)
  }
  get canSetReturn() {
    const p=this.player
    if (this.down || this.traffic.riding || (p.mode!=='ground' && p.mode!=='wire')) return false
    return canPlaceReturn(this.world,p.pos,p.mode==='wire',this.ferry)
  }
  placeReturn() {
    if (!this.canSetReturn) return false
    this.returnPoint={pos:this.player.pos.clone(),ferryOffset:deckOffset(this.world,this.ferry,this.player.pos),
      wireId:this.player.wireId??undefined,yaw:this.camera.yaw,pitch:this.camera.pitch,name:this.location}
    return true
  }
  private warp(requested: Vector3, yaw: number, savePoint = true, pitch?: number, wireId?:number) {
    const p=this.landingAt(requested) ?? this.city.spawn
    this.cut=true
    this.ferry.reset()
    this.player.teleport(p,p===requested?wireId:undefined,yaw)
    this.view.reset()
    const g=this.graphics
    this.traffic.update(0,this.time,p,this.player,g.quality,g.atmosphere.storm,g.atmosphere.night)
    this.camera.snap(p,yaw,pitch)
    this.spin = -yaw
    this.battle.reset(this.player)
    this.hurtDirection.set(0,0,0)
    this.effects.clear()
    this.current.clear()
    this.city.overload(null,this.time,false)
    this.down = this.freeze = this.accumulator = 0
    this.hitNumbers.length = 0
    this.aiming = false
    this.landingSpeed = this.turn = 0
    this.launchedAt = -Infinity
    this.careful = this.edgeChord = false
    this.dropConsumed = this.input.held('drop')
    this.lastMode = this.player.mode
    this.grounded = 0
    this.input.clear()
    this.notice.expires = 0
    if (savePoint) {
      this.checkpointWire=this.player.wireId??undefined
      this.checkpoint.copy(p)
      this.checkpointFerry=deckOffset(this.world,this.ferry,p)
      worldMove(this.checkpointLook,0,-1,yaw)
    }
    for(const a of this.battle.arenas) a.distance = a.mark.pos.distanceTo(this.player.pos)
  }
  travel(p: Landing) {
    this.activities.cancel()
    this.ghost.cancel()
    this.activities.waypoint = null
    this.battle.disabled = false
    const yaw = p.kind==='arena' ? .52 : p.id==='livre' ? landingYaw(this.city,p,this.camera.yaw) : p.id==='mirante' ? 2.05 :
      p.id==='guindaste' ? 2.6 : p.id==='cargueiro' ? -1.64 : p.id==='terminal' ? .42 :
      p.id==='silos' ? 1.94 : p.id==='ponte' ? .29 : p.id==='estacao' ? -.88 : p===this.boat ? -1.29 : 0
    followFerry(this.ferry,p)
    const pitch=p.id==='ponte'?-.352:p.id==='estacao'?.14:p===this.boat?-.29:undefined
    this.warp(p.pos,yaw,true,pitch,p.wireId)
    this.battle.selectArena(null)
    this.message(p.name,'Exploração livre')
  }
  startArena(mark: Landmark) {
    this.travel(mark)
    this.battle.selectArena(mark.id)
    this.message(mark.name,'Arena de treinamento')
  }
  toggleTraining() {
    const b=this.battle
    if(this.down || this.activities.running) return
    if(b.sparring || b.active) {
      b.selectArena(null)
      this.hitNumbers.length=0
      this.message('Exploração livre','Máquinas dispensadas.','blue',1.8)
    } else if(b.startSparring(this.player,this.camera.yaw)) {
      const end=this.input.device==='keys'?'Use B para dispensar as máquinas.':'Dispense as máquinas no menu de pausa.'
      this.message('Treino livre',end,'blue',2.4)
    }
  }
  get skimming() {
    return this.player.mode==='ground' && Math.abs(this.player.pos.y-this.city.waterY-skimHeight)<.04
  }
  startChallenge(route: Route) {
    const start = this.activities.start(route)
    this.battle.disabled = true
    this.warp(start.pos,start.yaw)
    this.ghost.start(route,this.save.records[route.id])
    this.message(route.name, 'O tempo começa quando você se mover.','gold',3.1)
  }
  stopChallenge() {
    this.activities.cancel()
    this.ghost.cancel()
    this.battle.disabled = false
    this.message('Exploração livre','Cronômetro desligado.','blue')
  }
  retry() {
    if (this.activities.running) {
      this.startChallenge(this.activities.running)
      return
    }
    if(this.battle.active) this.startArena(this.battle.active.mark)
    else this.travel(this.city.landmarks.find(p=>p.kind==='start')!)
  }
  recover(water = false) {
    const race = this.activities.recover()
    if (race) {
      this.warp(race.pos,race.yaw,false)
      this.ghost.recover(this.activities,this.player)
      this.message(this.activities.current ? 'De volta ao arco' : 'Nova tentativa', this.activities.current ? 'Penalidade de 2 segundos' : '', 'gold', 1.65)
      return
    }
    const mark=this.returnPoint
    const atMark=!water && mark && !this.battle.active ? this.landingAt(mark.pos) : null
    if (mark && atMark) {
      this.warp(atMark,mark.yaw,false,mark.pitch,mark.wireId)
      const alternate=mark.pos.y< -2?'Barca de passagem, chegada ao lado.':'Rua ocupada, chegada ao lado.'
      this.message('Ponto de retorno',mark.name+(atMark===mark.pos?'':'   /   '+alternate),'blue',1.75)
      return
    }
    this.warp(this.checkpoint,Math.atan2(this.checkpointLook.x,-this.checkpointLook.z),false,undefined,this.checkpointWire)
    this.message(water ? 'Resgate na baía' : 'Posição recuperada','Você voltou ao último apoio seguro.','blue',1.95)
  }
  private motionEvent(event: MotionEvent) {
    this.effects.motion(event,this.player)
    const p=this.player
    const floor=event==='land' ? this.world.supportAt(p.pos.x,p.pos.z,p.pos.y+.04,.32)?.kind : undefined
    this.audio.motion(event,this.skimming,p.landingSpeed,floor)
    if(event==='wire' || event==='dash' && p.wireId!==null) {
      this.current.emit(this.time,p.pos,p.wireId,.55)
    }
    if(event==='launch') this.current.emit(this.time,p.pos,null,11,true)
    if(event==='link'){
      this.battle.launched(linkCost)
      this.camera.followLink()
      this.landingSpeed=0
      this.rumble(157,.52,.67)
      this.camera.impact(.23)
    }
    if(event==='launch') {
      this.battle.launched()
      this.launchedAt=this.time
      this.landingSpeed=0
      this.rumble(194,.67,.73)
      this.camera.impact(.36)
    }
    if(event==='land') {
      this.landingSpeed=p.landingSpeed
      if(!this.skimming && p.landingSpeed>7 && p.mode==='ground') {
        const weight=landingWeight(p.landingSpeed)
        this.rumble(47+weight*67,.08+.32*weight,.06+.135*weight)
        if(weight>.71)this.camera.impact((weight-.71)*.59)
      }
    }
    if (event === 'mantle' && p.lowering)this.rumble(54,.12,.23)
    if (event === 'wire' || event === 'dash') this.rumble(77,.19,.37)
    if (event === 'dash') this.camera.impact(.25)
  }
  private battleEvent(e: BattleEvent) {
    const b = this.battle
    if (e.type==='missile' && e.unit) e.pos.copy(this.opponents.getMuzzle(e.unit))
    this.effects.combat(e)
    this.audio.combat(e)
    switch(e.type){
      case 'bolt': this.camera.impact(.193); this.rumble(57,.113,.325); break
      case 'overload': {
        const origin=e.to!
        const destination=this.current.emit(this.time,origin,null,23,true,true)
        if(destination)this.effects.connect(origin,this.current.via,destination)
        this.city.overload(e.pos,this.time,this.save.settings.reduced)
        this.rumble(145,.4,.63)
        break
      }
      case 'damage':
        this.hurtDirection.subVectors(e.pos,this.player.pos).setY(0)
        this.camera.impact(.6)
        this.rumble(227,.58,.31)
        break
      case 'defeat':
        this.down = 2.25
        this.camera.impact(.68)
        this.rumble(310,.72,.85)
        break
      case 'pulse': case 'slam': {
        const power = e.power ?? 1
        if (b.training) this.current.emit(this.time,e.pos,null,e.value??6,true)
        this.camera.impact(e.type==='slam' ? .91*power : .73)
        this.rumble(211*power,.67*power,.71*power)
        if (e.type==='slam') this.freeze = .043*power
        break
      }
      case 'hit':
        this.hitNumbers.push({pos:e.pos.clone(),damage:e.value!,start:this.time})
        if (b.action==='kick'||b.action==='punch') {
          this.freeze = b.action==='kick' ? .061 : .033
          this.camera.impact(.4)
          this.rumble(103,.56,.18)
        }
        break
      case 'kill': this.camera.impact(.28); break
      case 'empty': this.message('Pouca carga', 'Use golpes ou absorva energia perto de um poste.','danger',1.21); break
      case 'begin': this.message(e.arena!.mark.name, 'Derrote as máquinas de treino.', 'danger',2); break
      case 'wave': this.message('Onda ' + (e.arena!.wave+1), 'Reforços na arena', 'danger',1.4); break
      case 'clear': {
        const id = e.arena!.mark.id
        const last = this.save.records[id]
        const time = e.value!
        if (!last || time < last) this.save.records[id] = time
        if (!this.save.arenas.includes(id)) this.save.arenas.push(id)
        writeSave(this.save)
        this.checkReward('guarda')
        this.message('Arena concluída', e.arena!.mark.name+'   /   '+timeString(time),'gold',4.1)
        break
      }
    }
  }
  private get canLink(){
    return this.aiming && !this.activities.running && this.battle.training && !this.battle.target && !this.battle.locked &&
      !this.down && this.player.canDash && this.player.mode!=='dash' && !this.input.held('drop')
  }
  private advance(dt: number, frameDt: number) {
    const { input:c, camera, player:p, battle:b, activities:a, moveInput:m, battleInput:actions } = this
    const melee = c.press('melee')
    const ground = p.mode === 'ground'
    worldMove(m.move,c.moveX,c.moveZ,camera.yaw)
    worldMove(m.look,0,-1,camera.yaw)
    lockMovement(m.move,p,b.locked,c.moveX,c.moveZ)
    m.jumpPressed=c.press('jump')
    m.jumpHeld=c.held('jump')
    // L1/LB avoids having to reach the two opposite face buttons with one thumb.
    const shortcut=c.device!=='keys' && c.press('drop') && c.held('drain')
    m.launchPressed=(shortcut || m.jumpPressed && c.held('drain')) && b.requestLaunch(p)
    // Once L1 belongs to this chord, releasing Triangle first must never detach
    // the player, including after a refused or obstructed launch.
    if(shortcut){
      this.dropConsumed=true
      if(!m.launchPressed) {
        const reason=b.disabled || !b.training ? 'Volte à exploração livre para usar a Ascensão.' :
          !b.canDrain ? 'Aproxime-se de um fio, poste ou transformador.' :
          b.energy<launchCost ? 'A Ascensão precisa de '+launchCost+' de carga.' :
          b.action && b.action!=='drain' ? 'Aguarde o fim do golpe ou disparo.' : 'Use um fio, poste ou o chão como apoio.'
        this.message('Ascensão indisponível',reason,'danger',1.8)
      }
    }
    m.dashPressed=c.press('dash')
    m.linkPressed=false
    if(m.dashPressed && this.canLink && !melee && !m.launchPressed) {
      // The reticle belongs to the previous draw. Resolve a fresh ray after
      // input so a last-moment turn cannot send Íris to the previous cable.
      camera.aimRay(this.view.sample(1),frameDt,true,actions.origin,actions.direction)
      p.link.find(p.pos,actions.origin,actions.direction,c.device!=='keys')
      if(p.link.target){
        if(b.energy>=linkCost)m.linkPressed=true
        else {
          m.dashPressed=false
          this.message('Pouca carga','São necessários '+linkCost+' para alcançar o fio.','danger',1.6)
        }
      }
    }
    m.slamPressed=melee && !ground
    m.wallRunEnabled=b.training && !this.aiming && !b.locked && !this.down && !c.held('drop')
    m.boardingEnabled=!a.running && b.training && !b.encounter && !this.down &&
      (p.mode==='mantle' || !this.aiming && !b.locked && !melee)
    m.careful=this.careful && !m.launchPressed && !m.dashPressed && !melee
    m.sprint=!m.careful && c.held('sprint')
    m.drop=c.held('drop') && !this.dropConsumed && !m.launchPressed
    if (this.aiming && ground) m.move.multiplyScalar(.7)
    if ((b.action==='punch' || b.action==='kick') && ground) m.move.multiplyScalar(.38)
    this.view.beforeTick()
    const onWall=p.wallRunning
    p.step(m,dt)
    if(!onWall && p.wallRunning) {
      this.audio.motion('dash')
      this.rumble(86,.21,.34)
    }
    this.traffic.step(dt,p,this.graphics.atmosphere.storm,!a.running)
    this.ferry.step(dt,p,!a.running)
    followFerry(this.ferry,this.boat)
    followFerry(this.ferry,this.returnPoint)
    if(a.waypoint?.kind==='port' && a.waypoint!==this.boat)followFerry(this.ferry,a.waypoint)
    if(this.checkpointFerry!==undefined)this.checkpoint.x=this.ferry.x+this.checkpointFerry
    for (const event of p.events) this.motionEvent(event)
    if(p.mode!=='air') this.launchedAt=-Infinity
    // Outside the port a line of buoys marks open sea. Glide along it,
    // preserving tangential motion and the ability to turn back at once.
    const r2=p.pos.x*p.pos.x+p.pos.z*p.pos.z
    if(r2>(bayRadius-6)**2) {
      const r=Math.sqrt(r2), x=p.pos.x/r, z=p.pos.z/r
      if(r>bayRadius) {
        p.pos.x=x*bayRadius
        p.pos.z=z*bayRadius
      }
      const speed=Math.max(0,p.vel.x*x+p.vel.z*z - Math.max(0,(bayRadius-r)*3.8))
      p.vel.x-=speed*x
      p.vel.z-=speed*z
    }
    if (p.pos.y < this.city.waterY-.35 || !Number.isFinite(p.pos.lengthSq())) {
      this.recover(true)
      return
    }
    if (ground && p.mode === 'ground' && !b.active && !a.running && !this.traffic.riding && !this.ferry.riding && !this.skimming) {
      this.grounded+=dt
      if (this.grounded > .36 && this.checkpoint.distanceToSquared(p.pos)>4 &&
          this.world.canStand(p.pos,.34,1.78)) {
        const safe = this.world.groundAt(p.pos.x,p.pos.z,p.pos.y+.08)
        if (safe && safe.solidId >= 0 && Math.abs(safe.y-p.pos.y)<.09) {
          this.checkpointWire=undefined
          this.checkpointFerry=undefined
          this.checkpoint.copy(p.pos)
          this.checkpointLook.copy(m.look)
        }
        this.grounded = 0
      }
    } else this.grounded = 0
    camera.aimRay(this.view.sample(this.accumulator/step), frameDt, this.aiming, actions.origin, actions.direction)
    actions.aim = this.aiming
    actions.shootPressed = c.press('shoot')
    actions.shoot = actions.shootPressed || c.held('shoot')
    actions.melee = melee && ground
    actions.pulse = c.press('pulse')
    actions.drain = c.held('drain') && this.time-this.launchedAt>.52
    actions.lock = c.press('lock')
    actions.switchTarget = c.consumeTargetSwitch()
    actions.assist = this.save.settings.assist
    actions.pad = c.device !== 'keys'
    b.step(dt,p,actions)
    const roll=this.view.roll
    if(roll.active || p.landingSpeed>=17 && p.events.includes('land')) {
      const free=!a.running && b.training && !b.encounter && !this.down && !b.locked && !this.aiming &&
        !b.action && !this.traffic.riding && !this.ferry.riding && !this.skimming
      if(roll.step(dt,p,m,this.world,free)){
        this.audio.roll()
        this.rumble(71,.19,.09)
      }
    }
    const arena=b.encounter
    if(arena) for(const u of arena.units) {
      if(u.mode==='windup' && u.age===0) this.audio.warning(u.pos,u.kind==='warden')
    }
    for (const e of b.events) this.battleEvent(e)
    const atStart=!a.started && a.running
    a.step(dt,p.pos)
    if (atStart && a.started && this.notice.title===atStart.name) this.notice.expires=0
    this.ghost.step(a,p)
    for(const e of a.events) {
      if (e.type === 'cell') {
        b.energy = Math.min(100,b.energy+45)
        b.health = Math.min(100,b.health+21)
        this.effects.pickup(e.cell.pos,p.pos.y)
        this.audio.award()
        this.rumble(130,.18,.56)
        this.lastPickup = this.time
        const n = this.save.cells.length
        this.checkReward('mosaico')
        this.message(n===a.cells.length ? 'Rede completa' : 'Célula coletada',n+' de '+a.cells.length+' em Porto Âmbar', 'gold',2.18)
      } else if(e.type==='gate') {
        this.effects.award(e.gate.pos)
        this.audio.award(false,e.index)
        this.rumble(78,.16,.4)
      } else {
        b.disabled = false
        this.effects.award(p.pos,true)
        this.audio.award(true)
        this.checkReward('aurora')
        let result=timeString(e.elapsed)+(e.personalBest?'   /   Recorde pessoal':'')
        if(this.save.settings.ghost && this.ghost.delta!==null) result+='   /   '+splitString(this.ghost.delta)
        this.message(e.elapsed <= e.route.gold ? 'Tempo de ouro' : 'Prova concluída',result,'gold',5)
      }
    }
    if(a.waypoint && a.waypoint.kind!=='cell' &&
        (a.waypoint===this.boat ? this.ferry.riding : reached(a.waypoint,p.pos,p.wireId))) {
      this.message(a.waypoint.name,'Destino alcançado.','blue')
      a.waypoint = null
    }
    c.endTick()
    this.time += dt
  }

  frame(dt: number) {
    this.realTime+=dt
    const { input:c, player:p, battle:b, camera, activities:a } = this
    if(this.earned && !a.running && !b.encounter && this.notice.expires<=this.realTime) {
      this.message('Estampa liberada',this.earned+'   /   Veja em Personagem','blue',4)
      this.audio.award()
      this.earned=''
    }
    if (c.press('stats')) {
      this.save.settings.fps = !this.save.settings.fps
      writeSave(this.save)
    }
    if (c.press('hud')) this.hideHud = !this.hideHud
    if (c.press('shoulder')) camera.shoulder *= -1
    if (!this.down && a.running && c.press('trial')) this.stopChallenge()
    if (c.press('spar')) this.toggleTraining()
    if (c.press('reset') && !this.down) this.recover()
    // When the trigger is held, a fresh L1/LB belongs to the ledge grip.
    // Releasing the trigger first must not turn the same press into a drop.
    // Reserve L1 even when the last shot or drain is still finishing.
    // Only change gait once the player can actually use the grip.
    const canGrip=!this.down && !a.running && b.training && !b.locked && !this.skimming
    if(c.device==='keys' || !c.held('drop'))this.dropConsumed=this.edgeChord=false
    else if(canGrip && c.held('aim') && !c.held('drain') && !this.dropConsumed && c.press('drop')){
      this.dropConsumed=this.edgeChord=true
    }
    this.careful=canGrip && !b.action && (this.edgeChord ? c.held('aim') : c.held('careful') && !c.held('aim') && !c.held('drop'))
    this.aiming = !this.down && !b.disabled && !this.edgeChord && c.held('aim')
    camera.input(c,dt,this.save.settings,this.aiming,!!b.locked)
    if (this.down>0) {
      this.down-=dt
      if (this.down<=0) {
        const mark = b.active?.mark
        if (mark) this.startArena(mark)
        else this.recover()
      }
    } else {
      const freeze = Math.min(dt,this.freeze)
      this.freeze -= freeze
      this.accumulator = Math.min(.1,this.accumulator + dt - freeze)
      while (this.accumulator >= step && !this.down) {
        this.accumulator -= step
        this.advance(step,dt)
      }
    }
    for (let i=this.hitNumbers.length-1; i>=0; i--) if (this.time-this.hitNumbers[i].start>.6) this.hitNumbers.splice(i,1)
    const pose = this.view.sample(this.accumulator/step)
    camera.frame(pose, dt, this.aiming && !p.link.active, lockFocus(pose,b.locked,camera), this.save.settings.shake)
    if(this.canLink) p.link.find(p.pos,camera.camera.position,camera.front,c.device!=='keys')
    else p.link.hide()
    this.draw(dt)
  }
  clearSight(eye:Vector3) {
    const {city,hero}=this
    if (!hero.root.visible) {city.sight.hide(); return}
    city.sight.update(eye,hero.root.position,
      hero.sockets.head.getWorldPosition(head),hero.sockets.chest.getWorldPosition(chest))
  }
  draw(dt: number) {
    const { battle:b, player:p, camera, hero, graphics:g, activities:a, effects }=this
    const shown=this.view.sample(this.accumulator/step)
    const cam = camera.camera
    const constrained = p.link.active || p.mode==='pole' || p.mode==='climb' || p.mode==='mantle' || p.wireId!==null
    const locked = !b.disabled && !constrained && (this.aiming || b.locked || b.action==='shoot')
    const melee = b.action==='punch'||b.action==='kick'
    if (this.lastMode !== p.mode) this.turn = .08
    this.lastMode = p.mode
    this.turn = Math.max(0,this.turn-dt)
    dir.copy(melee ? b.attackDir : locked ? b.aimDirection : p.facing)
    const yaw = Math.atan2(-dir.x,-dir.z)
    this.spin += angleDelta(this.spin,yaw) * (1-Math.exp(-dt*(melee ? 44 : constrained || this.turn > 0 ? 28 : 19)))
    const airTime=this.time-this.launchedAt
    const launch=airTime<1.1 && !this.down ? airTime : undefined
    hero.root.position.copy(shown.pos)
    hero.root.rotation.y = this.spin
    hero.root.visible = camera.distance > .7
    g.atmosphere.weather(this.save.settings.weather,dt,this.time)
    hero.update(dt,{
      mode:this.down>0 ? 'down' : p.settingFeet ? 'ground' : poseMode(p), wireTurn:p.wireTurn, velocity:p.vel,terrain:this.terrain,cut:this.cut,
      roll:this.view.roll.sample(this.accumulator/step),
      rest:!a.running && !b.encounter && !this.save.settings.reduced ? 'free' : undefined,
      approach:p.mode==='ground' && !b.action && !locked && !this.traffic.riding && !this.ferry.riding && !this.skimming && !this.down
        ? approach(this.world,shown.pos,p.vel,this.spin) : null,
      launch, wallRunning:p.wallRunning, skimming:this.skimming, grip:p.grip, link:p.link.active?p.link.direction:undefined,
      rideVelocity:this.ferry.rideVelocity ?? this.traffic.rideVelocity,rideFloor:this.traffic.rideFloor,
      aim: locked || b.action==='shoot' ? b.aimDirection : undefined,
      action:this.down ? undefined : b.action, landingSpeed:this.landingSpeed || undefined,
      side:b.side, support:p.support, charge:b.energy/100,
      dusk:g.atmosphere.night+.34*g.atmosphere.storm,storm:g.atmosphere.storm,
      progress:this.down ? Math.min(1,(2.25-this.down)/.85) : b.action ? b.progress : p.progress,
    })
    this.cut=false
    this.landingSpeed=0
    this.storm.step(dt,g.atmosphere.storm,cam.position,camera.yaw)
    if(this.storm.thunder) this.audio.thunder()
    const reduced=this.save.settings.reduced
    g.atmosphere.lightning(reduced ? 0 : this.storm.flash,this.storm.origin,cam.position)
    this.city.setWeather(g.atmosphere.storm,g.atmosphere.night)
    this.city.ferryX=this.ferry.renderX(this.accumulator/step)
    this.city.ferrySpeed=this.ferry.speed
    this.city.update(this.time,cam.position,g.quality)
    this.traffic.present(this.time,cam.position,g.quality,g.atmosphere.storm,g.atmosphere.night,this.accumulator/step,reduced)
    hero.root.position.add(this.traffic.rideOffset)
    this.clearSight(cam.position)
    this.life.update(dt,this.time,cam,shown.pos,!!b.encounter,g.quality)
    this.opponents.update(dt,b)
    effects.update(dt,this.time,g.height,cam.position,shown,hero,b,launch,p.link.active)
    if(p.link.anchor) effects.link(p.link.anchor,p.link.progress,this.time)
    this.current.draw(this.time,effects)
    this.markers.update(a,effects,shown.pos,this.time,b.training ? this.city.inductors : undefined,reduced)
    this.ghost.draw(a,shown.pos,cam.position,this.save.settings.ghost)
    if(!reduced) this.storm.draw(effects.lines)
    effects.finish(dt)
    g.state.damage = Math.max(b.flash * 1.95,this.down ? .94 : b.health < 28 ? .19+.10*Math.sin(this.time*4) : 0)
    g.state.time = this.time
    g.state.speed = reduced ? 0 : MathUtils.damp(g.state.speed,p.mode==='dash' ? 1 : p.mode==='slam' ? .55 : airTime<.26?.65:this.skimming?.26*MathUtils.smoothstep(p.vel.length(),12,22):0,15,dt)
    if(reduced) g.state.damage*=.42
    g.render(cam,shown.pos,this.world,dt)
    this.audio.update(dt,this.currentTrack,p,camera.right,this.skimming)
    this.audio.traffic(this.traffic,g.atmosphere.storm)
    this.audio.ferry(this.ferry)
  }
  dispose() {
    this.stopWatching()
    this.effects.dispose()
    this.markers.dispose()
    this.opponents.dispose()
    this.life.dispose()
    this.traffic.dispose()
    this.ghost.dispose()
    this.hero.dispose()
    this.city.dispose()
    this.graphics.scene.clear()
  }
}
