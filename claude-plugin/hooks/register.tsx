import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Meter, Method, Show } from '../types'

/*
 * Stress Burner for Claude Code.
 *
 * Privacy rules (same as the web app):
 *  - A /burn rant is masked out of the command before Claude Code records it, so
 *    it never enters the transcript, prompt history or any request to the model.
 *  - Panel text lives only in this module's memory and is dropped when its
 *    destruction ends. Never written to $.state, $.store, a file, a log or the network.
 *  - The meter and the heat nudge keep numbers only.
 *  - $.store holds one preference: whether sound is muted.
 */

// ---------------------------------------------------------------- timing (matches the web app)

const FRAME_MS = 80
const DURATION: Record<Method, number> = { shred: 2.9, burn: 3.2, launch: 2.7 }
const SHRED_T = { grab: 0.12, feedEnd: 0.92 }
const BURN_T = { start: 0.12, climb: 1.25 }
const LAUNCH_T = { windUp: 0.12, implode: 0.5, liftoff: 0.85, exit: 1.42 }
const framesOf = (m: Method) => Math.ceil((DURATION[m] * 1000) / FRAME_MS)
const END_FRAMES = 15 // "Gone." for 1.2 s

const STAGE_ROWS = 7
const MAX_LINES = 3
const MAX_WIDTH = 56

const METHODS: Record<Method, { verb: string; done: string; color: string }> = {
  burn: { verb: 'BURNING', done: 'Burned.', color: '#e0505c' },
  shred: { verb: 'SHREDDING', done: 'Shredded.', color: '#5b8fe0' },
  launch: { verb: 'LAUNCHING', done: 'Launched.', color: '#e0904a' },
}

const PAPER = '#e7e9ec'
const PANE = 'stress-burner'

// ---------------------------------------------------------------- state

const show = atom({ plugin: 'stress-burner', key: 'show' } as const, null as Show, { shape: 'show-2' })
/** Numbers only: what the panel needs to redraw. Never the text. */
const meter = atom({ plugin: 'stress-burner', key: 'meter' } as const, { score: 0, len: 0, gen: 0 } as Meter, {
  shape: 'meter-1',
})
const mutedAtom = atom({ plugin: 'stress-burner', key: 'muted' } as const, false, { shape: 'muted-1' })

/** The only copies of the text. Cleared when the destruction ends. */
let lines: string[] = []
let draft = ''
let timer: { cancel: () => void } | null = null
let paneOpen = false
let muted = false
let isWindows = false
let pluginRoot = ''

// ---------------------------------------------------------------- tension

const HEAT_WORDS = new Set(
  (
    'hate hated hating sick tired exhausted angry mad furious annoyed annoying stupid idiot idiots ' +
    'worst awful terrible horrible useless ugh argh wtf damn hell crap shit fuck fucking pissed done ' +
    "enough stressed stress fed ridiculous nightmare cant can't never always again " +
    'odio harto harta cansado cansada estres estrés enojado enojada furioso furiosa idiota estupido ' +
    'estúpido peor horrible terrible mierda maldito maldita joder basta nunca siempre ' +
    'odeio cansado chato chata raiva merda droga pior horrível saco ' +
    'déteste marre fatigué fatiguée nul nulle pire horrible putain merde énervé énervée ' +
    'hasse müde wütend genervt nervt scheiße scheisse schlimm schrecklich mist blöd'
  ).split(' '),
)

