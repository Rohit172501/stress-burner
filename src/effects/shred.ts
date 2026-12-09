import { animate, clamp01, easeOutCubic, rand, type Stage } from './stage'
import { SHRED_T } from './timeline'

/**
 * SHRED — a blade slot appears under the text, the rollers grab the sheet and
 * pull it down through the blades at a steady (slightly vibrating) speed.
 * Below the slot the sheet comes out as strips of uneven width that curl and
 * fan apart; once through, each strip drops with air drag, sways and twists
 * (showing its blank back and its edge). Paper dust sprays from the blades.
 */
const { grab: GRAB, feedEnd: FEED_END, duration: DURATION } = SHRED_T
const FEED = FEED_END - GRAB
const GRAVITY = 1400 // px/s²
const PULL = 3 // px the sheet is tugged toward the slot before the grab

const FRONT = 'rgba(222, 214, 194, 0.13)'
const BACK = 'rgba(176, 168, 150, 0.30)'
const EDGE_LIGHT = 'rgba(240, 234, 220, 0.55)'
const EDGE_DARK = 'rgba(0, 0, 0, 0.5)'
const SHADOW = 'rgba(0, 0, 0, 0.35)'
const DUST = 'rgb(226, 220, 204)'

interface Strip {
  sx: number // left edge inside the snapshot (CSS px)
  w: number
  curl: number // radians of curl once fully emerged
  spread: number // px of fan-out once fully emerged
  hold: number // extra time snagged in the teeth after the sheet clears
  free: boolean
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  twist: number // rotation around the strip's long axis → edge-on / back side
  vt: number
  drag: number
  sway: number
  seed: number
}

interface Dust {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
}

