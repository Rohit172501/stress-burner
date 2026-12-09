import type { LanguageCode } from './counterProtocol'

/**
 * Tiny, dependency-free language guess. Returns a short label, never anything
 * derived from the words themselves. Runs locally; only the label may leave
 * the browser (and only when the user has opted in).
 *
 * 1. Count letters per Unicode script; the dominant script wins.
 * 2. Han/kana → Japanese if any kana is present, otherwise Chinese.
 * 3. Cyrillic → Ukrainian / Russian by a few distinctive letters, else generic.
 * 4. Latin → score accent marks + a handful of very common words for
 *    en/es/pt/fr/de; a weak or tied score falls back to generic "latn".
 */

type Script =
  | 'latin' | 'cyrillic' | 'greek' | 'hebrew' | 'arabic'
  | 'devanagari' | 'thai' | 'hangul' | 'han' | 'kana'

function scriptOf(c: number): Script | null {
  if (c < 0x80) {
    const l = c | 0x20
    return l >= 0x61 && l <= 0x7a ? 'latin' : null
  }
  if (c >= 0xc0 && c <= 0x24f) return c === 0xd7 || c === 0xf7 ? null : 'latin'
  if (c >= 0x1e00 && c <= 0x1eff) return 'latin'
  if (c >= 0x370 && c <= 0x3ff) return 'greek'
  if (c >= 0x400 && c <= 0x52f) return 'cyrillic'
  if (c >= 0x590 && c <= 0x5ff) return 'hebrew'
  if ((c >= 0x600 && c <= 0x6ff) || (c >= 0x750 && c <= 0x77f)) return 'arabic'
  if (c >= 0x900 && c <= 0x97f) return 'devanagari'
  if (c >= 0xe00 && c <= 0xe7f) return 'thai'
  if ((c >= 0x1100 && c <= 0x11ff) || (c >= 0x3130 && c <= 0x318f) || (c >= 0xac00 && c <= 0xd7af))
    return 'hangul'
  if (c >= 0x3040 && c <= 0x30ff) return 'kana'
  if ((c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff))
    return 'han'
  return null
}

const SIMPLE: Partial<Record<Script, LanguageCode>> = {
  greek: 'el', hebrew: 'he', arabic: 'ar', devanagari: 'hi', thai: 'th', hangul: 'ko',
}

type LatinLang = 'en' | 'es' | 'pt' | 'fr' | 'de'

// Very common words per language. A word may appear in several lists (e.g.
// "que", "de"); it then counts 1/n toward each of the n languages, so shared
// words help without deciding on their own. Lists are deliberately everyday
// and rant-shaped: short texts without accents still need enough signal.
const WORD_LISTS: Record<LatinLang, string> = {
  en: "the and is it to of i you my me this that with why just not was have don't i'm can't it's " +
    'so a an are be been am do does did at on in for from all they them he she we our your ' +
    'what when how who again always never today work boss tired hate want need can will would ' +
    'everything nothing everyone nobody really very too much about because but if or no',
  es: 'el los las y pero muy estoy esto eso del una cuando porque hay tengo yo ' +
    'que de la en es por con para se me mi mis lo le les su al como mas más ya todo toda todos ' +
    'nada nadie hoy fue dia día este esta estos estas mal bien siempre nunca otra vez otro ' +
    'puedo quiero odio harto harta cansado cansada trabajo jefe tan sale no un son pues ' +
    'estar ser tiene hace hacer sin sobre también tambien así asi aquí aqui ahora qué mucho ' +
    'demasiado ni nos te tu tú él ella ellos solo sólo hasta donde dónde',
  pt: 'não o os um uma eu você muito estou isso com também tenho são ao ' +
    'que de da do das dos na no em é para por se me meu minha mais mas já tudo nada ninguém ' +
    'hoje foi dia este esta isto mal bem sempre nunca outra vez quero odeio cansado cansada ' +
    'trabalho chefe tão ele ela eles agora aqui ainda só sem sobre fazer ter está estão',
  fr: "le les et est je pas une mais très suis ça ce avec pour qui dans du elle tout j'ai c'est " +
    "que de la un des en au aux sur ne me mon ma mes plus rien personne aujourd'hui jour " +
    "toujours jamais encore fois veux déteste marre fatigué fatiguée travail patron si trop " +
    "il ils nous vous on fait faire être avoir sans comme",
  de: 'der die das und ist ich nicht ein eine mit auf sie wir aber sehr mein mich mir auch ' +
    'zu den dem des im in es du er was wie warum wann immer nie heute wieder schon noch ' +
    'nur so alles nichts niemand arbeit chef müde hasse will kann habe hat sind war bin ' +
    'oder wenn dass weil zu viel',
}