/** Same heuristic as the web app's src/lib/tension.ts. 0–100. */
export function tensionScore(text: string): number {
  const len = text.trim().length
  if (len === 0) return 0
  const lengthScore = 35 * Math.min(1, Math.sqrt(len / 200))
  let upper = 0
  let letters = 0
  for (const ch of text) {
    const lo = ch.toLowerCase()
    const up = ch.toUpperCase()
    if (lo !== up) {
      letters++
      if (ch === up) upper++
    }
  }
  const capsScore = letters >= 4 ? 30 * Math.min(1, (upper / letters) * 1.25) : 0
  let heat = 0
  for (const w of text.toLowerCase().match(/[\p{L}']+/gu) ?? []) if (HEAT_WORDS.has(w)) heat++
  const wordScore = Math.min(heat * 7, 21)
  const marks = (text.match(/[!！¡?？¿]/g) ?? []).length
  const markScore = Math.min(marks / 4, 1) * 12
  const stretched = (text.match(/(\p{L}|!|\?)\1{2,}/gu) ?? []).length
  const stretchScore = Math.min(stretched * 3.5, 7)
  return Math.round(Math.min(100, lengthScore + capsScore + wordScore + markScore + stretchScore))
}

const LEVELS = [
  { max: 25, label: 'CHILL ZONE', color: '#3ddc84' },
  { max: 50, label: 'SIMMERING', color: '#e8c547' },
  { max: 75, label: 'BOILING', color: '#f08a3c' },
  { max: 101, label: 'CRITICAL', color: '#e0505c' },
]
const levelOf = (score: number) => LEVELS.find(l => score < l.max) ?? LEVELS[3]

// ---------------------------------------------------------------- the stage

type Cell = { ch: string; color?: string; dim?: boolean; bold?: boolean }
type Grid = Cell[][]

function wrap(text: string, width: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  const out: string[] = []
  let line = ''
  for (const w of words) {
    const word = w.length > width ? w.slice(0, width - 1) + '…' : w
    if ((line + ' ' + word).trim().length > width) {
      out.push(line)
      line = word
    } else line = (line + ' ' + word).trim()
  }
  if (line) out.push(line)
  if (out.length > MAX_LINES) {
    const kept = out.slice(0, MAX_LINES)
    kept[MAX_LINES - 1] = kept[MAX_LINES - 1].slice(0, width - 1) + '…'
    return kept
  }
  return out
}

/** Stable pseudo-random 0..1, so a cell keeps its fate across frames. */
function rnd(a: number, b: number) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return x - Math.floor(x)
}
function pick<T>(xs: readonly T[], r: number): T {
  return xs[Math.min(xs.length - 1, Math.floor(r * xs.length))]
}
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

function blank(rows: number, cols: number): Grid {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ ch: ' ' })))
}

function put(g: Grid, r: number, c: number, cell: Cell) {
  r = Math.round(r)
  c = Math.round(c)
  if (r >= 0 && r < g.length && c >= 0 && c < g[0].length) g[r][c] = cell
}

/** Center the text block horizontally, as the web app centers it. */
function leftOf(src: string[], W: number) {
  return Math.max(0, Math.floor((W - Math.max(...src.map(l => l.length))) / 2))
}

/*
 * BURN: a ragged flame front climbs from the bottom. Ahead of it letters scorch
 * brown, then glow; at the front they're eaten under flickering tongues that
 * throw embers (white → orange → red, rising), leaving ash that drifts down.
 */
