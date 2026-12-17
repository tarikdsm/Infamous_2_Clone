import type { Vector3 } from 'three'
import { landingWeight } from '../motion/landing.ts'
import { wallStep } from '../hero/wallStride.ts'
import type { MotionEvent, MotionState, SolidKind } from '../contracts.ts'
import type { BattleEvent } from '../combat/index.ts'
import type { Settings } from '../save.ts'
import { resource } from '../resources.ts'
import { roofSample, WeatherAudio, type ShelterWorld } from './shelter.ts'
import { FerryAudio, propellerSample } from './ferry.ts'
import type { FerryRide } from '../ferry/ride.ts'
import { ferryPlan } from '../ferry/plan.ts'
import { engineSample, TrafficAudio, type TrafficFlow } from './traffic.ts'

export type Track = 'baia' | 'carga' | 'pulso'
type Voice = OscillatorType | 'noise'
type Bus = { source: HTMLAudioElement; gain: GainNode }
const notes = [293.66,349.23,440,659.25]
const db = (n: number) => Math.pow(10,n/20)

/** The offline level checks use the same output graph as play. */
export function audioBuses(c: BaseAudioContext, volume: number) {
  const limiter = c.createDynamicsCompressor()
  limiter.threshold.value = -11
  limiter.knee.value = 8
  limiter.ratio.value = 6
  limiter.attack.value = .002
  limiter.release.value = .17
  limiter.connect(c.destination)
  const main = c.createGain(), dry = c.createGain()
  main.gain.value = volume
  main.connect(limiter)
  dry.gain.value = .61
  dry.connect(main)
  return { main, dry }
}

/** Stream the long score. All short sounds are generated in the local mixing graph. */
export class AudioEngine {
  private ctx?: AudioContext
  private waiting?: AudioContext
  private main!: GainNode
  private dry!: GainNode
  private wet!: GainNode
  private weather?: WeatherAudio
  private world?: ShelterWorld
  private atmosphere?: { readonly storm: number }
  private tiles?: AudioBuffer
  private wire!: GainNode
  private voltage!: OscillatorNode
  private noise!: AudioBuffer
  private tracks = new Map<Track, Bus>()
  private current: Track = 'baia'
  private blend = 0
  private lastStrike = -Infinity
  private lastFoot = 0
  private foot = 0
  private striding = false
  private nextGull = 6.2
  private nextHorn = 12.5
  private lastZap = 0
  private lastSpray = 0
  private nextDrip = 0
  private listener?: MotionState
  private right?: Vector3
  private ferryMix?: FerryAudio
  private propeller?: AudioBuffer
  private road?: TrafficAudio
  private exhaust?: AudioBuffer
  private actualGesture = false
  private paused = false
  private silent = false
  private time = 0
  private duck = 0
  private trackError = false
  private settings: Settings
  constructor(settings: Settings) { this.settings = settings }
  get enabled() { return !!this.ctx && this.ctx.state === 'running' }
  get musicBlocked() { return this.trackError || !this.enabled }

  shelters(world: ShelterWorld, atmosphere?: { readonly storm: number }) {
    this.world = world
    this.atmosphere = atmosphere
  }

  // Allow the driver to initialize while the title screen is up. No graph,
  // media element or sound source is created before the first real gesture.
  prime() {
    if (!window.AudioContext || this.ctx || this.waiting || !this.settings.volume) return
    try {
      this.waiting=new AudioContext({ latencyHint: 'interactive' })
      if(this.waiting.state==='running') void this.waiting.suspend().catch(()=>{})
      this.exhaust = engineSample(this.waiting)
      this.propeller = propellerSample(this.waiting)
      this.tiles = roofSample(this.waiting)
    } catch { /* Retry on a user gesture if preloading is unavailable. */ }
  }

  unlock() {
    if (!window.AudioContext) return
    this.actualGesture = true
    const first=!this.ctx
    if (first) {
      try { this.create() } catch { return }
    }
    if (this.ctx && (first || this.ctx.state==='suspended')) void this.ctx.resume().catch(()=>{})
    this.startTrack(this.current)
  }

