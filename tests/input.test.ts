import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Controls, padType, stick, worldMove } from '../src/input.ts'
import { readSave, writeSave } from '../src/save.ts'

function pad(id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index = 1) {
  return {
    id, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ value: 0, touched: false, pressed: false })),
  } as unknown as Gamepad
}

function attachControls(t: TestContext, initialFocus = true) {
  let focused = initialFocus
  const page = new EventTarget()
  const doc = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => focused })
  for (const [name, value] of [['window', page], ['document', doc]] as const) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
  const input = new Controls()
  input.attach(new EventTarget() as HTMLElement)
  t.after(() => input.dispose())
  return {
    input,
    focus(value: boolean) {
      focused = value
      page.dispatchEvent(new Event(value ? 'focus' : 'blur'))
    },
    hide(value: boolean) {
      doc.hidden = value
      doc.dispatchEvent(new Event('visibilitychange'))
    },
  }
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

test('a zona morta padrão mantém os limiares de movimento, câmera e troca de dispositivo', () => {
  const c = new Controls(), p = pad()
  const axes = p.axes as number[]
  assert.equal(c.deadzone, .15)
  assert.equal(c.lookDeadzone, .13)
  axes[0] = axes[3] = .18
  c.poll([p])
  assert.equal(c.device, 'keys')
  axes[3] = .19
  c.poll([p])
  assert.equal(c.device, 'ps')
  assert.equal(c.moveX, stick(.18, 0)[0])
  assert.equal(c.padLookY, stick(0, .19, .13)[1])
  axes[0] = .15
  axes[3] = .13
  c.poll([p])
  assert.equal(c.moveX, 0)
  assert.equal(c.padLookY, 0)
})

test('ajuste ao vivo filtra deriva radial no menu, no jogo e na câmera sem tomar o teclado', () => {
  const c = new Controls(), ps = pad(), xbox = pad('Xbox Wireless Controller', 0)
  const axes = ps.axes as number[]
  axes.splice(0, 4, .24, -.20, -.18, .24)
  c.poll([ps])
  assert.ok(c.menuX > 0 && c.menuY < 0 && c.padLookX < 0 && c.padLookY > 0)
  c.deadzone = .8
  assert.equal(c.deadzone, .35)
  assert.equal(c.lookDeadzone, .33)
  c.poll([ps])
  assert.deepEqual([c.menuX, c.menuY, c.padLookX, c.padLookY], [0, 0, 0, 0])
  c.setPlaying(true)
  c.poll([ps])
  assert.deepEqual([c.moveX, c.moveZ, c.padLookX, c.padLookY], [0, 0, 0, 0])
  c.key('KeyW', true)
  c.poll([ps])
  assert.equal(c.device, 'keys')
  assert.equal(c.moveZ, -1)
  Object.assign(xbox.buttons[0], { pressed: true })
  c.poll([xbox, ps])
  assert.equal(c.device, 'pad')
  Object.assign(xbox.buttons[0], { pressed: false })
  c.poll([xbox, ps])
  assert.equal(c.activePad, xbox)
  axes.splice(0, 4, .3, -.3, 0, .33)
  c.poll([xbox, ps])
  assert.equal(c.device, 'ps')
  assert.ok(c.moveX > 0 && c.moveZ === -c.moveX)
  assert.equal(c.padLookY, 0)
  axes.splice(0, 4, 0, -1, 1, 0)
  c.poll([ps])
  assert.deepEqual([c.moveZ, c.padLookX], [-1, 1])
  assert.equal(c.consumeTargetSwitch(), 1)
})

test('zona morta reduzida permite inclinação leve e um valor inválido volta ao padrão', () => {
  const c = new Controls(), p = pad()
  c.deadzone = -1
  assert.equal(c.deadzone, .05)
  assert.equal(c.lookDeadzone, .03)
  Object.assign(p.axes, [.1, 0, 0, -.1])
  c.poll([p])
  assert.equal(c.device, 'ps')
  assert.ok(c.moveX > 0 && c.padLookY < 0)
  c.deadzone = NaN
  c.poll([p])
  assert.equal(c.deadzone, .15)
  assert.deepEqual([c.moveX, c.padLookY], [0, 0])
})

test('todos os passos de calibração incluem o limite exato na zona de repouso', () => {
  const c = new Controls(), p = pad()
  for (let percent = 5; percent <= 35; percent++) {
    c.deadzone = percent / 100
    Object.assign(p.axes, [(percent + 3) / 100, 0, 0, 0])
    c.poll([p])
    assert.equal(c.device, 'keys', `troca de dispositivo a ${percent}%`)
    Object.assign(p.axes, [percent / 100, 0, 0, (percent - 2) / 100])
    c.poll([p])
    assert.equal(c.padLookY, 0, `câmera a ${percent}%`)
    assert.equal(stick(p.axes[0], 0, c.deadzone)[0], 0, `movimento a ${percent}%`)
  }
})

