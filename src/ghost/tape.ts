import { Vector3 } from 'three'
import type { Route } from '../activities.ts'
import { poseMode } from '../motion/wires.ts'
import type { MotionMode, MotionState } from '../contracts.ts'

// Time is stored in fixed physics ticks. One 12-byte pose every six ticks,
// plus an exact last sample when the finish falls between two regular ones.
const HZ = 120
const INTERVAL = 6
const LIMIT = 180 * HZ
const HEADER = 12
const STRIDE = 12
const MAGIC = 0x4c5601 // LV, format 1
const GAP = 255
const PENALTY = 2 * HZ / INTERVAL
const modes: MotionMode[] = ['ground', 'air', 'glide', 'wire', 'climb', 'pole', 'mantle', 'dash', 'slam']
const tau = 2 * Math.PI

export type Store = Pick<Storage, 'getItem' | 'setItem'>

export class Pose {
  readonly pos = new Vector3()
  readonly velocity = new Vector3()
  readonly support = new Vector3()
  mode: MotionMode = 'ground'
  yaw = 0
  progress = 0
  charge = 1
}

function ticks(time: number) {
  const t = Math.round(time * HZ)
  return t > 0 && t <= LIMIT && Math.abs(time * HZ - t) < 1e-4 ? t : 0
}

function hash(data: Uint8Array) {
  let h = 2166136261
  for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619)
  return h >>> 0
}

function fingerprint(route: Route) {
  const parts = [route.id, ...route.start.pos.toArray()]
  for (const gate of route.gates) parts.push(...gate.pos.toArray(), gate.radius)
  return hash(new TextEncoder().encode(parts.join('|')))
}

function offset(route: Route, index: number) {
  return HEADER + route.gates.length * 2 + index * STRIDE
}

function bytes(route: Route, end: number) {
  return offset(route, Math.ceil(end / INTERVAL) + 1) + 4
}

function validPosition(p: Vector3) {
  return Math.abs(p.x) <= 300 && Math.abs(p.z) <= 300 && p.y >= -4 && p.y <= 150
}

function position(data: DataView, i: number, out: Vector3) {
  return out.set(data.getInt16(i) / 100, data.getInt16(i+2) / 100, data.getInt16(i+4) / 100)
}

function encode(data: Uint8Array) {
  let binary = ''
  for (let i = 0; i < data.length; i += 8192) {
    binary += String.fromCharCode(...data.subarray(i, i + 8192))
  }
  return btoa(binary)
}

export class Recorder {
  private readonly data: DataView
  private last = 0
  constructor(private readonly route: Route) {
    this.data = new DataView(new ArrayBuffer(bytes(route, LIMIT)))
    this.data.setUint32(0, MAGIC * 256 + route.gates.length)
    this.data.setUint32(4, fingerprint(route))
    this.write(0, route.start.pos)
  }

  private write(frame: number, p: Vector3, player?: MotionState) {
    const data = this.data, i = offset(this.route, frame)
    data.setInt16(i, Math.round(p.x * 100))
    data.setInt16(i+2, Math.round(p.y * 100))
    data.setInt16(i+4, Math.round(p.z * 100))
    if (!player) return
    const { facing, mode, vel, progress } = player
    data.setUint8(i+6, Math.round(Math.atan2(-facing.x, -facing.z) * 256 / tau))
    const displayed=poseMode(player)
    data.setUint8(i+7, modes.indexOf(displayed))
    data.setUint8(i+8, mode===displayed ? Math.round(progress * 255) : 0)
    data.setInt8(i+9, Math.round(vel.x * 3))
    data.setInt8(i+10, Math.round(vel.y * 3))
    data.setInt8(i+11, Math.round(vel.z * 3))
  }

  penalty(time: number) {
    if (Math.floor(ticks(time) / INTERVAL) !== this.last + PENALTY) return false
    for (let i = 0; i < PENALTY; i++) {
      this.data.setUint8(offset(this.route, ++this.last) + 7, GAP)
    }
    return true
  }

  step(time: number, player: MotionState, gate: number) {
    const tick = ticks(time)
    if (!tick) return false
    if (gate) this.data.setUint16(HEADER + (gate - 1) * 2, tick)
    if (tick % INTERVAL && gate !== this.route.gates.length) return true
    const frame = Math.ceil(tick / INTERVAL)
    if (frame !== this.last + 1 || !validPosition(player.pos) || player.vel.lengthSq() > 42 ** 2 ||
      !Number.isFinite(player.vel.lengthSq() + player.facing.lengthSq() + player.progress)) return false
    this.write(frame, player.pos, player)
    this.last = frame
    return true
  }

  finish(time: number) {
    const end = ticks(time)
    this.data.setUint16(8, end)
    this.data.setUint16(10, this.last)
    const data = new Uint8Array(this.data.buffer, 0, bytes(this.route, end))
    this.data.setUint32(data.length - 4, hash(data.subarray(0, -4)))
    return encode(data)
  }
}

export class Tape {
  private constructor(
    private readonly route: Route, private readonly data: DataView, readonly end: number,
  ) {}

