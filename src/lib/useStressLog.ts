import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { counter } from './counter'
import type { CounterSnapshot } from './counterProtocol'
import {
  buildStressLog,
  isWarmingUp,
  SAMPLE_LOG,
  STATUS_CONNECTING,
  STATUS_UNREACHABLE,
  type LogItem,
} from './stressLog'

/** sample = preview copy (sharing off); live = built from real counter data. */
export type LogSource = 'sample' | 'live'
/** off = not opted in (no network at all); offline = opted in but the counter didn't answer. */
export type LogStatus = 'off' | 'connecting' | 'live' | 'offline'

export interface StressLogState {
  source: LogSource
  status: LogStatus
  items: LogItem[]
  /** Real all-time total, or null when we have no live data. */
  total: number | null
  /** Live data exists but is below the warm-up threshold. */
  warmingUp: boolean
  /** Re-fetch shortly (used after recording an event). */
  refreshSoon: () => void
}

const POLL_MS = 30_000
/** The Worker batches writes for ~1s; give it a moment before re-reading. */
const AFTER_RECORD_MS = 2_000

/**
 * Stress Log data: live counter lines when opted in, preview lines otherwise.
 * While `enabled` is false this hook makes no network requests whatsoever.
 */
export function useStressLog(enabled: boolean): StressLogState {
  const [snapshot, setSnapshot] = useState<CounterSnapshot | null>(null)
  const [status, setStatus] = useState<LogStatus>('connecting')
  const loadRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (!enabled) return
    let alive = true
    let ctrl: AbortController | null = null
    let soon = 0

    const load = () => {
      if (document.visibilityState !== 'visible') return
      ctrl?.abort()
      const mine = (ctrl = new AbortController())
      counter.snapshot(mine.signal).then(
        (snap) => {
          if (!alive || mine.signal.aborted) return
          setSnapshot(snap)
          setStatus('live')
        },
        () => {
          if (alive && !mine.signal.aborted) setStatus('offline')
        },
      )
    }
    loadRef.current = () => {
      window.clearTimeout(soon)
      soon = window.setTimeout(load, counter.kind === 'mock' ? 0 : AFTER_RECORD_MS)
    }

    load()
    const poll = window.setInterval(load, POLL_MS)
    document.addEventListener('visibilitychange', load)
    return () => {
      alive = false
      ctrl?.abort()
      window.clearInterval(poll)
      window.clearTimeout(soon)
      document.removeEventListener('visibilitychange', load)
      loadRef.current = () => {}
      setSnapshot(null)
      setStatus('connecting')
    }
  }, [enabled])

  const refreshSoon = useCallback(() => loadRef.current(), [])
  const liveItems = useMemo(() => (snapshot ? buildStressLog(snapshot) : null), [snapshot])

  const base = { refreshSoon, total: null, warmingUp: false }
  if (!enabled) return { ...base, source: 'sample', status: 'off', items: SAMPLE_LOG }
  if (!snapshot || !liveItems) {
    // Opted in but no data yet: say so plainly rather than showing sample lines.
    const items = status === 'offline' ? STATUS_UNREACHABLE : STATUS_CONNECTING
    return { ...base, source: 'live', status, items }
  }
  return {
    ...base,
    source: 'live',
    status,
    items: liveItems,
    total: snapshot.total,
    warmingUp: isWarmingUp(snapshot),
  }
}
