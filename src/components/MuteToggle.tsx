import { forwardRef } from 'react'
import { motion } from 'motion/react'
import { SpeakerOff, SpeakerOn } from './icons'

interface MuteToggleProps {
  muted: boolean
  onChange: (next: boolean) => void
  /** "icon" = compact header button, "row" = labelled row for the mobile menu */
  variant?: 'icon' | 'row'
}

/** Sound switch. Exposed as role="switch" named "Sound": checked = sound on. */
export const MuteToggle = forwardRef<HTMLButtonElement, MuteToggleProps>(function MuteToggle(
  { muted, onChange, variant = 'icon' },
  ref,
) {
  const Icon = muted ? SpeakerOff : SpeakerOn

  if (variant === 'row') {
    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={!muted}
        onClick={() => onChange(!muted)}
        className="focus-ring flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left"
      >
        <span className="font-display text-sm font-semibold tracking-wide uppercase">Sound</span>
        <span aria-hidden="true" className={`flex items-center gap-2 text-sm ${muted ? 'text-muted' : 'text-ink'}`}>
          <Icon className="h-5 w-5" />
          {muted ? 'Muted' : 'On'}
        </span>
      </button>
    )
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={!muted}
      aria-label="Sound"
      title={muted ? 'Sound is off' : 'Sound is on'}
      onClick={() => onChange(!muted)}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.94 }}
      className={`focus-ring flex h-11 items-center gap-2 rounded-lg border border-edge bg-card px-3 font-display text-sm font-semibold tracking-wide uppercase transition-colors hover:border-muted/60 hover:bg-[#232830] ${
        muted ? 'text-muted' : 'text-ink'
      }`}
    >
      <Icon className="h-5 w-5" />
      <span>{muted ? 'Muted' : 'Sound'}</span>
    </motion.button>
  )
})