  /** A null record is only used to compare a competing tab's tape before a
   * write. Playback still requires the actual saved record to match. */
  static read(route: Route, record: number | null, raw: string) {
    const expected = record === null ? null : ticks(record)
    // Bound both the string and the decoded allocation before inspecting it.
    if (expected === 0 || typeof raw !== 'string' || raw.length > 4 * Math.ceil(bytes(route, LIMIT) / 3)) return null
    let binary: string
    try { binary = atob(raw) } catch { return null }
    if (binary.length < HEADER || btoa(binary) !== raw) return null
    const buffer = Uint8Array.from(binary, ch => ch.charCodeAt(0))
    const data = new DataView(buffer.buffer)
    const end = data.getUint16(8)
    if (!end || end > LIMIT || (expected !== null && expected !== end) || binary.length !== bytes(route, end)) return null
    if (data.getUint32(0) !== MAGIC * 256 + route.gates.length ||
      data.getUint32(4) !== fingerprint(route) ||
      data.getUint16(10) !== Math.ceil(end / INTERVAL) ||
      data.getUint32(buffer.length - 4) !== hash(buffer.subarray(0, -4))) return null
    const tape = new Tape(route, data, end)
    return tape.valid() ? tape : null
  }

  encode() { return encode(new Uint8Array(this.data.buffer)) }

  private valid() {
    const { route, data, end } = this
    const p = new Vector3(), previous = new Vector3()
    let gap = 0, passed = 0
    const last = Math.ceil(end / INTERVAL)
    for (let frame = 0; frame <= last; frame++) {
      const i = offset(route, frame)
      const mode = data.getUint8(i+7)
      while (passed < route.gates.length && data.getUint16(HEADER + passed * 2) <= frame * INTERVAL) passed++
      if (mode === GAP) {
        if (!frame || frame === last) return false
        for (let j = 0; j < STRIDE; j++) if (j !== 7 && data.getUint8(i+j)) return false
        gap++
        continue
      }
      position(data, i, p)
      if (mode >= modes.length || !validPosition(p) || gap % PENALTY ||
        Math.hypot(data.getInt8(i+9), data.getInt8(i+10), data.getInt8(i+11)) > 127) return false
      if (data.getUint8(i+8) && modes[mode] !== 'dash' && modes[mode] !== 'mantle') return false
      if (!frame && (p.distanceToSquared(route.start.pos) > 0.01 ** 2 || data.getUint16(i+6) ||
        data.getUint32(i+8))) return false
      // Penalties always return to the last reached gate, with at most one
      // sample interval to move away before recording resumes.
      if (gap && (!passed || p.distanceToSquared(route.gates[passed-1].pos) > 2 ** 2)) return false
      if (frame && !gap && p.distanceToSquared(previous) > 3.2 ** 2) return false
      previous.copy(p)
      gap = 0
    }
    let before = 0
    for (let n = 0; n < route.gates.length; n++) {
      const gate = route.gates[n]
      const t = data.getUint16(HEADER + n * 2)
      if (t <= before || t > end) return false
      const i = offset(route, t === end ? last : Math.floor(t / INTERVAL))
      // The preceding sample can be up to five ticks before the crossing.
      if (data.getUint8(i+7) === GAP ||
        position(data, i, p).distanceTo(gate.pos) > gate.radius + (t === end ? 0.01 : 2)) return false
      before = t
    }
    return before === end
  }

  difference(index: number, time: number) {
    return (Math.round(time * HZ) - this.data.getUint16(HEADER + (index - 1) * 2)) / HZ
  }

  sample(time: number, out: Pose) {
    const tick = time * HZ
    if (!(tick >= 0 && tick < this.end - 1e-6)) return false
    const frame = Math.floor(tick / INTERVAL)
    const a = offset(this.route, frame), b = a + STRIDE
    const data = this.data
    if (data.getUint8(a+7) === GAP || data.getUint8(b+7) === GAP) return false
    const start = frame * INTERVAL
    const f = (tick - start) / Math.min(INTERVAL, this.end - start)
    position(data, a, out.pos).lerp(position(data, b, out.support), f)
    const first = data.getUint8(a+6)
    const turn = (data.getUint8(b+6) - first + 384) % 256 - 128
    out.yaw = (first + turn * f) * tau / 256
    const i = f < 0.5 ? a : b
    out.mode = modes[data.getUint8(i+7)]
    out.progress = data.getUint8(i+8) / 255
    out.velocity.set(data.getInt8(i+9), data.getInt8(i+10), data.getInt8(i+11)).multiplyScalar(1/3)
    if (data.getUint8(a+7) === data.getUint8(b+7)) {
      out.progress = (data.getUint8(a+8) * (1-f) + data.getUint8(b+8) * f) / 255
      const j = i === a ? b : a
      out.support.set(data.getInt8(j+9), data.getInt8(j+10), data.getInt8(j+11)).multiplyScalar(1/3)
      out.velocity.lerp(out.support, i === a ? f : 1-f)
    }
    out.support.set(-Math.sin(out.yaw), 0, -Math.cos(out.yaw))
    if (out.mode === 'wire' && out.velocity.lengthSq()) out.support.copy(out.velocity).normalize()
    if (out.mode === 'climb' || out.mode === 'pole' || out.mode === 'mantle') out.support.negate()
    return true
  }
}
