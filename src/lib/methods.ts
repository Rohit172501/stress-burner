import type { MethodId } from './counterProtocol'

export type Method = MethodId

export interface MethodConfig {
  id: Method
  label: string
  tagline: string
  busyLabel: string
  /** Tailwind classes: gradient, border, glow */
  surface: string
}

export const METHODS: MethodConfig[] = [
  {
    id: 'shred',
    label: 'SHRED',
    tagline: 'Break it down.',
    busyLabel: 'SHREDDING…',
    surface:
      'from-shred-top to-shred-bot border-shred-edge/70 shadow-[0_0_24px_-6px_var(--color-shred-top)]',
  },
  {
    id: 'burn',
    label: 'BURN',
    tagline: 'Incinerate it.',
    busyLabel: 'BURNING…',
    surface:
      'from-burn-top to-burn-bot border-burn-edge/70 shadow-[0_0_24px_-6px_var(--color-burn-top)]',
  },
  {
    id: 'launch',
    label: 'LAUNCH',
    tagline: 'Send it into the void.',
    busyLabel: 'LAUNCHING…',
    surface:
      'from-launch-top to-launch-bot border-launch-edge/70 shadow-[0_0_24px_-6px_var(--color-launch-top)]',
  },
]
