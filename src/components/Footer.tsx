export const linkClass =
  'focus-ring rounded-sm text-ink/85 underline decoration-muted/60 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink'

/** Bottom line on every screen size: the disclaimer and the way to the privacy page. */
export function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 pb-1 text-center text-sm text-muted">
      <span>Stress-relief toy, not therapy.</span>
      <span aria-hidden="true">·</span>
      <a href="#privacy" className={linkClass}>
        Privacy
      </a>
      <span aria-hidden="true">·</span>
      <a href="#claude-code" className={linkClass}>
        For Claude Code
      </a>
    </footer>
  )
}
