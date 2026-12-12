import { useEffect, useMemo, useRef, useState } from 'react'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { PrivacyDialog } from './components/PrivacyDialog'
import { ClaudeCodeDialog } from './components/ClaudeCodeDialog'
import { AskToCount, type PendingCount } from './components/AskToCount'
import { MethodPicker } from './components/MethodPicker'
import { CountMeToggle, StressLogPanel, StressLogStrip } from './components/StressLog'
import { TensionMeter } from './components/TensionMeter'
import { Terminal } from './components/Terminal'
import { setAudioMuted, unlockAudio } from './audio/engine'
import { runEffect } from './effects'
import { counter } from './lib/counter'
import { detectLanguage } from './lib/detectScript'
import { METHODS, type Method } from './lib/methods'
import { computeTension, levelOf } from './lib/tension'
import { usePersistentFlag } from './lib/usePersistentFlag'
import { useHashDialog, usePrivacyRoute } from './lib/usePrivacyRoute'
import { useTypingHeat } from './lib/useTypingHeat'
import { useStressLog } from './lib/useStressLog'

export default function App() {
  // Typed text lives ONLY in React state — never storage, never network (CLAUDE.md Core Rules).
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<Method | null>(null)
  /** Screen-reader announcement for the destroy cycle (never contains the text). */
  const [announcement, setAnnouncement] = useState('')
  const [muted, setMuted] = usePersistentFlag('sb:muted', false)
  const [optIn, setOptIn] = usePersistentFlag('sb:optin', false)
  /** true once the visitor has answered the one-time "Add this to the Stress Log?" card. */
  const [asked, setAsked] = usePersistentFlag('sb:asked', false)
  /** Method + language of the last uncounted destroy, while the card asks. Never text. */
  const [pending, setPending] = useState<PendingCount | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // Read at send time, so switching sharing off mid-animation is respected.
  const optInRef = useRef(optIn)
  useEffect(() => {
    optInRef.current = optIn
  }, [optIn])
  const askedRef = useRef(asked)
  useEffect(() => {
    askedRef.current = asked
  }, [asked])

  const log = useStressLog()
  /** Briefly true after a destroy that wasn't counted (sharing off): a one-line hint, no nagging. */
  const [missed, setMissed] = useState(false)
  useEffect(() => {
    if (!missed) return
    const id = window.setTimeout(() => setMissed(false), 8000)
    return () => window.clearTimeout(id)
  }, [missed])
  const privacy = usePrivacyRoute()
  const claudeCode = useHashDialog('claude-code', 'For Claude Code')

  const tension = useMemo(() => computeTension(text), [text])
  // The needle also twitches with fast typing; the announced level uses the text alone.
  const typing = useTypingHeat()
  const typingBoost = typing.boost
  const onTextChange = (next: string) => {
    typing.note(next.length - text.length)
    setText(next)
  }
  const shown = useMemo(() => {
    const score = Math.min(100, tension.score + typingBoost)
    return { score, level: levelOf(score) }
  }, [tension, typingBoost])

  useEffect(() => setAudioMuted(muted), [muted])

  // AudioContext may only start after a user gesture: unlock on the first one.
  useEffect(() => {
    const unlock = () => {
      unlockAudio()
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const countPending = () => {
    if (!pending) return
    setOptIn(true)
    setAsked(true)
    counter.record(pending).then(log.refreshSoon, () => {})
    setPending(null)
  }
  const declinePending = () => {
    setAsked(true)
    setPending(null)
  }

  const destroy = (method: Method) => {
    const el = inputRef.current
    if (busy || !el || !text.trim()) return
    unlockAudio()
    // runEffect snapshots the text synchronously, *before* the re-render that veils the textarea.
    const effect = runEffect(method, el)
    setBusy(method)
    setAnnouncement(METHODS.find((m) => m.id === method)?.busyLabel ?? '')
    effect
      .catch(() => {
        /* effect failed (e.g. no canvas) — still destroy the text */
      })
      .finally(() => {
        // Opted in: send ONLY { method, language }. The label is computed locally;
        // the text itself never leaves this function.
        const event = { method, language: detectLanguage(text) }
        if (optInRef.current) {
          counter.record(event).then(log.refreshSoon, () => {})
        } else if (!askedRef.current) {
          setPending(event) // ask once; nothing is sent unless they tap "Count it"
        } else {
          setMissed(true)
        }
        setText('') // clear from memory + DOM only once the effect has finished
        typing.reset()
        setBusy(null)
        setAnnouncement('Done. The text is gone.')
      })
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-6xl flex-col gap-4 px-4 py-5 lg:px-8 lg:py-5">
      <div className="flex flex-col gap-4 lg:frame lg:gap-5 lg:rounded-2xl lg:bg-[#0f1215] lg:p-5">
        <Header muted={muted} onMutedChange={setMuted} />

        <main className="grid gap-4 lg:grid-cols-[1fr_340px] lg:gap-5">
          <Terminal text={text} onTextChange={onTextChange} locked={busy !== null} textareaRef={inputRef}>
            <TensionMeter tension={shown} steady={tension} />
            <MethodPicker hasText={text.trim().length > 0} busy={busy} onPick={destroy} />
            <AskToCount pending={optIn ? null : pending} onCount={countPending} onDecline={declinePending} />
          </Terminal>

          {/* Phones: the opt-in sits in plain sight, not in the menu. */}
          <div className="rounded-xl border border-edge bg-panel p-4 lg:hidden">
            <CountMeToggle optIn={optIn} onOptInChange={setOptIn} missed={missed} />
          </div>

          <StressLogPanel
            items={log.items}
            status={log.status}
            total={log.total}
            warmingUp={log.warmingUp}
            optIn={optIn}
            onOptInChange={setOptIn}
            missed={missed}
          />
        </main>

        <StressLogStrip items={log.items} status={log.status} />
        <Footer />
        <PrivacyDialog open={privacy.open} onClose={privacy.close} />
        <ClaudeCodeDialog open={claudeCode.open} onClose={claudeCode.close} />
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </div>
    </div>
  )
}
