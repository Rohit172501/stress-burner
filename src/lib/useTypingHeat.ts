import { useCallback, useEffect, useRef, useState } from 'react'

const WINDOW_MS = 1500
/** ~8 characters a second is fast, frantic typing. */
const FAST_CPS = 8
const MAX_BOOST = 15

/**
 * A small, short-lived boost (0–15) while someone types fast, so the needle
 * twitches with the typing and settles back ~1.5s after they stop. It only
 * sees how many characters were added and when, never the text itself.
 */
export function useTypingHeat() {
  const [boost, setBoost] = useState(0)
  const events = useRef<{ t: number; n: number }[]>([])
  const timer = useRef(0)

  const stop = () => {
    window.clearInterval(timer.current)
    timer.current = 0
  }

  const tick = useCallback(() => {
    const now = performance.now()
    events.current = events.current.filter((e) => now - e.t < WINDOW_MS)
    const cps = events.current.reduce((s, e) => s + e.n, 0) / (WINDOW_MS / 1000)
    setBoost(Math.round(MAX_BOOST * Math.min(1, cps / FAST_CPS)))
    if (events.current.length === 0) stop()
  }, [])

  /** Call from the input handler with the number of characters just added. */
  const note = useCallback(
    (added: number) => {
      if (added <= 0 || added >= 40) return // deletions and pastes don't heat
      events.current.push({ t: performance.now(), n: added })
      tick()
      if (!timer.current) timer.current = window.setInterval(tick, 200)
    },
    [tick],
  )

  const reset = useCallback(() => {
    events.current = []
    stop()
    setBoost(0)
  }, [])

  useEffect(() => stop, [])

  return { boost, note, reset }
}
