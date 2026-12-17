import type { Palette, Quality } from './contracts.ts'
import { faceStyles, headStyles, patterns, type FaceStyle, type HeadStyle, type Pattern } from './wardrobe.ts'

export type Settings = {
  quality: Quality | 'auto'
  weather: 'sunset' | 'storm' | 'night'
  palette: Palette
  pattern: Pattern
  head: HeadStyle
  face: FaceStyle
  music: number
  volume: number
  camera: number
  padCamera: number
  deadzone: number
  shake: number
  invert: boolean
  assist: boolean
  vibrate: boolean
  hints: boolean
  ghost: boolean
  reduced: boolean
  dynamic: boolean
  fps: boolean
}
export type Save = {
  settings: Settings
  records: Record<string, number>
  cells: string[]
  arenas: string[]
}
export type Progress = Pick<Save, 'cells' | 'arenas' | 'records'>

export const defaults: Readonly<Settings> = {
  quality: 'auto', weather: 'sunset', palette: 'ambar', pattern: 'lisa', head: 'capuz', face: 'mascara', music: .48, volume: .8,
  camera: 1, padCamera: 1, deadzone:.15, shake: .65, invert: false, assist: true,
  vibrate: true, hints: true, ghost: true, reduced: false, dynamic: true, fps: false,
}
const key = 'linhaviva.save.v1'
const fields = Object.keys(defaults) as (keyof Settings)[]
const arenas = new Set(['mercado', 'docas', 'usina'])
export const isArenaId = (id: string) => arenas.has(id)
const records = new Set([...arenas, 'reta', 'circuito', 'farol'])
const cell = /^(?:rede-[0-5]|porto-(?:[0-9]|1[0-3]))$/
type Reader = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>
type Writer = Pick<Storage, 'setItem'> & Partial<Pick<Storage, 'getItem'>>
// Preferences are applied by the tab's own menus. Remember that tab's last
// successful edits separately from the preferences currently on disk.
const sessions = new WeakMap<Save, { local: Settings; storage?: Reader; pending?: boolean }>()

/** Safe for the HUD. No storage access or retry occurs during a status check. */
export function hasPendingSave(save: Save, storage?: Reader): boolean {
  const session = sessions.get(save)
  return session?.pending === true && (!storage || session.storage === storage)
}

function refused(save: Save) {
  const session = sessions.get(save)
  if (session) session.pending = true
  else sessions.set(save, { local: { ...defaults }, pending: true })
  return false
}

function clean(raw: Partial<Save>, base: Readonly<Settings> = defaults): Save {
  const result: Save = { settings: { ...base }, records: {}, cells: [], arenas: [] }
  const settings = raw.settings
  if (settings && typeof settings === 'object') {
    for (const field of fields) {
      const value = settings[field]
      const type = typeof defaults[field]
      if (typeof value !== type) continue
      if (type === 'boolean') Object.assign(result.settings, { [field]: value })
      if (typeof value === 'number' && Number.isFinite(value)) {
        const sensitivity = field === 'camera' || field === 'padCamera'
        const v=field==='deadzone' ? Math.min(.35,Math.max(.05,value))
          : Math.max(sensitivity ? .2 : 0, Math.min(sensitivity ? 3 : 1, value))
        Object.assign(result.settings, { [field]: v })
      }
    }
    if (['auto', 'low', 'medium', 'high', 'ultra'].includes(settings.quality)) result.settings.quality = settings.quality
    if (['sunset', 'storm', 'night'].includes(settings.weather)) result.settings.weather = settings.weather
    if (['ambar', 'mare', 'brasa', 'nevoa'].includes(settings.palette)) result.settings.palette = settings.palette
    if (patterns.some(p=>p.id===settings.pattern)) result.settings.pattern=settings.pattern
    if (faceStyles.some(f=>f.id===settings.face)) result.settings.face=settings.face
    if (headStyles.some(h=>h.id===settings.head)) result.settings.head=settings.head
  }
  for (const id of records) {
    const time = raw.records?.[id]
    if (typeof time === 'number' && time > 0 && time < 86400) result.records[id] = time
  }
  if (Array.isArray(raw.cells)) {
    result.cells = [...new Set(raw.cells.filter(id => typeof id === 'string' && cell.test(id)))]
  }
  if (Array.isArray(raw.arenas)) result.arenas = [...new Set(raw.arenas.filter(id => arenas.has(id)))]
  return result
}

function decode(value: string | null, base: Readonly<Settings> = defaults): Save | null {
  if (!value || value.length > 65536) return null
  try {
    const raw = JSON.parse(value)
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? clean(raw, base) : null
  } catch { return null }
}

