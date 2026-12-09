import type { Method } from '../lib/methods'
import { BURN_T, LAUNCH_T, SHRED_T } from '../effects/timeline'
import { getAudio, type AudioOut } from './engine'

/**
 * Short synthesized sounds. Aesthetic: mechanical / chiptune / tactile —
 * square blips, filtered noise, small motors. Nothing cinematic.
 * Every node is scheduled with a stop time, so it is garbage-collected after.
 */

const rand = (min: number, max: number) => min + Math.random() * (max - min)

function gainEnv(a: AudioOut, at: number, peak: number, attack: number, release: number): GainNode {
  const g = a.ctx.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(peak, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + release)
  g.connect(a.out)
  return g
}

function noise(a: AudioOut, at: number, dur: number): AudioBufferSourceNode {
  const src = a.ctx.createBufferSource()
  src.buffer = a.noise
  src.loop = true
  src.start(at, rand(0, 1.5))
  src.stop(at + dur + 0.05)
  return src
}

function hp(a: AudioOut, freq: number): BiquadFilterNode {
  const f = a.ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = freq
  return f
}

function bandpass(a: AudioOut, freq: number, q: number): BiquadFilterNode {
  const f = a.ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  return f
}

function blip(a: AudioOut, at: number, freq: number, dur: number, vol: number, type: OscillatorType = 'square', endFreq?: number) {
  const osc = a.ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, at + dur)
  osc.connect(gainEnv(a, at, vol, 0.004, dur))
  osc.start(at)
  osc.stop(at + dur + 0.05)
}

/**
 * Paper shredder, timed to the visual feed:
 * motor spins up → rollers grab (thunk) → loaded grinding + paper tear while
 * the sheet feeds → load drops (motor briefly revs) → spin-down.
 */
export function playShred() {
  const a = getAudio()
  if (!a) return
  const { ctx, t0 } = a
  const grab = t0 + SHRED_T.grab
  const done = t0 + SHRED_T.feedEnd
  const end = done + 0.4

  // Motor: buzzy saw through a lowpass. Pitch sags under load, revs when free.
  const motor = ctx.createOscillator()
  motor.type = 'sawtooth'
  motor.frequency.setValueAtTime(45, t0)
  motor.frequency.exponentialRampToValueAtTime(110, grab)
  motor.frequency.exponentialRampToValueAtTime(88, grab + 0.06) // bogs down on the paper
  motor.frequency.setValueAtTime(88, done)
  motor.frequency.exponentialRampToValueAtTime(125, done + 0.08) // unloaded rev
  motor.frequency.exponentialRampToValueAtTime(40, end)
  const mlp = ctx.createBiquadFilter()
  mlp.type = 'lowpass'
  mlp.frequency.value = 520
  mlp.Q.value = 2
  const mg = ctx.createGain()
  mg.gain.setValueAtTime(0.0001, t0)
  mg.gain.exponentialRampToValueAtTime(0.14, t0 + 0.08)
  mg.gain.setValueAtTime(0.14, done + 0.08)
  mg.gain.exponentialRampToValueAtTime(0.0001, end)
  motor.connect(mlp).connect(mg).connect(a.out)
  motor.start(t0)
  motor.stop(end + 0.05)

  // Grab: short low thunk + click as the rollers bite.
  blip(a, grab, 150, 0.06, 0.14, 'square', 60)
  noise(a, grab, 0.02).connect(hp(a, 2500)).connect(gainEnv(a, grab, 0.25, 0.001, 0.015))

  // Paper tearing through the blades: bright noise, chopped by a fast gate.
  const tear = ctx.createBiquadFilter()
  tear.type = 'bandpass'
  tear.frequency.value = 3200
  tear.Q.value = 0.9
  const gate = ctx.createGain()
  gate.gain.value = 0.5
  const lfo = ctx.createOscillator()
  lfo.type = 'square'
  lfo.frequency.value = 46
  const depth = ctx.createGain()
  depth.gain.value = 0.5
  lfo.connect(depth).connect(gate.gain)
  lfo.start(grab)
  lfo.stop(done + 0.1)
  const tg = ctx.createGain()
  tg.gain.setValueAtTime(0.0001, grab)
  tg.gain.exponentialRampToValueAtTime(0.26, grab + 0.03)
  tg.gain.setValueAtTime(0.26, done - 0.05)
  tg.gain.exponentialRampToValueAtTime(0.0001, done + 0.06)
  noise(a, grab, done - grab + 0.1).connect(tear).connect(gate).connect(tg).connect(a.out)

  // Grinding body under the tear (lower band, slower wobble).
  const grind = ctx.createBiquadFilter()
  grind.type = 'bandpass'
  grind.frequency.value = 900
  grind.Q.value = 1.4
  const gg = ctx.createGain()
  gg.gain.setValueAtTime(0.0001, grab)
  gg.gain.exponentialRampToValueAtTime(0.16, grab + 0.04)
  gg.gain.setValueAtTime(0.16, done - 0.05)
  gg.gain.exponentialRampToValueAtTime(0.0001, done + 0.05)
  noise(a, grab, done - grab + 0.1).connect(grind).connect(gg).connect(a.out)

  // Irregular blade ticks while feeding.
  for (let at = grab + 0.03; at < done; at += rand(0.035, 0.08)) {
    blip(a, at, rand(1700, 2600), 0.008, rand(0.02, 0.05))
  }
}

