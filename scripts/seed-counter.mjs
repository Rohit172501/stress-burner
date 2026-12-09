#!/usr/bin/env node
/**
 * Seed the real Stress Log counter with test events, through the public
 * endpoint (so they pass exactly the same validation as real ones).
 *
 *   node scripts/seed-counter.mjs https://<your-site>/api/counter 8
 *   node scripts/seed-counter.mjs https://<your-site>/api/counter 8 --dry-run
 *
 * Each event is only { method, language } — the same shape the app sends.
 * Seeded events are indistinguishable from real ones once stored, so keep the
 * count small (just past the warm-up threshold, WARM_THRESHOLD = 5) and only
 * do it deliberately at deploy time.
 */

const [url, countArg = '6', flag] = process.argv.slice(2)
const dryRun = flag === '--dry-run'

if (!url || !/^https?:\/\/.+\/api\/counter$/.test(url)) {
  console.error('Usage: node scripts/seed-counter.mjs <https://host/api/counter> [count] [--dry-run]')
  process.exit(1)
}
const count = Math.max(1, Math.min(50, Number(countArg) || 0))

const METHODS = ['shred', 'burn', 'launch']
const LANGUAGES = ['en', 'en', 'es', 'de', 'fr', 'ja', 'pt']
const pick = (list) => list[Math.floor(Math.random() * list.length)]

// Spaced out so every event lands in its own KV batch (~1s) and the seed stays
// well under the WAF rate-limit rule (DEPLOY.md: 6 POSTs per 10s per IP).
const GAP_MS = 3000

for (let i = 0; i < count; i++) {
  const event = { method: pick(METHODS), language: pick(LANGUAGES) }
  if (dryRun) {
    console.log(`[dry-run] ${i + 1}/${count}`, event)
    continue
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(event),
  })
  console.log(`${i + 1}/${count}`, event, res.status)
  if (!res.ok) {
    const hint = { 403: 'COUNTER_HOST is set: use the custom domain, not *.pages.dev', 429: 'rate limited: wait a minute and retry', 503: 'KV binding COUNTER is missing: add it and redeploy' }[res.status]
    console.error(`Stopped: HTTP ${res.status}${hint ? ` (${hint})` : ''}`)
    process.exit(1)
  }
  if (i < count - 1) await new Promise((r) => setTimeout(r, GAP_MS))
}

if (!dryRun) {
  // Writes are batched (~1s) and GETs cached (~5s) server-side: wait before reading back.
  await new Promise((r) => setTimeout(r, 7000))
  const snap = await (await fetch(url, { cache: 'no-store' })).json()
  console.log(`Counter total is now ~${snap.total} (approximate; KV may take up to a minute to agree everywhere)`)
}
