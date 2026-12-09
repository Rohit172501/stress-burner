import {
  applyEvents,
  emptyState,
  isCounterSnapshot,
  parseCounterEvent,
  toSnapshot,
  type CounterEvent,
  type CounterSnapshot,
} from './counterProtocol'

/**
 * The only network surface of the app. The UI talks to `counter` and does not
 * care whether it is the real Pages Function or the in-memory dev mock.
 *
 * Callers must only use this when the user has opted in (CLAUDE.md).
 */
export interface CounterClient {
  readonly kind: 'remote' | 'mock'
  /** Sends exactly `{ method, language }`. */
  record(event: CounterEvent): Promise<void>
  snapshot(signal?: AbortSignal): Promise<CounterSnapshot>
}

const ENDPOINT = '/api/counter'

export function createRemoteCounter(endpoint = ENDPOINT): CounterClient {
  return {
    kind: 'remote',
    async record(event) {
      const safe = parseCounterEvent(event) // rebuilds the object: no extra fields can slip through
      if (!safe) return
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ method: safe.method, language: safe.language }),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        keepalive: true,
      })
      if (!res.ok) throw new Error(`counter: ${res.status}`)
    },
    async snapshot(signal) {
      const res = await fetch(endpoint, {
        signal,
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      })
      if (!res.ok) throw new Error(`counter: ${res.status}`)
      const data: unknown = await res.json()
      if (!isCounterSnapshot(data)) throw new Error('counter: bad snapshot')
      return data
    },
  }
}

/**
 * In-memory stand-in for local dev (`vite` doesn't run Pages Functions).
 * Starts EMPTY and only ever reflects this tab's own events — it never
 * invents activity, so nothing fake can be shown under a LIVE label.
 */
export function createMockCounter(seed: CounterEvent[] = []): CounterClient {
  let state = applyEvents(emptyState(), seed, Date.now())
  return {
    kind: 'mock',
    async record(event) {
      const safe = parseCounterEvent(event)
      if (safe) state = applyEvents(state, [safe], Date.now())
    },
    async snapshot() {
      return toSnapshot(state, Date.now())
    },
  }
}

/**
 * DEV ONLY: `VITE_MOCK_SEED=12 npm run dev` pre-loads the mock with N test
 * events so the warmed-up Stress Log can be checked locally. It is ignored in
 * production builds, so it can never put invented activity under LIVE.
 * (Seeding the real counter is done at deploy time: scripts/seed-counter.mjs.)
 */
function devSeed(): CounterEvent[] {
  if (!import.meta.env.DEV) return []
  const n = Math.min(Number(import.meta.env.VITE_MOCK_SEED) || 0, 500)
  const methods = ['shred', 'burn', 'launch'] as const
  const languages = ['en', 'es', 'en', 'de', 'ja', 'en'] as const
  return Array.from({ length: n }, (_, i) => ({ method: methods[i % 3], language: languages[i % 6] }))
}

/** `VITE_COUNTER=remote|mock` overrides; default is mock in dev, remote in builds. */
function pick(): CounterClient {
  const mode = import.meta.env.VITE_COUNTER ?? (import.meta.env.DEV ? 'mock' : 'remote')
  return mode === 'mock' ? createMockCounter(devSeed()) : createRemoteCounter()
}

export const counter: CounterClient = pick()
