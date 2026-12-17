import { Vector3 } from 'three'
import type { MotionState, Queries } from '../contracts.ts'
import { rainField } from '../render/rainField.ts'

type Listener = Pick<MotionState, 'pos' | 'vel'>
export type ShelterWorld = Pick<Queries, 'raycast' | 'groundAt'>

// The central ray follows a raindrop backwards. The others listen for
// nearby openings. Their world directions stay fixed as the camera turns.
const fan = [[0,0],[-1,0],[1,0],[0,-1],[0,1]] as const
export class ShelterField {
  private ear = new Vector3()
  private ray = new Vector3()
  cover = 0
  pan = 0
  height = 0
  transmission = 1

  sample(world: ShelterWorld, pos: Vector3, right: Vector3, storm: number) {
    this.ear.copy(pos).y += 1.44
    this.transmission = 1
    let cover = 0, pan = 0, height = 0, spread = .4
    for (const [x,z] of fan) {
      const ray = this.ray.set(spread*x - storm*rainField.windX, 1, spread*z - storm*rainField.windZ)
      const hit = world.raycast(this.ear, ray, 32)
      if (!hit || hit.distance < .025) continue
      const h = hit.point.y - this.ear.y
      const side = x * right.x + z * right.z
      // A facade blocks sound from that side of a narrow canopy, but a
      // wall on its own must not sound like a roof over the player's head.
      if (hit.normal.y > -.99) {
        if (h < 3) pan -= side
        continue
      }
      if (!x && !z) {
        spread += .35 * Math.max(0, 1 - h / 3)
        // At the station, rain strikes the shell above the mezzanine,
        // not the lower deck. Reduce the taps through stacked ceilings.
        if (storm > .01) {
          const top = world.groundAt(hit.point.x, hit.point.z, this.ear.y + 32)
          if (top) this.transmission = 1 / (1 + .23 * Math.max(0, top.y - hit.point.y - 2))
        }
      }
      const far = Math.max(0, Math.min(1, (h - 2) / 26))
      const presence = 1 - far * far * (3 - 2 * far)
      const weight = presence * (x || z ? .13 : .48)
      cover += weight
      height += h * weight
      pan -= presence * side
    }
    this.height = cover ? height / cover : 0
    this.cover = cover
    this.pan = .44 * pan * Math.min(1, cover*4.5)
  }
}

// A soft, noisy tap with two short, inharmonic resonances. Overlap tails
// across the loop boundary so no transient is cut. Both ears reuse this
// mono buffer, with different read heads and slightly different rates.
export function roofSample(c: BaseAudioContext) {
  const rate = 18000
  const buffer = c.createBuffer(1, Math.round(3.917 * rate), rate)
  const data = buffer.getChannelData(0)
  let seed = 13413
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const taps = Array.from({length: 12}, () => {
    const tone = 780 + random() * 1370, decay = 96 + random() * 118
    const pulse = new Float32Array(840)
    for (let i = 0; i < pulse.length; i++) {
      const t = i / rate, phase = t * tone * Math.PI * 2
      const body = .37 * Math.sin(phase) + .22 * Math.sin(phase * 1.71)
      const hiss = (2*random()-1) * Math.exp(-100*t)
      pulse[i] = (body + hiss) * Math.min(1, 2300*t) * Math.exp(-decay*t)
    }
    return pulse
  })
  for (let j = 0; j < 185; j++) {
    const pulse = taps[Math.floor(random() * taps.length)]
    const strength = .13 + .43 * random() ** 2
    let at = Math.floor(random() * data.length)
    for (let i = 0; i < pulse.length; i++) {
      data[at++] += strength * pulse[i]
      if (at === data.length) at = 0
    }
  }
  return buffer
}

/** Only weather goes through this bus. Combat positioning, traffic, the
 * music and the existing effects reverb all keep their own signal paths. */
export class WeatherAudio {
  private field = new ShelterField()
  private wind: GainNode
  private air: BiquadFilterNode
  private rain: GainNode
  private roof: BiquadFilterNode
  private outside: StereoPannerNode
  private stream: AudioBufferSourceNode
  private taps: GainNode
  private voices: {source:AudioBufferSourceNode, pan:StereoPannerNode, side:number}[]
  private gate: GainNode
  private focus: GainNode
  private last = -Infinity
  private muted = true

