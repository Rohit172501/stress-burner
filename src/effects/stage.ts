/**
 * Shared plumbing for destruction effects.
 *
 * A Stage is a temporary full-viewport <canvas> overlay plus an offscreen
 * "snapshot" canvas holding the typed text rendered exactly where it sat in
 * the textarea. Effects animate the snapshot's pixels; the textarea itself is
 * veiled by React while the effect runs.
 *
 * Privacy: text only ever becomes canvas pixels in this tab. destroy() removes
 * the overlay and zeroes both canvases so no pixel buffers linger.
 */

export interface Point {
  x: number
  y: number
}

export interface Stage {
  ctx: CanvasRenderingContext2D
  /** viewport size in CSS px */
  width: number
  height: number
  dpr: number
  /** text rendered at device resolution, padded by SNAP_PAD on each side */
  snapshot: HTMLCanvasElement
  /** viewport position (CSS px) of the snapshot's top-left corner */
  origin: Point
  /** snapshot size in CSS px */
  size: { w: number; h: number }
  /** true on small / likely low-power screens: effects should halve particle budgets */
  lowPower: boolean
  destroy: () => void
}

const SNAP_PAD = 6

interface Line {
  text: string
  y: number
  w: number
}

function wrapLines(value: string, maxW: number, measure: (s: string) => number): string[] {
  const out: string[] = []
  for (const para of value.split('\n')) {
    let current = ''
    for (const token of para.split(/(\s+)/)) {
      if (!token) continue
      const candidate = current + token
      if (measure(candidate) <= maxW) {
        current = candidate
        continue
      }
      if (current.trim()) out.push(current.trimEnd())
      current = token.trimStart()
      // A single word wider than the box: break by characters, like the textarea does.
      while (measure(current) > maxW && current.length > 1) {
        let i = 1
        while (i < current.length && measure(current.slice(0, i + 1)) <= maxW) i++
        out.push(current.slice(0, i))
        current = current.slice(i)
      }
    }
    out.push(current)
  }
  return out
}

export function createStage(el: HTMLTextAreaElement): Stage {
  const cs = getComputedStyle(el)
  const rect = el.getBoundingClientRect()
  const padL = parseFloat(cs.paddingLeft)
  const padR = parseFloat(cs.paddingRight)
  const padT = parseFloat(cs.paddingTop)
  const fontSize = parseFloat(cs.fontSize)
  const lineHeight = cs.lineHeight === 'normal' ? fontSize * 1.2 : parseFloat(cs.lineHeight)
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  const color = cs.color

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = window.innerWidth
  const height = window.innerHeight
  const lowPower = Math.min(width, height) < 700 || (navigator.hardwareConcurrency ?? 8) <= 4

  // --- layout the text the way the textarea shows it (visible lines only) ---
  const measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) throw new Error('2D canvas unavailable')
  measureCtx.font = font
  const measure = (s: string) => measureCtx.measureText(s).width
  const contentLeft = rect.left + el.clientLeft + padL
  const contentTop = rect.top + el.clientTop + padT - el.scrollTop
  const maxW = el.clientWidth - padL - padR

  const lines: Line[] = []
  wrapLines(el.value, maxW, measure).forEach((text, i) => {
    const y = contentTop + i * lineHeight
    if (y + lineHeight < rect.top || y > rect.bottom) return // scrolled out of view
    if (!text.trim()) return
    lines.push({ text, y, w: measure(text) })
  })

  const textTop = lines.length ? lines[0].y : contentTop
  const textBottom = lines.length ? lines[lines.length - 1].y + lineHeight : contentTop + lineHeight
  const textW = Math.max(1, ...lines.map((l) => l.w))
  const size = { w: Math.ceil(textW + SNAP_PAD * 2), h: Math.ceil(textBottom - textTop + SNAP_PAD * 2) }
  const origin = { x: contentLeft - SNAP_PAD, y: textTop - SNAP_PAD }

  // --- snapshot ---
  const snapshot = document.createElement('canvas')
  snapshot.width = Math.max(1, Math.round(size.w * dpr))
  snapshot.height = Math.max(1, Math.round(size.h * dpr))
  const sctx = snapshot.getContext('2d')
  if (!sctx) throw new Error('2D canvas unavailable')
  sctx.scale(dpr, dpr)
  sctx.font = font
  sctx.fillStyle = color
  sctx.textBaseline = 'middle'
  for (const line of lines) {
    sctx.fillText(line.text, SNAP_PAD, line.y - origin.y + lineHeight / 2)
  }
  lines.length = 0 // drop our copy of the text

  // --- overlay ---
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  Object.assign(canvas.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: `${width}px`,
    height: `${height}px`,
    pointerEvents: 'none',
    zIndex: '60',
  })
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  ctx.scale(dpr, dpr)
  document.body.appendChild(canvas)

  // First frame synchronously, so there is no blank frame between the
  // textarea being veiled and the effect's first rAF tick.
  ctx.drawImage(snapshot, origin.x, origin.y, size.w, size.h)

  let destroyed = false
  return {
    ctx,
    width,
    height,
    dpr,
    snapshot,
    origin,
    size,
    lowPower,
    destroy() {
      if (destroyed) return
      destroyed = true
      canvas.remove()
      canvas.width = canvas.height = 0
      snapshot.width = snapshot.height = 0
    },
  }
}

