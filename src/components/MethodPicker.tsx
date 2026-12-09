import { useId, type ComponentType, type SVGProps } from 'react'
import { motion } from 'motion/react'
import { METHODS, type Method } from '../lib/methods'
import { Flame, Refresh, Rocket } from './icons'

const ICONS: Record<Method, ComponentType<SVGProps<SVGSVGElement>>> = {
  shred: Refresh,
  burn: Flame,
  launch: Rocket,
}

interface MethodPickerProps {
  hasText: boolean
  busy: Method | null
  onPick: (method: Method) => void
}

/**
 * The three destroy buttons. They use aria-disabled (not `disabled`) so they
 * stay in the tab order: keyboard and screen-reader users can still reach
 * them and hear *why* they're unavailable, and focus isn't dropped to <body>
 * when an effect starts.
 */
export function MethodPicker({ hasText, busy, onPick }: MethodPickerProps) {
  const hintId = useId()
  const hint = busy ? 'Wait for the current destruction to finish.' : hasText ? '' : 'Type something first.'

  return (
    <div role="group" aria-label="Destroy it" className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <p id={hintId} className="sr-only">
        {hint}
      </p>
      {METHODS.map((m) => {
        const Icon = ICONS[m.id]
        const isBusy = busy === m.id
        const disabled = !hasText || busy !== null
        const dimmed = disabled && !isBusy

        return (
          <motion.button
            key={m.id}
            type="button"
            onClick={() => !disabled && onPick(m.id)}
            aria-disabled={disabled}
            aria-describedby={hint ? hintId : undefined}
            aria-busy={isBusy}
            whileHover={disabled ? undefined : { y: -2 }}
            whileTap={disabled ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className={`focus-ring flex min-h-16 items-center gap-4 rounded-xl border bg-gradient-to-b px-5 py-3.5 text-left text-white transition-[opacity,filter,box-shadow] lg:flex-col lg:gap-1 lg:px-3 lg:py-5 lg:text-center ${m.surface} ${
              dimmed
                ? 'cursor-not-allowed opacity-45 shadow-none saturate-[.4]'
                : isBusy
                  ? 'cursor-progress brightness-110'
                  : 'hover:brightness-115 active:brightness-95'
            }`}
          >
            <Icon className={`h-9 w-9 shrink-0 lg:h-11 lg:w-11 ${isBusy ? 'animate-pulse' : ''}`} />
            <span className="min-w-0">
              <span className="block font-display text-2xl leading-tight font-semibold tracking-wide">
                {isBusy ? m.busyLabel : m.label}
              </span>
              <span className="block text-sm text-white/90 lg:text-base">{m.tagline}</span>
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}
