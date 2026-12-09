import { animate, clamp01, colorRamp, glowSprite, rand, type Stage } from './stage'
import { BURN_T } from './timeline'

/**
 * BURN — a ragged flame front climbs the text from the bottom. Ahead of it the
 * letters scorch brown and start to glow; at the front they're eaten away under
 * flickering flame tongues, throwing embers. Embers rise on their own heat and
 * cool white → orange → red; most finish as grey ash flakes that tumble and
 * drift down slowly. A faint warm light follows the front.
 */
const { start: START, climb: CLIMB, duration: DURATION } = BURN_T
const SAMPLE_STEP = 2 // CSS px between sampled glyph pixels
const PREHEAT = 0.32 // s of glow before a pixel ignites
const CHAR_LEAD = 0.2 // s before ignition the pixel scorches brown
const FLAME_T = 0.3 // s a flame tongue lingers after ignition
const ASH_TEMP = 0.22 // embers below this temperature turn to ash (or wink out)

// ember temperature 1 → 0: white-yellow → orange → red → dark red
const HEAT = colorRamp([
  [255, 244, 200],
  [255, 196, 90],
  [255, 128, 40],
  [214, 58, 31],
  [120, 30, 20],
])
const ASH = ['#5d5955', '#6e6964', '#4c4846']

interface Pixel {
  x: number
  y: number
  ign: number
  seed: number
}

interface Ember {
  x: number
  y: number
  vx: number
  vy: number
  temp: number
  cool: number
  size: number
  seed: number
  ash: boolean
  age: number
  life: number
  rot: number
  vrot: number
  shade: string
}

interface Smoke {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
}