let words: Map<string, LatinLang[]> | null = null
function wordTable(): Map<string, LatinLang[]> {
  if (!words) {
    words = new Map()
    for (const lang of Object.keys(WORD_LISTS) as LatinLang[])
      for (const w of WORD_LISTS[lang].split(' ').filter(Boolean)) {
        const langs = words.get(w) ?? []
        if (!langs.includes(lang)) langs.push(lang)
        words.set(w, langs)
      }
  }
  return words
}

// [pattern, language, weight per hit]; hits are capped so one accent can't dominate.
const MARKS: [RegExp, LatinLang, number][] = [
  [/[ñ¿¡]/g, 'es', 3],
  [/[ãõ]/g, 'pt', 3],
  [/ß/g, 'de', 3],
  [/[äöü]/g, 'de', 2],
  [/ç/g, 'pt', 1],
  [/[çèêëàâîïôûùœ]/g, 'fr', 1],
  [/[áéíóú]/g, 'es', 0.5],
  [/[áéíóúâêô]/g, 'pt', 0.5],
]

function latinLanguage(text: string): LanguageCode {
  const s = text.toLowerCase().replace(/’/g, "'")
  const score: Record<LatinLang, number> = { en: 0, es: 0, pt: 0, fr: 0, de: 0 }

  for (const [re, lang, weight] of MARKS) {
    const hits = s.match(re)?.length ?? 0
    score[lang] += Math.min(hits, 3) * weight
  }
  const table = wordTable()
  for (const token of s.match(/[\p{L}']+/gu) ?? []) {
    const langs = table.get(token)
    if (langs) for (const lang of langs) score[lang] += 1 / langs.length
  }

  const ranked = (Object.entries(score) as [LatinLang, number][]).sort((a, b) => b[1] - a[1])
  const [best, second] = ranked
  return best[1] >= 1 && best[1] > second[1] ? best[0] : 'latn'
}

export function detectLanguage(text: string): LanguageCode {
  const sample = text.slice(0, 600)
  const counts: Partial<Record<Script, number>> = {}
  for (const ch of sample) {
    const s = scriptOf(ch.codePointAt(0) ?? 0)
    if (s) counts[s] = (counts[s] ?? 0) + 1
  }

  // One CJK/Hangul character carries roughly a word, so weight them up against alphabets.
  const kana = counts.kana ?? 0
  const groups: [Script | 'cjk', number][] = [
    ['latin', counts.latin ?? 0],
    ['cyrillic', counts.cyrillic ?? 0],
    ['greek', counts.greek ?? 0],
    ['hebrew', counts.hebrew ?? 0],
    ['arabic', counts.arabic ?? 0],
    ['devanagari', counts.devanagari ?? 0],
    ['thai', counts.thai ?? 0],
    ['hangul', (counts.hangul ?? 0) * 2],
    ['cjk', ((counts.han ?? 0) + kana) * 2],
  ]
  let top: (typeof groups)[number] = ['latin', 0]
  for (const g of groups) if (g[1] > top[1]) top = g
  if (top[1] === 0) return 'und'

  switch (top[0]) {
    case 'cjk':
      return kana > 0 ? 'ja' : 'zh'
    case 'cyrillic':
      if (/[іїєґ]/i.test(sample)) return 'uk'
      if (/[ыэъё]/i.test(sample)) return 'ru'
      return 'cyrl'
    case 'latin':
      return latinLanguage(sample)
    default:
      return SIMPLE[top[0]] ?? 'und'
  }
}
