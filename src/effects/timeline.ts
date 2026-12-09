/**
 * Key moments (seconds from the click) shared by the visual effects and their
 * sounds, so audio hits land on the frames they belong to.
 */

export const SHRED_T = {
  /** rollers grab the sheet */
  grab: 0.12,
  /** sheet has fully passed the blades; strips start dropping */
  feedEnd: 0.92,
  duration: 2.9,
} as const

export const BURN_T = {
  /** first pixels ignite */
  start: 0.12,
  /** time for the front to climb from bottom to top (plus ≤0.4s raggedness) */
  climb: 1.25,
  duration: 3.2,
} as const

export const LAUNCH_T = {
  /** brief stretch before the implosion */
  windUp: 0.12,
  /** text has collapsed into a point */
  implode: 0.5,
  /** liftoff */
  liftoff: 0.85,
  /** core has left the top of the screen */
  exit: 1.42,
  duration: 2.7,
} as const
