const ids = {
  ps: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
  xbox: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
}
const buttons = {
  accept: 0, back: 1, square: 2, triangle: 3, previous: 4, next: 5, aim: 6, fire: 7, map: 8,
  pause: 9, sprint: 10, lock: 11, up: 12, down: 13, left: 14, right: 15,
}

function installPad({ ids, buttons }) {
  const port = 1
  const slots = [null, null, null, null]
  navigator.getGamepads = () => slots.slice()
  window.qaPad = {
    effects: [],
    connect(type) {
      if (slots[port]) slots[port].connected = false
      slots[port] = type ? {
        id: ids[type], index: port, connected: true, mapping: 'standard',
        axes: [0, 0, 0, 0], timestamp: performance.now(),
        buttons: Array.from({ length: type === 'ps' ? 18 : 17 },
          () => ({ value: 0, pressed: false, touched: false })),
        vibrationActuator: {
          playEffect: async (kind, params) => {
            this.effects.push({ kind, ...params })
            return 'complete'
          },
        },
      } : null
    },
    input(pressed = {}, axes = [0, 0, 0, 0]) {
      const pad = slots[port]
      pad.axes = axes
      pad.timestamp = performance.now()
      for (const [name, i] of Object.entries(buttons)) {
        const b = pad.buttons[i]
        b.value = pressed[name] ?? 0
        b.pressed = b.value >= .5
        b.touched = b.value > 0
      }
    },
  }
}

export { buttons, ids, installPad }