export function burn(stage: Stage): Promise<void> {
  const { ctx, snapshot, origin, size, width, height, dpr } = stage
  const maxPixels = stage.lowPower ? 900 : 1800
  const maxEmbers = stage.lowPower ? 320 : 640
  const maxSmoke = stage.lowPower ? 18 : 36
  const flameOrange = glowSprite(255, 120, 36)
  const flameCore = glowSprite(255, 214, 120)
  const emberGlow = glowSprite(255, 140, 50)
  const smokeDot = glowSprite(150, 146, 142)

  // --- sample glyph pixels on an even grid (every glyph pixel is near a sample) ---
  const sctx = snapshot.getContext('2d')!
  const img = sctx.getImageData(0, 0, snapshot.width, snapshot.height).data
  const pa = rand(0, 6.28)
  const pb = rand(0, 6.28)
  const sample = (stepDev: number) => {
    const out: Pixel[] = []
    for (let py = 0; py < snapshot.height; py += stepDev) {
      for (let px = 0; px < snapshot.width; px += stepDev) {
        if (img[(py * snapshot.width + px) * 4 + 3] > 60) {
          const x = origin.x + px / dpr
          // two layered waves → irregular tongues in the front, plus a little grain
          const wave = Math.sin(x * 0.035 + pa) * 0.09 + Math.sin(x * 0.11 + pb) * 0.05
          out.push({
            x,
            y: origin.y + py / dpr,
            ign: START + 0.14 + (1 - py / snapshot.height) * CLIMB + wave + rand(0, 0.25),
            seed: rand(0, 6.28),
          })
        }
      }
    }
    return out
  }
  // Count first (no allocations), then sample once at a grid coarse enough for the budget.
  let step = SAMPLE_STEP
  const fineDev = Math.max(1, Math.round(step * dpr))
  let opaque = 0
  for (let py = 0; py < snapshot.height; py += fineDev)
    for (let px = 0; px < snapshot.width; px += fineDev)
      if (img[(py * snapshot.width + px) * 4 + 3] > 60) opaque++
  if (opaque > maxPixels) step *= Math.sqrt(opaque / maxPixels)
  const pixels = sample(Math.max(1, Math.round(step * dpr)))
  pixels.sort((a, b) => a.ign - b.ign)
  // generous radius so anti-aliased glyph edges between samples go too
  const eraseR = step * 1.3 * dpr
  const lastIgnition = pixels.length ? pixels[pixels.length - 1].ign : 0
  const cx = origin.x + size.w / 2

  // Working copy of the text: scorched, then eaten away.
  const work = document.createElement('canvas')
  work.width = snapshot.width
  work.height = snapshot.height
  const wctx = work.getContext('2d')!
  wctx.drawImage(snapshot, 0, 0)

  const embers: Ember[] = []
  const smoke: Smoke[] = []
  let charCursor = 0
  let cursor = 0 // pixels before this have ignited
  let flameStart = 0 // first pixel whose flame tongue is still alive

  const done = animate(DURATION, (t, dt) => {
    // scorch: letters darken just ahead of the front
    if (charCursor < pixels.length && pixels[charCursor].ign - CHAR_LEAD <= t) {
      wctx.globalCompositeOperation = 'source-atop'
      wctx.fillStyle = 'rgba(70, 34, 16, 0.7)'
      wctx.beginPath()
      while (charCursor < pixels.length && pixels[charCursor].ign - CHAR_LEAD <= t) {
        const p = pixels[charCursor++]
        const x = (p.x - origin.x) * dpr
        const y = (p.y - origin.y) * dpr
        wctx.moveTo(x + eraseR * 1.8, y)
        wctx.arc(x, y, eraseR * 1.8, 0, Math.PI * 2)
      }
      wctx.fill()
    }

    // ignite: erase + throw embers
    if (cursor < pixels.length && pixels[cursor].ign <= t) {
      wctx.globalCompositeOperation = 'destination-out'
      wctx.beginPath()
      while (cursor < pixels.length && pixels[cursor].ign <= t) {
        const p = pixels[cursor++]
        const x = (p.x - origin.x) * dpr
        const y = (p.y - origin.y) * dpr
        wctx.moveTo(x + eraseR, y)
        wctx.arc(x, y, eraseR, 0, Math.PI * 2)
        if (embers.length < maxEmbers && Math.random() < 0.45) {
          embers.push({
            x: p.x,
            y: p.y,
            vx: rand(-20, 20),
            vy: -rand(40, 120),
            temp: 1,
            cool: rand(1.1, 2.2),
            size: rand(1.6, 3.2),
            seed: rand(0, 6.28),
            ash: false,
            age: 0,
            life: 0,
            rot: rand(0, 6.28),
            vrot: rand(-4, 4),
            shade: ASH[Math.floor(Math.random() * ASH.length)],
          })
        }
        if (smoke.length < maxSmoke && Math.random() < 0.025) {
          smoke.push({ x: p.x, y: p.y - 8, vx: rand(-8, 8), vy: -rand(25, 55), age: 0, life: rand(1.1, 1.7), size: rand(10, 16) })
        }
      }
      wctx.fill()
    }
    while (flameStart < cursor && t - pixels[flameStart].ign > FLAME_T) flameStart++

    ctx.clearRect(0, 0, width, height)
    const fadeOut = 1 - clamp01((t - (DURATION - 0.6)) / 0.6)

    // remaining (scorched) text; anti-aliased leftovers fade once the front has passed
    ctx.globalAlpha = fadeOut * (1 - clamp01((t - lastIgnition) / 0.25))
    ctx.drawImage(work, origin.x, origin.y, size.w, size.h)

    // smoke (under the fire)
    let w = 0
    for (let i = 0; i < smoke.length; i++) {
      const s = smoke[i]
      s.age += dt
      if (s.age >= s.life) continue
      const k = s.age / s.life
      s.vx += Math.sin(s.age * 2 + s.y * 0.02) * 12 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      smoke[w++] = s
      const r = s.size * (1 + k * 2.2)
      ctx.globalAlpha = 0.09 * Math.sin(Math.PI * k) * fadeOut
      ctx.drawImage(smokeDot, s.x - r, s.y - r, r * 2, r * 2)
    }
    smoke.length = w

    ctx.globalCompositeOperation = 'lighter'

    // warm light following the front
    const active = cursor - flameStart
    if (active > 0) {
      const frontY = pixels[Math.min(cursor, pixels.length - 1)].y
      const glow = Math.min(1, active / Math.max(30, pixels.length * 0.12))
      ctx.globalAlpha = 0.16 * glow * fadeOut
      ctx.drawImage(flameOrange, cx - size.w * 0.65, frontY - 70, size.w * 1.3, 120)
    }

    // pre-heat: letters glow just ahead of the front
    for (let i = cursor; i < pixels.length; i += 2) {
      const p = pixels[i]
      const lead = p.ign - t
      if (lead > PREHEAT) break
      const k = 1 - lead / PREHEAT
      const r = 3 + k * 6
      ctx.globalAlpha = k * 0.45 * fadeOut
      ctx.drawImage(flameOrange, p.x - r, p.y - r, r * 2, r * 2)
    }

    // flame tongues where the front just passed: stretched upward, flickering
    for (let i = flameStart; i < cursor; i += 2) {
      const p = pixels[i]
      const age = (t - p.ign) / FLAME_T
      const f = 0.7 + 0.3 * Math.sin(t * 38 + p.seed)
      const hgt = (9 + 15 * (1 - age)) * f
      ctx.globalAlpha = (1 - age) * 0.7 * fadeOut
      ctx.drawImage(flameOrange, p.x - 4, p.y - hgt * 0.8, 8, hgt)
      ctx.globalAlpha = (1 - age) * 0.8 * fadeOut
      ctx.drawImage(flameCore, p.x - 2, p.y - hgt * 0.45, 4, hgt * 0.55)
    }

    // embers → ash
    w = 0
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i]
      e.age += dt
      if (!e.ash) {
        e.temp *= Math.exp(-e.cool * dt)
        e.vy += (40 - 170 * e.temp) * dt // buoyant while hot, heavier as it cools
        e.vy *= 1 - 1.2 * dt
        e.vx += Math.sin(e.age * 7 + e.seed) * 55 * dt
        e.vx *= 1 - dt
        if (e.temp < ASH_TEMP) {
          if (Math.random() < 0.4) continue // winks out
          e.ash = true
          e.age = 0
          e.life = rand(1.0, 1.8)
          e.size *= rand(1.1, 1.6)
        }
      } else {
        if (e.age >= e.life) continue
        e.vy += (22 - e.vy) * 1.6 * dt // flakes settle to a slow fall
        e.vx += Math.sin(e.age * 2.4 + e.seed) * 32 * dt
        e.vx *= 1 - 0.8 * dt
        e.rot += e.vrot * dt
      }
      e.x += e.vx * dt
      e.y += e.vy * dt
      embers[w++] = e

      if (!e.ash) {
        const flick = 0.8 + 0.2 * Math.sin(e.age * 40 + e.seed)
        const g = 2 + e.size * 4 * e.temp
        ctx.globalAlpha = e.temp * 0.55 * flick * fadeOut
        ctx.drawImage(emberGlow, e.x - g, e.y - g, g * 2, g * 2)
        ctx.globalAlpha = flick * fadeOut
        ctx.fillStyle = HEAT[Math.min(HEAT.length - 1, Math.floor((1 - e.temp) * HEAT.length))]
        const s = e.size * (0.6 + 0.4 * e.temp)
        ctx.fillRect(e.x - s / 2, e.y - s / 2, s, s)
      }
    }
    embers.length = w

    // ash flakes: flat, tumbling (drawn after the additive pass)
    ctx.globalCompositeOperation = 'source-over'
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i]
      if (!e.ash) continue
      const k = e.age / e.life
      ctx.globalAlpha = 0.85 * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) * fadeOut
      ctx.fillStyle = e.age < 0.2 ? '#5a3328' : e.shade // last bit of red as it turns grey
      ctx.save()
      ctx.translate(e.x, e.y)
      ctx.rotate(e.rot)
      ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(e.rot * 1.7 + e.seed)))
      ctx.fillRect(-e.size / 2, -e.size * 0.35, e.size, e.size * 0.7)
      ctx.restore()
    }

    ctx.globalAlpha = 1
  })

  return done.finally(() => {
    work.width = work.height = 0
    pixels.length = 0
    embers.length = 0
    smoke.length = 0
  })
}