export function shred(stage: Stage): Promise<void> {
  const { ctx, snapshot, origin, size, width, height, dpr } = stage
  const h = size.h
  const barY = origin.y + h + PULL
  const cx = origin.x + size.w / 2
  const maxDust = stage.lowPower ? 70 : 140

  // Uneven cut positions: widths vary ±30% around the target.
  const target = Math.max(stage.lowPower ? 9 : 7, size.w / 90)
  const cuts = [0]
  while (size.w - cuts[cuts.length - 1] > target * 1.5) {
    cuts.push(cuts[cuts.length - 1] + target * rand(0.7, 1.3))
  }
  cuts.push(size.w)

  const strips: Strip[] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const sx = cuts[i]
    const w = cuts[i + 1] - sx
    const rel = (sx + w / 2 - size.w / 2) / Math.max(1, size.w)
    const flippy = Math.random() < 0.45
    strips.push({
      sx,
      w,
      curl: rand(-0.12, 0.12) + rel * 0.1,
      spread: rel * 14 + rand(-1.5, 1.5),
      hold: Math.random() < 0.7 ? rand(0, 0.05) : rand(0.05, 0.22),
      free: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      vr: 0,
      twist: 0,
      vt: rand(-1, 1) * (flippy ? rand(5, 9) : rand(0.8, 2.5)),
      drag: rand(1.5, 2.6),
      sway: rand(2.5, 5),
      seed: rand(0, 6.28),
    })
  }
  const dust: Dust[] = []

  /** Draws a strip section spanning x ∈ [-w/2, w/2], y ∈ [top, top + len] in the current transform. */
  const drawPiece = (s: Strip, srcY: number, len: number, top: number, face: number) => {
    if (len < 0.5) return
    const w = s.w
    ctx.save()
    ctx.scale(Math.max(0.14, Math.abs(face)), 1) // edge-on strips keep a sliver of thickness
    ctx.fillStyle = SHADOW
    ctx.fillRect(-w / 2 + 1.2, top + 1.2, w, len)
    ctx.fillStyle = face >= 0 ? FRONT : BACK
    ctx.fillRect(-w / 2, top, w, len)
    if (face > 0) {
      ctx.drawImage(snapshot, s.sx * dpr, srcY * dpr, w * dpr, len * dpr, -w / 2, top, w, len)
    }
    ctx.fillStyle = EDGE_LIGHT
    ctx.fillRect(-w / 2, top, 0.8, len)
    ctx.fillStyle = EDGE_DARK
    ctx.fillRect(w / 2 - 0.8, top, 0.8, len)
    ctx.restore()
  }

  const release = (s: Strip) => {
    s.free = true
    const px = origin.x + s.sx + s.w / 2 + s.spread
    s.rot = s.curl
    s.x = px - Math.sin(s.curl) * (h / 2)
    s.y = barY + Math.cos(s.curl) * (h / 2)
    s.vx = s.spread * 3 + rand(-25, 25)
    s.vy = h / FEED + rand(20, 90)
    s.vr = s.curl * 1.5 + rand(-0.5, 0.5)
  }

  return animate(DURATION, (t, dt) => {
    ctx.clearRect(0, 0, width, height)
    const fadeOut = 1 - clamp01((t - (DURATION - 0.5)) / 0.5)
    const paperIn = clamp01(t / 0.15)

    // Feed progress: the sheet is pulled toward the slot, then fed at constant speed.
    const pre = easeOutCubic(clamp01(t / GRAB))
    const fed = h * clamp01((t - GRAB) / FEED) // px of sheet that has passed the blades
    const feeding = t >= GRAB && t < FEED_END
    const vib = feeding ? rand(-0.6, 0.6) : 0
    const e = fed / h

    // --- falling strips (behind everything still attached) ---
    ctx.globalAlpha = fadeOut
    for (const s of strips) {
      if (!s.free) {
        if (t >= FEED_END + s.hold) release(s)
        else continue
      }
      const sway = Math.sin(t * s.sway + s.seed)
      s.vy += (GRAVITY - s.drag * s.vy) * dt // drag → paper reaches a terminal speed
      s.vx += sway * 110 * dt
      s.vx *= 1 - 1.4 * dt
      s.vr *= 1 - 1.2 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.rot += (s.vr + sway * 0.35) * dt
      s.rot *= 1 - 0.6 * dt // long strips weathervane back toward vertical
      s.twist += s.vt * dt
      if (s.y - h > height) continue
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.rotate(s.rot)
      drawPiece(s, 0, h, -h / 2, Math.cos(s.twist))
      ctx.restore()
    }

    // --- the sheet still above the blades ---
    if (fed < h) {
      const top = origin.y + PULL * pre + fed
      const rest = h - fed
      ctx.globalAlpha = paperIn * fadeOut
      ctx.fillStyle = FRONT
      ctx.fillRect(origin.x + vib, top, size.w, rest)
      ctx.globalAlpha = fadeOut
      ctx.drawImage(snapshot, 0, 0, snapshot.width, rest * dpr, origin.x + vib, top, size.w, rest)
    }

    // --- strips emerging below the blades (hanging, curling, fanning) ---
    if (fed > 0) {
      ctx.globalAlpha = fadeOut
      for (const s of strips) {
        if (s.free) continue
        const tremble = t >= FEED_END ? Math.sin(t * 60 + s.seed) * 0.02 : 0
        ctx.save()
        ctx.translate(origin.x + s.sx + s.w / 2 + s.spread * e + vib, barY)
        ctx.rotate(s.curl * e + tremble)
        drawPiece(s, h - fed, fed, 0, 1)
        ctx.restore()
      }
    }

    // --- blade slot ---
    const barIn = easeOutCubic(clamp01(t / GRAB))
    const barOut = 1 - clamp01((t - FEED_END - 0.15) / 0.3)
    const barA = barIn * barOut * fadeOut
    if (barA > 0) {
      const half = (size.w / 2 + 12) * barIn
      ctx.globalAlpha = barA * 0.6
      ctx.fillStyle = '#000'
      ctx.fillRect(cx - half, barY - 1, half * 2, 4)
      ctx.globalAlpha = barA * 0.18
      ctx.fillStyle = '#e7e9ec'
      ctx.fillRect(cx - half, barY - 1.5, half * 2, 3) // glow
      ctx.globalAlpha = barA * 0.9
      ctx.fillRect(cx - half, barY, half * 2, 1) // blade edge
      if (feeding) {
        // teeth biting: each cut point flickers
        for (let i = 1; i < cuts.length - 1; i++) {
          ctx.globalAlpha = barA * rand(0.3, 1)
          ctx.fillRect(origin.x + cuts[i] - 0.5, barY - 2, 1, 5)
        }
      }
    }

    // --- paper dust from the blades ---
    if (feeding) {
      for (let i = 0; i < 3 && dust.length < maxDust; i++) {
        dust.push({
          x: origin.x + cuts[1 + Math.floor(Math.random() * Math.max(1, cuts.length - 2))],
          y: barY + 2,
          vx: rand(-45, 45),
          vy: rand(10, 120),
          age: 0,
          life: rand(0.4, 0.9),
          size: rand(0.8, 1.8),
        })
      }
    }
    ctx.fillStyle = DUST
    let w = 0
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i]
      d.age += dt
      if (d.age >= d.life) continue
      d.vy += 500 * dt
      d.vx *= 1 - 2 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      dust[w++] = d
      ctx.globalAlpha = 0.7 * (1 - d.age / d.life) * fadeOut
      ctx.fillRect(d.x, d.y, d.size, d.size)
    }
    dust.length = w
    ctx.globalAlpha = 1
  }).finally(() => {
    strips.length = 0
    dust.length = 0
  })
}
