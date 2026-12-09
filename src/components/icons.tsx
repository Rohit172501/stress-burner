import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function Base({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export const LogoWheel = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="3.2" />
    <circle cx="12" cy="12" r="6.4" strokeOpacity={0.5} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <line key={a} x1="12" y1="2" x2="12" y2="8.8" transform={`rotate(${a} 12 12)`} />
    ))}
  </Base>
)

export const PhoneBolt = (p: IconProps) => (
  <Base {...p}>
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M12.8 6.5 10 12h3l-1 5.5 3-6.5h-3l.8-4.5Z" fill="currentColor" stroke="none" />
  </Base>
)

export const TerminalIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="4" width="19" height="16" rx="2" />
    <path d="m6.5 9 3 3-3 3M11.5 15h5" />
  </Base>
)

export const Pulse = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 12h4l2-5 4 11 3-8 2 2h5" />
  </Base>
)

export const Refresh = (p: IconProps) => (
  <Base {...p}>
    <path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5" />
    <path d="M4 4v4.5h4.5" />
    <path d="M4 13a8 8 0 0 0 14.3 4.3L20 15.5" />
    <path d="M20 20v-4.5h-4.5" />
  </Base>
)

export const Flame = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 2.5c1 4 6 6.5 6 12a6 6 0 0 1-12 0c0-2.8 1.5-4.5 2.6-5.6.2 2 1.1 3.2 2.2 3.4C10.6 9 11.6 5.5 12 2.5Z" />
    <path d="M12 13c.5 1.7 2.4 2.6 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.2.7-2 1.2-2.5.3.8.7 1.1 1.2 1.1-.1-1-.2-2 0-3Z" />
  </Base>
)

export const Rocket = (p: IconProps) => (
  <Base {...p}>
    <path d="M14.5 4.5c2.5-1.5 5-1.6 6-1 .6 1 .5 3.5-1 6L13 16l-5-5 6.5-6.5Z" />
    <circle cx="15.8" cy="8.2" r="1.4" />
    <path d="M8 11 5 10.5 3 12.5l4 1M13 16l.5 3-2 2-1-4" />
    <path d="M6.5 17.5c-1 .3-2.6 1.4-3 3 1.6-.4 2.7-2 3-3Z" />
  </Base>
)

export const Trend = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 3v18h18" />
    <path d="m6.5 15 4-4.5 3 3 6.5-7" />
    <path d="M15.5 6.5H20V11" />
  </Base>
)

export const SpeakerOn = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </Base>
)

export const SpeakerOff = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    <path d="m16 9.5 5 5M21 9.5l-5 5" />
  </Base>
)

export const Menu = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Base>
)

export const Close = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Base>
)

export const Person = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.5 18a6.5 6.5 0 0 1 11 0" />
  </Base>
)

export const Globe = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
  </Base>
)

export const Lock = (p: IconProps) => (
  <Base {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </Base>
)
