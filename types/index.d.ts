export type Mood =
  | 'idle'
  | 'sleeping'
  | 'thinking'
  | 'reading'
  | 'searching'
  | 'writing'
  | 'working'
  | 'delegating'
  | 'party'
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

/** Lines and files changed, as a working copy's diff counts them. */
export type Change = { files: number; added: number; removed: number }

/** The working copy the session is in, as last looked at. */
export type Project = {
  isRepo: boolean
  branch?: string
  defaultBranch?: string
  /** Everything this branch changed from the default branch, commits and all. */
  onBranch?: Change
  /** What is not in a commit yet. */
  open?: Change
}

/** One piece of work running in the background. */
export type Helper = {
  id: string
  kind: 'shell' | 'agent' | 'monitor'
  label: string
  startedAt: number
}

export type Helpers = {
  running: Helper[]
  finished: number
  failed: number
  /** The last time the clock was read, to show how long each has run. */
  at: number
}

declare module 'claude-code' {
  interface PluginState {
    pingo: {
      scene: Shaped<Scene>
      frame: number
      usage: Shaped<Usage>
      project: Shaped<Project>
      helpers: Shaped<Helpers>
    }
  }
}
