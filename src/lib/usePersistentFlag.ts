import { useCallback, useState } from 'react'

/**
 * Boolean preference persisted in localStorage.
 * PREFERENCES ONLY (mute, opt-in). Never use this for typed text — see CLAUDE.md Core Rules.
 */
export function usePersistentFlag(key: `sb:${string}`, initial: boolean) {
  const [value, setValue] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored === null ? initial : stored === '1'
    } catch {
      return initial
    }
  })

  const set = useCallback(
    (next: boolean) => {
      setValue(next)
      try {
        localStorage.setItem(key, next ? '1' : '0')
      } catch {
        /* storage unavailable (private mode etc.) — keep in-memory state */
      }
    },
    [key],
  )

  return [value, set] as const
}