/**
 * Fire, timed to the visual front: a soft "fwump" as it catches, a low
 * breathy flame bed while it climbs, and dry crackles whose density follows
 * the burn (sparse → busy → sparse), with a few deeper pops.
 */
export function playBurn() {
  const a = getAudio()
  if (!a) return
  const { ctx, t0 } = a
  const ignite = t0 + BURN_T.start
  const peak = ignite + 0.35
  const out = ignite + BURN_T.climb + 0.45 // front reaches the top
  const end = out + 0.5

  // Catch: lowpassed noise opening up quickly, like air being pulled in.
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.Q.value = 0.7
  lp.frequency.setValueAtTime(180, ignite)
  lp.frequency.exponentialRampToValueAtTime(1400, ignite + 0.22)
  lp.frequency.exponentialRampToValueAtTime(500, ignite + 0.6)
  noise(a, ignite, 0.7).connect(lp).connect(gainEnv(a, ignite, 0.34, 0.07, 0.55))

  // Flame bed: breathy band of noise with a slow flutter.
  const bed = bandpass(a, 700, 0.6)
  const flutter = ctx.createGain()
  flutter.gain.value = 0.8
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 7
  const depth = ctx.createGain()
  depth.gain.value = 0.2
  lfo.connect(depth).connect(flutter.gain)
  lfo.start(ignite)
  lfo.stop(end + 0.05)
  const bg = ctx.createGain()
  bg.gain.setValueAtTime(0.0001, ignite)
  bg.gain.exponentialRampToValueAtTime(0.13, peak)
  bg.gain.setValueAtTime(0.13, out - 0.3)
  bg.gain.exponentialRampToValueAtTime(0.0001, end)
  noise(a, ignite, end - ignite).connect(bed).connect(flutter).connect(bg).connect(a.out)

  // Crackles: tiny resonant clicks, densest mid-burn (sin-shaped probability).
  const span = end - ignite
  let placed = 0
  for (let i = 0; i < 160 && placed < 55; i++) {
    const u = Math.random()
    if (Math.random() > Math.sin(Math.PI * u) ** 0.7) continue
    placed++
    const at = ignite + 0.05 + u * (span - 0.1)
    const f = bandpass(a, rand(1800, 6500), rand(2, 5))
    noise(a, at, 0.03).connect(f).connect(gainEnv(a, at, rand(0.15, 0.55), 0.0008, rand(0.004, 0.018)))
  }
  // A few deeper pops (pockets of air / knots).
  for (let i = 0; i < 5; i++) {
    const at = ignite + rand(0.25, span - 0.4)
    const f = bandpass(a, rand(380, 800), 6)
    noise(a, at, 0.06).connect(f).connect(gainEnv(a, at, rand(0.5, 0.8), 0.001, rand(0.03, 0.05)))
  }
}

