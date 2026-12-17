import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Controls, padType, stick, worldMove } from '../src/input.ts'
import { readSave, writeSave } from '../src/save.ts'

function pad(id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)') {
  return {
    id, index: 1, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ value: 0, touched: false, pressed: false })),
  } as unknown as Gamepad
}

test('a tap between simulation steps is consumed exactly once', () => {
  const ctl = new Controls()
  ctl.key('Space', true)
  ctl.key('Space', false)
  assert(!ctl.held('jump'))
  assert(ctl.press('jump'))
  assert(!ctl.press('jump'))
  ctl.key('KeyW', true)
  ctl.clear()
  assert.equal(ctl.moveZ, 0)
  assert(!ctl.press('jump'))
})

test('radial dead zone, submaximal tilt and camera-space movement', () => {
  assert.deepEqual(stick(.1, .05), [0, 0])
  const [x, z] = stick(.5, 0)
  assert(x > .25 && x < .5)
  assert.equal(z, 0)
  const v = new Vector3()
  worldMove(v, 1, -1, 0)
  assert(Math.abs(v.length() - 1) < 1e-6)
  worldMove(v, 0, -.6, Math.PI / 2)
  assert(v.distanceTo(new Vector3(.6, 0, 0)) < 1e-6)
})

test('DualSense standard layout, edge, hot swap and release on disconnect', () => {
  const p = pad()
  const ctl = new Controls()
  ;(p.axes as number[])[1] = -1
  Object.assign(p.buttons[0], { pressed: true, value: 1 })
  Object.assign(p.buttons[6], { value: .42 })
  ctl.poll([null, p])
  assert.equal(ctl.device, 'ps')
  assert.equal(ctl.moveZ, -1)
  assert(ctl.held('jump') && ctl.held('aim'))
  assert(ctl.press('jump'))
  ctl.poll([null, p])
  assert(!ctl.press('jump'))
  ctl.poll([])
  assert(!ctl.held('jump') && !ctl.held('aim'))
  assert.equal(ctl.moveZ, 0)
  ctl.key('KeyD', true)
  assert.equal(ctl.device, 'keys')
  assert.equal(ctl.moveX, 1)
})

test('wireless is not a brand and only Sony layouts receive PlayStation glyphs', () => {
  assert.equal(padType(pad('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')), 'pad')
  assert.equal(padType(pad('8BitDo Wireless Controller')), 'pad')
  assert.equal(padType(pad('DualSense Edge')), 'ps')
  assert.equal(padType(pad('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')), 'ps')
  assert.equal(padType(pad('Wireless Controller (Vendor: 054C Product: 09cc)')), 'ps')
  assert.equal(padType(pad('Wireless Controller')), 'ps')
})

test('sprint via L3 toggles and an idle controller does not steal mouse input', () => {
  const p = pad('Xbox Controller')
  const ctl = new Controls()
  Object.assign(p.buttons[10], { pressed: true, value: 1 })
  ctl.poll([p])
  assert.equal(ctl.device, 'pad')
  assert(ctl.held('sprint'))
  Object.assign(p.buttons[10], { pressed: false, value: 0 })
  ctl.poll([p])
  assert(ctl.held('sprint'))
  ctl.key('KeyD', true)
  ctl.poll([p])
  assert.equal(ctl.device, 'keys')
  assert(!ctl.held('sprint'))
})

test('setas e roda escolhem um lado uma vez e descartam a entrada ao pausar', () => {
  const c = new Controls()
  c.key('ArrowLeft', true)
  c.key('ArrowLeft', false)
  assert.equal(c.consumeTargetSwitch(), -1)
  assert.equal(c.consumeTargetSwitch(), 0)
  c.wheel(110, 100)
  assert.equal(c.consumeTargetSwitch(), 1)
  c.wheel(12, 135)
  assert.equal(c.consumeTargetSwitch(), 0)
  c.wheel(-110, 150)
  assert.equal(c.consumeTargetSwitch(), -1)
  c.wheel(110, 270)
  c.setPlaying(false)
  c.setPlaying(true)
  assert.equal(c.consumeTargetSwitch(), 0)
  c.key('ArrowRight', true)
  assert.equal(c.consumeTargetSwitch(), 1)
  c.endTick()
  assert.equal(c.consumeTargetSwitch(), 0)
  assert.ok(c.held('east'))
})

test('analógico direito | movimento lateral deliberado exige retorno ao centro', () => {
  const c = new Controls(), p = pad()
  function flick(x: number, y = 0) {
    const axes = p.axes as number[]
    axes[2] = x
    axes[3] = y
    c.poll([p])
    return c.consumeTargetSwitch()
  }
  assert.equal(flick(.55), 0)
  assert.equal(flick(.86, -.12), 1)
  for (const x of [.91, .6, .95, .52, .96]) assert.equal(flick(x), 0)
  c.clear()
  assert.equal(flick(.97), 0)
  assert.equal(flick(.11), 0)
  assert.equal(flick(.51, -.84), 0)
  assert.equal(flick(.89, -.2), 0)
  assert.equal(flick(0), 0)
  assert.equal(flick(-.93), -1)
  c.poll([])
  assert.equal(c.consumeTargetSwitch(), 0)
})

test('preferences tolerate corrupt, blocked and outdated storage', () => {
  const blocked = { getItem() { throw Error() }, setItem() { throw Error() } }
  assert.doesNotThrow(() => writeSave(readSave(blocked), blocked))
  const save = readSave({ getItem: () => '{"settings":{"music":3,"quality":"unreal","palette":"brasa","invert":"on"},"records":{"test":-2}}' })
  assert.equal(save.settings.music, 1)
  assert.equal(save.settings.quality, 'auto')
  assert.equal(save.settings.palette, 'brasa')
  assert.equal(save.settings.invert, false)
  assert.equal(save.records.test, undefined)
  assert.notEqual(readSave({ getItem: () => 'broken' }), save)
})
