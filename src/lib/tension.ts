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

export const levelOf = (score: number): TensionLevel =>
  score < 25 ? 'chill' : score < 50 ? 'simmer' : score < 75 ? 'boil' : 'critical'

/**
 * Frustration words in the languages the detector knows. Matched as whole
 * words, locally, only to move the needle — never stored, sent or shown.
 */
const HEAT_WORDS = new Set(
  (
    // en
    'hate hated hating sick tired exhausted angry mad furious annoyed annoying stupid idiot idiots ' +
    'worst awful terrible horrible useless ugh argh wtf damn hell crap shit fuck fucking pissed done ' +
    'enough stressed stress fed ridiculous nightmare cant can\'t never always again ' +
    // es
    'odio harto harta cansado cansada estres estrés enojado enojada furioso furiosa idiota estupido ' +
    'estúpido peor horrible terrible mierda maldito maldita joder basta nunca siempre ' +
    // pt
    'odeio cansado chato chata raiva merda droga pior horrível saco ' +
    // fr
    'déteste marre fatigué fatiguée nul nulle pire horrible putain merde énervé énervée ' +
    // de
    'hasse müde wütend genervt nervt scheiße scheisse schlimm schrecklich mist blöd'
  ).split(' '),
)

/**
 * Pure heuristic, 0–100. Tuned so an ordinary rant reads SIMMERING and a
 * shouted one climbs fast:
 *  - length (saturating: the first sentences count most)        up to 35
 *  - shouting: share of capital letters                         up to 30
 *  - frustration words                                          up to 21
 *  - ! and ? marks                                              up to 12
 *  - stretched letters / marks ("nooooo", "!!!")                up to 7
 * Runs locally on every keystroke; the text never leaves this function.
 */
export function computeTension(text: string): Tension {
  const len = text.trim().length
  if (len === 0) return { score: 0, level: 'chill' }

  const lengthScore = 35 * Math.min(1, Math.sqrt(len / 200))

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
  const capsScore = letters >= 4 ? 30 * Math.min(1, (upper / letters) * 1.25) : 0

  let heat = 0
  for (const w of text.toLowerCase().match(/[\p{L}']+/gu) ?? []) if (HEAT_WORDS.has(w)) heat++
  const wordScore = Math.min(heat * 7, 21)

  const marks = (text.match(/[!！¡?？¿]/g) ?? []).length
  const markScore = Math.min(marks / 4, 1) * 12

  const stretched = (text.match(/(\p{L}|!|\?)\1{2,}/gu) ?? []).length
  const stretchScore = Math.min(stretched * 3.5, 7)

  const score = Math.round(Math.min(100, lengthScore + capsScore + wordScore + markScore + stretchScore))
  return { score, level: levelOf(score) }
}