function burnStage(src: string[], t: number, f: number, W: number): Grid {
  const H = STAGE_ROWS
  const g = blank(H, W)
  const L = src.length
  const top = H - 1 - L
  const left = leftOf(src, W)
  const fx: [number, number, Cell][] = []
  src.forEach((line, l) => {
    for (let i = 0; i < line.length; i++) {
      if (line[i] === ' ') continue
      const r = top + l
      const c = left + i
      const fromBottom = (L - 1 - l) / L
      const tf = BURN_T.start + BURN_T.climb * fromBottom + 0.4 * rnd(l * 3 + 1, i)
      const dt = t - tf
      const fl = rnd(i + f * 7, l + f) // flicker
      if (dt < -0.45) g[r][c] = { ch: line[i], color: PAPER }
      else if (dt < -0.2) g[r][c] = { ch: line[i], color: '#a8683c' }
      else if (dt < 0) g[r][c] = { ch: line[i], color: '#ffb040', bold: true }
      else if (dt < 0.32) {
        g[r][c] = { ch: pick(['▲', '^', '*', '▴'], fl), color: pick(['#fff3b0', '#ffd060', '#ffa030'], rnd(f, i)), bold: true }
        if (fl > 0.25) fx.push([r - 1, c, { ch: pick(['^', "'", '‚', '▴'], rnd(i, f + 3)), color: pick(['#ffa030', '#ff7a30'], fl) }])
        if (fl > 0.6) fx.push([r - 2, c + (fl > 0.8 ? 1 : 0), { ch: "'", color: '#e0505c', dim: true }])
      } else if (dt < 0.55) g[r][c] = { ch: '·', color: '#e0505c' }
      else if (dt < 0.8) g[r][c] = { ch: '.', color: '#6b6b6b' }
      // embers ride their own heat up and cool
      if (rnd(l, i + 99) > 0.62 && dt > 0.05 && dt < 0.85) {
        const age = dt - 0.05
        const er = r - 1 - Math.floor(age * 7)
        const ec = c + Math.round(Math.sin(age * 9 + i) * 1.2)
        const color = age < 0.2 ? '#fffbe0' : age < 0.45 ? '#ffa030' : '#e0505c'
        fx.push([er, ec, { ch: age < 0.35 ? '•' : '·', color, dim: age > 0.6 }])
      }
      // ash flakes tumble down
      if (rnd(l + 7, i) > 0.55 && dt > 0.6 && dt < 1.7) {
        const age = dt - 0.6
        const ar = Math.min(H - 1, r + Math.floor(age * 3.5))
        const ac = c + Math.round(Math.sin(age * 5 + i * 2))
        fx.push([ar, ac, { ch: pick(['.', ',', '˙'], rnd(i, l)), color: '#6b6b6b', dim: age > 0.7 }])
      }
    }
  })
  for (const [r, c, cell] of fx) put(g, r, c, cell)
  return g
}

/*
 * SHRED: a blade slot opens under the text; the rollers grab the sheet and pull
 * it through at a steady, slightly vibrating speed. Below, it comes out as
 * uneven strips that fan apart, then drop, sway and twist. Paper dust sprays.
 */
function shredStage(src: string[], t: number, f: number, W: number): Grid {
  const H = STAGE_ROWS
  const g = blank(H, W)
  const L = src.length
  const slot = L
  const left = leftOf(src, W)
  const textW = Math.max(...src.map(x => x.length))
  const feed = clamp01((t - SHRED_T.grab) / (SHRED_T.feedEnd - SHRED_T.grab))
  const off = feed * (L + 0.2)
  const feeding = t > SHRED_T.grab && t < SHRED_T.feedEnd

  // strips of uneven width (1–2 columns)
  const stripOf: number[] = []
  let k = 0
  for (let c = 0, w = 0; c < W; c++) {
    stripOf[c] = k
    if (++w >= (rnd(k, 5) > 0.5 ? 2 : 1)) {
      k++
      w = 0
    }
  }
  const mid = stripOf[Math.floor(W / 2)]
  const late = Math.max(0, t - SHRED_T.feedEnd)

  src.forEach((line, l) => {
    const v = l + off // the line's row on the moving sheet
    for (let i = 0; i < line.length; i++) {
      if (line[i] === ' ') continue
      const c = left + i
      if (v < slot) {
        put(g, v, c + (feeding && f % 2 === 0 ? 0 : 0), { ch: line[i], color: PAPER })
        continue
      }
      const s = stripOf[c]
      const below = v - slot
      const fan = Math.round((s - mid) * 0.1 * below)
      const drop = late * late * (2.2 + 2.5 * rnd(s, 2))
      const sway = late > 0 ? Math.round(Math.sin(late * 6 + s)) : 0
      const twist = late > 0 && Math.floor(late * 8 + s) % 3 === 0
      put(
        g,
        slot + 1 + below + drop,
        c + fan + sway,
        twist ? { ch: '│', color: '#9aa1a9', dim: true } : { ch: line[i], color: PAPER, dim: below > 2 },
      )
    }
  })

  // blade slot with turning teeth
  for (let c = 0; c < W; c++) {
    const tooth = (c + f) % 4 === 0 && t > SHRED_T.grab && t < SHRED_T.feedEnd + 0.4
    g[slot][c] = { ch: tooth ? '┻' : '━', color: tooth ? '#9fc0ff' : '#5b8fe0', bold: tooth }
  }

  // paper dust from the blades while it feeds
  if (t > SHRED_T.grab && t < SHRED_T.feedEnd + 0.2) {
    for (let n = 0; n < 4; n++) {
      const c = left + Math.floor(rnd(f, n) * textW)
      put(g, slot + 1 + (rnd(n, f) > 0.5 ? 1 : 0), c + 1, { ch: pick(['·', "'", '.'], rnd(f + n, 3)), color: '#9aa1a9', dim: true })
    }
  }
  return g
}

