import { animate, clamp01, colorRamp, easeOutCubic, glowSprite, rand, type Stage } from './stage'
import { LAUNCH_T } from './timeline'

/**
 * LAUNCH — the text winds up (a slight stretch), then is sucked into a single
 * point with motion echoes and inward streaks; the collapse lands with a flash
 * and shockwave. The core charges (pulsing, trembling, a ring closing in),
 * crouches, and blasts off: pad flash, spray of sparks and smoke, then a hard
 * acceleration off the top of the screen, stretched by its own speed, leaving
 * a spark + lingering smoke trail. A tiny glint marks where it left.
 */
const { windUp: WIND, implode: IMPLODE, liftoff: LIFT, exit: EXIT, duration: DURATION } = LAUNCH_T

const SPARK = colorRamp([
  [255, 255, 240],
  [255, 214, 120],
  [243, 154, 72],
  [217, 118, 31],
  [140, 40, 20],
])

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
}

interface Puff extends Spark {
  grow: number
}

interface Streak {
  sx: number
  sy: number
  t0: number
  dur: number
}

interface Ring {
  t0: number
  dur: number
  r: number
  flat: number // vertical squash (1 = circle)
  x: number
  y: number
}

export function launch(stage: Stage): Promise<void> {
  const { ctx, snapshot, origin, size, width, height } = stage
  const cx = origin.x + size.w / 2
  const cy = origin.y + size.h / 2
  const travel = cy + 140 // to well above the top edge
  const maxSparks = stage.lowPower ? 160 : 320
  const maxPuffs = stage.lowPower ? 45 : 90
  const nStreaks = stage.lowPower ? 22 : 44
  const glow = glowSprite(255, 170, 80)
  const hot = glowSprite(255, 236, 190)
  const smokeDot = glowSprite(112, 116, 122)

  const sparks: Spark[] = []
  const puffs: Puff[] = []
  const rings: Ring[] = []
  // Inward streaks: start around the text, get sucked into the centre during the implosion.
  const streaks: Streak[] = Array.from({ length: nStreaks }, () => {
    const a = rand(0, Math.PI * 2)
    return {
      sx: cx + Math.cos(a) * (size.w / 2 + rand(10, 70)),
      sy: cy + Math.sin(a) * (size.h / 2 + rand(10, 50)),
      t0: rand(WIND, IMPLODE - 0.18),
      dur: rand(0.14, 0.24),
    }
  })

  let rocketX = cx
  let rocketY = cy
  let exitX = cx
  let blasted = false
  let imploded = false

  const spark = (x: number, y: number, vx: number, vy: number, life: number, s: number) => {
    if (sparks.length < maxSparks) sparks.push({ x, y, vx, vy, age: 0, life, size: s })
  }
  const puff = (x: number, y: number, vx: number, vy: number, s: number, grow: number) => {
    if (puffs.length < maxPuffs) puffs.push({ x, y, vx, vy, age: 0, life: rand(1.0, 1.7), size: s, grow })
  }

  const drawCore = (x: number, y: number, r: number, intensity: number) => {
    const g = r * 5
    ctx.globalAlpha = 0.6 * intensity
    ctx.drawImage(glow, x - g, y - g, g * 2, g * 2)
    ctx.globalAlpha = intensity
    ctx.drawImage(hot, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2)
    ctx.fillStyle = '#fffaf0'
    ctx.beginPath()
    ctx.arc(x, y, r * 0.6, 0, Math.PI * 2)
    ctx.fill()
  }

  const drawText = (sx: number, sy: number, x: number, y: number, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.drawImage(snapshot, x - (size.w * sx) / 2, y - (size.h * sy) / 2, size.w * sx, size.h * sy)
  }

  /** text scale during wind-up + implosion at time `t` */
  const scaleAt = (t: number): [number, number] => {
    if (t < WIND) {
      const p = easeOutCubic(t / WIND)
      return [1 + 0.05 * p, 1 - 0.05 * p]
    }
    const p = clamp01((t - WIND) / (IMPLODE - WIND)) ** 3 // sucked in, ever faster
    return [Math.max(0.002, 1.05 * (1 - p)), Math.max(0.002, 0.95 * (1 - p ** 0.7))]
  }

  return animate(DURATION, (t, dt) => {
    ctx.clearRect(0, 0, width, height)
    const fadeOut = 1 - clamp01((t - (DURATION - 0.4)) / 0.4)

    // ---------- wind-up + implosion ----------
    if (t < IMPLODE) {
      const shake = t > WIND ? ((t - WIND) / (IMPLODE - WIND)) * 2 : 0
      const x = cx + rand(-shake, shake)
      const y = cy + rand(-shake, shake)
      // motion echoes trailing the collapse
      if (t > WIND + 0.08) {
        ctx.globalCompositeOperation = 'lighter'
        const [ex, ey] = scaleAt(t - 0.06)
        drawText(ex, ey, x, y, 0.22)
        const [fx, fy] = scaleAt(t - 0.12)
        drawText(fx, fy, x, y, 0.1)
        ctx.globalCompositeOperation = 'source-over'
      }
      const [sx, sy] = scaleAt(t)
      drawText(sx, sy, x, y, 1 - 0.25 * clamp01((t - WIND) / (IMPLODE - WIND)))

      ctx.globalCompositeOperation = 'lighter'
      // inward streaks
      ctx.strokeStyle = 'rgba(255, 214, 150, 0.8)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      for (const s of streaks) {
        const k = (t - s.t0) / s.dur
        if (k <= 0 || k >= 1) continue
        const a = k ** 2
        const b = Math.max(0, k - 0.25) ** 2
        ctx.moveTo(s.sx + (cx - s.sx) * b, s.sy + (cy - s.sy) * b)
        ctx.lineTo(s.sx + (cx - s.sx) * a, s.sy + (cy - s.sy) * a)
      }
      ctx.globalAlpha = 0.7
      ctx.stroke()
      const p = clamp01((t - WIND) / (IMPLODE - WIND)) ** 2
      if (p > 0.2) drawCore(cx, cy, 1.5 + 3.5 * p, (p - 0.2) / 0.8)
      ctx.globalCompositeOperation = 'source-over'
    }

    // ---------- collapse lands ----------
    if (t >= IMPLODE && !imploded) {
      imploded = true
      rings.push({ t0: t, dur: 0.32, r: 80, flat: 1, x: cx, y: cy })
    }

    // ---------- charge ----------
    if (t >= IMPLODE && t < LIFT) {
      const k = (t - IMPLODE) / (LIFT - IMPLODE)
      const flash = 1 - clamp01((t - IMPLODE) / 0.08)
      const crouch = k > 0.8 ? ((k - 0.8) / 0.2) * 3 : 0
      const j = k * 1.6
      ctx.globalCompositeOperation = 'lighter'
      // a ring closing in on the core, telegraphing the launch
      ctx.strokeStyle = '#ffd896'
      ctx.lineWidth = 1.5
      ctx.globalAlpha = 0.5 * k
      ctx.beginPath()
      ctx.arc(cx, cy, 6 + 44 * (1 - k), 0, Math.PI * 2)
      ctx.stroke()
      drawCore(cx + rand(-j, j), cy + crouch + rand(-j, j), 4.5 + 1.4 * Math.sin(k * Math.PI * 8) + k * 2 + flash * 6, 1)
      ctx.globalCompositeOperation = 'source-over'
      if (Math.random() < 0.35) {
        const a = rand(0, Math.PI * 2)
        spark(cx, cy, Math.cos(a) * rand(60, 140), Math.sin(a) * rand(60, 140), rand(0.15, 0.3), rand(1, 2))
      }
    }

    // ---------- blast-off ----------
    if (t >= LIFT && !blasted) {
      blasted = true
      rings.push({ t0: t, dur: 0.4, r: 110, flat: 0.35, x: cx, y: cy + 4 })
      for (let i = 0; i < (stage.lowPower ? 22 : 40); i++) {
        const a = rand(0.15, Math.PI - 0.15) // downward half
        const v = rand(120, 360)
        spark(cx, cy + 3, Math.cos(a) * v, Math.sin(a) * v * 0.6, rand(0.3, 0.6), rand(1.4, 2.8))
      }
      for (let i = 0; i < (stage.lowPower ? 6 : 12); i++) {
        puff(cx + rand(-6, 6), cy + 6, rand(-110, 110), rand(-10, 20), rand(6, 10), rand(2.5, 4))
      }
    }

    if (t >= LIFT && t < EXIT + 0.05) {
      const q = clamp01((t - LIFT) / (EXIT - LIFT))
      const prevY = rocketY
      rocketY = cy - travel * (0.12 * q + 0.88 * q ** 2.6) // instant kick, then hard acceleration
      rocketX = cx + Math.sin(q * 14) * 3 * (1 - q)
      exitX = rocketX
      const speed = (prevY - rocketY) / Math.max(dt, 1 / 120)

      // trail: fill the gap since last frame so fast motion stays continuous
      const gap = prevY - rocketY
      const steps = Math.min(5, 1 + Math.floor(gap / 10))
      for (let s = 0; s < steps; s++) {
        const y = rocketY + (gap * s) / steps + 6
        spark(rocketX + rand(-3, 3), y, rand(-75, 75), rand(60, 240), rand(0.3, 0.7), rand(1.2, 2.8))
        spark(rocketX + rand(-2, 2), y, rand(-25, 25), rand(30, 120), rand(0.25, 0.5), rand(1, 2))
        if (s % 2 === 0) puff(rocketX + rand(-3, 3), y + 6, rand(-20, 20), rand(-8, 18), rand(5, 9), rand(3, 5))
      }

      if (rocketY > -40) {
        ctx.globalCompositeOperation = 'lighter'
        // speed stretch: the faster it goes, the longer the streak behind the core
        const len = Math.min(170, 14 + speed * 0.07)
        ctx.globalAlpha = 0.85
        ctx.drawImage(glow, rocketX - 7, rocketY - 6, 14, len)
        ctx.drawImage(hot, rocketX - 3, rocketY - 4, 6, len * 0.6)
        drawCore(rocketX, rocketY, 5, 1)
        ctx.globalCompositeOperation = 'source-over'
      }
    }

    // ---------- smoke (under sparks) ----------
    let w = 0
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i]
      p.age += dt
      if (p.age >= p.life) continue
      const k = p.age / p.life
      p.vx = p.vx * (1 - 2.2 * dt) + Math.sin(p.age * 2.2 + p.y * 0.03) * 14 * dt
      p.vy = p.vy * (1 - 1.5 * dt) - 6 * dt // slight rise as it cools
      p.x += p.vx * dt
      p.y += p.vy * dt
      puffs[w++] = p
      const r = p.size * (1 + k * p.grow)
      ctx.globalAlpha = 0.3 * (1 - k) * Math.min(1, p.age * 10) * fadeOut
      ctx.drawImage(smokeDot, p.x - r, p.y - r, r * 2, r * 2)
    }
    puffs.length = w

    // ---------- sparks ----------
    ctx.globalCompositeOperation = 'lighter'
    w = 0
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i]
      p.age += dt
      if (p.age >= p.life) continue
      const k = p.age / p.life
      p.vx *= 1 - 2.5 * dt
      p.vy = p.vy * (1 - 2 * dt) + 260 * dt // drag + gravity: sparks arc back down
      p.x += p.vx * dt
      p.y += p.vy * dt
      sparks[w++] = p
      ctx.globalAlpha = (1 - k) * fadeOut
      ctx.fillStyle = SPARK[Math.min(SPARK.length - 1, Math.floor(k * SPARK.length))]
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
    }
    sparks.length = w

    // ---------- shockwave rings ----------
    ctx.strokeStyle = '#ffe2b0'
    for (const r of rings) {
      const k = (t - r.t0) / r.dur
      if (k >= 1) continue
      const e = easeOutCubic(k)
      ctx.globalAlpha = 0.6 * (1 - k) * fadeOut
      ctx.lineWidth = 3 * (1 - k) + 0.5
      ctx.beginPath()
      ctx.ellipse(r.x, r.y, 4 + r.r * e, (4 + r.r * e) * r.flat, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    // ---------- glint where it left the screen ----------
    const g = (t - EXIT - 0.02) / 0.3
    if (g > 0 && g < 1) {
      const s = 3 + 9 * Math.sin(Math.PI * g)
      ctx.globalAlpha = Math.sin(Math.PI * g) * fadeOut
      ctx.fillStyle = '#fff4dc'
      ctx.fillRect(exitX - s, 7.5, s * 2, 1)
      ctx.fillRect(exitX - 0.5, 8 - s, 1, s * 2)
      ctx.drawImage(hot, exitX - 5, 3, 10, 10)
    }

    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }).finally(() => {
    sparks.length = 0
    puffs.length = 0
    rings.length = 0
    streaks.length = 0
  })
}
