/**
 * Tiny Web Audio engine.
 * - The AudioContext is created lazily on the first user gesture (autoplay policy).
 * - Mute is applied on the master gain AND short-circuits synthesis entirely,
 *   so a muted page does no audio work at all.
 * All sounds are synthesized; there are no audio files.
 */

const VOLUME = 0.55

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let muted = false

type AudioCtor = typeof AudioContext

export function unlockAudio(): void {
  if (!ctx) {
    const Ctor: AudioCtor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext
    if (!Ctor) return
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : VOLUME
    // Gentle limiter so overlapping layers never clip.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 8
    master.connect(limiter)
    limiter.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
}

export function setAudioMuted(next: boolean): void {
  muted = next
  if (ctx && master) master.gain.setTargetAtTime(next ? 0 : VOLUME, ctx.currentTime, 0.015)
}

export interface AudioOut {
  ctx: AudioContext
  out: AudioNode
  /** start time for scheduling (slightly in the future to avoid clicks) */
  t0: number
  noise: AudioBuffer
}

/** Returns null when muted or audio is unavailable — callers should just bail. */
export function getAudio(): AudioOut | null {
  if (muted || !ctx || !master || ctx.state === 'closed') return null
  if (!noiseBuffer) {
    const len = ctx.sampleRate * 2
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  }
  return { ctx, out: master, t0: ctx.currentTime + 0.01, noise: noiseBuffer }
}
