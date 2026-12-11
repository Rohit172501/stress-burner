import { useEffect, useId, useRef, useState } from 'react'
import { Close, TerminalIcon } from './icons'
import { linkClass } from './Footer'

const REPO = 'https://github.com/Thecrew1111/stress-burner'
const INSTALL = '/plugin install stress-burner --marketplace Thecrew1111/stress-burner'

interface ClaudeCodeDialogProps {
  open: boolean
  onClose: () => void
}

/** How to get the Claude Code side-panel version. Same native <dialog> pattern as PrivacyDialog. */
export function ClaudeCodeDialog({ open, onClose }: ClaudeCodeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(id)
  }, [copied])

  const copy = () => {
    navigator.clipboard?.writeText(INSTALL).then(() => setCopied(true), () => {})
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => open && onClose()}
      onClick={(e) => e.target === ref.current && onClose()}
      className="privacy-dialog m-auto h-full max-h-[100dvh] w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:h-fit sm:max-h-[90dvh] sm:max-w-xl sm:p-4"
    >
      <div className="flex h-full flex-col overflow-hidden sm:h-auto border-edge bg-panel shadow-2xl sm:max-h-[calc(90dvh-2rem)] sm:rounded-xl sm:border">
        <header className="flex items-center justify-between gap-4 border-b border-edge px-5 py-4 sm:px-7">
          <h2 id={titleId} className="flex items-center gap-2.5 font-display text-2xl font-semibold tracking-wide">
            <TerminalIcon className="h-6 w-6 text-signal" />
            FOR CLAUDE CODE
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-edge bg-card text-ink transition-colors hover:border-muted/60"
          >
            <Close className="h-6 w-6" />
          </button>
        </header>

        <div className="scanlines flex-1 space-y-5 overflow-y-auto px-5 py-5 text-[15px] leading-relaxed text-ink/85 sm:px-7 sm:py-6">
          <p>
            A small Stress Burner panel that sits beside the chat in Claude Code. Type it, then shred, burn or
            launch it. Same sounds. Then back to work.
          </p>

          <ol className="space-y-4">
            <li>
              <p className="font-display text-sm font-semibold tracking-wider text-ink uppercase">1. Open Claude Code</p>
              <p className="text-sm text-muted">In a terminal on your computer.</p>
            </li>
            <li>
              <p className="font-display text-sm font-semibold tracking-wider text-ink uppercase">
                2. Paste this at the prompt
              </p>
              <div className="mt-2 flex items-stretch gap-2">
                <code className="min-w-0 flex-1 rounded-lg border border-edge bg-card px-3 py-2.5 font-mono text-[13px] break-all text-ink sm:break-normal">
                  {INSTALL}
                </code>
                <button
                  type="button"
                  onClick={copy}
                  className="focus-ring shrink-0 rounded-lg border border-signal/40 bg-signal/[0.08] px-3 font-display text-sm font-semibold tracking-wider text-signal uppercase transition-colors hover:bg-signal/[0.15]"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p role="status" className="sr-only">
                {copied ? 'Install line copied' : ''}
              </p>
            </li>
            <li>
              <p className="font-display text-sm font-semibold tracking-wider text-ink uppercase">
                3. Answer y, pick a scope
              </p>
              <p className="text-sm text-muted">
                The panel opens with your next session. <code className="font-mono text-ink">/burner</code> opens it
                any time.
              </p>
            </li>
          </ol>

          <div className="rounded-lg border border-signal/40 bg-signal/[0.07] px-4 py-3 text-ink">
            What you type in the panel never reaches Claude and never leaves your machine.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4 text-sm text-muted">
            <span>Community plugin. Not made by or affiliated with Anthropic.</span>
            <a href={REPO} target="_blank" rel="noopener noreferrer" className={linkClass}>
              View on GitHub
            </a>
          </div>
        </div>
      </div>
    </dialog>
  )
}