/*
 * LAUNCH: the text winds up, is sucked into one point with motion echoes, lands
 * with a flash and shockwave; the core charges (pulsing, trembling, a ring
 * closing in), then blasts off: pad flash, sparks and smoke, a hard
 * acceleration off the top leaving a trail. A tiny glint where it left.
 */
function launchStage(src: string[], t: number, f: number, W: number): Grid {
  const H = STAGE_ROWS
  const g = blank(H, W)
  const L = src.length
  const top = H - 1 - L
  const pad = H - 1
  const left = leftOf(src, W)
  const cr = top + Math.floor((L - 1) / 2)
  const cc = Math.floor(W / 2)
  const { windUp, implode, liftoff, exit } = LAUNCH_T

  if (t < implode) {
    const q = t < windUp ? 0 : Math.pow((t - windUp) / (implode - windUp), 2.2)
    const stretch = t < windUp ? 0 : Math.max(0, 1 - q * 3) * 0.06
    src.forEach((line, l) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === ' ') continue
        const r0 = top + l
        const c0 = left + i + (left + i - cc) * stretch
        if (q > 0.12) {
          const qe = q - 0.12 // motion echo, a step behind
          put(g, r0 + (cr - r0) * qe, c0 + (cc - c0) * qe, { ch: '·', color: '#e0904a', dim: true })
        }
        put(g, r0 + (cr - r0) * q, c0 + (cc - c0) * q, { ch: line[i], color: q > 0.6 ? '#ffd060' : PAPER, bold: q > 0.6 })
      }
    })
    return g
  }

  // shockwave from the collapse
  if (t < implode + 0.3) {
    const rad = (t - implode) * 18
    for (let a = 0; a < 24; a++) {
      const th = (a / 24) * Math.PI * 2
      put(g, cr + Math.sin(th) * rad * 0.5, cc + Math.cos(th) * rad, { ch: '·', color: '#ffd060', dim: rad > 4 })
    }
  }

  if (t < liftoff) {
    // charge: pulsing, trembling core with a ring closing in
    const ring = 4.5 * (1 - (t - implode) / (liftoff - implode))
    for (let a = 0; a < 16; a++) {
      const th = (a / 16) * Math.PI * 2 + t * 3
      put(g, cr + Math.sin(th) * ring * 0.5, cc + Math.cos(th) * ring, { ch: '·', color: '#e0904a' })
    }
    const tremble = rnd(f, 1) > 0.5 ? 1 : 0
    const crouch = t > liftoff - 0.08 ? 1 : 0
    const flash = t < implode + 0.06
    put(g, cr + crouch, cc + tremble, {
      ch: flash ? '✸' : f % 2 ? '◉' : '●',
      color: flash ? '#ffffff' : f % 2 ? '#fff3b0' : '#ffa030',
      bold: true,
    })
    return g
  }

  // liftoff: pad flash, sparks, smoke
  const since = t - liftoff
  if (since < 0.18) {
    const flash = '▁▂▃▅▇▅▃▂▁'
    for (let n = 0; n < flash.length; n++) put(g, pad, cc - 4 + n, { ch: flash[n], color: '#ffd060', bold: true })
  }
  if (since < 0.7) {
    for (let n = 0; n < 10; n++) {
      const dir = n % 2 ? 1 : -1
      const dist = since * (6 + 14 * rnd(n, 4))
      put(g, pad - (rnd(n, 9) > 0.6 ? 1 : 0), cc + dir * dist, {
        ch: since < 0.3 ? '*' : '·',
        color: since < 0.3 ? '#ffd060' : '#e0505c',
        dim: since > 0.4,
      })
    }
  }
  if (since < 1.6) {
    for (let n = 0; n < 8; n++) {
      const dir = n % 2 ? 1 : -1
      const dist = 1 + since * (2 + 3 * rnd(n, 6))
      put(g, pad, cc + dir * dist, { ch: since < 0.8 ? '░' : '·', color: '#9aa1a9', dim: since > 0.8 })
    }
  }

  // core accelerates off the top; the trail cools behind it
  const span = exit - liftoff
  const reach = cr + 2
  const coreRow = cr - Math.pow(since / span, 2) * reach
  for (let r = cr; r > Math.max(-1, coreRow); r--) {
    const age = t - (liftoff + Math.sqrt((cr - r) / reach) * span)
    let cell: Cell | null = null
    if (age < 0.1) cell = { ch: '║', color: '#fff3b0', bold: true }
    else if (age < 0.3) cell = { ch: '|', color: '#ffa030' }
    else if (age < 0.8) cell = { ch: '░', color: '#9aa1a9' }
    else if (age < 1.3) cell = { ch: '·', color: '#6b6b6b', dim: true }
    if (cell) put(g, r, cc, cell)
  }
  if (coreRow >= 0) put(g, coreRow, cc, { ch: '▲', color: '#ffffff', bold: true })
  if (t > exit && t < exit + 0.3) put(g, 0, cc, { ch: t < exit + 0.15 ? '✦' : '·', color: '#ffffff', bold: true })
  return g
}