/** Union for unlocks, minimum for times. Never replay pickup/arena rewards. */
function mergeProgress(target: Progress, other: Progress) {
  let changed = false
  for (const list of ['cells', 'arenas'] as const) {
    for (const id of other[list]) {
      if (target[list].includes(id)) continue
      target[list].push(id)
      changed = true
    }
  }
  for (const [id, time] of Object.entries(other.records)) {
    if (target.records[id] > 0 && target.records[id] <= time) continue
    target.records[id] = time
    changed = true
  }
  return changed
}

// File transfer never applies the settings of another profile or flushes
// pending edits in this one. Reconcile other tabs even before a storage event.
function transferStorage(save: Save) {
  try {
    const disk = sessions.get(save)?.storage ?? window.localStorage
    return { disk, latest: decode(disk.getItem(key)) }
  } catch { return { disk: null, latest: null } }
}

export function progressSnapshot(save: Save): Progress {
  const { cells, arenas, records } = clean(save)
  const result = { cells, arenas, records }
  const { latest } = transferStorage(save)
  if (latest) mergeProgress(result, latest)
  return result
}

// Imports and other tabs can finish saving progress, but they must not
// silently clear pending preferences or revert settings from the other tab.
function persistProgress(save: Save, disk: Reader | null, latest: Save | null) {
  const next = latest ?? clean({ settings: save.settings })
  if (mergeProgress(next, clean(save))) {
    try {
      if (!disk?.setItem) return refused(save)
      disk.setItem(key, JSON.stringify(next))
    } catch { return refused(save) }
  } else if (!latest) return !!disk
  const session = sessions.get(save)
  if (session?.pending) {
    session.pending = false
    for (const field of fields) {
      if (save.settings[field] === session.local[field]) continue
      if (save.settings[field] === next.settings[field]) {
        Object.assign(session.local, { [field]: save.settings[field] })
      } else session.pending = true
    }
  }
  return true
}

/** Apply only a fully validated file, preserving local object identities. */
export function receiveProgress(save: Save, incoming: Progress) {
  const { disk, latest } = transferStorage(save)
  if (latest) mergeProgress(save, latest)
  const changed = mergeProgress(save, incoming)
  return { changed, saved: persistProgress(save, disk, latest) }
}

/** Storage is optional. A corrupt or newer save cannot block the title screen. */
export function readSave(storage?: Reader): Save {
  const base = { ...defaults }
  if (!storage && typeof matchMedia !== 'undefined') base.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let result: Save | null = null
  try { result = decode((storage ?? window.localStorage).getItem(key), base) } catch { /* Private mode. */ }
  result ??= clean({}, base)
  sessions.set(result, { local: { ...result.settings }, storage })
  return result
}

/** Read only at a pickup or race boundary, including before queued storage events. */
export function syncProgress(save: Save) {
  const session = sessions.get(save)
  if (session?.pending) {
    writeSave(save)
    return
  }
  try {
    const disk = session?.storage ?? window.localStorage
    const latest = decode(disk.getItem(key))
    if (latest) mergeProgress(save, latest)
  } catch { /* The in-memory run is still usable. */ }
}

/** Resolve concurrent read-modify-write races and refresh an idle tab's map. */
export function watchProgress(save: Save) {
  if (typeof window === 'undefined' || !window.addEventListener || sessions.get(save)?.storage) return () => {}
  const changed = (event: StorageEvent) => {
    if (event.key !== key || !event.newValue) return
    try {
      const disk = window.localStorage
      if (event.storageArea !== disk) return
      const incoming = decode(event.newValue)
      const latest = decode(disk.getItem(key))
      if (!incoming || !latest) return
      mergeProgress(save, incoming)
      mergeProgress(save, latest)
      // Only repair missing progress. Keep the latest disk preferences and
      // avoid sending another storage event when both tabs already agree.
      persistProgress(save, disk, latest)
    } catch { /* Keep both tabs playable when storage is denied or full. */ }
  }
  window.addEventListener('storage', changed)
  syncProgress(save)
  return () => window.removeEventListener('storage', changed)
}

export function writeSave(save: Save, storage?: Writer): boolean {
  const session = sessions.get(save)
  try {
    const disk = storage ?? session?.storage ?? window.localStorage
    const latest = disk.getItem ? decode(disk.getItem(key), session?.local) : null
    if (latest) mergeProgress(save, latest)
    if (!disk.setItem) return refused(save)
    const next = clean(save)
    const local = { ...next.settings }
    if (latest && session) {
      for (const field of fields) {
        if (save.settings[field] === session.local[field]) {
          Object.assign(next.settings, { [field]: latest.settings[field] })
        }
      }
    }
    disk.setItem(key, JSON.stringify(next))
    sessions.set(save, { local, storage: session?.storage })
    return true
  } catch { return refused(save) }
}
