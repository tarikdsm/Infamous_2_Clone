import type { Vector3 } from 'three'
import { ferryPlan } from '../ferry/plan.ts'
import type { FerryRide } from '../ferry/ride.ts'

type Boat=Pick<FerryRide,'x'|'speed'|'stop'|'seconds'>
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const tau=Math.PI*2

/** Pick up the nearest part of the hull. Pan gently near the wheelhouse
 * so walking across the deck cannot throw the low end between the ears. */
export class FerryField {
  pan=0
  propeller=0
  wash=0
  rate=1
  bell=0
  private charge=false

  sample(boat:Boat,feet:Vector3,right:Vector3,duck=0) {
    const dx=boat.x-feet.x,dz=ferryPlan.z-feet.z
    const x=Math.max(0,Math.abs(dx)-ferryPlan.halfLength)
    const z=Math.max(0,Math.abs(dz)-ferryPlan.halfWidth)
    const distance=Math.hypot(x,z,feet.y-ferryPlan.deck)
    const fade=clamp(1-distance/71)
    const gain=fade*fade*(1-clamp(duck))/(1+.0018*distance*distance)
    const drive=clamp(Math.abs(boat.speed)/6.86)
    this.rate=.71+drive*.54
    this.pan=.85*(dx*right.x+dz*right.z)/Math.max(14,Math.hypot(dx,dz))
    this.propeller=gain*(.024+.063*drive)
    this.wash=gain*(.028+.169*drive)
    // The two-note signal is triggered by crossing the last second of
    // dwell, never merely by approaching the boat or resuming play.
    const warning=boat.stop!==null && boat.seconds<=1.23
    this.bell=this.charge && warning ? gain : 0
    this.charge=!!boat.stop && !warning
  }

  clear() {this.charge=false;this.bell=this.propeller=this.wash=0}
}

/** Periodic two-second recording of a slow propeller and its electric
 * gearing. All partials and modulators complete integer cycles. */
export function propellerSample(c:BaseAudioContext) {
  const sound=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
  const data=sound.getChannelData(0)
  for(let i=0;i<data.length;i++) {
    const phase=tau*i/c.sampleRate
    const shaft=phase*58+.132*Math.sin(phase*4)+.059*Math.sin(phase*10.5)
    const pulse=.79+.164*Math.cos(phase*11.5)+.045*Math.cos(phase*1.5)
    data[i]=pulse*(.53*Math.sin(shaft)+.302*Math.sin(shaft*2+.36)+
      .128*Math.sin(shaft*3+.1)+.08*Math.sin(phase*234)+.046*Math.sin(shaft*7.5))
  }
  return sound
}

export class FerryAudio {
  private readonly field=new FerryField()
  private last=-Infinity
  private prop:AudioBufferSourceNode
  private water:AudioBufferSourceNode
  private hum:GainNode
  private spray:GainNode
  private pan:StereoPannerNode
  private filter:BiquadFilterNode
  private gate:GainNode
  constructor(private context:BaseAudioContext,out:AudioNode,noise:AudioBuffer,motor:AudioBuffer) {
    const c=context
    this.hum=c.createGain()
    this.spray=c.createGain()
    this.pan=c.createStereoPanner()
    this.gate=c.createGain()
    this.hum.gain.value=this.spray.gain.value=this.gate.gain.value=0
    this.pan.connect(this.gate).connect(out)
    const prop=this.prop=c.createBufferSource()
    prop.buffer=motor
    prop.loop=true
    prop.connect(this.hum).connect(this.pan)
    const water=this.water=c.createBufferSource()
    water.buffer=noise
    water.loop=true
    const filter=this.filter=c.createBiquadFilter()
    filter.type='bandpass'
    filter.frequency.value=550
    filter.Q.value=.47
    water.connect(filter).connect(this.spray).connect(this.pan)
    prop.start()
    water.start()
  }

  private chime(now:number,level:number) {
    for (const [delay,note] of [[0,440],[.264,587.33]]) {
      for(const [partial,volume,length] of [[1,.088,1.12],[2.57,.034,.52],[4.04,.018,.28]]) {
        const osc=this.context.createOscillator()
        const amp=this.context.createGain()
        const at=now+delay
        osc.frequency.value=note*partial
        amp.gain.setValueAtTime(0,at)
        amp.gain.linearRampToValueAtTime(level*volume,at+.007)
        amp.gain.exponentialRampToValueAtTime(.00001,at+length)
        osc.connect(amp).connect(this.pan)
        osc.start(at)
        osc.stop(at+length+.005)
      }
    }
  }

  update(now:number,boat:Boat,feet:Vector3,right:Vector3,duck:number) {
    if(now-this.last<.036)return
    if(this.last===-Infinity)this.gate.gain.setTargetAtTime(1,now,.05)
    this.last=now
    const f=this.field
    f.sample(boat,feet,right,duck)
    this.hum.gain.setTargetAtTime(f.propeller,now,.082)
    this.spray.gain.setTargetAtTime(f.wash,now,.069)
    this.filter.frequency.setTargetAtTime(340+530*f.rate,now,.12)
    this.prop.playbackRate.setTargetAtTime(f.rate,now,.097)
    this.pan.pan.setTargetAtTime(f.pan,now,.046)
    if(f.bell>.015)this.chime(now,f.bell)
  }

  silence(now:number) {
    if(this.last===-Infinity)return
    this.last=-Infinity
    this.field.clear()
    this.gate.gain.cancelScheduledValues(now)
    this.gate.gain.setValueAtTime(0,now)
    this.hum.gain.setValueAtTime(0,now)
    this.spray.gain.setValueAtTime(0,now)
  }

  dispose() {
    this.prop.stop()
    this.water.stop()
    this.gate.disconnect()
  }
}