test('DualSense standard aceita L2 e R2 graduais ou digitais independentemente dos analógicos', () => {
  const c = new Controls(), p = pad()
  c.deadzone = .35
  const [l2, r2] = p.buttons.slice(6, 8)
  Object.assign(l2, { touched: true, value: .24 })
  Object.assign(r2, { touched: true, value: .06 })
  c.poll([p])
  assert.equal(c.device, 'keys')
  assert.ok(!c.held('aim') && !c.held('shoot'))
  Object.assign(l2, { value: .25 })
  c.poll([p])
  assert.ok(c.press('aim') && c.held('aim') && !c.held('shoot'))
  Object.assign(l2, { value: 1, pressed: true })
  Object.assign(r2, { value: .25 })
  c.poll([p])
  assert.ok(c.held('aim') && !c.press('aim') && c.press('shoot') && c.held('shoot'))
  Object.assign(l2, { value: 0, pressed: false })
  Object.assign(r2, { value: .9, pressed: true })
  c.poll([p])
  assert.ok(!c.held('aim') && c.held('shoot') && !c.press('shoot'))
  Object.assign(r2, { value: 0, pressed: false })
  c.poll([p])
  assert.ok(!c.held('shoot'))
  Object.assign(r2, { pressed: true })
  c.poll([p])
  assert.ok(c.press('shoot'))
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

test('alternar entre dois controles conectados mantém a partida e solta os comandos antigos', () => {
  const c = new Controls(), ps = pad(), xbox = pad('Xbox Wireless Controller', 0)
  const pads = [xbox, ps]
  let pauses = 0
  c.onDeviceLost = () => { pauses++ }
  c.setPlaying(true)
  Object.assign(ps.buttons[6], { value: .42 })
  Object.assign(ps.buttons[10], { pressed: true })
  ;(ps.axes as number[])[2] = .9
  c.poll(pads)
  assert.equal(c.device, 'ps')
  assert.ok(c.held('aim') && c.held('sprint'))
  // A lower slot number must not steal the controls during simultaneous input.
  Object.assign(xbox.buttons[0], { pressed: true })
  c.poll(pads)
  assert.equal(c.activePad, ps)
  Object.assign(ps.buttons[6], { value: 0 })
  Object.assign(ps.buttons[10], { pressed: false })
  ;(ps.axes as number[])[2] = 0
  ;(xbox.axes as number[])[1] = -1
  c.poll(pads)
  assert.equal(c.device, 'pad')
  assert.equal(c.moveZ, -1)
  assert.equal(c.consumeTargetSwitch(), 0)
  assert.ok(!c.held('aim') && !c.held('sprint') && !c.press('sprint'))
  assert.ok(c.press('jump'))
  c.poll(pads)
  assert.ok(!c.press('jump'))
  ;(xbox.axes as number[])[1] = 0
  Object.assign(xbox.buttons[0], { pressed: false })
  Object.assign(ps.buttons[7], { value: .4 })
  c.poll(pads)
  assert.equal(c.device, 'ps')
  assert.equal(c.moveZ, 0)
  assert.ok(!c.held('jump') && c.press('shoot'))
  c.poll([null, ps])
  assert.equal(pauses, 0)
})

test('desconectar o controle ativo pausa uma vez, sem confirmar com outro controle já pressionado', () => {
  const c = new Controls(), ps = pad(), xbox = pad('Xbox Wireless Controller', 0)
  let pauses = 0
  c.setPlaying(true)
  c.onDeviceLost = () => { pauses++; c.setPlaying(false) }
  Object.assign(xbox.buttons[7], { value: .46 })
  c.poll([xbox, ps])
  Object.assign(ps.buttons[0], { pressed: true })
  ;(ps.axes as number[])[1] = -1
  c.poll([xbox, ps])
  assert.equal(c.activePad, xbox)
  Object.assign(xbox, { connected: false })
  c.poll([xbox, ps])
  c.poll([null, ps])
  assert.equal(pauses, 1)
  assert.equal(c.menuY, 0)
  assert.ok(!c.held('shoot') && !c.press('shoot') && !c.press('jump'))
  Object.assign(ps.buttons[0], { pressed: false })
  ;(ps.axes as number[])[1] = 0
  c.poll([null, ps])
  Object.assign(ps.buttons[0], { pressed: true })
  c.poll([null, ps])
  assert.equal(c.device, 'ps')
  assert.ok(c.press('jump'))
  assert.equal(pauses, 1)
})

test('desligar o controle durante uso do teclado mantém o movimento e a tecla do modo foto', () => {
  const c = new Controls(), ps = pad()
  c.onDeviceLost = () => assert.fail('O jogador está usando o teclado')
  c.setPlaying(true)
  Object.assign(ps.buttons[6], { value: .42 })
  c.poll([null, ps])
  c.endTick()
  c.key('KeyW', true)
  c.key('F2', true)
  c.poll([])
  assert.equal(c.device, 'keys')
  assert.equal(c.moveZ, -1)
  assert.ok(c.press('photo'))
  assert.ok(!c.held('aim'))
})

test('janela visível sem foco não aceita comandos e a pausa exige um novo toque após o repouso', t => {
  const { input: c, focus } = attachControls(t)
  const ps = pad()
  let pauses = 0
  c.onBlur = () => { pauses++; c.setPlaying(false) }
  c.setPlaying(true)
  Object.assign(ps.buttons[7], { value: .6 })
  c.poll([ps])
  assert.ok(c.held('shoot'))
  focus(false)
  assert.equal(pauses, 1)
  assert.ok(!c.held('shoot') && !c.press('shoot'))
  Object.assign(ps.buttons[7], { value: 0 })
  c.poll([ps]) // Neutral while another window is active must not arm the menu.
  Object.assign(ps.buttons[0], { pressed: true })
  Object.assign(ps.axes, [0, -1, .95, 0])
  c.poll([ps])
  assert.ok(!c.press('jump') && !c.held('jump'))
  assert.deepEqual([c.menuY, c.padLookX, c.consumeTargetSwitch()], [0, 0, 0])
  focus(true)
  c.poll([ps])
  assert.ok(!c.press('jump') && !c.held('jump'))
  Object.assign(ps.buttons[0], { pressed: false })
  c.poll([ps])
  assert.equal(c.menuY, 0)
  Object.assign(ps.axes, [0, 0, 0, 0])
  c.poll([ps])
  Object.assign(ps.buttons[0], { pressed: true })
  c.poll([ps])
  assert.ok(c.press('jump') && !c.press('jump'))
})

test('a volta de uma aba oculta ignora confirmação e Options já pressionados fora do jogo', t => {
  const { input: c, hide, focus } = attachControls(t)
  const ps = pad()
  let pauses = 0
  c.onBlur = () => { pauses++; c.setPlaying(false) }
  c.setPlaying(true)
  c.poll([ps])
  hide(true)
  focus(false)
  assert.equal(pauses, 1)
  Object.assign(ps.buttons[0], { pressed: true })
  Object.assign(ps.buttons[9], { pressed: true })
  hide(false)
  c.poll([ps])
  assert.ok(!c.press('pause') && !c.press('jump'))
  focus(true)
  c.poll([ps])
  assert.ok(!c.press('pause') && !c.press('jump'))
  Object.assign(ps.buttons[0], { pressed: false })
  Object.assign(ps.buttons[9], { pressed: false })
  c.poll([ps])
  Object.assign(ps.buttons[9], { pressed: true })
  c.poll([ps])
  assert.ok(c.press('pause'))
})

test('perda do controle com a aba oculta mantém a pausa mesmo ao voltar com outro controle', t => {
  const { input: c, hide, focus } = attachControls(t)
  const ps = pad(), xbox = pad('Xbox Wireless Controller', 0)
  let losses = 0
  c.onDeviceLost = () => { losses++ }
  c.onBlur = () => c.setPlaying(false)
  c.setPlaying(true)
  Object.assign(ps.buttons[6], { value: .35 })
  c.poll([null, ps])
  focus(false)
  hide(true)
  Object.assign(xbox.buttons[0], { pressed: true })
  focus(true)
  c.poll([xbox, null])
  assert.ok(!c.press('jump'))
  hide(false)
  c.poll([xbox, null])
  assert.equal(losses, 1)
  assert.ok(!c.held('aim') && !c.press('jump'))
  Object.assign(xbox.buttons[0], { pressed: false })
  c.poll([xbox, null])
  Object.assign(xbox.buttons[0], { pressed: true })
  c.poll([xbox, null])
  assert.equal(c.device, 'pad')
  assert.ok(c.press('jump'))
  assert.equal(losses, 1)
})

test('o primeiro botão funciona ao iniciar com foco e ao voltar com o controle em repouso', t => {
  const { input: c, focus } = attachControls(t)
  const ps = pad()
  Object.assign(ps.buttons[0], { pressed: true })
  c.poll([ps])
  assert.ok(c.press('jump'))
  focus(false)
  Object.assign(ps.buttons[0], { pressed: false })
  focus(true)
  c.poll([ps])
  Object.assign(ps.buttons[0], { pressed: true })
  c.poll([ps])
  assert.ok(c.press('jump'))
})

test('carregar em segundo plano não inicia uma partida com botão já pressionado', t => {
  const { input: c, focus } = attachControls(t, false)
  const ps = pad()
  Object.assign(ps.buttons[0], { pressed: true })
  c.poll([ps])
  assert.ok(!c.press('jump'))
  focus(true)
  c.poll([ps])
  assert.ok(!c.press('jump'))
  Object.assign(ps.buttons[0], { pressed: false })
  c.poll([ps])
  Object.assign(ps.buttons[0], { pressed: true })
  c.poll([ps])
  assert.ok(c.press('jump'))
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
