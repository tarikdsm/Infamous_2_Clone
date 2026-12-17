import type { Hero } from '../contracts.ts'
import { buildRig } from './rig.ts'
import { Sculpt } from './sculpt.ts'
import { portrait } from './portrait.ts'
import { outfit } from './outfit.ts'
import { limbs } from './limbs.ts'
import { animate } from './motion.ts'

export function createHero(): Hero {
  const rig = buildRig()
  const sculpt = new Sculpt()
  portrait(sculpt, rig)
  outfit(sculpt, rig)
  for (const limb of rig.limbs) limbs(sculpt, limb)
  const skin = sculpt.finish(rig.root, rig.bones)
  const pose = animate(rig, skin.energy)
  const update: Hero['update'] = (dt,state)=>{
    skin.dusk.value=state.dusk ?? 0
    pose(dt,state)
  }
  return { root: rig.root, sockets: rig.sockets, update, setPalette: skin.setPalette, setPattern: skin.setPattern, dispose: skin.dispose }
}
