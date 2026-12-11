import { LEVEL_BG, LEVEL_LABEL, LEVEL_TEXT, type Tension } from '../lib/tension'

// Gauge geometry (SVG user units)
const CX = 100
const CY = 104
const R = 82

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  return { x: CX + r * Math.cos(rad), y: CY - r * Math.sin(rad) }
}

// Scale sweeps 165° → 15° so the needle never lies flat on the baseline.
const START = 165
const SWEEP = 150

const TICKS = Array.from({ length: 21 }, (_, i) => {
  const deg = START - i * (SWEEP / 20)
  const major = i % 10 === 0
  const outer = polar(R - 4, deg)
  const inner = polar(major ? R - 16 : R - 10, deg)
  return { i, major, outer, inner }
})

function Gauge({ score }: { score: number }) {
  const angle = 90 - START + (score / 100) * SWEEP
  return (
    <svg viewBox="0 0 200 122" className="mx-auto h-auto w-full max-w-[260px] lg:max-w-[min(260px,22vh)]" aria-hidden="true">
      <defs>
        <radialGradient id="gauge-face" cx="50%" cy="100%" r="80%">
          <stop offset="0%" stopColor="#1f242a" />
          <stop offset="100%" stopColor="#111418" />
        </radialGradient>
      </defs>
      <path
        d={`M ${CX - R - 8} ${CY} A ${R + 8} ${R + 8} 0 0 1 ${CX + R + 8} ${CY}`}
        fill="url(#gauge-face)"
        stroke="#2f353c"
        strokeWidth="3"
      />
      {TICKS.map((t) => (
        <line
          key={t.i}
          x1={t.outer.x}
          y1={t.outer.y}
          x2={t.inner.x}
          y2={t.inner.y}
          stroke="#e7e9ec"
          strokeOpacity={t.major ? 0.9 : 0.45}
          strokeWidth={t.major ? 2.2 : 1.3}
          strokeLinecap="round"
        />
      ))}
      <g className="fill-ink font-display" fontSize="14" fontWeight={600} textAnchor="middle">
        <text x={polar(R - 28, START).x} y={polar(R - 28, START).y + 5}>0</text>
        <text x={CX} y={CY - R + 38}>50</text>
        <text x={polar(R - 30, START - SWEEP).x - 2} y={polar(R - 30, START - SWEEP).y + 5}>100</text>
      </g>
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: `${CX}px ${CY}px`,
          transition: 'transform 450ms cubic-bezier(.3,1.4,.5,1)',
        }}
      >
        <line x1={CX} y1={CY} x2={CX} y2={CY - R + 42} stroke="#f1f3f5" strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx={CX} cy={CY} r="7" fill="#2a3037" stroke="#3a414a" strokeWidth="2" />
    </svg>
  )
}

function Bar({ tension }: { tension: Tension }) {
  return (
    <div aria-hidden="true">
      <div className="h-3 overflow-hidden rounded-full bg-[#30363e]">
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-300 ${LEVEL_BG[tension.level]}`}
          style={{ width: `${Math.max(tension.score, 3)}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between font-display text-sm text-muted tabular-nums">
        <span>0</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  )
}

/**
 * `tension` drives the visuals (includes the short typing boost);
 * `steady` (text only) drives what assistive tech hears, so it doesn't chatter.
 */
export function TensionMeter({ tension, steady }: { tension: Tension; steady: Tension }) {
  const label = LEVEL_LABEL[tension.level]
  const steadyLabel = LEVEL_LABEL[steady.level]
  return (
    <div className="rounded-xl border border-edge bg-panel p-4 lg:border-0 lg:bg-transparent lg:p-0">
      <p aria-hidden="true" className="font-display text-base font-semibold tracking-wide text-ink/90 lg:text-lg">
        TENSION METER
      </p>

      {/* meter children are presentational, so the live level label sits outside it. */}
      <div
        role="meter"
        aria-label="Tension meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={steady.score}
        aria-valuetext={`${steady.score} out of 100, ${steadyLabel.toLowerCase()}`}
      >
        <div className="mt-3 lg:hidden">
          <Bar tension={tension} />
        </div>
        <div className="-mt-4 hidden lg:block">
          <Gauge score={tension.score} />
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Tension level: {steadyLabel}
      </p>
      <p
        aria-hidden="true"
        className={`mt-1 flex items-center justify-center gap-2 font-display text-base font-semibold tracking-wider lg:-mt-1 lg:text-xl ${LEVEL_TEXT[tension.level]}`}
      >
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-current shadow-[0_0_8px_currentColor] lg:hidden" />
        <span className="text-glow">{label}</span>
      </p>
      <div className="glow-line mx-auto mt-2 hidden w-24 lg:block" />
    </div>
  )
}
