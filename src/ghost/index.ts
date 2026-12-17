import type { Group, Vector3 } from 'three'
import type { Activities, Route } from '../activities.ts'
import type { Hero, MotionState } from '../contracts.ts'
import { hasPendingSave, readSave, type Save } from '../save.ts'
import { GhostModel } from './model.ts'
import { Recorder, Tape, type Store } from './tape.ts'

const key = (route: Route) => 'linhaviva.ghost.v1.' + route.id
type Entry = { record: number; tape: Tape | null; persisted: boolean; awaitingRecord?: boolean }

function pending(entry: Entry, record: number) {
  return !entry.persisted && !!entry.tape && entry.record === record
}

/** Isolated time-trial recording and presentation. It never moves the player. */
export class RaceGhost {
  readonly root: Group
  delta: number | null = null
  private readonly model: GhostModel
  private readonly cache = new Map<Route, Entry>()
  private route: Route | null = null
  private replay: Tape | null = null
  private recorder: Recorder | null = null

  constructor(hero: Hero, private readonly storage?: Store) {
    this.model = new GhostModel(hero)
    this.root = this.model.root
    if (!storage && typeof window !== 'undefined') window.addEventListener?.('storage', this.changed)
  }

  // Most cross-tab changes are handled by re-reading before a write. Also
  // reconcile the rare case where two contexts read the old slot concurrently.
  private readonly changed = (event: StorageEvent) => {
    for (const [route, entry] of this.cache) {
      if (event.key !== key(route)) continue
      try {
        const disk = window.localStorage
        if (event.storageArea !== disk || event.newValue !== disk.getItem(event.key)) return
        const incoming = event.newValue && Tape.read(route, null, event.newValue)
        if (incoming && entry.tape) {
          if (incoming.end > entry.tape.end) {
            entry.persisted = false
            this.persist(route, entry)
          } else if (incoming.end === entry.tape.end) {
            this.cache.set(route, { record: entry.record, tape: incoming, persisted: true })
          } else this.cache.delete(route)
        } else if (!entry.tape || entry.persisted) this.cache.delete(route)
      } catch { /* The previous local replay remains usable. */ }
      return
    }
  }

  private find(route: Route, record: number): Entry | null {
    const cached = this.cache.get(route)
    if (cached?.record === record && cached.tape) return cached
    try {
      const value = (this.storage ?? window.localStorage).getItem(key(route))
      const tape = value && Tape.read(route, record, value)
      if (tape) return { record, tape, persisted: true }
    } catch { /* Private browsing can deny access to localStorage itself. */ }
    return null
  }

  private read(route: Route, record?: number) {
    if (!record || record < 0 || !Number.isFinite(record)) return null
    const cached = this.cache.get(route)
    if (cached?.record === record) return cached.tape
    const entry = this.find(route, record) ?? { record, tape: null, persisted: false }
    this.cache.set(route, entry)
    return entry.tape
  }

  exportReplay(route: Route, record: number) {
    return this.find(route, record)?.tape?.encode()
  }

  // Keep an active race's reference and recorder intact. A matching local
  // replay wins a tie, including one that has not yet reached storage.
  receiveReplay(route: Route, record: number, tape: Tape, saved: boolean) {
    const current = this.find(route, record)
    const entry = current ?? { record, tape, persisted: false, awaitingRecord: !saved }
    this.cache.set(route, entry)
    // Storage may have been cleared since a cached replay was last used.
    // persist checks the current slot and skips writes for matching tapes.
    if (saved) {
      entry.persisted = false
      this.persist(route, entry)
    }
    const accepted = this.cache.get(route)
    return { changed: !current && !!accepted?.tape, saved: !!accepted?.persisted }
  }

  private save(route: Route, save: Save) {
    if (!this.recorder) return
    const record = save.records[route.id]
    const raw = this.recorder.finish(record)
    const tape = Tape.read(route, record, raw)
    if (!tape) return
    const entry = { record, tape, persisted: false, awaitingRecord: hasPendingSave(save, this.storage) }
    this.cache.set(route, entry)
    this.persist(route, entry, raw)
  }

  private persist(route: Route, entry: Entry, raw?: string) {
    const { record, tape } = entry
    if (!tape) return
    try {
      const disk = this.storage ?? window.localStorage
      const saved = readSave(disk).records[route.id]
      // A quota failure may have prevented the corresponding numeric record
      // from reaching disk. Leave the old matching tape intact in that case.
      // An injected tape-only store may have no numeric slot. A known
      // profile write failure must still wait for its matching record.
      if ((saved !== undefined || !this.storage || entry.awaitingRecord) && saved !== record) return
      const value = disk.getItem(key(route))
      const other = value && Tape.read(route, null, value)
      if (other && other.end <= tape.end) {
        if (other.end === tape.end) this.cache.set(route, { record, tape: other, persisted: true })
        else this.cache.delete(route)
        return
      }
      disk.setItem(key(route), raw ?? tape.encode())
      entry.persisted = true
    } catch { /* A full or disabled store still allows replay in this session. */ }
  }

  get hasReplay() { return !!this.replay }
  has(route: Route, record?: number) { return !!this.read(route, record) }

  hasPending(save: Pick<Save, 'records'>): boolean {
    for (const [route, entry] of this.cache) {
      if (pending(entry, save.records[route.id])) return true
    }
    return false
  }

  retryPending(save: Pick<Save, 'records'>): void {
    for (const [route, entry] of this.cache) {
      if (pending(entry, save.records[route.id])) this.persist(route, entry)
    }
  }

  start(route: Route, record?: number) {
    this.cancel()
    this.route = route
    const previous = this.cache.get(route)
    if (!previous?.tape) this.cache.delete(route)
    else if (!previous.persisted && previous.record === record) this.persist(route, previous)
    this.replay = this.read(route, record)
    this.recorder = new Recorder(route)
  }

  cancel() {
    this.root.visible = false
    this.delta = this.route = this.replay = this.recorder = null
  }

  recover(activity: Activities, _player: MotionState) {
    this.root.visible = false
    if (!this.route || activity.running !== this.route) return
    if (!activity.current) {
      this.recorder = new Recorder(this.route)
      this.delta = null
    } else if (!this.recorder?.penalty(activity.elapsed)) this.recorder = null
  }

  step(activity: Activities, player: MotionState) {
    const route = this.route
    if (!route) return
    const event = activity.events[0]
    const finish = event?.type === 'finish' && event.route === route
    if (!finish && (activity.running !== route || !activity.started)) return
    const gate = finish || event?.type === 'gate' ? activity.current : 0
    if (gate && this.replay) this.delta = this.replay.difference(gate, activity.elapsed)
    if (this.recorder && !this.recorder.step(activity.elapsed, player, gate)) this.recorder = null
    if (finish) {
      // A deterministic run can exactly tie a record from a version without
      // ghosts. Fill that missing replay without changing the saved time.
      if ((event.personalBest || !this.replay) && event.elapsed === activity.save.records[route.id]) {
        this.save(route, activity.save)
      }
      this.recorder = null
      this.root.visible = false
      this.route = null
    }
  }

  draw(activity: Activities, player: Vector3, eye: Vector3, enabled: boolean) {
    if (!enabled || !this.replay || activity.running !== this.route || !activity.started) {
      this.root.visible = false
      return
    }
    this.model.draw(this.replay, activity.elapsed, player, eye)
  }

  dispose() {
    if (!this.storage && typeof window !== 'undefined') window.removeEventListener?.('storage', this.changed)
    this.cancel()
    this.cache.clear()
    this.model.dispose()
  }
}
