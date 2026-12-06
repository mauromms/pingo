export type Mood =
  | 'idle'
  | 'sleeping'
  | 'thinking'
  | 'reading'
  | 'searching'
  | 'writing'
  | 'working'
  | 'done'
  | 'oops'

export type Scene = {
  mood: Mood
  /** What the mood is about: a file's name, a search's words. */
  detail: string
  reads: number
  searches: number
  writes: number
}

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

/** The context window's fill and the plan's limits, as last measured. */
export type Usage = {
  contextTokens?: number
  contextWindow: number
  contextPercent?: number
  limits: Limit[]
  /** When it was read, in `$.clock.now()`'s milliseconds. */
  at: number
}

declare module 'claude-code' {
  interface PluginState {
    pingo: { scene: Shaped<Scene>; frame: number; usage: Shaped<Usage> }
  }
}