  constructor(c: BaseAudioContext, output: AudioNode, noise: AudioBuffer, sample: AudioBuffer) {
    const gate = this.gate = c.createGain()
    gate.gain.value = 0
    this.focus = c.createGain()
    gate.connect(this.focus).connect(output)
    const outside = this.outside = c.createStereoPanner()
    outside.connect(gate)
    const stream = this.stream = c.createBufferSource()
    stream.buffer = noise
    stream.loop = true

    const air = this.air = c.createBiquadFilter()
    air.type = 'bandpass'
    air.frequency.value = 410
    air.Q.value = .55
    this.wind = c.createGain()
    this.wind.gain.value = 0
    stream.connect(air).connect(this.wind).connect(outside)
    const rain = c.createBiquadFilter()
    rain.type = 'highpass'
    rain.frequency.value = 920
    rain.Q.value = .45
    const roof = this.roof = c.createBiquadFilter()
    roof.type = 'lowpass'
    roof.frequency.value = 5100
    roof.Q.value = .63
    this.rain = c.createGain()
    this.rain.gain.value = 0
    stream.connect(rain).connect(roof).connect(this.rain).connect(outside)
    stream.start()

    const taps = this.taps = c.createGain()
    taps.gain.value = 0
    taps.connect(gate)
    this.voices = [-1,1].map(side => {
      const source = c.createBufferSource(), pan = c.createStereoPanner()
      source.buffer = sample
      source.loop = true
      source.connect(pan).connect(taps)
      source.start(0, side < 0 ? 0 : 1.713)
      return {source, pan, side}
    })
  }

  get cover() { return this.field.cover }

  update(now: number, elapsed: number, world: ShelterWorld | undefined, player: Listener, right: Vector3, storm: number) {
    if (now - this.last < .04) return
    if (this.last === -Infinity) this.gate.gain.setTargetAtTime(1, now, .045)
    this.muted = false
    this.last = now
    const {pos,vel} = player
    const previous = this.field.cover
    if (world) this.field.sample(world, pos, right, storm)
    const {cover, height, pan, transmission} = this.field
    const coast = Math.min(1, Math.max(0, Math.max(Math.abs(pos.x), Math.abs(pos.z))-129) / 45)
    const gust = .087*Math.sin(elapsed*1.63) + .049*Math.sin(elapsed*3.17)
    const wind = .035 + vel.length()*.0058 + (coast*.096 + storm*.046)*(1+gust)
    const rain = .063 + Math.min(.029, Math.max(0,pos.y)*.001) + Math.cos(elapsed*.68)*.006
    // Equal-power panning costs 3 dB per channel at centre. Match the
    // existing dual-mono mix in the open, then darken under a roof.
    this.wind.gain.setTargetAtTime(Math.SQRT2*wind*(1-.35*cover), now, .09)
    this.rain.gain.setTargetAtTime(Math.SQRT2*rain*storm*(1-.53*cover), now, .075)
    if (!cover && !previous) return
    this.air.frequency.setTargetAtTime(410-146*cover, now, .075)
    this.roof.frequency.setTargetAtTime(5100-2830*cover, now, .065)
    this.outside.pan.setTargetAtTime(pan, now, .07)
    const distance = Math.min(1, Math.max(0, (height-1)/9))
    this.taps.gain.setTargetAtTime(.145*storm*cover*transmission*(1-.23*distance), now, .064)
    for (const {source,pan:stereo,side} of this.voices) {
      stereo.pan.setTargetAtTime(.61*side-.36*pan, now, .07)
      source.playbackRate.setTargetAtTime(1+.057*side-.32*distance+.13*gust, now, .13)
    }
  }

  silence(now: number, immediate = false) {
    if (this.muted) return
    this.muted = immediate
    if (immediate) this.gate.gain.setValueAtTime(0, now)
    else this.gate.gain.setTargetAtTime(0, now, .018)
    this.last = -Infinity
  }

  // Keep the spatial warning untouched. Briefly lower only the weather,
  // even when the nearest opening is on the opposite side of the attack.
  warning(now: number, heavy: boolean) {
    const gain = this.focus.gain
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(.64, now, .008)
    gain.setTargetAtTime(1, now + (heavy ? .31 : .16), .093)
  }

  dispose() {
    this.stream.stop()
    for (const {source} of this.voices) source.stop()
    this.gate.disconnect()
    this.focus.disconnect()
  }
}
