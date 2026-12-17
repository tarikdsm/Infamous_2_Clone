import type { Vector3 } from 'three'
import type { MotionState } from '../contracts.ts'
import type { Vehicle } from '../traffic/drivers.ts'

type Car = Readonly<Pick<Vehicle, 'x' | 'z' | 'dx' | 'dz' | 'kind' | 'mileage' | 'turn' | 'speed' | 'brakes'>>
export interface TrafficFlow {
  readonly cars: readonly Car[]
  readonly rideVelocity?: Vector3
}
type Listener = Pick<MotionState, 'pos' | 'vel'>
const radius = 33
const count = 3
const ratios = [1.12, 1, .84, .93]
const unit = (x: number) => Math.max(0, Math.min(1, x))

function voice() {
  return { id: -1, speed: 0, pan: 0, pitch: 1, engine: 0, tyre: 0, spray: 0, roll: 1, tone: 800 }
}

/** All distances are in metres. A fleet index owns its voice until a materially
 * closer car enters. Keeping its phase through overtakes avoids stereo jumps. */
export class TrafficField {
  readonly voices = Array.from({ length: count }, voice)
  private selected = new Int32Array(count)
  private distance = new Float64Array(count)
  private last = 0

  sample(time: number, { cars, rideVelocity }: TrafficFlow, { pos, vel }: Listener, right: Vector3, storm: number) {
    const { voices, selected, distance } = this
    const dt = time - this.last
    this.last = time
    const y = pos.y + .85
    const altitude = y * y * 2.4
    let ride = -1, nearest = Infinity
    selected.fill(-1)
    distance.fill(Infinity)
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i], x = car.x - pos.x, z = car.z - pos.z
      let score = x * x + z * z + altitude
      if (score >= radius * radius) continue
      // Ride velocity only exists during real roof contact, even at rest.
      if (rideVelocity && score < nearest) { ride = i; nearest = score }
      for (const v of voices) if (v.id === i) score *= .76
      for (let slot = 0; slot < count; slot++) {
        if (score >= distance[slot]) continue
        for (let j = count - 1; j > slot; j--) {
          distance[j] = distance[j - 1]
          selected[j] = selected[j - 1]
        }
        selected[slot] = i
        distance[slot] = score
        break
      }
    }
    for (const v of voices) {
      const slot = selected.indexOf(v.id)
      if (slot < 0) v.id = -1
      else selected[slot] = -1
    }
    const vx = vel.x + (rideVelocity?.x ?? 0), vz = vel.z + (rideVelocity?.z ?? 0)
    let next = 0
    for (const v of voices) {
      const fresh = v.id === -1
      if (fresh) {
        while (next < count && selected[next] < 0) next++
        if (next === count) {
          v.engine = v.tyre = v.spray = 0
          continue
        }
        v.id = selected[next++]
      }
      const c = cars[v.id], onRoof = v.id === ride
      const x = c.x - pos.x, z = c.z - pos.z
      const d2 = x * x + z * z
      const range = Math.sqrt(d2 + altitude)
      const distanceGain = unit((radius - range) / 13) / (1 + (range / 8.6) ** 2)
      const length = Math.sqrt(d2 + y * y + 4)
      v.pan = onRoof ? 0 : .88 * (x * right.x + z * right.z) / length
      const approach = (x * (vx - c.dx * c.speed) + z * (vz - c.dz * c.speed) - y * vel.y) / length
      const doppler = onRoof ? 1 : 343 / (343 - Math.max(-20, Math.min(20, approach)))
      const drive = unit(c.speed / 9.4)
      const load = fresh || c.brakes || dt <= 0 || dt > .25 ? 0 : unit((c.speed - v.speed) / (2.5 * dt))
      v.speed = c.speed
      // One short urban upshift. Cylinder jitter lives in the shared sample.
      const shift = unit((c.speed - 5.3) / 1.35)
      const idle = Math.sin(time * 5.17 + v.id * 7.1) * .011 + Math.sin(time * 2.37 + v.id) * .009
      const rpm = .81 + drive * .96 + load * .16 - .22 * shift * shift * (3 - 2 * shift) + idle
      const heavy = c.kind === 2 || c.kind === 3
      v.pitch = rpm * ratios[c.kind] * doppler
      v.engine = distanceGain * (onRoof ? .57 : 1) * (heavy ? 1.14 : 1) *
        (.046 + drive * .043 + load * .04) * (c.brakes && drive > 0 ? .72 : 1)

      // The road texture moves with the tyres. Dry pavement and puddles have
      // different spatial periods, so the hiss does not repeat every lap.
      const surface = c.mileage + v.id * 11
      const grain = Math.sin(surface * 1.37) * .064 + Math.sin(surface * 3.09) * .04
      const puddle = unit(Math.sin(surface * .78) + .63 * Math.sin(surface * 1.64))
      const rolling = distanceGain * drive * (onRoof ? .62 : 1)
      v.roll = (.64 + .52 * drive + .34 * grain + v.id % 7 * .013) * doppler
      v.tone = (640 + drive * 530 + c.turn * 160) * (1 - .45 * range / radius)
      v.tyre = rolling * (.142 + grain * .32 + c.turn * .028)
      v.spray = rolling * unit(storm) * (.054 + puddle * .077)
    }
  }
}