/**
 * rAF loop for `duration` seconds. `frame` receives elapsed seconds and a
 * clamped delta. Resolves when done — or via a safety timeout if rAF is
 * throttled (background tab), so cleanup always happens.
 */
export function animate(
  duration: number,
  frame: (elapsed: number, dt: number) => void,
): Promise<void> {
  return new Promise((resolve) => {
    let start = 0
    let last = 0
    let done = false
    let raf = 0
    const finish = () => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      window.clearTimeout(safety)
      resolve()
    }
    const tick = (now: number) => {
      if (!start) start = last = now
      const elapsed = (now - start) / 1000
      const dt = Math.min((now - last) / 1000, 1 / 20)
      last = now
      frame(elapsed, dt)
      if (elapsed >= duration) finish()
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const safety = window.setTimeout(finish, duration * 1000 + 2000)
  })
}

export const rand = (min: number, max: number) => min + Math.random() * (max - min)
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const easeInCubic = (t: number) => t * t * t
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

/** Precomputed color ramp → avoids building rgba() strings per particle per frame. */
export function colorRamp(stops: [number, number, number][], steps = 48): string[] {
  const out: string[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / (steps - 1)) * (stops.length - 1)
    const a = stops[Math.floor(t)]
    const b = stops[Math.min(stops.length - 1, Math.floor(t) + 1)]
    const f = t - Math.floor(t)
    const c = a.map((v, k) => Math.round(v + (b[k] - v) * f))
    out.push(`rgb(${c[0]},${c[1]},${c[2]})`)
  }
  return out
}

/** Reduced-motion fallback: quick scale-down + fade of the snapshot. */
export function fade(stage: Stage): Promise<void> {
  const { ctx, snapshot, origin, size, width, height } = stage
  const cx = origin.x + size.w / 2
  const cy = origin.y + size.h / 2
  return animate(0.45, (t) => {
    const p = clamp01(t / 0.45)
    const s = 1 - 0.06 * p
    ctx.clearRect(0, 0, width, height)
    ctx.globalAlpha = 1 - p
    ctx.drawImage(snapshot, cx - (size.w * s) / 2, cy - (size.h * s) / 2, size.w * s, size.h * s)
    ctx.globalAlpha = 1
  })
}

const sprites = new Map<string, HTMLCanvasElement>()

/**
 * Cached soft radial dot (color → transparent), drawn stretched for glows,
 * flame tongues and smoke. Contains no text, so caching it is fine.
 */
export function glowSprite(r: number, g: number, b: number): HTMLCanvasElement {
  const key = `${r},${g},${b}`
  let c = sprites.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = c.height = 32
    const x = c.getContext('2d')!
    const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`)
    grad.addColorStop(0.35, `rgba(${r},${g},${b},0.55)`)
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
    x.fillStyle = grad
    x.fillRect(0, 0, 32, 32)
    sprites.set(key, c)
  }
  return c
}
