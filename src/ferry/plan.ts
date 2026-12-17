import { Vector3 } from 'three'

/** A double-ended ferry travels along X. Local X and Z are relative to the
 * centre of the hull. All heights, including the water contact, are world Y. */
export const ferryPlan = {
  name: 'Barca Luz da Maré',
  west: -59, east: 30.2, z: 217.8,
  halfLength: 10, halfWidth: 3.6,
  water: -2.5, rescue: -.9, deck: 1.61, roof: 4.68,
  dwell: 6.5, journey: 18.5,
} as const

export interface FerryPart {
  kind: 'rescue' | 'deck' | 'roof' | 'step'
  min: Vector3
  max: Vector3
}

const { water, rescue, deck, roof, halfLength: l, halfWidth: w } = ferryPlan
export const ferryParts: FerryPart[] = []

function part(kind: FerryPart['kind'], a: number, b: number, c: number, d: number, y: number) {
  ferryParts.push({ kind, min: new Vector3(a, water, c), max: new Vector3(b, y, d) })
}

// The walkway facing the freighter reaches the very end of the cabin.
// Walk through either landing or board the low swim platform from the bay.
part('rescue', -l, -8, -w, w, rescue)
part('deck', -8, l, -w, -1.5, deck)
part('deck', -8, 1, -1.5, 1.5, deck)
part('deck', -2.5, -1, 1.5, w, deck)
part('roof', 1, l, -1.5, 1.5, roof)
part('roof', 5.5, l, 1.5, w, roof)

function steps(x: number, low: number, high: number, count: number) {
  for (let i = 1; i <= count; i++) {
    const edge = x + i * .5
    part('step', edge - .5, edge, 1.5, w, i === count ? high : low + (high - low) * i / count)
  }
}
steps(-8, rescue, deck, 11)
steps(-1, deck, roof, 13)
