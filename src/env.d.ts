export {}

declare global {
  interface ImportMetaEnv {
    /** "remote" (Pages Function) or "mock" (in-memory). Defaults: mock in dev, remote in builds. */
    readonly VITE_COUNTER?: 'remote' | 'mock'
    /** Dev only: number of test events to pre-load into the mock counter. */
    readonly VITE_MOCK_SEED?: string
  }
}
