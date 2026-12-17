import type { Vector3 } from 'three'

export type Device = 'keys' | 'ps' | 'pad'
export type Action =
  | 'jump' | 'dash' | 'melee' | 'drain' | 'drop' | 'pulse' | 'aim' | 'shoot'
  | 'sprint' | 'careful' | 'lock' | 'map' | 'pause' | 'trial' | 'shoulder' | 'help' | 'hud'
  | 'forward' | 'backward' | 'left' | 'right' | 'up' | 'down' | 'west' | 'east'
  | 'accept' | 'back' | 'stats' | 'reset' | 'photo' | 'spar'

const keys: Record<string, Action> = {
  KeyW: 'forward', KeyS: 'backward', KeyA: 'left', KeyD: 'right',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'west', ArrowRight: 'east',
  Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', ControlLeft: 'drop', ControlRight: 'drop',
  KeyZ: 'careful', KeyF: 'melee', KeyQ: 'dash', KeyE: 'pulse', KeyR: 'drain', KeyX: 'lock',
  Mouse0: 'shoot', Mouse2: 'aim', Mouse1: 'melee',
  KeyB: 'spar', KeyM: 'map', Tab: 'map', KeyT: 'trial', KeyG: 'shoulder', KeyC: 'drop',
  KeyH: 'hud', KeyK: 'help', F2:'photo', F3: 'stats', Escape: 'pause', KeyP: 'pause',
  Enter: 'accept', NumpadEnter: 'accept', Backspace: 'back', KeyV: 'reset',
}
const buttons: readonly Action[] = [
  'jump', 'dash', 'melee', 'drain', 'drop', 'pulse', 'aim', 'shoot', 'map',
  'pause', 'sprint', 'lock', 'trial', 'reset', 'help', 'shoulder', 'hud', 'map',
]
const defaultDeadzonePercent = 15

export function padType(pad: Pick<Gamepad, 'id'>): Device {
  return /dualsense|dualshock|^wireless controller$|playstation|\b054c\b/i.test(pad.id) ? 'ps' : 'pad'
}

function buttonDown(button: GamepadButton, i: number) {
  return button.pressed || button.value > (i === 6 || i === 7 ? .24 : .5)
}

/** Return camera-relative keyboard/pad movement with the original analog magnitude. */
export function worldMove(out: Vector3, x: number, z: number, yaw: number) {
  const d = Math.max(1, Math.hypot(x, z))
  const s = Math.sin(yaw), c = Math.cos(yaw)
  return out.set((x * c - z * s) / d, 0, (x * s + z * c) / d)
}
export function stick(x: number, y: number, zone = defaultDeadzonePercent / 100): [number, number] {
  const len = Math.hypot(x, y)
  if (!(len > zone)) return [0, 0]
  const scale = Math.min((len - zone) / (1 - zone), 1) / len
  return [x * scale, y * scale]
}

/** Keyboard and pointer events can arrive between frames. Retain their edges until a tick consumes them. */
export class Controls {
  device: Device = 'keys'
  activePad: Gamepad | null = null
  mouseX = 0
  mouseY = 0
  padLookX = 0
  padLookY = 0
  onDeviceLost: () => void = () => {}
  onUnlock: () => void = () => {}
  onBlur: () => void = () => {}
  onGesture: () => void = () => {}
  private codes = new Set<string>()
  private heldKeys = new Set<Action>()
  private edges = new Set<Action>()
  private padBits = 0
  private awaitNeutralPad = false
  private suspended = false
  private padX = 0
  private padZ = 0
  private deadzonePercent = defaultDeadzonePercent
  private running = false
  private captured = false
  private element?: HTMLElement
  private attached?: AbortController
  private inGame = false
  private requestPending = false
  private rumbleAt = 0
  private switchSide: -1 | 0 | 1 = 0
  private stickReady = true
  private wheelTime = -Infinity
  private wheelSide = 0

  // Apply offsets in integer calibration steps so an exact boundary still reads as neutral.
  get deadzone() { return this.deadzonePercent / 100 }
  set deadzone(value: number) {
    this.deadzonePercent = Number.isFinite(value)
      ? Math.max(5, Math.min(35, Math.round(value * 100))) : defaultDeadzonePercent
  }
  get lookDeadzone() { return (this.deadzonePercent - 2) / 100 }
  get moveX() { return this.device === 'keys' ? +this.held('right') - +this.held('left') : this.padX }
  get moveZ() { return this.device === 'keys' ? +this.held('backward') - +this.held('forward') : this.padZ }
  get locked() { return this.captured }
  get menuX() { return this.device === 'keys' ? 0 : this.padX }
  get menuY() { return this.device === 'keys' ? 0 : this.padZ }

