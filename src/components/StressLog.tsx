import { useEffect, useId, useState, type ComponentType, type SVGProps } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { LogIcon, LogItem } from '../lib/stressLog'
import type { LogSource, LogStatus } from '../lib/useStressLog'
import { Flame, Globe, Person, Pulse, Refresh, Trend } from './icons'
import { linkClass } from './Footer'
import { Toggle } from './Toggle'

const LOG_ICONS: Record<LogIcon, ComponentType<SVGProps<SVGSVGElement>>> = {
  person: Person,
  globe: Globe,
  flame: Flame,
  pulse: Pulse,
  trend: Trend,
}

interface StressLogProps {
  items: LogItem[]
  /** "sample" = preview copy; must never be presented as live. */
  source: LogSource
  status: LogStatus
  /** null while not showing live data. */
  total: number | null
  warmingUp: boolean
  optIn: boolean
  onOptInChange: (next: boolean) => void
}

const PILL_LABEL: Record<LogStatus, string> = {
  off: 'PREVIEW',
  connecting: 'CONNECTING',
  live: 'LIVE',
  offline: 'OFFLINE',
}

const PILL_SPOKEN: Record<LogStatus, string> = {
  off: 'Preview: sample lines, sharing is off',
  connecting: 'Connecting to the counter',
  live: 'Live',
  offline: 'Offline: counter unreachable',
}

/** Green LIVE only when we are actually showing fresh counter data. */
function StatusPill({ source, status }: { source: LogSource; status: LogStatus }) {
  const live = source === 'live' && status === 'live'
  const shown: LogStatus = source === 'sample' ? 'off' : status
  return (
    // role="status" announces changes (PREVIEW → CONNECTING → LIVE) politely.
    <span
      role="status"
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-display text-sm font-semibold tracking-wider ${
        live ? 'border-signal/40 bg-signal/10 text-signal' : 'border-edge text-muted'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${
          live
            ? 'bg-signal shadow-[0_0_8px_var(--color-signal)]'
            : status === 'offline'
              ? 'bg-critical/80'
              : 'border border-muted bg-transparent'
        }`}
      />
      <span aria-hidden="true">{PILL_LABEL[shown]}</span>
      <span className="sr-only">Stress Log status: {PILL_SPOKEN[shown]}</span>
    </span>
  )
}

function LogCard({ item }: { item: LogItem }) {
  const Icon = LOG_ICONS[item.icon]
  const isStatus = item.kind === 'status'
  return (
    <li
      className={`flex items-center gap-3 rounded-lg border px-3 py-3 ${
        isStatus ? 'border-dashed border-edge bg-transparent' : 'border-edge bg-card'
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
          isStatus ? 'border-dashed border-edge text-muted' : 'border-edge bg-[#2a3037] text-ink/85'
        }`}
      >
        <Icon className="h-6 w-6" />
      </span>
      <span className="min-w-0">
        <span className={`block line-clamp-2 text-[15px] leading-snug ${isStatus ? 'text-ink/80' : 'text-ink'}`}>
          {item.message}
        </span>
        <span className="block text-xs text-muted">
          <span aria-hidden="true">• </span>
          {item.meta}
        </span>
      </span>
    </li>
  )
}

function totalNote(source: LogSource, status: LogStatus, warmingUp: boolean): string {
  if (source === 'sample') return 'Shown when sharing is on'
  if (status === 'offline') return 'Counter unreachable'
  if (status === 'connecting') return 'Connecting…'
  return warmingUp ? 'Warming up · approximate' : 'Approximate · all methods'
}

/** Desktop right-hand panel. */
export function StressLogPanel({ items, source, status, total, warmingUp, optIn, onOptInChange }: StressLogProps) {
  const headingId = useId()
  return (
    <aside
      aria-labelledby={headingId}
      className="hidden flex-col rounded-xl border border-edge bg-panel p-5 lg:flex"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-wide">
          <Pulse className="h-6 w-6 text-muted" />
          STRESS LOG
        </h2>
        <StatusPill source={source} status={status} />
      </div>

      <ul aria-label="Log lines" className="mt-4 space-y-3">
        {items.slice(0, 3).map((item) => (
          <LogCard key={item.id} item={item} />
        ))}
      </ul>

      <div className="my-5 flex items-center gap-3 text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-edge" />
        <Refresh className="h-5 w-5" />
        <span className="h-px flex-1 bg-edge" />
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p className="font-display text-base font-semibold tracking-wide text-ink/85">TOTAL BURNS (ALL TIME)</p>
          <p className="mt-1 font-display text-5xl font-semibold tabular-nums">
            {total === null ? (
              <>
                <span aria-hidden="true" className="text-muted/70">———</span>
                <span className="sr-only">Not available</span>
              </>
            ) : (
              total.toLocaleString()
            )}
          </p>
          <p className="mt-1 text-sm text-muted">{totalNote(source, status, warmingUp)}</p>
        </div>
        <Trend className="mb-3 h-14 w-14 text-ink/60" />
      </div>

      <div className="mt-auto border-t border-edge pt-4">
        <Toggle
          checked={optIn}
          onChange={onOptInChange}
          label="Share anonymous activity"
          description="Shares only method + language. Never your text."
        />
        <a href="#privacy" className={`${linkClass} mt-2 inline-block text-xs`}>
          What exactly is shared?
        </a>
      </div>
    </aside>
  )
}

const ROTATE_MS = 5000

/**
 * Mobile bottom strip: one line at a time, rotating every 5s. Rotation pauses
 * while the strip is hovered or focused, and a tap shows the next line. Screen
 * readers get the full list instead of the rotating copy.
 */
export function StressLogStrip({ items, source, status }: Pick<StressLogProps, 'items' | 'source' | 'status'>) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const many = items.length > 1

  useEffect(() => {
    if (!many || paused) return
    const id = window.setInterval(() => setIndex((i) => i + 1), ROTATE_MS)
    return () => window.clearInterval(id)
  }, [many, paused, index])

  const item = items[index % items.length]
  if (!item) return null
  const Icon = LOG_ICONS[item.icon]

  const visual = (
    <>
      <Icon aria-hidden="true" className="h-6 w-6 shrink-0 text-muted" />
      <span aria-hidden="true" className="min-w-0 flex-1 overflow-hidden text-left">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={item.id}
            className="block"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <span className={`block line-clamp-2 text-[15px] leading-snug ${item.kind === 'status' ? 'text-ink/80' : 'text-ink'}`}>
              {item.message}
            </span>
            <span className="block text-xs text-muted">• {item.meta}</span>
          </motion.span>
        </AnimatePresence>
      </span>
    </>
  )

  return (
    <aside
      aria-label="Stress Log"
      className="sticky bottom-3 z-10 flex items-center gap-3 rounded-xl border border-edge bg-panel/95 py-2.5 pr-3 pl-2 shadow-[0_-8px_30px_rgb(0_0_0/0.5)] backdrop-blur lg:hidden"
    >
      <ul className="sr-only">
        {items.map((it) => (
          <li key={it.id}>
            {it.message} ({it.meta})
          </li>
        ))}
      </ul>
      {many ? (
        <button
          type="button"
          onClick={() => setIndex((i) => i + 1)}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          aria-label="Show next Stress Log line"
          className="focus-ring flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 active:bg-card"
        >
          {visual}
        </button>
      ) : (
        <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-2">{visual}</div>
      )}
      <StatusPill source={source} status={status} />
    </aside>
  )
}
