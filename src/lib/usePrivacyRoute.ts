import { useCallback, useEffect, useState } from 'react'

/**
 * A dialog addressable by URL, without a router: `/#<name>` (what in-app links
 * use) and `/<name>` (the Pages SPA fallback serves index.html for it).
 * Plain `<a href="#<name>">` links open it; browser Back closes it.
 */
export function useHashDialog(name: string, title: string) {
  const isOwnUrl = useCallback(
    () => window.location.hash === `#${name}` || window.location.pathname.replace(/\/$/, '') === `/${name}`,
    [name],
  )
  const [open, setOpen] = useState(isOwnUrl)
  // true when *we* (an in-app link) added the history entry, so closing can go Back.
  const [pushed, setPushed] = useState(false)

  useEffect(() => {
    const onHash = () => {
      const next = isOwnUrl()
      setOpen(next)
      if (next) setPushed(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [isOwnUrl])

  useEffect(() => {
    if (!open) return
    const prev = document.title
    document.title = `${title} · Stress Burner`
    return () => {
      document.title = prev
    }
  }, [open, title])

  const close = useCallback(() => {
    setOpen(false)
    if (!isOwnUrl()) return
    if (pushed) {
      setPushed(false)
      window.history.back()
    } else {
      // Arrived directly on the URL: tidy it without leaving the site.
      window.history.replaceState(null, '', '/')
    }
  }, [pushed, isOwnUrl])

  return { open, close }
}

/** The privacy page: `/#privacy` or `/privacy`. */
export const usePrivacyRoute = () => useHashDialog('privacy', 'Privacy')
