export type Method = 'burn' | 'shred' | 'launch'

/** What the animation draws. Holds no text: the rant lives only in module memory. */
export type Show = { method: Method; frame: number } | null

/** The panel's meter. Numbers only, never the text. `gen` resets the field. */
export type Meter = { score: number; len: number; gen: number }

declare module 'claude-code' {
  interface PluginState {
    'stress-burner': { show: Show; meter: Meter; muted: boolean }
  }
}