  held(action: Action) {
    if (this.device === 'keys') return this.heldKeys.has(action)
    if (action === 'sprint') return this.running
    const i = buttons.indexOf(action)
    return i >= 0 && !!(this.padBits & (1 << i))
  }
  press(action: Action) {
    return this.edges.delete(action)
  }
  /** A wheel gesture or stick flick can arrive before a fixed simulation tick. */
  consumeTargetSwitch(): -1 | 0 | 1 {
    const right = this.press('east'), left = this.press('west')
    const side = this.switchSide
    this.switchSide = 0
    return right === left ? side : right ? 1 : -1
  }
  wheel(delta: number, timestamp = performance.now()) {
    if (!delta) return
    const side = delta > 0 ? 1 : -1
    // A touchpad can send a long tail of deltas for the same swipe.
    const repeat = side === this.wheelSide && timestamp - this.wheelTime < 90
    this.wheelTime = timestamp
    this.wheelSide = side
    if (repeat) return
    this.device = 'keys'
    this.switchSide = side
  }
  endTick() {
    this.edges.clear()
    this.switchSide = 0
  }
  clear() {
    this.codes.clear()
    this.heldKeys.clear()
    this.endTick()
    this.wheelTime = -Infinity
    this.mouseX = this.mouseY = this.padX = this.padZ = 0
    this.padLookX = this.padLookY = 0
    this.running = false
  }
  key(code: string, down: boolean) {
    const action = keys[code]
    if (!action) return
    if (down && !this.codes.has(code)) {
      this.device = 'keys'
      this.codes.add(code)
      if (!this.heldKeys.has(action)) this.edges.add(action)
      this.heldKeys.add(action)
    } else if (!down && this.codes.delete(code)) {
      for (const other of this.codes) if (keys[other] === action) return
      this.heldKeys.delete(action)
    }
  }
  poll(pads?: readonly (Gamepad | null)[]) {
    // A visible window can still receive gamepad samples while another app has focus.
    if (this.suspended) return
    if (!pads) {
      try { pads = navigator.getGamepads?.() ?? [] }
      catch { pads = [] }
    }
    const previous = this.activePad
    let pad: Gamepad | undefined
    let active = false, previousConnected = false
    // A little extra travel keeps drift from taking control away from a mouse or another pad.
    const activation = (this.deadzonePercent + 3) / 100
    for (const candidate of pads) {
      if (!candidate?.connected || candidate.axes.length < 2 || candidate.buttons.length < 4) continue
      const current = previous?.index === candidate.index && previous.id === candidate.id
      if (current) previousConnected = true
      const touched = candidate.buttons.some(buttonDown)
        || Math.hypot(candidate.axes[0], candidate.axes[1]) > activation
        || Math.hypot(candidate.axes[2] || 0, candidate.axes[3] || 0) > activation
      // Prefer the active controller when both are being used, regardless of slot order.
      if (!pad || (touched && !active) || (current && touched === active)) {
        pad = candidate
        active = touched
        if (current && active) break
      }
    }
    if (previous && (!previousConnected || previous.index !== pad?.index)) {
      this.running = false
      this.stickReady = true
      this.padBits = 0
      this.padX = this.padZ = this.padLookX = this.padLookY = 0
      if (this.device !== 'keys') {
        this.device = 'keys'
        this.clear()
        if (!previousConnected) {
          // Do not let a button already held on another pad dismiss the pause menu.
          this.awaitNeutralPad = true
          this.onDeviceLost()
        }
      }
    }
    this.activePad = pad ?? null
    if (!active) this.awaitNeutralPad = false
    if (!pad || this.awaitNeutralPad) return
    let mask = 0
    for (let i = 0; i < Math.min(buttons.length, pad.buttons.length); i++) {
      if (buttonDown(pad.buttons[i], i)) mask |= 1 << i
    }
    const pressed = mask & ~this.padBits
    if (pressed || active) this.device = padType(pad)
    if (pressed & 1 << 10) this.running = !this.running
    for (let i = 0; i < buttons.length; i++) if (pressed & 1 << i) this.edges.add(buttons[i])
    this.padBits = mask
    ;[this.padX, this.padZ] = stick(pad.axes[0], pad.axes[1], this.deadzone)
    ;[this.padLookX, this.padLookY] = stick(pad.axes[2] || 0, pad.axes[3] || 0, this.lookDeadzone)
    const tilt = Math.hypot(this.padLookX, this.padLookY)
    if (tilt < .28) this.stickReady = true
    else if (tilt > .72 && this.stickReady) {
      this.stickReady = false
      if (Math.abs(this.padLookX) > tilt * .8) this.switchSide = this.padLookX > 0 ? 1 : -1
    }
  }
  vibrate(duration: number, strong = .35, weak = .55) {
    const actuator = this.activePad?.vibrationActuator
    if (this.device === 'keys' || !actuator?.playEffect || performance.now() < this.rumbleAt) return
    this.rumbleAt = performance.now() + Math.min(60, duration * .5)
    try {
      void actuator.playEffect('dual-rumble', { duration, strongMagnitude: strong, weakMagnitude: weak })
        .catch(() => {})
    } catch { /* Some drivers expose an actuator without a supported effect. */ }
  }
  setPlaying(playing: boolean) {
    this.inGame = playing
    this.clear()
    if (!playing && this.captured) document.exitPointerLock()
  }
  /** Call synchronously from a gesture. A rejected lock still permits free cursor look. */
  capture() {
    const el = this.element
    if (!el?.requestPointerLock || this.captured || this.requestPending || !this.inGame) return
    this.requestPending = true
    try {
      const result = el.requestPointerLock()
      if (result) void result.catch(() => { this.requestPending = false })
    } catch { this.requestPending = false }
  }
  attach(element: HTMLElement) {
    this.attached?.abort()
    this.element = element
    this.attached = new AbortController()
    const options = { signal: this.attached.signal }
    window.addEventListener('keydown', e => {
      if (e.metaKey || e.altKey || !keys[e.code]) return
      if (e.code === 'Tab' && !this.inGame) return
      if (e.ctrlKey && !this.inGame && !e.code.startsWith('Control')) return
      e.preventDefault()
      if (e.repeat) return
      this.onGesture()
      this.key(e.code, true)
    }, options)
    window.addEventListener('keyup', e => this.key(e.code, false), options)
    window.addEventListener('mousedown', e => {
      this.onGesture()
      if (!this.inGame || (!this.captured && e.target !== element)) return
      e.preventDefault()
      if (!this.captured) this.capture()
      this.key('Mouse' + e.button, true)
    }, options)
    window.addEventListener('mouseup', e => this.key('Mouse' + e.button, false), options)
    window.addEventListener('wheel', e => {
      if (!this.inGame || e.ctrlKey || e.metaKey || (!this.captured && e.target !== element)) return
      e.preventDefault()
      this.wheel(Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX, e.timeStamp)
    }, { ...options, passive: false })
    window.addEventListener('mousemove', e => {
      if (!this.inGame || (!this.captured && e.target !== element)) return
      if (e.movementX === 0 && e.movementY === 0) return
      this.device = 'keys'
      this.mouseX += e.movementX
      this.mouseY += e.movementY
    }, options)
    element.addEventListener('contextmenu', e => e.preventDefault(), options)
    document.addEventListener('pointerlockchange', () => {
      this.requestPending = false
      const wasLocked = this.captured
      this.captured = document.pointerLockElement === element
      if (this.captured && !this.inGame) document.exitPointerLock()
      if (wasLocked && !this.captured && this.inGame) this.onUnlock()
    }, options)
    document.addEventListener('pointerlockerror', () => { this.requestPending = false }, options)
    const suspend = () => {
      if (this.suspended) return
      this.suspended = true
      this.awaitNeutralPad = true
      this.padBits = 0
      this.clear()
      this.onBlur()
    }
    // Focus and visibility events may arrive in either order. Only a real
    // loss of focus should require releasing buttons before the next command.
    const syncFocus = () => {
      if (document.hidden || !document.hasFocus()) suspend()
      else this.suspended = false
    }
    window.addEventListener('blur', suspend, options)
    window.addEventListener('focus', syncFocus, options)
    document.addEventListener('visibilitychange', syncFocus, options)
    syncFocus()
  }
  dispose() {
    this.setPlaying(false)
    this.attached?.abort()
  }
}
