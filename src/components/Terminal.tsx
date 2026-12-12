import type { ReactNode, Ref } from 'react'
import { MAX_CHARS } from '../lib/tension'
import { NoLogsBadge } from './Header'
import { Lock, TerminalIcon } from './icons'

interface TerminalProps {
  text: string
  onTextChange: (next: string) => void
  /** true while a destruction effect runs: input is read-only and its text is hidden
   *  (the effect overlay is drawing a canvas copy of it instead) */
  locked: boolean
  textareaRef?: Ref<HTMLTextAreaElement>
  children?: ReactNode
}

/**
 * MAIN TERMINAL panel. On desktop it is one framed panel containing the
 * textarea, meter and buttons; on mobile the panel chrome disappears and the
 * children render as stacked cards.
 */
export function Terminal({ text, onTextChange, locked, textareaRef, children }: TerminalProps) {
  const count = text.length
  const nearLimit = count >= MAX_CHARS - 50

  return (
    <section
      aria-label="Main terminal"
      className="space-y-4 lg:space-y-3 lg:scanlines lg:rounded-xl lg:border lg:border-edge lg:bg-panel lg:p-5"
    >
      <div className="hidden lg:block">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-3 font-display text-xl font-semibold tracking-wide">
            <TerminalIcon className="h-6 w-6 text-muted" />
            MAIN TERMINAL
          </h2>
          <NoLogsBadge />
        </div>
        <div className="glow-line mx-auto mt-3 w-2/5" />
      </div>

      <div className="relative rounded-xl border border-edge bg-[#101317] shadow-[inset_0_2px_12px_rgb(0_0_0/0.6)] transition-[border-color,box-shadow] focus-within:border-signal/60 focus-within:shadow-[inset_0_2px_12px_rgb(0_0_0/0.6),0_0_0_3px_color-mix(in_srgb,var(--color-signal)_14%,transparent)]">
        <label htmlFor="tension-input" className="sr-only">
          Type your tension
        </label>
        <textarea
          ref={textareaRef}
          id="tension-input"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          readOnly={locked}
          aria-busy={locked}
          aria-describedby="tension-count tension-privacy"
          maxLength={MAX_CHARS}
          rows={4}
          placeholder="Type your tension…"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={`block w-full resize-none bg-transparent px-4 pt-4 pb-9 text-lg leading-relaxed placeholder:text-muted focus:outline-none lg:h-[clamp(8.75rem,20vh,13rem)] lg:px-5 lg:text-2xl ${
            locked ? 'text-transparent caret-transparent select-none' : 'text-ink'
          }`}
        />
        <span
          id="tension-count"
          className={`pointer-events-none absolute right-4 bottom-3 font-display text-base tabular-nums ${
            nearLimit ? 'text-boil' : 'text-muted'
          }`}
        >
          {count} / {MAX_CHARS}
          <span className="sr-only"> characters</span>
        </span>
        {/* Mobile has no terminal header, so the privacy promise sits inside the input. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-4 flex items-center gap-1.5 font-display text-xs font-semibold tracking-[0.14em] text-muted uppercase lg:hidden"
        >
          <Lock className="h-3.5 w-3.5 text-signal" />
          No logs • Zero trace
        </span>
        <span id="tension-privacy" className="sr-only">
          Your text stays in this browser and is never sent. It is cleared once destroyed.
        </span>
      </div>

      {children}
    </section>
  )
}
