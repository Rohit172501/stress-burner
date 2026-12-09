import { PLAY, playTick } from '../audio/sounds'
import type { Method } from '../lib/methods'
import { prefersReducedMotion } from '../lib/reducedMotion'
import { burn } from './burn'
import { launch } from './launch'
import { shred } from './shred'
import { createStage, fade, type Stage } from './stage'

const EFFECTS: Record<Method, (stage: Stage) => Promise<void>> = { shred, burn, launch }

/**
 * Plays the destruction effect + sound for `method` on the textarea's text.
 *
 * MUST be called synchronously inside the click handler, before React
 * re-renders and veils the textarea: the snapshot (and the overlay's first
 * frame) is taken right here, so there's never a blank frame.
 *
 * Resolves once every canvas/particle created by the effect has been removed.
 */
export function runEffect(method: Method, el: HTMLTextAreaElement): Promise<void> {
  const reduced = prefersReducedMotion()
  let stage: Stage
  try {
    stage = createStage(el)
  } catch (err) {
    return Promise.reject(err)
  }
  if (reduced) playTick(method)
  else PLAY[method]()
  const effect = reduced ? fade : EFFECTS[method]
  return effect(stage).finally(() => stage.destroy())
}