/**
 * Launch, timed to the visual: a reverse whoosh sucks the text in and lands
 * on a thump; a quick chiptune charge climbs; the blast is a punchy noise hit
 * + sub kick, followed by a rising, receding whoosh and pitch sweep; a tiny
 * high ping as it leaves the screen.
 */
export function playLaunch() {
  const a = getAudio()
  if (!a) return
  const { ctx, t0 } = a
  const implode = t0 + LAUNCH_T.implode
  const lift = t0 + LAUNCH_T.liftoff
  const exit = t0 + LAUNCH_T.exit

  // Suck-in: rising band of noise that swells, then cuts off at the implosion.
  const suck = bandpass(a, 400, 1.4)
  suck.frequency.setValueAtTime(400, t0 + LAUNCH_T.windUp)
  suck.frequency.exponentialRampToValueAtTime(2600, implode)
  const sg = ctx.createGain()
  sg.gain.setValueAtTime(0.0001, t0 + LAUNCH_T.windUp)
  sg.gain.exponentialRampToValueAtTime(0.3, implode - 0.01)
  sg.gain.linearRampToValueAtTime(0.0001, implode + 0.015)
  noise(a, t0, implode - t0 + 0.05).connect(suck).connect(sg).connect(a.out)
  blip(a, implode, 150, 0.14, 0.3, 'sine', 55) // thump

  // Charge: fast rising square arpeggio.
  const notes = [392, 494, 587, 784, 988]
  const stepT = (LAUNCH_T.liftoff - LAUNCH_T.implode - 0.04) / notes.length
  notes.forEach((f, i) => blip(a, implode + 0.03 + i * stepT, f, stepT * 0.8, 0.05 + i * 0.006))

  // Blast: short broadband hit + sub kick.
  const hit = ctx.createBiquadFilter()
  hit.type = 'lowpass'
  hit.frequency.setValueAtTime(5000, lift)
  hit.frequency.exponentialRampToValueAtTime(600, lift + 0.15)
  noise(a, lift, 0.2).connect(hit).connect(gainEnv(a, lift, 0.5, 0.002, 0.16))
  blip(a, lift, 110, 0.22, 0.4, 'sine', 38)

  // Rising, receding whoosh: pitch climbs while it gets quieter (moving away).
  const wh = bandpass(a, 500, 1.6)
  wh.frequency.setValueAtTime(500, lift)
  wh.frequency.exponentialRampToValueAtTime(5200, exit)
  const wg = ctx.createGain()
  wg.gain.setValueAtTime(0.0001, lift)
  wg.gain.exponentialRampToValueAtTime(0.36, lift + 0.06)
  wg.gain.exponentialRampToValueAtTime(0.0001, exit + 0.15)
  noise(a, lift, exit - lift + 0.2).connect(wh).connect(wg).connect(a.out)
  blip(a, lift + 0.02, 220, exit - lift, 0.04, 'square', 1800)

  // Gone: tiny ping where it left.
  blip(a, exit + 0.03, 2093, 0.06, 0.035, 'square')
  blip(a, exit + 0.09, 3136, 0.08, 0.025, 'square')
}

/** Reduced-motion companion: one very short tick per method. */
export function playTick(method: Method) {
  const a = getAudio()
  if (!a) return
  if (method === 'shred') blip(a, a.t0, 520, 0.07, 0.07)
  else if (method === 'burn') blip(a, a.t0, 300, 0.09, 0.07, 'triangle', 220)
  else blip(a, a.t0, 600, 0.09, 0.06, 'square', 900)
}

export const PLAY: Record<Method, () => void> = {
  shred: playShred,
  burn: playBurn,
  launch: playLaunch,
}
