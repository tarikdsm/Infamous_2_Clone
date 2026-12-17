import type { HeroAction } from '../contracts.ts'

// Fractions and durations shared by the simulation and the visual pose.
// Every strike must reach the target on the same tick that applies damage.
export const contact=.42
export const durations: Readonly<Record<HeroAction, number>> = {
  punch: .345, kick: .49, shoot: .208, pulse: .52, land: .26, hit: .27, drain: .65,
}