  private create() {
    const c = this.ctx = this.waiting ?? new AudioContext({ latencyHint: 'interactive' })
    this.waiting=undefined
    const { main, dry } = audioBuses(c, this.settings.volume)
    this.main = main
    this.dry = dry

    const n = this.noise = c.createBuffer(1,c.sampleRate*2,c.sampleRate)
    const data = n.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random()*2-1
    this.exhaust ??= engineSample(c)
    this.propeller ??= propellerSample(c)

    const room = c.createConvolver()
    const impulse = c.createBuffer(2,Math.ceil(c.sampleRate*.82),c.sampleRate)
    for (let i = 0; i < 2; i++) {
      const a = impulse.getChannelData(i)
      for (let j = 0; j < a.length; j++) {
        const t = j/c.sampleRate
        a[j] = t < .033 ? 0 : (Math.random()*2-1) * Math.exp(-t*7)
      }
    }
    room.buffer = impulse
    this.wet = c.createGain()
    this.wet.gain.value = .24
    this.wet.connect(room)
    room.connect(this.dry)

    this.weather = new WeatherAudio(c, dry, n, this.tiles ?? roofSample(c))

    this.voltage = c.createOscillator()
    this.voltage.type = 'triangle'
    this.voltage.frequency.value = 75
    this.wire = c.createGain()
    this.wire.gain.value = 0
    this.voltage.connect(this.wire).connect(this.dry)
    this.voltage.start()
  }
  private startTrack(which: Track) {
    const c = this.ctx
    if (!c || !this.actualGesture || document.hidden || this.settings.music <= 0 || this.settings.volume <= 0) return
    let bus = this.tracks.get(which)
    if (!bus) {
      const source = new Audio(resource('music/' + which + '.mp3'))
      source.loop = true
      const gain = c.createGain()
      gain.gain.value = 0
      c.createMediaElementSource(source).connect(gain).connect(this.main)
      bus = { source, gain }
      this.tracks.set(which,bus)
    }
    if (bus.source.paused) {
      void bus.source.play().then(() => { this.trackError = false }).catch(() => { this.trackError = true })
    }
  }
  /** Noise or pitched source with exponential amplitude envelope and a frequency sweep. */
  private sound(type: Voice, from: number, to: number, volume: number, duration: number,
      delay = 0, attack = .005, at?: Vector3, q = .73) {
    const c = this.ctx
    if (!c || c.state !== 'running' || this.silent || this.settings.volume === 0) return
    const t = c.currentTime + delay
    let node: AudioScheduledSourceNode, pitch: AudioParam, signal: AudioNode
    if (type === 'noise') {
      const noise = c.createBufferSource()
      noise.buffer = this.noise
      noise.loop = duration > 1.3
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      noise.connect(filter)
      pitch = filter.frequency
      signal = filter
      node = noise
      noise.start(t, Math.random() * .54)
    } else {
      const osc = c.createOscillator()
      osc.type = type
      pitch = osc.frequency
      signal = node = osc
      osc.start(t)
    }
    pitch.setValueAtTime(from,t)
    pitch.exponentialRampToValueAtTime(Math.max(to,12),t + duration*.9)
    const amp = c.createGain()
    if (at && this.listener && this.right) {
      const pos = this.listener.pos
      const distance = at.distanceTo(pos)
      const dir = (at.x-pos.x)*this.right.x + (at.z-pos.z)*this.right.z
      volume *= 1 / (1+.017*distance**1.5)
      const pan = c.createStereoPanner()
      pan.pan.value = Math.max(-.95,Math.min(.95,dir/Math.max(distance,4)))
      signal.connect(pan)
      signal = pan
    }
    amp.gain.setValueAtTime(.00001,t)
    amp.gain.exponentialRampToValueAtTime(Math.max(.00002,volume),t + attack)
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration)
    signal.connect(amp)
    amp.connect(this.dry)
    if (volume > .045) amp.connect(this.wet)
    node.stop(t+duration+.01)
  }

  ui(confirm = false) {
    this.sound('sine',confirm?523:690,confirm?659:670,.115,.125)
    if (confirm) this.sound('sine',880,903,.072,.26,.07)
    this.sound('noise',3800,1100,.06,.087)
  }
  warning(source: Vector3, heavy: boolean) {
    // The wind-up starts once per attack, including outside the field of view.
    if (this.ctx) this.weather?.warning(this.ctx.currentTime,heavy)
    const hz=heavy?276:502
    this.sound('triangle',hz,hz*1.19,.156,.135,0,.008,source)
    this.sound('sine',hz*1.29,hz*1.49,.132,.22,.102,.013,source)
    if (heavy) this.sound('triangle',hz*1.6,hz*2,.12,.32,.235,.028,source)
  }
  thunder() {
    // Two low, overlapping noise sweeps produce a distant roll, leaving the midrange for combat.
    this.sound('noise',290,44,.39,3.05,0,.067,undefined,1.1)
    this.sound('noise',105,66,.41,4.75,.28,.41,undefined,.92)
    this.sound('noise',830,62,.15,1.95,.02,.032)
    this.sound('sine',58,31,.126,2.8,.14,.18)
  }
  award(big = false, index = 0) {
    const count = big ? 4 : 2
    for(let i=0; i<count;i++) {
      const f = notes[(i+index)%4]*2
      this.sound('sine',f*1.003,f,.18,.65,i*.076,.013)
      this.sound('triangle',f*2.01,f*2,.035,.22,i*.076)
    }
    this.sound('noise',540,5600,.076,.46,0,.11)
  }
  private discharge(power: number, at?: Vector3) {
    const f = .87 + Math.random()*.24
    this.sound('noise',6100*f,510, .59 * power,.225,0,.002,at,.59)
    this.sound('triangle',540*f,61,.235*power,.223,.008,.002,at)
    this.sound('sine',173,45,.44*power,.31,.008,.005,at)
    for (let i=0;i<3;i++) {
      this.sound('noise',1400+Math.random()*2800,700,.42*power,.044+.05*Math.random(),.015+i*.034,.001,at,2.8)
    }
  }
  private thud(scale: number, at?: Vector3) {
    this.sound('sine',137,36,.65*scale,.39,0,.003,at)
    this.sound('noise',880,78,.78*scale,.31,0,.002,at)
    this.sound('noise',3400,1140,.28*scale,.134,.043,.005,at)
  }
  /** The heel crossing in the animation is the clock for both channels.
   * Coalesce contacts after a pivot, an impact or a change of support. */
  footstep(side:number,speed:number,floor?:SolidKind,ferry=false) {
    if(this.paused || this.silent || this.time-this.lastStrike<.126)return
    this.lastStrike=this.time
    const wet=this.atmosphere?.storm??0
    const weight=Math.min(1,.18+speed*.118)*(side<0?.91:1)
    const air=(.965+Math.random()*.07)*(side<0?1:.943)
    const metal=floor==='vehicle' || floor==='bridge'
    const sole=metal ? .82 : 1
    this.sound('noise',310*air,86,.42*weight*sole,.143)
    this.sound('sine',117*air,51,.102*weight,.15)
    this.sound('noise',1780*air,623,.118*weight*(1-.43*wet),.115,.014)
    if(metal) {
      const body=ferry ? 173 : floor==='vehicle' ? 218 : 259
      this.sound('triangle',body*air*1.03,body*.92,.069*weight,.236,.006)
      this.sound('noise',body*4*air,body*3,.205*weight,.21,.008,.003,undefined,3.2)
    }
    if(wet>.04)this.sound('noise',3530*air,813,wet*.199*weight,.207,.014,.029)
    // A softer fabric stroke trails each loaded step on a sprint.
    if(speed>3)this.sound('noise',1220*air,2570,.043*weight,.202,.052,.064)
  }
  /** A sleeve brushes the ground, followed by a lower fabric sound as
   * the weight transfers to the other side of the jacket. */
  roll() {
    if(this.paused || this.silent)return
    const wet=this.atmosphere?.storm??0
    this.lastStrike=this.time
    this.sound('noise',1590,494,.119-.041*wet,.163,0,.009)
    this.sound('noise',246,82,.32,.168,.018,.011)
    this.sound('noise',568,1334,.135,.223,.045,.043)
    if(wet>.04)this.sound('noise',2350,730,.157*wet,.205,.027,.018)
  }
  motion(event: MotionEvent, skimming=false, landingSpeed=10.7, floor?:SolidKind) {
    if (skimming && (event==='land' || event==='slam')) {
      this.sound('noise',233,83,.67,.53,0,.019)
      this.sound('noise',2700,660,.42,.87,.028,.046)
      this.sound('sine',176,360,.063,.27)
      return
    }
    switch(event) {
      case 'jump': this.sound('noise',300,1200,.23,.32,.01,.032); this.thud(.31); break
      case 'link':
        this.discharge(.34)
        this.sound('noise',4800,1720,.31,.22,0,.021)
        this.sound('sine',212,652,.144,.32,0,.043)
        this.sound('triangle',138,554,.061,.37,.016,.066)
        this.sound('noise',780,3200,.34,.47,.02,.057)
        break
      case 'launch':
        this.discharge(.63)
        this.thud(.52)
        this.sound('noise',470,4900,.42,.61,.014,.085)
        this.sound('sine',126,658,.16,.54,.022,.053)
        this.sound('triangle',295,1460,.058,.44,.076,.083)
        this.sound('noise',2880,395,.27,.8,.26,.06)
        break
      case 'land': {
        const weight=landingWeight(landingSpeed)
        this.lastStrike=this.time
        this.thud(.212+.705*weight)
        // Sole first, then fabric and the sympathetic ring of sheet metal.
        if(floor==='vehicle'||floor==='bridge') {
          const resonance=floor==='vehicle'?193:146
          this.sound('triangle',resonance*1.23,resonance*.82,.118*weight,.32,.008)
          this.sound('noise',resonance*5,resonance*2,.25*weight,.278,.012,.004,undefined,3.6)
        }
        this.sound('noise',1610,482,.112*weight,.216,.021,.032)
        const rain=this.atmosphere?.storm??0
        if(rain>.04)this.sound('noise',3930,708,.24*weight*rain,.302,.01,.019)
        break
      }
      case 'glide': this.sound('noise',1470,310,.24,.7,0,.08); break
      case 'pole': case 'climb': case 'mantle': this.thud(.29); break
      case 'dash':
        this.sound('noise',540,4600,.48,.28,0,.052)
        this.sound('sine',170,49,.34,.32)
        this.sound('noise',2600,220,.37,.47,.077,.025)
        break
      case 'wire': case 'wireSwitch':
        this.discharge(.43)
        this.sound('sine',720,1610,.16,.27)
        break
    }
  }
  combat(e: BattleEvent) {
    switch (e.type) {
      case 'bolt': this.discharge(.98); break
      case 'overload':
        this.duck=.28
        this.thud(.96,e.pos)
        this.sound('triangle',218,51,.46,.78,.03,.018,e.pos)
        this.sound('noise',3400,235,.52,.68,0,.027,e.pos)
        this.sound('sine',1190,83,.16,.34,.05,.018,e.to)
        break
      case 'chain': this.discharge(.51,e.pos); break
      case 'melee': this.sound('noise',210,1310,.39,.19,0,.045); break
      case 'hit': this.thud(.74,e.pos); this.sound('triangle',788,310,.14,.14,.021,.003,e.pos); break
      case 'missile': this.sound('triangle',1014,130,.32,.48,0,.021,e.pos); this.discharge(.55,e.pos); break
      case 'pulse': case 'slam': case 'enemyPulse': case 'kill':
        this.duck = .52
        this.thud(1.68,e.pos)
        this.sound('noise',1210,55,1.15,1.12,.041,.034,e.pos)
        this.sound('sine',93,27,.64,1.14,.066,.023,e.pos)
        if(e.type !== 'kill') this.discharge(1.2,e.pos)
        else this.sound('noise',5100,1630,.62,.76,.06,.029,e.pos)
        break
      case 'damage': this.thud(1.29); this.sound('sawtooth',170,40,.088,.26); this.duck=.28; break
      case 'defeat': this.sound('triangle',367,33,.31,1.7); this.thud(1.5); break
      case 'drain': this.sound('sine',241,780,.093,.182); this.sound('noise',850,2495,.139,.15); break
      case 'empty': this.sound('triangle',173,152,.12,.19); break
      case 'begin': case 'wave': this.sound('triangle',165,242,.159,.45); break
      case 'clear': this.award(true); break
    }
  }
  traffic(flow: TrafficFlow, storm: number) {
    const c = this.ctx
    if (!c || !this.listener || !this.right || !this.exhaust) return
    if (this.paused || this.silent || !this.settings.volume || c.state !== 'running') {
      this.road?.silence(c.currentTime)
      return
    }
    this.road ??= new TrafficAudio(c, this.dry, this.noise, this.exhaust)
    this.road.update(c.currentTime, flow, this.listener, this.right, storm, this.duck)
  }
  ferry(boat:FerryRide) {
    const c = this.ctx
    if(!c || !this.listener || !this.right || !this.propeller)return
    const p=this.listener.pos
    if(this.paused || this.silent || !this.settings.volume || c.state!=='running' ||
        Math.abs(boat.x-p.x)>82 || Math.abs(ferryPlan.z-p.z)>76) {
      this.ferryMix?.silence(c.currentTime)
      return
    }
    this.ferryMix ??= new FerryAudio(c,this.dry,this.noise,this.propeller)
    this.ferryMix.update(c.currentTime,boat,p,this.right,this.duck)
  }
  setPaused(value: boolean) {
    this.paused = value
    if (value && this.ctx) {
      this.road?.silence(this.ctx.currentTime)
      this.ferryMix?.silence(this.ctx.currentTime)
      this.weather?.silence(this.ctx.currentTime)
    }
  }
  setHidden(hidden: boolean) {
    this.silent = hidden
    if (!this.ctx) return
    if (hidden) {
      this.road?.silence(this.ctx.currentTime)
      this.ferryMix?.silence(this.ctx.currentTime)
      this.weather?.silence(this.ctx.currentTime, true)
      for(const {source} of this.tracks.values()) source.pause()
      void this.ctx.suspend().catch(()=>{})
    } else if (this.actualGesture) this.unlock()
  }
  update(dt: number, track: Track, player: MotionState, right: Vector3, skimming=false) {
    const c = this.ctx
    if (!c || this.silent || c.state !== 'running') return
    this.listener = player
    this.right = right
    const settings = this.settings
    const storm = this.atmosphere?.storm ?? +(settings.weather === 'storm')
    if (!settings.volume) this.weather?.silence(c.currentTime, true)
    else if (!this.paused) this.weather?.update(c.currentTime, this.time, this.world, player, right, storm)
    this.duck = Math.max(0,this.duck-dt)
    const changed = this.current !== track
    this.current = track
    this.blend -= dt
    if(changed || this.blend <= 0) {
      this.blend = .085
      const t = c.currentTime
      this.main.gain.setTargetAtTime(settings.volume,t,.042)
      if(!this.trackError) this.startTrack(track)
      for (const [name, {source,gain}] of this.tracks) {
        const level = (this.paused ? db(-14) : db(-5)) * (1-this.duck) * settings.music
        const active = name === track && settings.volume > 0 && level > 0
        gain.gain.setTargetAtTime(active ? level : 0,t,active ? .42 : .29)
        if (!active && gain.gain.value < .001 && !source.paused) source.pause()
      }
      const speed = player.vel.length()
      this.voltage.frequency.setTargetAtTime(79 + speed*4.91,t,.07)
      this.wire.gain.setTargetAtTime(this.paused ? 0 : skimming ? .033 : player.mode === 'wire' ? .053 : player.wireId!=null ? .074 : 0,t,.055)
    }
    if (this.paused) return
    this.time += dt
    const mode = player.mode
    const speed = player.vel.length()
    if (skimming && speed>.42 && this.time>this.lastSpray) {
      this.lastSpray=this.time+.079+Math.random()*.08
      const wet=Math.min(1,speed/20)
      this.sound('noise',710+Math.random()*780,275,.225*wet,.34,0,.044)
      this.sound('noise',3940,1100,.21*wet,.31,.053,.075)
    }
    if (mode==='climb' || mode==='pole') {
      const wall=!!player.wallRunning && mode==='climb'
      if(wall!==this.striding)this.lastFoot=wall?wallStep:0
      this.striding=wall
      this.lastFoot += dt * (wall ? Math.hypot(player.vel.x,player.vel.z) : speed)
      const step = wall ? wallStep : .93
      if (this.lastFoot>step && speed>.19) {
        this.lastFoot %= step
        if(wall) this.sound('noise',3780,830,.19,.132,.01,.036)
        const strength = Math.min(1,speed*.16) * (this.foot++ % 2 ? .85 : 1)
        this.sound('noise',310,86,.45*strength,.157)
        this.sound('noise',1900,700,.13*strength,.134,.021)
        this.sound('sine',109,52,.111*strength,.143)
      }
    }
    else this.striding=false
    if((mode==='wire' || player.wireId!=null) && this.time>this.lastZap) {
      this.lastZap = this.time + .07 + Math.random()*.22
      this.sound('noise',3100,1600,.058+speed*.007,.087)
    }
    if(this.time>this.nextDrip) {
      const wet=storm>.02
      this.nextDrip = this.time + (wet?.06+Math.random()*.15:1+Math.random()*5)
      const pitch = 1110+Math.random()*700
      if(wet) {
        const outside=1-.94*(this.weather?.cover ?? 0)
        this.sound('noise',pitch*2.63,pitch*.85,(.024+Math.random()*.051)*storm*outside,.105)
      } else this.sound('sine',pitch,pitch*1.08,.016,.139)
    }
    if(this.time>this.nextHorn) {
      this.nextHorn=this.time+29+Math.random()*35
      for (const pitch of [92,139,185]) this.sound('triangle',pitch,pitch*.985,.027,3.9,0,.42)
    }
    if(this.time>this.nextGull) {
      this.nextGull=this.time+14+Math.random()*18
      this.sound('triangle',1250,810,.021,.64,0,.124)
      this.sound('triangle',1190,877,.015,.54,.42,.082)
    }
  }
  dispose() {
    this.ferryMix?.dispose()
    this.road?.dispose()
    this.weather?.dispose()
    this.weather = this.tiles = this.world = this.atmosphere = undefined
    for (const {source} of this.tracks.values()) { source.pause(); source.removeAttribute('src'); source.load() }
    this.tracks.clear()
    if (this.ctx) void this.ctx.close()
    if (this.waiting) void this.waiting.close()
  }
}
