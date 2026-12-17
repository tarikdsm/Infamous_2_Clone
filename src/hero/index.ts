import type { Hero } from '../contracts.ts'
import { buildCharacter } from './rig.ts'
import { Sculpt } from './sculpt.ts'
import { capuz, covered, portrait } from './portrait.ts'
import { face } from './face.ts'
import { trancas, lenco, visor } from './headStyles.ts'
import { outfit } from './outfit.ts'
import { limbs } from './limbs.ts'
import { gauntlet } from './gauntlet.ts'
import { animate } from './motion.ts'

export function createHero(): Hero {
  const {rig,tail,cloth,hands,expression}=buildCharacter()
  const sculpt = new Sculpt()
  portrait(sculpt, rig)
  outfit(sculpt, rig, cloth)
  for (const limb of rig.limbs) limbs(sculpt, limb,rig.hip)
  for (const hand of hands) gauntlet(sculpt,hand)
  const heads={capuz:new Sculpt(),trancas:new Sculpt(),lenco:new Sculpt(),visor:new Sculpt()}
  capuz(heads.capuz,rig)
  trancas(heads.trancas,rig,tail,cloth.roll)
  lenco(heads.lenco,rig,cloth.roll)
  visor(heads.visor,rig,cloth.roll)
  const faces={mascara:new Sculpt(),livre:new Sculpt(),filtro:new Sculpt()}
  covered(faces.mascara,rig,false)
  covered(faces.filtro,rig,true)
  face(faces.livre,rig,expression)
  const skin = sculpt.finish(rig.root,rig.bones,heads,faces)
  const pose = animate(rig, skin.energy)
  let headStyle:Hero['headStyle']='capuz'
  let faceStyle:Hero['faceStyle']='mascara'
  const setHeadStyle:Hero['setHeadStyle']=id=>{
    if(id===headStyle || !Object.hasOwn(heads,id))return
    skin.setHeadStyle(id)
    headStyle=id
  }
  const setFaceStyle:Hero['setFaceStyle']=id=>{
    if(id===faceStyle || !Object.hasOwn(faces,id))return
    skin.setFaceStyle(id)
    faceStyle=id
  }
  const update: Hero['update'] = (dt,state)=>{
    skin.dusk.value=state.dusk ?? 0
    skin.wet.value=Math.max(0,Math.min(1,state.storm ?? 0))
    pose(dt,state)
    skin.gaze.copy(rig.sight.position).z=rig.blink.scale.y
    tail.update(dt,state,headStyle==='trancas')
    cloth.update(dt,state)
    for(const hand of hands)hand.update()
    expression.update(dt,state,faceStyle==='livre')
  }
  return { root: rig.root, sockets: rig.sockets, update, setHeadStyle,setFaceStyle,
    get headStyle(){return headStyle},
    get faceStyle(){return faceStyle},
    setPalette: skin.setPalette, setPattern: skin.setPattern, dispose: skin.dispose }
}
