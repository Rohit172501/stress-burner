import { useId } from 'react'

interface ToggleProps {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
}

/** Accessible on/off switch: the label names it, the description is read as help text. */
export function Toggle({ checked, onChange, label, description }: ToggleProps) {
  const id = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-desc` : undefined}
      onClick={() => onChange(!checked)}
      className="focus-ring group flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left"
    >
      <span className="min-w-0">
        <span id={`${id}-label`} className="block font-display text-sm font-semibold tracking-wide text-ink uppercase">
          {label}
        </span>
        {description && (
          <span id={`${id}-desc`} className="block text-xs text-muted">
            {description}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {/* State in text too, not colour alone. */}
        <span
          aria-hidden="true"
          className={`w-6 text-right font-display text-xs font-semibold tracking-wider ${checked ? 'text-signal' : 'text-muted'}`}
        >
          {checked ? 'ON' : 'OFF'}
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors group-hover:border-muted/60 ${
            checked ? 'border-signal/60 bg-signal/25' : 'border-edge bg-card'
          }`}
        >
          <span
            className={`h-4 w-4 rounded-full transition-transform ${
              checked ? 'translate-x-6 bg-signal shadow-[0_0_8px_var(--color-signal)]' : 'translate-x-1 bg-muted'
            }`}
          />
        </span>
      </span>
    </button>
  )
}
