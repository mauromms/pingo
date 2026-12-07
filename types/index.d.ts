export type Mood =
  | 'idle'
  | 'sleeping'
  | 'thinking'
  | 'reading'
  | 'searching'
  | 'writing'
  | 'working'
  | 'testing'
  | 'delegating'
  | 'asking'
  | 'party'
  | 'done'
  | 'tired'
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

/** One of the files that changed the most. */
export type TopFile = { path: string; added: number; removed: number }

/** The working copy the session is in, as last looked at. */
export type Project = {
  isRepo: boolean
  branch?: string
  defaultBranch?: string
  /** Everything this branch changed from the default branch, commits and all. */
  onBranch?: Change
  /** What is not in a commit yet. */
  open?: Change
  /** Commits here that the upstream does not have yet. */
  ahead?: number
  /** Commits the upstream has that are not here, as of the last fetch. */
  behind?: number
  /** False when the branch has no upstream yet; absent when unknown. */
  hasUpstream?: boolean
  /** The files the headline's diff changed the most, at most three. */
  top?: TopFile[]
}

/** What a command checks: tests, a build or a linter. */
export type CheckKind = 'test' | 'build' | 'lint'

/** One piece of work running in the background. */
export type Helper = {
  id: string
  kind: 'shell' | 'agent' | 'monitor'
  label: string
  startedAt: number
  /** Set when the command runs tests, a build or a linter. */
  check?: CheckKind
  /** A subagent's id, as its own tool calls carry it. */
  agentId?: string
  /** What a subagent is doing right now: its mini-Pingo's mood and words. */
  mood?: Mood
  detail?: string
}

export type Helpers = {
  running: Helper[]
  finished: number
  failed: number
  /** The last time the clock was read, to show how long each has run. */
  at: number
}

/** What the session did so far, for its summary. */
export type Stats = {
  /** When the session started, in `$.clock.now()`'s milliseconds; 0 unknown. */
  startedAt: number
  /** The last time the clock was read. */
  at: number
  turns: number
  commits: number
  pushes: number
  prs: number
  checksPassed: number
  checksFailed: number
  /** The fullest the context window got, in percent. */
  peakContext: number
}

/** A hat Pingo can wear. */
export type Hat = 'noel' | 'cartola' | 'bruxa' | 'palha' | 'gorro' | 'bone' | 'coroa' | 'laco' | 'touca'

/** What the person picked: a hat, the date's hat ('auto') or none. */
export type HatChoice = Hat | 'auto' | 'nenhum'

/** What Pingo wears: the person's pick and the hat of today's date, if any. */
export type Outfit = {
  choice: HatChoice
  festive?: Hat
}

declare module 'claude-code' {
  interface PluginState {
    pingo: {
      scene: Shaped<Scene>
      frame: number
      usage: Shaped<Usage>
      project: Shaped<Project>
      helpers: Shaped<Helpers>
      stats: Shaped<Stats>
      outfit: Shaped<Outfit>
    }
  }
}