// A shared four-stroke exhaust sample. Each spark rings the same short pipe
// resonances, with different cylinder strength, valve noise and ignition timing.
// Wrap the last ring into the first cycle so the join is a normal firing gap.
export function engineSample(c: BaseAudioContext) {
  const rate = 24000, spacing = 432
  const buffer = c.createBuffer(1, 252 * spacing, rate)
  const data = buffer.getChannelData(0)
  const pipe = new Float32Array(1200), breath = new Float32Array(pipe.length)
  for (let i = 0; i < pipe.length; i++) {
    const t = i / rate, phase = t * 2 * Math.PI
    pipe[i] = Math.sin(phase * 124) * Math.exp(-85 * t) +
      .78 * Math.sin(phase * 193) * Math.exp(-96 * t) +
      .48 * Math.sin(phase * 337) * Math.exp(-136 * t) +
      .27 * Math.sin(phase * 522) * Math.exp(-165 * t)
    breath[i] = 1.41 * Math.exp(-73 * t)
  }
  let seed = 4817
  function noise() {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return seed / 2147483648
  }
  // Prepare a few different noisy impulses before overlap-add. Only the
  // impulse generator does per-sample filtering or draws random numbers.
  const sparks = Array.from({ length: 16 }, () => {
    const pulse = new Float32Array(pipe.length)
    let hiss = 0
    for (let i = 0; i < pulse.length; i++) {
      hiss = .79 * hiss + .21 * noise()
      pulse[i] = pipe[i] + breath[i] * hiss
    }
    return pulse
  })
  const cylinder = [1, .78, .89, .73]
  for (let i = 0; i < 252; i++) {
    let at = i * spacing + Math.floor(19 + noise() * 18)
    const weight = cylinder[i % 4] * (1 + noise() * .19)
    const pulse = sparks[seed >>> 28]
    for (let k = 0; k < pulse.length; k++) {
      data[at++] += weight * pulse[k]
      if (at === data.length) at = 0
    }
  }
  let power = 0
  for (let i = 0; i < data.length; i++) power += data[i] * data[i]
  const gain = .22 / Math.sqrt(power / data.length)
  for (let i = 0; i < data.length; i++) data[i] *= gain
  return buffer
}

function lane(c: BaseAudioContext, output: AudioNode, sample: AudioBuffer, noise: AudioBuffer, index: number) {
  const stereo = c.createStereoPanner()
  stereo.connect(output)
  const motor = c.createBufferSource(), wheels = c.createBufferSource()
  motor.buffer = sample
  wheels.buffer = noise
  motor.loop = wheels.loop = true
  const tread = c.createBiquadFilter(), water = c.createBiquadFilter()
  tread.type = water.type = 'bandpass'
  tread.frequency.value = 800
  tread.Q.value = .84
  water.frequency.value = 2810
  water.Q.value = 1.06
  const engine = c.createGain(), tyre = c.createGain(), spray = c.createGain()
  engine.gain.value = tyre.gain.value = spray.gain.value = 0
  motor.connect(engine).connect(stereo)
  wheels.connect(tread).connect(tyre).connect(stereo)
  wheels.connect(water).connect(spray).connect(stereo)
  motor.start(0, index * 1.373)
  wheels.start(0, .134 + index * .533)
  return { motor, wheels, stereo, tread, engine, tyre, spray, active: false }
}

/** A small, fixed graph feeding the dry effects bus. No sends to the reverb
 * or the score. The final gate sits after all filters and automation. */
export class TrafficAudio {
  private field = new TrafficField()
  private lanes: ReturnType<typeof lane>[]
  private gate: GainNode
  private last = -Infinity
  private level = 0

  constructor(c: BaseAudioContext, output: AudioNode, noise: AudioBuffer, sample: AudioBuffer) {
    const gate = this.gate = c.createGain()
    gate.gain.value = 0
    const cut = c.createBiquadFilter()
    cut.type = 'highpass'
    cut.frequency.value = 70
    cut.Q.value = -3
    cut.connect(gate).connect(output)
    this.lanes = Array.from({ length: count }, (_, i) => lane(c, cut, sample, noise, i))
  }

  update(time: number, flow: TrafficFlow, listener: Listener, right: Vector3, storm: number, duck = 0) {
    if (time - this.last < .04) return
    this.last = time
    this.field.sample(time, flow, listener, right, storm)
    const level = 1 - unit(duck)
    if (level !== this.level) this.gate.gain.setTargetAtTime(level, time, .04)
    this.level = level
    for (let i = 0; i < count; i++) {
      const v = this.field.voices[i], channel = this.lanes[i]
      if (v.id < 0 && !channel.active) continue
      channel.active = v.id >= 0
      const { motor, wheels, stereo, tread, engine, tyre, spray } = channel
      engine.gain.setTargetAtTime(v.engine, time, .075)
      tyre.gain.setTargetAtTime(v.tyre, time, .05)
      spray.gain.setTargetAtTime(v.spray, time, .047)
      if (v.id < 0) continue
      motor.playbackRate.setTargetAtTime(v.pitch, time, .085)
      wheels.playbackRate.setTargetAtTime(v.roll, time, .079)
      stereo.pan.setTargetAtTime(v.pan, time, .032)
      tread.frequency.setTargetAtTime(v.tone, time, .064)
    }
  }

  silence(time: number) {
    if (this.last === -Infinity) return
    this.last = -Infinity
    this.level = 0
    this.gate.gain.cancelScheduledValues(time)
    this.gate.gain.setValueAtTime(0, time)
    for (const { engine, tyre, spray } of this.lanes) {
      engine.gain.setValueAtTime(0, time)
      tyre.gain.setValueAtTime(0, time)
      spray.gain.setValueAtTime(0, time)
    }
  }

  dispose() {
    for (const { motor, wheels } of this.lanes) {
      motor.stop()
      wheels.stop()
    }
    this.gate.disconnect()
  }
}
