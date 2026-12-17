import type { Activities, Route } from './activities.ts'
import type { RaceGhost } from './ghost/index.ts'
import { Tape } from './ghost/tape.ts'
import { isArenaId, progressSnapshot, receiveProgress, type Progress, type Save } from './save.ts'

// Three full 180-second recordings, plus the readable JSON envelope.
export const maxProgressBytes = 192 * 1024
const format = 'linhaviva.progress'
const version = 1
type Profile = {
  save: Save
  activities: Pick<Activities, 'cells' | 'routes'>
  ghost: Pick<RaceGhost, 'exportReplay' | 'receiveReplay'>
}

// Keep older numeric records without requiring a recording or exact tick
// precision. Even the codec's generous 3.2 m per 50 ms must reach each gate.
function validTime(time: unknown, route?: Route): time is number {
  if (typeof time !== 'number' || !(time > 0 && time < 86400)) return false
  if (!route) return time >= 1.5 // inter-wave break in every training arena
  let distance = 0, from = route.start.pos, radius = .16
  for (const gate of route.gates) {
    distance += Math.max(0, from.distanceTo(gate.pos) - radius - gate.radius)
    from = gate.pos
    radius = gate.radius
  }
  return time >= distance / 64
}

export function exportProgress({ save, activities, ghost }: Profile): string {
  const { cells, arenas, records } = progressSnapshot(save)
  const replays: Record<string, string> = {}
  for (const [id, time] of Object.entries(records)) {
    const route = activities.routes.find(r => r.id === id)
    if (!validTime(time, route)) {
      delete records[id]
      continue
    }
    if (!route) continue
    const replay = ghost.exportReplay(route, time)
    if (replay) replays[id] = replay
  }
  return JSON.stringify({ format, version, cells, arenas, records, replays }, null, 2)
}

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error('Arquivo de progresso inválido ou incompatível.')
}

function dictionary(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function ids(value: unknown, max: number, known: (id: string) => boolean): string[] {
  check(Array.isArray(value) && value.length <= max && new Set(value).size === value.length)
  check(value.every(id => typeof id === 'string' && known(id)))
  return value
}

function decode(activities: Profile['activities'], raw: string) {
  check(typeof raw === 'string' && raw.length <= maxProgressBytes &&
    new TextEncoder().encode(raw).byteLength <= maxProgressBytes)
  let file: unknown
  try { file = JSON.parse(raw) } catch { check(false) }
  check(dictionary(file) && file.format === format && file.version === version && Object.keys(file).length === 6)
  check(dictionary(file.records) && dictionary(file.replays))
  // All valid keys, IDs and Base64 payloads are colon-free. Counting separators
  // also rejects duplicate members that JSON.parse would silently overwrite.
  const members = 6 + Object.keys(file.records).length + Object.keys(file.replays).length
  check(members <= 15 && raw.match(/:/g)?.length === members)
  const progress: Progress = {
    cells: ids(file.cells, activities.cells.length, id => activities.cells.some(c => c.id === id)),
    arenas: ids(file.arenas, 3, isArenaId),
    records: {},
  }
  for (const [id, time] of Object.entries(file.records)) {
    const route = activities.routes.find(r => r.id === id)
    check((route || isArenaId(id)) && validTime(time, route))
    progress.records[id] = time
  }
  const tapes = new Map<Route, Tape>()
  for (const [id, data] of Object.entries(file.replays)) {
    const route = activities.routes.find(r => r.id === id)
    const time = progress.records[id]
    check(route && time && typeof data === 'string')
    const tape = Tape.read(route, time, data)
    check(tape)
    tapes.set(route, tape)
  }
  return { progress, tapes }
}

/** Validate every field and recording before touching the receiving profile. */
export function importProgress({ save, activities, ghost }: Profile, raw: string) {
  const { progress, tapes } = decode(activities, raw)
  const result = receiveProgress(save, progress)
  let saved = result.saved, replays = 0
  for (const [route, tape] of tapes) {
    const time = progress.records[route.id]
    if (time !== save.records[route.id]) continue
    const applied = ghost.receiveReplay(route, time, tape, result.saved)
    if (applied.changed) replays++
    if (!applied.saved) saved = false
  }
  return { changed: result.changed || replays > 0, saved, replays }
}
