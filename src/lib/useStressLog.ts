import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { counter } from './counter'
import type { CounterSnapshot } from './counterProtocol'
import { buildStressLog, isWarmingUp, STATUS_CONNECTING, STATUS_UNREACHABLE, type LogItem } from './stressLog'

/** connecting = no answer yet; offline = the counter didn't answer (last data is kept if we had any). */
export type LogStatus = 'connecting' | 'live' | 'offline'

export interface StressLogState {
  status: LogStatus
  items: LogItem[]
  /** Real all-time total, or null when we have no data. */
  total: number | null
  /** Live data exists but is below the warm-up threshold. */
  warmingUp: boolean
  /** Re-fetch shortly (used after recording an event). */
  refreshSoon: () => void
}

const POLL_MS = 30_000
/** The Function batches writes for ~1s; give it a moment before re-reading. */
const AFTER_RECORD_MS = 2_000

/**
 * The Stress Log is visible to everyone: this hook only READS the shared
 * aggregate counts (a GET with no body, no cookies, no referrer). It never
 * sends anything about the visitor; adding an event is a separate, opt-in
 * call in App (CLAUDE.md: only opted-in users send { method, language }).
 */
export function useStressLog(): StressLogState {
  const [snapshot, setSnapshot] = useState<CounterSnapshot | null>(null)
  const [status, setStatus] = useState<LogStatus>('connecting')
  const loadRef = useRef<() => void>(() => {})

  useEffect(() => {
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
    }
  }, [])

  const refreshSoon = useCallback(() => loadRef.current(), [])
  const liveItems = useMemo(() => (snapshot ? buildStressLog(snapshot) : null), [snapshot])

  if (!snapshot || !liveItems) {
    // No data yet: say so plainly. Never fall back to invented lines.
    const items = status === 'offline' ? STATUS_UNREACHABLE : STATUS_CONNECTING
    return { status, items, total: null, warmingUp: false, refreshSoon }
  }
  return { status, items: liveItems, total: snapshot.total, warmingUp: isWarmingUp(snapshot), refreshSoon }
}
