/**
 * Cloudflare Pages Function: GET/POST /api/counter, backed by one KV key.
 *
 * POST accepts exactly `{ method, language }` (validated against fixed lists),
 * GET returns aggregate counts + a few minute-rounded recent events.
 * The client IP, cookies and user agent are never read, stored or logged.
 * The only headers looked at are Content-Type (to require JSON) and, if
 * COUNTER_HOST is set, the request's own hostname.
 *
 * KV has no atomic increment and allows ~1 write/sec per key, so writes are
 * batched per isolate: events queue in memory and one read-modify-write
 * flushes them. Concurrent isolates can overwrite each other, so totals are
 * approximate. That is fine for now (CLAUDE.md); Durable Objects can replace this.
 *
 * Flood protection is layered (see DEPLOY.md):
 *  1. a Cloudflare WAF rate-limiting rule on POST /api/counter (per IP, at
 *     Cloudflare's edge, so our code never sees the IP);
 *  2. here, an IP-free per-isolate budget: past it, POSTs get 429;
 *  3. optional COUNTER_HOST: POSTs on any other hostname (e.g. the
 *     *.pages.dev alias, which WAF rules don't cover) get 403.
 *
 * Bindings: KV namespace `COUNTER` (required; without it the endpoint answers
 * 503 and the app shows OFFLINE). Env var `COUNTER_HOST` (optional).
 */
import {
  applyEvents,
  emptyState,
  isCounterState,
  parseCounterEvent,
  toSnapshot,
  type CounterEvent,
  type CounterState,
} from '../../src/lib/counterProtocol.ts'

// Minimal local typings, so no @cloudflare/workers-types dependency is needed.
interface KVNamespace {
  get(key: string, type: 'json'): Promise<unknown>
  put(key: string, value: string): Promise<void>
}
interface Env {
  COUNTER?: KVNamespace
  COUNTER_HOST?: string
}
interface Context {
  request: Request
  env: Env
  waitUntil(promise: Promise<unknown>): void
}

const KEY = 'stats:v1'
const BATCH_MS = 1_000
const MAX_BODY = 256
/** Accepted POSTs per isolate per window. Far above real use, low enough to blunt a flood. */
const BUDGET = 120
const BUDGET_WINDOW_MS = 60_000
/** Never queue more than this many unflushed events. */
const MAX_PENDING = 200
/** GET answers are reused for a few seconds to spare KV reads. */
const READ_CACHE_MS = 5_000

let pending: CounterEvent[] = []
let flushing: Promise<void> | null = null
let windowStart = 0
let windowCount = 0
let cached: { at: number; state: CounterState } | null = null

async function load(kv: KVNamespace): Promise<CounterState> {
  const value = await kv.get(KEY, 'json')
  return isCounterState(value) ? value : emptyState()
}

async function drain(kv: KVNamespace): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, BATCH_MS))
  while (pending.length > 0) {
    const batch = pending
    pending = []
    try {
      const next = applyEvents(await load(kv), batch, Date.now())
      await kv.put(KEY, JSON.stringify(next))
      cached = { at: Date.now(), state: next }
    } catch {
      // Dropped batch: counts are approximate by design.
    }
  }
  // Runs synchronously after the last empty check, so no event can be stranded.
  flushing = null
}

function flush(kv: KVNamespace): Promise<void> {
  flushing ??= drain(kv)
  return flushing
}

/** IP-free budget: counts accepted POSTs in this isolate only. */
function overBudget(now: number): boolean {
  if (now - windowStart > BUDGET_WINDOW_MS) {
    windowStart = now
    windowCount = 0
  }
  return ++windowCount > BUDGET || pending.length >= MAX_PENDING
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra },
  })

const notConfigured = () => json({ error: 'counter not configured' }, 503)

export async function onRequestGet({ env }: Context): Promise<Response> {
  if (!env.COUNTER) return notConfigured()
  try {
    const now = Date.now()
    if (!cached || now - cached.at > READ_CACHE_MS) cached = { at: now, state: await load(env.COUNTER) }
    return json(toSnapshot(cached.state, now))
  } catch {
    return json({ error: 'unavailable' }, 503)
  }
}

export async function onRequestPost({ request, env, waitUntil }: Context): Promise<Response> {
  if (!env.COUNTER) return notConfigured()
  if (env.COUNTER_HOST && new URL(request.url).hostname !== env.COUNTER_HOST) {
    return json({ error: 'wrong host' }, 403)
  }
  // JSON only: a cross-origin page can't send this without a CORS preflight, which we never grant.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'expected application/json' }, 415)
  }
  const raw = await request.text()
  if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413)

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'bad json' }, 400)
  }
  const event = parseCounterEvent(body) // fresh object: only method + language survive
  if (!event) return json({ error: 'bad event' }, 400)

  if (overBudget(Date.now())) return json({ error: 'busy' }, 429, { 'retry-after': '60' })

  pending.push(event)
  waitUntil(flush(env.COUNTER))
  return new Response(null, { status: 204 })
}
