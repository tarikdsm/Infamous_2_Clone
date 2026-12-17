import type { Group, Vector3 } from 'three'
import type { Activities, Route } from '../activities.ts'
import type { Hero, MotionState } from '../contracts.ts'
import { GhostModel } from './model.ts'
import { Recorder, Tape, type Store } from './tape.ts'

const key = (route: Route) => 'linhaviva.ghost.v1.' + route.id
type Entry = { record: number; tape: Tape | null }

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
  }

  private read(route: Route, record?: number) {
    if (!record || record < 0 || !Number.isFinite(record)) return null
    const cached = this.cache.get(route)
    if (cached?.record === record) return cached.tape
    let tape: Tape | null = null
    try {
      const value = (this.storage ?? window.localStorage).getItem(key(route))
      if (value) tape = Tape.read(route, record, value)
    } catch { /* Private browsing can deny access to localStorage itself. */ }
    this.cache.set(route, { record, tape })
    return tape
  }

  private save(route: Route, record: number) {
    if (!this.recorder) return
    const raw = this.recorder.finish(record)
    const tape = Tape.read(route, record, raw)
    if (!tape) return
    this.cache.set(route, { record, tape })
    try {
      ;(this.storage ?? window.localStorage).setItem(key(route), raw)
    } catch { /* A full or disabled store still allows replay in this session. */ }
  }

  get hasReplay() { return !!this.replay }
  has(route: Route, record?: number) { return !!this.read(route, record) }

  start(route: Route, record?: number) {
    this.cancel()
    this.route = route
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
      if (event.personalBest || (!this.replay && event.elapsed === activity.save.records[route.id])) {
        this.save(route, event.elapsed)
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
    this.cancel()
    this.cache.clear()
    this.model.dispose()
  }
}
