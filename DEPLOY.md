# Deploying Stress Burner (Cloudflare Pages)

Static Vite build in `dist/` + one Pages Function (`functions/api/counter.ts`) + one KV namespace.
Nothing else: no database, no analytics, no third-party scripts.

| Setting | Value |
|---|---|
| Framework preset | None (or "Vite") |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (repo root) |
| Node version | `22` (pinned by `.node-version`; Vite 8 needs ≥ 20.19) |
| KV binding | `COUNTER` → your KV namespace |
| Env var (optional) | `COUNTER_HOST` = your custom domain, e.g. `stressburner.example` |

What ends up deployed:
- `dist/` — the app, plus `dist/_headers` (CSP, no-referrer, long cache for `/assets/*`).
- `functions/api/counter.ts` — compiled automatically by Pages; only `/api/counter` runs code.
- No `404.html`, so Pages serves `index.html` for unknown paths: `/privacy` works.

---

## 1. Create the KV namespace

Dashboard: **Storage & Databases → KV → Create namespace**. Create two:
- `stress-burner-counter` (production)
- `stress-burner-counter-preview` (preview deployments, so test traffic never touches real counts)

Or with the CLI (`npx wrangler login` first):

```sh
npx wrangler kv namespace create stress-burner-counter
npx wrangler kv namespace create stress-burner-counter-preview
```

## 2. Create the Pages project

### Option A — Git (recommended)

This folder is not a git repository yet. Create one and push it to GitHub/GitLab:

```sh
git init && git add -A && git commit -m "Stress Burner v1"
git branch -M main
git remote add origin <your-repo-url> && git push -u origin main
```

Then: **Workers & Pages → Create → Pages → Connect to Git** → pick the repo →
- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`
- Save and Deploy.

Every push to `main` deploys production; other branches get preview URLs.
(Production branch can be changed later under **Settings → Builds → Branch control**.)

### Option B — Direct upload (no git)

```sh
npx wrangler login
npx wrangler pages project create stress-burner --production-branch main
npm run build
npx wrangler pages deploy dist --project-name stress-burner --branch main
```

Run the deploy command from the repo root: wrangler picks up `functions/` from the current directory.

## 3. Bind KV as `COUNTER`

**Pages project → Settings → Bindings → Add → KV namespace**
- Variable name: `COUNTER`
- Production: `stress-burner-counter`
- Preview: `stress-burner-counter-preview`

Bindings apply to **new** deployments: redeploy afterwards
(**Deployments → … → Retry deployment**, or push a commit / rerun `wrangler pages deploy`).

If the binding is missing, `/api/counter` answers `503 {"error":"counter not configured"}`.
Nothing crashes: visitors see the Stress Log pill as **OFFLINE** with
"The counter can't be reached right now", and destroying text works as usual.

## 4. Custom domain + `COUNTER_HOST`

1. **Pages project → Custom domains → Set up a domain** (the domain's zone must be on Cloudflare
   for the rate-limit rule in step 5).
2. **Settings → Variables and Secrets → Add** (Production): `COUNTER_HOST` = the bare hostname,
   e.g. `stressburner.example`. Redeploy.

With `COUNTER_HOST` set, POSTs that arrive on any other hostname (the `*.pages.dev` alias,
preview URLs) get `403`. That matters because WAF rules only run on your own zone, so without
this an attacker could bypass the rate limit by posting to `*.pages.dev`.
Leave it unset on Preview so previews still work against the preview namespace.

## 5. Rate limiting

Two layers; neither puts IP handling in our code (the privacy page says our code never reads it).

**a) Cloudflare WAF rate-limiting rule (edge, per IP)** —
zone → **Security → WAF → Rate limiting rules → Create rule**:

- If incoming requests match (Edit expression):
  ```
  (http.host eq "stressburner.example" and http.request.uri.path eq "/api/counter" and http.request.method eq "POST")
  ```
- With the same characteristics: **IP**
- When rate exceeds: **6 requests per 10 seconds** (Free plan only allows a 10 s period)
  — on Pro+: **10 requests per 1 minute**
- Then take action: **Block**, for **10 seconds** (Free) / **1 minute** (Pro+)

A person can't trigger it: each destruction animation takes 2.7–3.2 s (≈ 3 POSTs per 10 s at most;
the 0.5 s reduced-motion path could reach ~6 only by hammering the button).

**b) In-function budget (IP-free, already in code)** — each Worker isolate accepts at most
120 POSTs per minute and never queues more than 200 unflushed events; beyond that it answers
`429` with `Retry-After: 60`. GETs are served from a 5 s in-memory cache to spare KV reads.

## 6. Seed (warm-up) — after the site is live

The Stress Log shows "standing by" lines until it has 5 events in the last 24 h.
Seed 6 real-shaped events (only `{ method, language }`, never text) through the public endpoint:

```sh
node scripts/seed-counter.mjs https://stressburner.example/api/counter 6 --dry-run   # preview
node scripts/seed-counter.mjs https://stressburner.example/api/counter 6
```

- Use the **custom domain** (with `COUNTER_HOST` set, `*.pages.dev` returns 403).
- It sends one event every 3 s (≈ 20 s total), staying under the rate-limit rule.
- Seeded events are indistinguishable from real ones once stored and count toward the total.
  Do it once, deliberately. Hourly detail ages out after 24 h; the total keeps them.
- It prints a clear hint on 403 / 429 / 503.

## 7. Post-deploy checks

```sh
D=https://stressburner.example

curl -s $D/api/counter                               # 200, JSON with total/hours/recent/now
curl -sI $D/ | grep -i -E "content-security|referrer-policy"
curl -s -o /dev/null -w "%{http_code}\n" -X POST -H "content-type: text/plain" -d x $D/api/counter   # 415
curl -s -o /dev/null -w "%{http_code}\n" -X POST -H "content-type: application/json" \
  -d '{"method":"burn","language":"en"}' https://<project>.pages.dev/api/counter                     # 403 if COUNTER_HOST set
```

In a browser (DevTools → Network, filter `api`):
1. Fresh visit, "Count my destroys" **off**: GETs only (on load, then every ~30 s while visible);
   destroy something → **no POST**, and a one-line "That one wasn't counted" hint appears.
2. Turn "Count my destroys" **on**.
3. Destroy something → one POST whose payload is exactly `{"method":"…","language":"…"}`.
4. Stress Log pill shows **LIVE**; before seeding it shows standing-by lines, after seeding normal lines.
5. `/privacy` and `/#privacy` open the privacy page; Console shows no CSP errors.

## Local, production-like run

```sh
npm run build
npx wrangler pages dev dist --kv COUNTER      # serves dist + the Function with a local KV
```

`npm run dev` uses an in-memory mock counter instead (`VITE_MOCK_SEED=12 npm run dev` to pre-load it).

## Limits worth knowing

- **KV free tier: 1,000 writes/day.** Writes are batched (≈ 1 per second per isolate under load),
  but a busy day can exceed that; extra writes fail and those events are dropped (counts are
  approximate by design). Workers Paid raises it to millions/month. Durable Objects would make
  counts exact if that ever matters.
- KV is eventually consistent: other locations may see new counts up to ~60 s later.
