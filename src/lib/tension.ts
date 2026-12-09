export const MAX_CHARS = 500

export type TensionLevel = 'chill' | 'simmer' | 'boil' | 'critical'

export interface Tension {
  /** 0–100 */
  score: number
  level: TensionLevel
}

export const LEVEL_LABEL: Record<TensionLevel, string> = {
  chill: 'CHILL ZONE',
  simmer: 'SIMMERING',
  boil: 'BOILING',
  critical: 'CRITICAL',
}

/** Tailwind text color class per level (tokens from index.css @theme). */
export const LEVEL_TEXT: Record<TensionLevel, string> = {
  chill: 'text-signal',
  simmer: 'text-simmer',
  boil: 'text-boil',
  critical: 'text-critical',
}

export const LEVEL_BG: Record<TensionLevel, string> = {
  chill: 'bg-signal',
  simmer: 'bg-simmer',
  boil: 'bg-boil',
  critical: 'bg-critical',
}

/**
 * Pure heuristic: length + shouting (caps ratio) + exclamation marks.
 * Runs locally on every keystroke; the text never leaves this function.
 */
export function computeTension(text: string): Tension {
  const len = text.length
  const lengthScore = Math.min(len / MAX_CHARS, 1) * 40

  let upper = 0
  let letters = 0
  for (const ch of text) {
    const lower = ch.toLowerCase()
    const up = ch.toUpperCase()
    if (lower !== up) {
      letters++
      if (ch === up) upper++
    }
  }
  const capsScore = letters >= 5 ? (upper / letters) * 35 : 0

  const bangs = (text.match(/[!！¡]/g) ?? []).length
  const bangScore = Math.min(bangs / 6, 1) * 25

  const score = Math.round(Math.min(100, lengthScore + capsScore + bangScore))

  const level: TensionLevel =
    score < 25 ? 'chill' : score < 50 ? 'simmer' : score < 75 ? 'boil' : 'critical'

  return { score, level }
}
