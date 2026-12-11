import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Close, Lock, LogoWheel, Menu, PhoneBolt, TerminalIcon } from './icons'
import { MuteToggle } from './MuteToggle'
import { linkClass } from './Footer'

interface HeaderProps {
  muted: boolean
  onMutedChange: (next: boolean) => void
}

/** Refers to the typed text only (see the privacy page), hence the spoken label. */
export function NoLogsBadge() {
  return (
    <span
      title="Your text is never logged, stored or sent"
      className="inline-flex items-center gap-1.5 rounded-md border border-signal/25 bg-signal/[0.06] px-2.5 py-1 font-display text-xs font-semibold tracking-[0.14em] text-ink/85 uppercase">
      <Lock className="h-3.5 w-3.5 text-signal" />
      <span aria-hidden="true">No logs • Zero trace</span>
      <span className="sr-only">Your text: no logs, zero trace</span>
    </span>
  )
}

export function Header({ muted, onMutedChange }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const firstItemRef = useRef<HTMLButtonElement>(null)

  // Open: move focus into the menu. Escape or a click outside closes it;
  // Escape returns focus to the menu button so keyboard users aren't lost.
  useEffect(() => {
    if (!menuOpen) return
    firstItemRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node
      if (!menuRef.current?.contains(t) && !menuButtonRef.current?.contains(t)) setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [menuOpen])

  // Tabbing out of the menu closes it (it's a disclosure, not a modal trap).
  const onMenuBlur = (e: FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget as Node | null
    if (next && !menuRef.current?.contains(next) && !menuButtonRef.current?.contains(next)) setMenuOpen(false)
  }

  return (
    <header className="relative flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 lg:gap-4">
        <LogoWheel className="hidden h-14 w-14 text-ink/90 lg:block" />
        <PhoneBolt className="h-9 w-9 shrink-0 text-sky-300 lg:hidden" />
        <div>
          <h1 className="font-display text-2xl leading-none font-semibold tracking-wide lg:text-5xl">
            STRESS BURNER
          </h1>
          <p className="mt-1 text-sm text-muted lg:mt-2 lg:text-lg">Type it. Destroy it. Leave no traces.</p>
        </div>
      </div>

      {/* Desktop controls */}
      <div className="hidden items-center gap-3 lg:flex">
        <p className="rounded-lg border border-edge bg-card/60 px-4 py-2.5 font-display text-sm tracking-wide text-ink/85">
          DISCLAIMER: Stress-relief toy, not therapy.
        </p>
        <a
          href="#claude-code"
          title="Get Stress Burner as a side panel in Claude Code"
          className="focus-ring inline-flex items-center gap-2 rounded-lg border border-edge bg-card/60 px-3 py-2.5 whitespace-nowrap font-display text-sm tracking-wide text-ink/85 transition-colors hover:border-signal/50 hover:text-ink">
          <TerminalIcon className="h-4 w-4 text-signal" />
          FOR CLAUDE CODE
        </a>
        <MuteToggle muted={muted} onChange={onMutedChange} />
      </div>

      {/* Mobile menu */}
      <button
        ref={menuButtonRef}
        type="button"
        aria-label="Settings menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? 'mobile-menu' : undefined}
        onClick={() => setMenuOpen((o) => !o)}
        className={`focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-ink transition-colors lg:hidden ${
          menuOpen ? 'border-edge bg-card' : 'border-transparent active:bg-card'
        }`}
      >
        {menuOpen ? <Close className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
      </button>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            ref={menuRef}
            id="mobile-menu"
            role="region"
            aria-label="Settings"
            onBlur={onMenuBlur}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 z-20 mt-2 w-full max-w-xs space-y-3 rounded-xl border border-edge bg-panel p-4 shadow-2xl lg:hidden"
          >
            <MuteToggle ref={firstItemRef} variant="row" muted={muted} onChange={onMutedChange} />
            <div className="h-px bg-edge" />
            <a href="#privacy" onClick={() => { setMenuOpen(false); menuButtonRef.current?.focus() }} className={`${linkClass} flex min-h-11 items-center text-sm`}>
              How privacy works
            </a>
            <a href="#claude-code" onClick={() => setMenuOpen(false)} className={`${linkClass} flex min-h-11 items-center text-sm`}>
              Get it for Claude Code
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
