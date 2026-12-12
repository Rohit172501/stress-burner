import { AnimatePresence, motion } from 'motion/react'
import { LANGUAGE_NAMES, type LanguageCode, type MethodId } from '../lib/counterProtocol'
import { Lock } from './icons'

export interface PendingCount {
  method: MethodId
  language: LanguageCode
}

interface AskToCountProps {
  pending: PendingCount | null
  onCount: () => void
  onDecline: () => void
}

const Chip = ({ children }: { children: string }) => (
  <span className="rounded border border-signal/40 bg-[#101317] px-1.5 py-0.5 font-display text-xs font-semibold tracking-wider text-signal">
    {children}
  </span>
)

/**
 * Shown once, after the first destroy made with sharing off. It asks; it never
 * shares on its own. Holds only the method + language of that destroy, never text.
 */
export function AskToCount({ pending, onCount, onDecline }: AskToCountProps) {
  const lang = pending ? LANGUAGE_NAMES[pending.language] : undefined
  return (
    <AnimatePresence>
      {pending && (
        <motion.div
          role="region"
          aria-label="Add this to the Stress Log?"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col gap-3 rounded-xl border border-signal/40 bg-signal/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold tracking-wide text-ink">Add this to the Stress Log?</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted">
              <Lock className="h-3.5 w-3.5 shrink-0 text-signal" />
              <span>Shares only</span>
              <Chip>{pending.method.toUpperCase()}</Chip>
              {lang && (
                <>
                  <span aria-hidden="true">+</span>
                  <Chip>{lang.toUpperCase()}</Chip>
                </>
              )}
              <span>Never your text.</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onCount}
              className="focus-ring min-h-11 rounded-lg border border-signal/60 bg-signal/[0.15] px-4 font-display text-base font-semibold tracking-wider text-signal uppercase transition-colors hover:bg-signal/25"
            >
              Count it
            </button>
            <button
              type="button"
              onClick={onDecline}
              className="focus-ring min-h-11 rounded-lg px-3 text-sm text-muted transition-colors hover:text-ink"
            >
              No thanks
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
