import { Group, Object3D } from 'three'
import { Joint } from './sculpt.ts'
import { HeadBraid } from './headBraid.ts'
import { Drape } from './drape.ts'
import { Tendons } from './gauntlet.ts'
import { Expression } from './expression.ts'

export type Side = -1 | 1
export const sides = [-1, 1] as const

function socket(parent: Joint, name: string, x: number, y: number, z: number) {
  const o = new Object3D()
  o.name = name
  o.position.set(x / 100, y / 100, z / 100)
  parent.add(o)
  return o
}

export function buildRig() {
  const root = new Group()
  root.name = 'Íris'
  const bones: Joint[] = []
  const hip = new Joint('pelve', bones, root, 0, 93, 0)
  const back = new Joint('coluna', bones, hip, 0, 11, 0)
  const head = new Joint('pescoço', bones, back, 0, 43, -1.6)
  const blink = new Joint('olhos', bones, head, 0, 14.9, 0)
  const sight = new Joint('olhar', bones, blink, 0, 0, 0)
  const hood = new Joint('capuz', bones, head, 0, 15, 3.5)
  const scarf = [new Joint('faixa.0', bones, back, -10, 42, 9)]
  for (let i = 1; i < 6; i++) scarf.push(new Joint('faixa.' + i, bones, scarf[i - 1], 0, 0, 9))
  const limbs = sides.map(s => {
    const suffix = s === 1 ? '.D' : '.E'
    const thigh = new Joint('coxa' + suffix, bones, hip, 9.2 * s, 0, 0)
    const shin = new Joint('perna' + suffix, bones, thigh, 0, -43, 0)
    const knee = new Joint('joelho' + suffix, bones, thigh, 0, -43, 0)
    const boot = new Joint('bota' + suffix, bones, shin, 0, -41, 0)
    const sleeve = new Joint('braço' + suffix, bones, back, 20 * s, 35, 0)
    // A parallel shoulder joint only deforms the jacket. It is deliberately
    // outside the arm chain used for hand targets and ledge contacts.
    const clavicle = new Joint('clavícula' + suffix, bones, back, 20 * s, 35, 0)
    const cuff = new Joint('antebraço' + suffix, bones, sleeve, 0, -30, 0)
    const elbow = new Joint('cotovelo' + suffix, bones, sleeve, 0, -30, 0)
    const fold = new Joint('manga' + suffix, bones, sleeve, 0, -19.5, 0)
    const hand = new Joint('punho' + suffix, bones, cuff, 0, -26, 0)
    const fingers = new Joint('dedos' + suffix, bones, hand, 0, -8, 0)
    const braid = new Joint('trança' + suffix, bones, head, 8.2 * s, 13, -8.9)
    const brow = new Joint('sobrancelha' + suffix, bones, head, 0, 0, 0)
    return { s, thigh, shin, knee, boot, sleeve, clavicle, cuff, elbow, fold, hand, fingers, braid, brow }
  })
  const [l, r] = limbs
  const sockets = {
    leftFoot: socket(l.boot, 'leftFoot', 0, -9, -2),
    rightFoot: socket(r.boot, 'rightFoot', 0, -9, -2),
    leftHand: socket(l.hand, 'leftHand', 0, -6, 0),
    rightHand: socket(r.hand, 'rightHand', 0, -6, 0),
    head: socket(head, 'head', 0, 14, 0),
    chest: socket(back, 'chest', 0, 25, 0),
  }
  return { root, bones, hip, back, head, blink, sight, hood, limbs, sockets, scarf }
}

/** Hero and ghost share geometry. Their skin indices must always refer to
 * the same joints, even when an accessory is changed during a race. */
export function buildCharacter() {
  const rig=buildRig()
  const tail=new HeadBraid(rig),cloth=new Drape(rig)
  const hands=rig.limbs.map(limb=>new Tendons(rig.bones,limb))
  const expression=new Expression(rig)
  return {rig,tail,cloth,hands,expression}
}

export type Rig = ReturnType<typeof buildRig>
export type Limb = Rig['limbs'][number]
