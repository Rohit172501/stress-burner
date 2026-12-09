import { useCallback, useEffect, useState } from 'react'

const HASH = '#privacy'
const isPrivacyUrl = () => window.location.hash === HASH || window.location.pathname.replace(/\/$/, '') === '/privacy'

/**
 * The privacy page is a dialog addressable by URL, without a router:
 * `/#privacy` (what in-app links use) and `/privacy` (the Pages SPA fallback
 * serves index.html for it). Plain `<a href="#privacy">` links open it;
 * browser Back closes it.
 */
export function usePrivacyRoute() {
  const [open, setOpen] = useState(isPrivacyUrl)
  // true when *we* (an in-app link) added the history entry, so closing can go Back.
  const [pushed, setPushed] = useState(false)

  useEffect(() => {
    const onHash = () => {
      const next = isPrivacyUrl()
      setOpen(next)
      if (next) setPushed(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!open) return
    const prev = document.title
    document.title = 'Privacy · Stress Burner'
    return () => {
      document.title = prev
    }
  }, [open])

  const close = useCallback(() => {
    setOpen(false)
    if (!isPrivacyUrl()) return
    if (pushed) {
      setPushed(false)
      window.history.back()
    } else {
      // Arrived directly on /privacy or /#privacy: tidy the URL without leaving the site.
      window.history.replaceState(null, '', '/')
    }
  }, [pushed])

  return { open, close }
}
