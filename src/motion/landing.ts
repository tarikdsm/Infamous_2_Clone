/** Time between initial boot contact and the return to the running gait. */
export const rollDuration=.467

/** A glide touches down at 2.65 m/s. A full jump lands near 10.7 m/s.
 * Reserve the strongest compression and sound for a fall from a roof. */
export function landingWeight(speed:number) {
  const t=Math.max(0,Math.min(1,(speed-1)/24))
  return .13+.87*t*(1.54-.54*t)
}
