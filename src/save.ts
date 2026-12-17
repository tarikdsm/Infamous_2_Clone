import type { Palette, Quality } from './contracts.ts'

export type Settings = {
  quality: Quality | 'auto'
  weather: 'sunset' | 'storm' | 'night'
  palette: Palette
  music: number
  volume: number
  camera: number
  padCamera: number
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

export const defaults: Readonly<Settings> = {
  quality: 'auto', weather: 'sunset', palette: 'ambar', music: .48, volume: .8,
  camera: 1, padCamera: 1, shake: .65, invert: false, assist: true,
  vibrate: true, hints: true, ghost: true, reduced: false, dynamic: true, fps: false,
}
const key = 'linhaviva.save.v1'
const safeName = /^[a-z0-9_-]{1,40}$/
const valid = (x: unknown): x is string => typeof x === 'string' && safeName.test(x)
const array = (x: unknown) => Array.isArray(x) ? [...new Set(x.filter(valid))].slice(0, 512) : []

/** Storage is optional. A corrupt or newer save cannot block the title screen. */
export function readSave(storage?: Pick<Storage, 'getItem'>): Save {
  const result: Save = { settings: { ...defaults }, records: {}, cells: [], arenas: [] }
  if(!storage && typeof matchMedia!=='undefined') result.settings.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    const raw = JSON.parse((storage ?? window.localStorage).getItem(key) ?? '{}')
    const settings = raw.settings ?? {}
    for (const field of Object.keys(defaults) as (keyof Settings)[]) {
      const value = settings[field]
      const type = typeof defaults[field]
      if (typeof value !== type) continue
      if (type === 'boolean') Object.assign(result.settings, { [field]: value })
      if (type === 'number' && Number.isFinite(value)) {
        const sensitivity = field === 'camera' || field === 'padCamera'
        const v = Math.max(sensitivity ? .2 : 0, Math.min(sensitivity ? 3 : 1, value))
        Object.assign(result.settings, { [field]: v })
      }
    }
    if (['auto', 'low', 'medium', 'high', 'ultra'].includes(settings.quality)) result.settings.quality = settings.quality
    if (['sunset', 'storm', 'night'].includes(settings.weather)) result.settings.weather = settings.weather
    if (['ambar', 'mare', 'brasa', 'nevoa'].includes(settings.palette)) result.settings.palette = settings.palette
    for (const [name, time] of Object.entries(raw.records ?? {})) {
      if (valid(name) && typeof time === 'number' && time > 0 && time < 86400) result.records[name] = time
    }
    result.cells = array(raw.cells)
    result.arenas = array(raw.arenas)
  } catch { /* Privacy mode or a truncated save. */ }
  return result
}

export function writeSave(save: Save, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    ;(storage ?? window.localStorage).setItem(key, JSON.stringify(save))
    return true
  } catch { return false }
}
