import { LANGUAGE_NAMES, type CounterSnapshot, type HourBucket, type MethodId } from './counterProtocol'

/**
 * Everything the Stress Log can show, and where each line comes from.
 *
 * Three kinds of line, never mixed up (CLAUDE.md: "Filler lines must never be
 * presented as live user activity"):
 *  - `event`   a direct reading of real counter data
 *  - `status`  a statement about the machine itself ("standing by"); it says
 *              nothing about any person and is styled differently
 *  - `sample`  preview copy shown while sharing is off; labelled "sample"
 *
 * Tone: observational, anonymous, never quotes or paraphrases user text.
 */
export type LogIcon = 'person' | 'globe' | 'flame' | 'pulse' | 'trend'
export type LogKind = 'event' | 'status' | 'sample'

export interface LogItem {
  id: string
  kind: LogKind
  icon: LogIcon
  message: string
  /** Small line under the message: "sample", "just now", "last 3 hours"… */
  meta: string
}

export const SAMPLE_LOG: LogItem[] = [
  { id: 's1', kind: 'sample', icon: 'person', message: 'Someone just launched a rant', meta: 'sample' },
  { id: 's2', kind: 'sample', icon: 'globe', message: 'Spanish is leading this evening', meta: 'sample' },
  { id: 's3', kind: 'sample', icon: 'flame', message: 'Burn is the method of choice tonight', meta: 'sample' },
]

/**
 * Below this many events in the last 24 hours the log is "warming up": real
 * lines are still shown, but trend lines would be built on almost nothing,
 * so standing-by status lines fill the space instead.
 */
export const WARM_THRESHOLD = 5

const status = (id: string, message: string, meta = 'status'): LogItem => ({
  id: `status-${id}`,
  kind: 'status',
  icon: 'pulse',
  message,
  meta,
})

export const STATUS_CONNECTING: LogItem[] = [status('connecting', 'Stress Log is connecting…')]
export const STATUS_UNREACHABLE: LogItem[] = [
  status('unreachable', 'The counter can’t be reached right now', 'status · will retry'),
]

const PAST: Record<MethodId, string> = { shred: 'shredded', burn: 'burned', launch: 'launched' }
const NAME: Record<MethodId, string> = { shred: 'Shred', burn: 'Burn', launch: 'Launch' }
const MIN_FOR_TRENDS = 3

function partOfDay(d: Date): string {
  const h = d.getHours()
  if (h >= 5 && h < 12) return 'this morning'
  if (h >= 12 && h < 17) return 'this afternoon'
  if (h >= 17 && h < 22) return 'this evening'
  return 'tonight'
}

/** Key with the strictly highest count, or null if too few events or a tie. */
function leader<K extends string>(totals: Partial<Record<K, number>>): K | null {
  const ranked = (Object.entries(totals) as [K, number][]).sort((a, b) => b[1] - a[1])
  const [first, second] = ranked
  if (!first) return null
  const sum = ranked.reduce((n, [, c]) => n + c, 0)
  if (sum < MIN_FOR_TRENDS || (second && second[1] === first[1])) return null
  return first[0]
}

function sumBuckets<K extends string>(
  buckets: HourBucket[],
  pick: (b: HourBucket) => Partial<Record<K, number>>,
  keep: (k: K) => boolean = () => true,
): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = {}
  for (const b of buckets)
    for (const [k, n] of Object.entries(pick(b)) as [K, number][])
      if (keep(k)) out[k] = (out[k] ?? 0) + n
  return out
}

function latestLine(snap: CounterSnapshot): LogItem | null {
  const latest = snap.recent[0]
  if (!latest) return null
  const ago = Math.max(0, Math.floor(snap.now / 60_000) - latest.minute)
  const lang = LANGUAGE_NAMES[latest.language]
  return {
    id: `recent-${latest.minute}-${latest.method}-${latest.language}`,
    kind: 'event',
    icon: 'person',
    message: `Someone ${ago < 2 ? 'just ' : ''}${PAST[latest.method]} something${lang ? ` in ${lang}` : ''}`,
    meta: ago < 2 ? 'just now' : `${ago} min ago`,
  }
}

export const eventsLast24h = (snap: CounterSnapshot) => snap.hours.reduce((n, b) => n + b.count, 0)
export const isWarmingUp = (snap: CounterSnapshot) => eventsLast24h(snap) < WARM_THRESHOLD

/** Cold start: real lines if any, then calm statements about the machine. */
function warmingUpLog(snap: CounterSnapshot): LogItem[] {
  const n = eventsLast24h(snap)
  const latest = latestLine(snap)
  const lines =
    n === 0
      ? [
          status('standby', 'Stress Log is standing by'),
          status('first-burns', 'Waiting for the first burns of the day', 'status · last 24 hours'),
          status('warming', 'The machine is warming up…'),
        ]
      : [
          status('signals', 'First signals are coming through…', 'status · last 24 hours'),
          status('warming', 'The machine is warming up…'),
        ]
  return latest ? [latest, ...lines] : lines
}

/**
 * Turns an aggregate snapshot into Stress Log lines. Every `event` line is a
 * direct reading of real counts — no guessed details, never anything about
 * what was written. Small numbers stay vague.
 */
export function buildStressLog(snap: CounterSnapshot): LogItem[] {
  if (isWarmingUp(snap)) return warmingUpLog(snap)

  const items: LogItem[] = []
  const nowHour = Math.floor(snap.now / 3_600_000)

  const latest = latestLine(snap)
  if (latest) items.push(latest)

  const thisHour = snap.hours.find((b) => b.hour === nowHour)?.count ?? 0
  if (thisHour >= 2) {
    items.push({
      id: `hour-${nowHour}-${thisHour}`,
      kind: 'event',
      icon: 'pulse',
      message: `${thisHour.toLocaleString()} things went through the machine this hour`,
      meta: 'this hour',
    })
  }

  const lastThree = snap.hours.filter((b) => b.hour > nowHour - 3)
  const lang = leader(sumBuckets(lastThree, (b) => b.languages, (k) => k in LANGUAGE_NAMES))
  if (lang) {
    items.push({
      id: `lang-${lang}`,
      kind: 'event',
      icon: 'globe',
      message: `${LANGUAGE_NAMES[lang]} is leading ${partOfDay(new Date(snap.now))}`,
      meta: 'last 3 hours',
    })
  }

  const method = leader(sumBuckets(snap.hours, (b) => b.methods))
  if (method) {
    items.push({
      id: `method-${method}`,
      kind: 'event',
      icon: 'trend',
      message: `${NAME[method]} is currently the favourite method`,
      meta: 'last 24 hours',
    })
  }

  if (items.length === 0) items.push(status('quiet', 'The machine is quiet right now', 'status · last hour'))
  return items
}