export function stageFor(method: Method, src: string[], frame: number, width: number): Grid {
  const W = Math.max(12, width)
  if (src.some(l => l.length > W - 4)) src = wrap(src.join(' '), W - 4)
  const t = (frame * FRAME_MS) / 1000
  if (method === 'shred') return shredStage(src, t, frame, W)
  if (method === 'launch') return launchStage(src, t, frame, W)
  return burnStage(src, t, frame, W)
}

/** Join same-styled neighbours so a row is a handful of Texts, not one per cell. */
function runs(row: Cell[]): Cell[] {
  const out: Cell[] = []
  for (const c of row) {
    const last = out[out.length - 1]
    if (last && last.color === c.color && last.dim === c.dim && last.bold === c.bold) last.ch += c.ch
    else out.push({ ...c })
  }
  return out
}

// ---------------------------------------------------------------- sound

async function playSound($: EngineInterface, method: Method, still: boolean) {
  if (muted) return
  const asset = still ? `sounds/tick-${method}.wav` : `sounds/${method}.wav`
  try {
    if (isWindows && pluginRoot) {
      // Windows terminals have no clip player: hand the WAV to the OS.
      await $.process.run(
        ['powershell', '-NoProfile', '-NonInteractive', '-Command', '(New-Object Media.SoundPlayer $env:SB_WAV).PlaySync()'],
        { env: { SB_WAV: `${pluginRoot}\\${asset.replace('/', '\\')}` }, timeoutMs: 8000 },
      )
    } else {
      await $.audio.play({ asset })
    }
  } catch {
    // no player here: silence is fine
  }
}

// ---------------------------------------------------------------- destruction

function stop() {
  timer?.cancel()
  timer = null
  lines = []
}

async function destroy($: EngineInterface, method: Method, rant: string, still: boolean) {
  stop()
  lines = wrap(rant, MAX_WIDTH - 4)
  rant = ''
  const anim = framesOf(method)
  void playSound($, method, still)
  await update($, show, () => ({ method, frame: still ? anim : 0 }))
  if (still) {
    lines = [] // nothing to animate: the text goes now
    timer = $.clock.after(1500, () => {
      timer = null
      void update($, show, () => null)
    })
    return
  }
  timer = $.clock.every(FRAME_MS, () => {
    void update($, show, s => {
      if (!s) return null
      const next = s.frame + 1
      if (next >= anim) lines = [] // destruction done: drop the text
      if (next > anim + END_FRAMES) {
        stop()
        return null
      }
      return { ...s, frame: next }
    })
  })
}

