# Stress Burner

**Type it. Destroy it. Leave no traces.**

A single-page, privacy-first stress-relief toy.  
Type your tension → choose how to destroy it → feel a little lighter.

This is a **stress-relief toy**, not therapy.

---

## Core Rules (Do Not Break)

- Typed text must **never** be sent to `fetch`, `localStorage`, analytics, crash reports, or any server.
- The only data that may leave the browser (and only if the user opts in) is: `{ method: "shred" | "burn" | "launch", language: string }`.
- Once a destruction animation finishes, the text must be cleared from memory and from the DOM.
- Never log or display the actual content of what someone typed in the Stress Log (activity feed).

---

## Tone & Copy Rules

- Calm, dry, slightly mechanical. Never clinical or therapeutic.
- Do not present the app as therapy, mental health support, or a crisis tool.
- Stress Log messages must stay observational and anonymous (e.g. “Someone just shredded a rant”, “Spanish is leading this evening”).
- Never quote or paraphrase user text.

---

## Animation Rules

- Always respect `prefers-reduced-motion`.
- Each destruction effect should run for a fixed short duration (2–4 seconds), then clean up its canvas and particles.
- Target 60fps on mid-range phones.
- Keep particle counts reasonable.

---

## Audio Rules

- Start the `AudioContext` only after the first user click/tap (browser autoplay policy).
- Remember the mute setting between visits using `localStorage`.
- Provide a clearly visible mute toggle.

---

## Technical Decisions

- **Language detection**: Lightweight script + common-language heuristic, no library. See *Language Detection* below.
- **Activity counter**: Use Cloudflare KV with simple batching for now (approximate counts are acceptable). We can upgrade to Durable Objects later if needed.
- **Stack**: React + Vite + TypeScript + Tailwind + Motion + Web Audio API.
- **Destruction effects**: Custom Canvas 2D code in `src/effects/` (no particle libraries). Each effect samples the text's own pixels and owns its canvas, particle caps and cleanup.

---

## Commands

- `npm run dev` — start development server
- `npm run build` — production build
- `npm run lint` — lint with oxlint
- Deploy: see `DEPLOY.md` (Cloudflare Pages, KV binding `COUNTER`, optional `COUNTER_HOST`, WAF rate-limit rule, seeding)

---

## Suggested Folder Structure

```
src/
  components/     # Terminal, TensionMeter, MethodPicker, StressLog, MuteToggle, PrivacyDialog (/#privacy, /privacy)
  effects/        # shred.ts, burn.ts, launch.ts (each owns its canvas + cleanup)
  audio/          # engine.ts (AudioContext unlock, mute), sounds.ts
  lib/            # detectScript.ts, tension.ts, reducedMotion.ts
functions/
  api/counter.ts  # Cloudflare Pages Function + KV binding
```

---

## Language Detection

Use a lightweight client-side heuristic (no library):
- Detect script (Latin, Cyrillic, CJK, Arabic, etc.)
- For Latin-script text, use special characters (ñ, ¿, ß, ç, å…) and a small set of very common words to distinguish major languages (Spanish, Portuguese, French, German, etc.)
- Japanese can be distinguished from Chinese by the presence of kana.

---

## Stress Log (Activity Feed) & Opt-in

- Opt-in toggle starts **off**.
- Preference can be stored in `localStorage`.
- Everyone can view the live Stress Log (read-only GETs of aggregate counts; nothing about the visitor is sent).
- Only opted-in users ("Count my destroys") send `{ method, language }` to the counter.
- The feed may show a mix of real events and carefully written filler lines.
- Filler lines must never be presented as live user activity.
- Two kinds of line (`src/lib/stressLog.ts`): `event` (real counter data) and `status` (statements about the machine, e.g. "Stress Log is standing by"; styled with dashed borders). No sample or filler lines.
- Cold start: below `WARM_THRESHOLD` events in 24h the log shows status lines instead of trends. Seed the real counter only deliberately, at deploy time, with `scripts/seed-counter.mjs`.

---

## Disclaimer

Stress Burner is a fun digital toy for everyday friction.  
It is **not** a mental health tool, crisis service, or therapy.
