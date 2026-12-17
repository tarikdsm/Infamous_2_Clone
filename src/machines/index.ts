import type { MachineKind, Machine, MachinePose } from '../contracts.ts'
import { Forge } from './forge.ts'
import { hunter } from './hunter.ts'
import { wasp } from './wasp.ts'
import { warden } from './warden.ts'
import type { Drive } from './parts.ts'

const models = { hunter, wasp, warden }
const names = { hunter: 'Rastreador', wasp: 'Vespa', warden: 'Bastião' }

function smooth(t: number) {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}

export function createMachine(kind: MachineKind): Machine {
  const f = new Forge(kind)
  f.root.name = names[kind]
  const model = models[kind](f)
  const { shell, frame, lights, dispose } = f.finish()
  const aperture = f.root.getObjectByName('abertura')!
  const state: Drive = {
    time: 0, phase: 0, rotor: 0, stride: 0, charge: 0, kick: 0, fall: 0, stun: 0, tremor: 0, hit: 0,
  }
  function update(dt: number, pose: MachinePose) {
    const { action, progress, speed, time, hit, health } = pose
    const fire = action === 'attack'
    const down = action === 'destroyed'
    state.time = time
    state.hit = hit
    state.fall = down ? smooth(progress * 1.15) : 0
    state.stun = action === 'stun' ? 1 - smooth((progress - 0.7) / 0.3) : 0
    state.stride = action === 'idle' ? Math.min(1, speed / 3) : 0
    if (state.stride) {
      const length = kind === 'warden' ? 1.48 : 1.68
      state.phase = (state.phase + dt * speed / (length * state.stride)) % 1
    }
    state.charge = action === 'windup' ? smooth(progress) : fire ? 1 - smooth(progress * 1.45) : 0
    state.rotor = (state.rotor + dt * (17 + 12 * state.charge) * (1 - state.fall)) % (Math.PI * 2)
    state.kick = fire ? Math.sin(Math.PI * progress ** 0.57) ** 2 : 0
    state.tremor = Math.sin(time * 51) * (state.stun * 0.09 + hit * 0.055)
    model.pose(state)
    const active = 1 - state.fall
    const pulse = Math.sin(time * 17) * (1 - health)
    const level = (1.08 + 0.25 * pulse + state.charge * 2.6 + state.kick * 4 - 0.72 * state.stun) * active
    const warning = state.charge + 0.7 * state.kick
    const diameter = 1 + 0.46 * warning - 0.58 * state.stun - 0.74 * state.fall
    aperture.scale.set(diameter, diameter, 1)
    lights.color.setRGB(level, level * (1 + 3.7 * warning), level * (1 + 5.8 * warning))
    shell.color.setScalar((0.62 + health * 0.38) * (1 - 0.42 * state.fall))
    shell.emissive.setRGB(hit * 1.7, hit * 0.84, hit * 0.6)
    frame.emissive.setRGB(hit * 0.85 + 0.024 * state.charge, hit * 0.35, hit * 0.26)
  }
  update(0, { time: 0, speed: 0, action: 'idle', progress: 0, health: 1, hit: 0 })
  return { root: f.root, muzzle: model.muzzle, update, dispose }
}