/** From the panel: take the draft, clear the field, destroy. */
async function destroyDraft($: EngineInterface, method: Method, still: boolean) {
  if (timer || !draft.trim()) return
  const rant = draft
  draft = ''
  await update($, meter, m => ({ score: 0, len: 0, gen: m.gen + 1 }))
  await destroy($, method, rant, still)
}

async function openPanel($: EngineInterface, focus: boolean) {
  const r = await $.ui.open(focus ? { id: PANE, title: 'Stress Burner', focus: true } : { id: PANE, title: 'Stress Burner' })
  paneOpen = r.isPlaced
  return r
}

async function toggleMute($: EngineInterface) {
  muted = !muted
  await $.store.set('muted', muted)
  await update($, mutedAtom, () => muted)
}

async function loadHost($: EngineInterface) {
  try {
    isWindows = (await $.session.machine()).sysname === 'Windows_NT'
    pluginRoot = (await $.process.hookEnv()).CLAUDE_PLUGIN_ROOT ?? ''
  } catch {
    isWindows = false
  }
  muted = (await $.store.get('muted')) === true
  await update($, mutedAtom, () => muted)
}

// ---------------------------------------------------------------- the mod

export const register: Register = (on, options) => {
  const still = options.stillFrames === true
  const autoOpen = options.openOnStart !== false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'burner',
      description: 'Open the Stress Burner panel. What you type there never reaches Claude.',
      immediate: true,
    })
    for (const method of ['burn', 'shred', 'launch'] as const) {
      await $.command.register({
        name: method,
        description: `${method[0].toUpperCase()}${method.slice(1)} a rant. It never reaches Claude; nothing is kept.`,
        argumentHint: '<your rant>',
        immediate: true,
      })
    }
    await loadHost($)
    const out = await next(e)
    if (autoOpen) void openPanel($, false)
    return out
  })

  on('command.run', { command: 'burner' }, async $ => {
    const r = await openPanel($, true)
    return {
      text: r.isPlaced ? 'Stress Burner panel open.' : 'This window can’t show panels. Use /burn <your rant> instead.',
      isTextDisplayOnly: true,
    }
  })

  for (const method of ['burn', 'shred', 'launch'] as const) {
    on('command.run', { command: method }, async ($, e, next) => {
      const rant = e.args
      // Mask the rant before the command is recorded anywhere.
      await next({ ...e, args: '' })
      if (!rant.trim()) {
        // A bare /burn opens the panel to type in.
        const r = await openPanel($, true)
        return {
          text: r.isPlaced ? 'Type it in the Stress Burner panel.' : `Type it after the command: /${method} <your rant>`,
          isTextDisplayOnly: true,
        }
      }
      await destroy($, method, rant, still)
      return { text: `${METHODS[method].done} Nothing was kept.`, isTextDisplayOnly: true }
    })
  }

  on('ui.close', { id: PANE }, async ($, e, next) => {
    const out = await next(e)
    paneOpen = false
    draft = ''
    return out
  })

  on('prompt.submit', async ($, e, next) => {
    if (options.nudge === true && !e.command && !e.isMeta && e.origin.kind === 'composer') {
      if (tensionScore(e.text) >= 75) {
        $.ui.toast('Running hot. The Stress Burner panel is there for that part — it never reaches Claude.')
      }
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const s = await read($, show)
    const m = await read($, meter)
    const isMuted = await read($, mutedAtom)
    const width = Math.max(12, Math.min(MAX_WIDTH, e.props.bodyColumns - 2))

    if (e.props.placement === 'widget') {
      return <Text color="#3ddc84">STRESS BURNER · open to rant</Text>
    }

    const lvl = levelOf(m.score)
    const busy = s !== null
    let stage
    if (s && s.frame < framesOf(s.method) && lines.length > 0) {
      const grid = stageFor(s.method, lines, s.frame, width)
      stage = (
        <Box flexDirection="column">
          <Text color={METHODS[s.method].color} bold>
            {METHODS[s.method].verb}…
          </Text>
          {grid.map(row => (
            <Box flexDirection="row">
              {runs(row).map(c => (
                <Text color={c.color} dimColor={c.dim} bold={c.bold}>
                  {c.ch}
                </Text>
              ))}
            </Box>
          ))}
        </Box>
      )
    } else if (s) {
      stage = (
        <Box flexDirection="column">
          <Text color={METHODS[s.method].color} bold>
            {METHODS[s.method].done}
          </Text>
          <Text dimColor>Gone. Nothing was kept.</Text>
        </Box>
      )
    } else {
      stage = (
        <Input
          key={`rant-${m.gen}`}
          rows={5}
          placeholder="Type your tension…"
          submitLabel="burn"
          autoFocus
          onInput={v => {
            draft = v.slice(0, 500)
            void update($, meter, old => ({ ...old, score: tensionScore(draft), len: draft.length }))
          }}
          onSubmit={v => {
            draft = v.slice(0, 500)
            void destroyDraft($, 'burn', still)
          }}
        />
      )
    }

    const barW = Math.max(8, width - 9)
    const filled = Math.round((m.score / 100) * barW)
    const off = busy || m.len === 0

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text color="#3ddc84" bold>
            STRESS BURNER
          </Text>
          <Box flexDirection="row" gap={1}>
            <Text color="#3ddc84" dimColor>
              NO LOGS • ZERO TRACE
            </Text>
            <Button key="mute" label={isMuted ? 'SOUND OFF' : 'SOUND ON'} dimColor={isMuted} onPress={() => toggleMute($)} />
          </Box>
        </Box>
        {stage}
        <Box flexDirection="column">
          <Box flexDirection="row" justifyContent="space-between">
            <Text dimColor>TENSION METER</Text>
            <Text color={lvl.color} bold>
              {lvl.label}
            </Text>
          </Box>
          <Box flexDirection="row">
            <Text color={lvl.color}>{'█'.repeat(filled)}</Text>
            <Text dimColor>{'░'.repeat(barW - filled)}</Text>
            <Text dimColor> {m.len}/500</Text>
          </Box>
        </Box>
        <Box flexDirection="row" gap={1}>
          <Button key="shred" label="SHRED" dimColor={off} onPress={() => destroyDraft($, 'shred', still)} />
          <Button key="burn" label="BURN" variant="primary" dimColor={off} onPress={() => destroyDraft($, 'burn', still)} />
          <Button key="launch" label="LAUNCH" dimColor={off} onPress={() => destroyDraft($, 'launch', still)} />
        </Box>
        <Text dimColor>Never reaches Claude. Enter burns it. Nothing is kept.</Text>
      </Box>
    )
  })

  // The band above the prompt plays a /burn when the panel isn't showing.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, show)
    if (!s || paneOpen || e.props.hasSurvey) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const m = METHODS[s.method]
    const width = Math.max(12, Math.min(MAX_WIDTH, e.props.bodyColumns - 2))

    if (s.frame >= framesOf(s.method) || lines.length === 0) {
      return (
        <Box flexDirection="column">
          <Text color={m.color} bold>
            STRESS BURNER
          </Text>
          <Text dimColor>{m.done} Gone. Nothing was kept.</Text>
        </Box>
      )
    }

    const grid = stageFor(s.method, lines, s.frame, width)
    return (
      <Box flexDirection="column">
        <Text color={m.color} bold>
          STRESS BURNER · {m.verb}…
        </Text>
        {grid.map(row => (
          <Box flexDirection="row">
            {runs(row).map(c => (
              <Text color={c.color} dimColor={c.dim} bold={c.bold}>
                {c.ch}
              </Text>
            ))}
          </Box>
        ))}
      </Box>
    )
  })
}
