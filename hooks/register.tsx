import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Hat, HatChoice, Helper, Helpers, Mood, Outfit, Project, Stats, Usage } from '../types'
import { freshAlerts } from './alerts'
import { short } from './card'
import { CHECK_RUNNING, checkOf, checkSays, outcomeOf } from './checks'
import {
  NO_HELPERS,
  addHelper,
  bindAgent,
  clearHelpers,
  endHelper,
  endOwnedBy,
  helperOf,
  notificationsOf,
  setDoing,
  settleHelpers,
} from './helpers'
import { BIG, FEAT_SAYS, NO_PROJECT, featOf, lookAtProject, projectStatus } from './project'
import { HATS, NO_OUTFIT, choiceOf, festiveOf, hatsText, pickedText } from './outfit'
import { drawPane } from './pane'
import { AGENTS, START, WAITING_SAYS, WRITES, countOf, detailOf, greetingOf, moodOf } from './scene'
import type { Count } from './scene'
import { NO_STATS, milestoneOf, summaryText } from './summary'
import { EMPTY_USAGE, usageOf, usageStatus } from './usage'

// The values the pane draws from, held by the host for the session: they
// outlive a reload, where the module's own variables start over.
const PANE = 'pingo'

const scene = atom({ plugin: 'pingo', key: 'scene' } as const, START, {
  shape: 'scene-1',
})
// Moves the text frames along; only a terminal reads it.
const frame = atom({ plugin: 'pingo', key: 'frame' } as const, 0)
const usage = atom({ plugin: 'pingo', key: 'usage' } as const, EMPTY_USAGE, {
  shape: 'usage-1',
})
const project = atom({ plugin: 'pingo', key: 'project' } as const, NO_PROJECT, {
  shape: 'project-1',
})
const helpers = atom({ plugin: 'pingo', key: 'helpers' } as const, NO_HELPERS, {
  shape: 'helpers-1',
})
const stats = atom({ plugin: 'pingo', key: 'stats' } as const, NO_STATS, {
  shape: 'stats-1',
})
const outfit = atom({ plugin: 'pingo', key: 'outfit' } as const, NO_OUTFIT, {
  shape: 'outfit-1',
})

// Where the hat the person picked is kept, across sessions.
const HAT_KEY = 'hat'

// The module's own copies of what the status line is made of: gone at a
// reload, where the next reading or event sets them again.
const last: { usage: Usage; project: Project; helpers: Helpers } = {
  usage: EMPTY_USAGE,
  project: NO_PROJECT,
  helpers: NO_HELPERS,
}

const now = async ($: EngineInterface): Promise<number> => {
  try {
    return await $.clock.now()
  } catch {
    return Date.now()
  }
}

const toast = ($: EngineInterface, text: string): void => {
  try {
    void Promise.resolve($.ui.toast(text)).catch(() => undefined)
  } catch {
    // A toast is a nicety.
  }
}

/** The one line under the prompt: the branch, what is left, what runs. */
const pinStatus = ($: EngineInterface): void => {
  const running = last.helpers.running.length
  const parts = [
    projectStatus(last.project),
    ...usageStatus(last.usage),
    running === 0 ? undefined : `⏳ ${running} em segundo plano`,
  ].filter(one => one !== undefined)

  try {
    $.ui.status(parts.length === 0 ? undefined : `💧 ${parts.join(' · ')}`)
  } catch {
    // A status line is a nicety.
  }
}

const changeStats = async ($: EngineInterface, change: (was: Stats) => Stats): Promise<void> => {
  try {
    await update($, stats, change)
  } catch {
    // The summary never holds the work up.
  }
}

// The alerts already said, so each is said once until it eases.
let saidAlerts = new Set<string>()
// An alert to say in the balloon once the turn is over.
let alertToSay: string | undefined

// Reads the figures the status line has, keeps them, and pins the line.
async function measure($: EngineInterface): Promise<void> {
  try {
    const read = usageOf(await $.session.usage(), await now($))

    last.usage = await update($, usage, () => read)
    pinStatus($)
    const { fresh, keep } = freshAlerts(read, saidAlerts)

    saidAlerts = keep
    for (const alert of fresh) toast($, `💧 ${alert.text}`)
    if (fresh.length > 0) alertToSay = fresh[0]!.text
    const peak = read.contextPercent ?? 0

    await changeStats($, was =>
      peak > was.peakContext ? { ...was, peakContext: peak, at: read.at } : { ...was, at: read.at },
    )
  } catch {
    // A missed reading waits for the next one.
  }
}

// Where the session works; the working copy is looked for from here.
let cwd = '.'

// Whether Pingo already said that the work is piling up without a commit.
let hasNudged = false

// Looks at the working copy, keeps what it found, and pins the line.
async function look($: EngineInterface): Promise<Project | undefined> {
  try {
    const found = await lookAtProject($, cwd)

    last.project = await update($, project, () => found)
    pinStatus($)

    return found
  } catch {
    return undefined
  }
}

let lookAt = 0

// Looks again once the edits settle: a burst of writes asks once.
const lookSoon = ($: EngineInterface, wait = 1500): void => {
  const at = ++lookAt

  try {
    $.clock.after(wait, () => {
      if (at === lookAt) void look($)
    })
  } catch {
    void look($)
  }
}

const changeHelpers = async ($: EngineInterface, change: (was: Helpers) => Helpers): Promise<void> => {
  try {
    last.helpers = await update($, helpers, change)
    pinStatus($)
  } catch {
    // The helpers card never holds the work up.
  }
}

// Finishes the helpers whose agents the engine says are done: a backstop for
// a notification that never came.
async function checkAgents($: EngineInterface): Promise<void> {
  if (!last.helpers.running.some(one => one.kind === 'agent')) return
  try {
    const agents = await $.agent.list()

    for (const one of last.helpers.running) {
      const agent = agents.find(other => other.id === one.id)

      if (agent === undefined) continue
      if (agent.status === 'completed') await changeHelpers($, was => endHelper(was, one.id, 'finished'))
      else if (agent.status === 'failed') await changeHelpers($, was => endHelper(was, one.id, 'failed'))
      else if (agent.status === 'killed') await changeHelpers($, was => endHelper(was, one.id, 'stopped'))
    }
  } catch {
    // Asked again at the next minute.
  }
}

// The module's own: gone at a reload, where the next event sets them again.
// Helpers taken off at the end of a turn, kept so a late notification can
// still say how they went.
const settledEarly = new Map<string, Helper>()
let shown = ''
let shownMood: Mood = 'idle'
let change = 0
let running = 0
let isInTurn = false
// While Pingo holds a moment (a party, a check's outcome), other moods wait.
let isHeld = false
let waiting: [Mood, string] | undefined
let serial = 0
// Names the latest held moment, so an older one's timer lets nothing go.
let holdSerial = 0
// Whether Pingo is calling the person, so the next work he sees ends it.
let isAsking = false

/** Moods that cut through a held moment: the person is needed now. */
const URGENT = new Set<Mood>(['party', 'asking'])

const show = async ($: EngineInterface, mood: Mood, detail = '', count?: Count): Promise<void> => {
  const key = `${mood}|${detail}`

  if (isHeld && !URGENT.has(mood)) {
    waiting = [mood, detail]
    if (count !== undefined) await tally($, count)

    return
  }
  isAsking = mood === 'asking'
  if (key === shown && count === undefined) return
  shown = key
  shownMood = mood
  change += 1
  try {
    const was = await update($, scene, was => ({
      ...was,
      mood,
      detail,
      ...(count === undefined ? {} : { [count]: was[count] + 1 }),
    }))

    if (count !== undefined) cheerMilestone($, count, was[count])
  } catch {
    // The mascot never holds the work up.
  }
}

/** Counts a read, search or write without changing Pingo's mood. */
const tally = async ($: EngineInterface, count: Count): Promise<void> => {
  try {
    const was = await update($, scene, was => ({ ...was, [count]: was[count] + 1 }))

    cheerMilestone($, count, was[count])
  } catch {
    // Nor does the counting.
  }
}

const cheerMilestone = ($: EngineInterface, count: Count, value: number): void => {
  const words = milestoneOf(count, value)

  if (words !== undefined) toast($, words)
}

/** Shows a moment for a while (a party, a check's outcome); others wait. */
const hold = async ($: EngineInterface, mood: Mood, says: string, wait = 4500): Promise<void> => {
  waiting = undefined
  isHeld = false
  await show($, mood, says)
  isHeld = true
  const at = change
  const mine = ++holdSerial

  try {
    $.clock.after(wait, () => {
      if (mine !== holdSerial) return
      isHeld = false
      const next = waiting

      waiting = undefined
      if (next !== undefined) void show($, next[0], next[1])
      else if (change === at) void show($, isInTurn ? 'thinking' : 'idle').then(() => rest($, 0))
    })
  } catch {
    isHeld = false
  }
}

const celebrate = ($: EngineInterface, says: string): Promise<void> => hold($, 'party', says)

/** A check ended: a cheer when it passed, a worry when it failed. */
const checkEnded = async ($: EngineInterface, says: string, isPassed: boolean): Promise<void> => {
  await changeStats($, was =>
    isPassed ? { ...was, checksPassed: was.checksPassed + 1 } : { ...was, checksFailed: was.checksFailed + 1 },
  )
  await hold($, isPassed ? 'done' : 'oops', says, isPassed ? 3500 : 5000)
}

// Settles to rest a while after now, unless something happened since; dozes
// off two minutes later, unless helpers are still at work.
const rest = ($: EngineInterface, wait = 8000): void => {
  const at = change

  const doze = (): void => {
    const idleAt = change

    $.clock.after(120_000, () => {
      if (change !== idleAt) return
      if (last.helpers.running.length > 0 || isAsking) doze()
      else void show($, 'sleeping')
    })
  }

  try {
    $.clock.after(wait, () => {
      if (change !== at || isAsking) return
      void show($, 'idle').then(doze)
    })
  } catch {
    // Pingo just stays awake.
  }
}

const startHelper = async ($: EngineInterface, one: Omit<Helper, 'startedAt'>): Promise<void> => {
  const startedAt = await now($)

  await changeHelpers($, was => addHelper(was, { ...one, startedAt }))
}

const open = ($: EngineInterface) => $.ui.open({ id: PANE, title: 'Pingo' })

const isChoice = (value: unknown): value is HatChoice =>
  value === 'auto' || value === 'nenhum' || (typeof value === 'string' && value in HATS)

/** The hat of the date the clock reads, if it is a festive one. */
const festiveNow = async ($: EngineInterface): Promise<Hat | undefined> => {
  const day = new Date(await now($))

  return festiveOf(day.getMonth() + 1, day.getDate())
}

/** Dresses Pingo: the pick kept across sessions and the date's hat. */
async function dress($: EngineInterface, choice?: HatChoice): Promise<Outfit | undefined> {
  try {
    let picked = choice

    if (picked === undefined) {
      try {
        const kept = await $.store.get(HAT_KEY)

        if (isChoice(kept)) picked = kept
      } catch {
        // No store: the pick this session holds stands.
      }
    }
    const festive = await festiveNow($)

    return await update($, outfit, was => {
      const next: Outfit = { choice: picked ?? was.choice }

      if (festive !== undefined) next.festive = festive

      return next
    })
  } catch {
    return undefined
  }
}


export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    cwd = e.cwd
    await $.command.register({
      name: 'pingo',
      description: 'Abre o painel do Pingo, o mascote (/pingo resumo: o resumo da sessão; /pingo chapéu: o chapéu dele; /pingo limpar: esvazia a lista de segundo plano)',
    })
    void open($)
    if (e.surface === 'terminal') {
      let tick = 0

      $.clock.every(700, () => {
        tick += 1
        // At rest the frames change slowly: a blink now and then.
        const isResting = shownMood === 'idle' || shownMood === 'sleeping'

        if (!isResting || tick % 4 === 0) void update($, frame, n => (n + 1) % 1000)
      })
    }
    const startedAt = await now($)

    // A reload keeps the session's start; a new session starts the clock.
    await changeStats($, was => (was.startedAt === 0 ? { ...was, startedAt, at: startedAt } : was))
    await dress($)
    // What a reload kept, so the status line starts whole.
    await changeHelpers($, was => was)
    await measure($)
    // A local, stat-only diff: quick, and the pane opens with the card whole.
    await look($)
    const was = await read($, scene)

    if (was.mood === 'idle' && was.reads + was.searches + was.writes === 0) {
      await show($, 'idle', `${greetingOf(new Date(startedAt).getHours())}! Pingo está pronto pra começar. 💧`)
    }
    rest($, 30_000)
    // Each minute, so the "renova em" countdown and the helpers' time move.
    $.clock.every(60_000, () => {
      void measure($)
      if (last.helpers.running.length > 0) {
        void now($).then(at => changeHelpers($, was => ({ ...was, at })))
        void checkAgents($)
      }
      lookSoon($, 0)
    })
    // Each hour, so the date's hat changes at midnight.
    $.clock.every(3_600_000, () => void dress($))

    return next(e)
  })

  // An app that attaches (opened again, another device) finds Pingo open.
  on('session.attach', async ($, e, next) => {
    const result = await next(e)

    void open($).catch(() => undefined)

    return result
  })

  on('command.run', { command: 'pingo' }, async ($, e) => {
    const asked = /^\s*(chap[eé]u|hat)\b\s*(.*)$/i.exec(e.args)

    if (asked !== null) {
      const words = asked[2] ?? ''

      if (words.trim() === '') return { text: hatsText((await dress($)) ?? (await read($, outfit))) }
      const choice = choiceOf(words)

      if (choice === undefined) {
        return { text: `Pingo não conhece o chapéu "${words.trim()}".\n${hatsText(await read($, outfit))}` }
      }
      try {
        await $.store.set(HAT_KEY, choice)
      } catch {
        // Kept for this session alone.
      }
      const dressed = (await dress($, choice)) ?? { choice }

      return { text: pickedText(choice, dressed.festive) }
    }
    if (/^\s*(limpar|clear)\b/i.test(e.args)) {
      const count = last.helpers.running.length

      await changeHelpers($, clearHelpers)

      return {
        text:
          count === 0
            ? 'Não havia nada em segundo plano na lista do Pingo.'
            : `Pingo tirou ${count} ${count === 1 ? 'tarefa' : 'tarefas'} da lista de segundo plano.`,
      }
    }
    if (/^\s*(resumo|summary|stats)\b/i.test(e.args)) {
      await changeStats($, was => was)
      const at = await now($)
      const sums = await update($, stats, was => ({ ...was, at }))

      return { text: summaryText(sums, await read($, scene)) }
    }
    // Behind another tab (the /diff view, another plugin's pane), the person's
    // /pingo brings him to the front: a focused open raises the pane.
    const isBehind = await $.ui
      .panes()
      .then(panes => panes.some(pane => pane.id === PANE && pane.isPlaced && !pane.isShown))
      .catch(() => false)
    const opened = await (isBehind ? $.ui.open({ id: PANE, title: 'Pingo', focus: true }) : open($))

    if (isBehind && opened.isPlaced) {
      return { text: 'Pingo voltou para a frente! 💧 (Esc devolve o teclado ao campo de mensagem.)' }
    }

    return {
      text: opened.isPlaced
        ? 'Pingo chegou! 💧 O painel dele está aberto ao lado do chat. (Dicas: /pingo resumo mostra o resumo da sessão; /pingo chapéu troca o chapéu dele.)'
        : `Pingo está pronto, mas este app não desenhou o painel (${opened.reason ?? 'sem motivo informado'}).`,
    }
  })

  // A background task's notification: the helpers it reports on are done.
  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind === 'task-notification') {
      for (const ended of notificationsOf(e.text)) {
        const one = last.helpers.running.find(other => other.id === ended.id)
        const settled = one === undefined ? settledEarly.get(ended.id) : undefined

        if (one !== undefined) {
          await changeHelpers($, was => endHelper(was, ended.id, ended.outcome))
        } else if (settled !== undefined) {
          // Taken off at the end of a turn as finished: the notification says how.
          settledEarly.delete(ended.id)
          if (ended.outcome !== 'finished') {
            await changeHelpers($, was => ({
              ...was,
              finished: Math.max(0, was.finished - 1),
              failed: was.failed + (ended.outcome === 'failed' ? 1 : 0),
            }))
          }
        }
        const check = (one ?? settled)?.check

        if (check !== undefined && ended.outcome !== 'stopped') {
          const isPassed = ended.outcome === 'finished'
          const outcome = outcomeOf(e.text, !isPassed)

          await checkEnded($, checkSays(check, outcome), outcome.isPassed)
        }
      }
    }

    return next(e)
  })

  // At each end of turn the engine lists the work still in flight: whatever
  // Pingo still shows and the engine no longer runs has ended unheard.
  on('classic.Stop', async ($, e, next) => {
    const live = e.background_tasks

    if (Array.isArray(live) && last.helpers.running.length > 0) {
      const ids = new Set(live.map(one => one.id))
      let gone: Helper[] = []

      await changeHelpers($, was => {
        const settled = settleHelpers(was, ids)

        gone = settled.gone
        return settled.helpers
      })
      for (const one of gone) settledEarly.set(one.id, one)
    }

    return next(e)
  })

  // The session waits on the person: Pingo waves until it goes on.
  on('session.state', async ($, e, next) => {
    if (e.status === 'waiting') {
      await show($, 'asking', WAITING_SAYS[e.waitingFor ?? ''] ?? 'Ei, preciso de você! 👋')
    } else if (isAsking && e.status === 'busy') {
      await show($, 'thinking')
    } else if (isAsking && e.status === 'idle') {
      await show($, 'idle')
      rest($)
    }

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      isInTurn = true
      running = 0
      await show($, 'thinking')
    }

    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) return yield* next(e)
    isInTurn = true
    for await (const chunk of next(e)) {
      try {
        if (chunk.kind === 'thinking') await show($, 'thinking')
        else if (chunk.kind === 'text') await show($, 'writing', 'a resposta')
        else if (chunk.kind === 'tool') {
          const mood = moodOf(chunk.name)

          // A Bash call's mood waits for its command, which tool.call has.
          if (mood !== 'asking') await show($, mood)
        }
      } catch {
        // The mascot never holds the answer up.
      }
      yield chunk
    }
  })

  on('tool.call', async ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    const mood = moodOf(e.tool, input)
    const count = countOf(mood)
    const command = typeof input.command === 'string' ? input.command : ''
    const check = e.tool === 'Bash' ? checkOf(command) : undefined
    // A subagent's work counts, but Pingo keeps the main conversation's mood.
    const isMain = e.agentId === undefined

    if (isMain) {
      running += 1
      await show($, mood, check === undefined ? detailOf(e.tool, input) : CHECK_RUNNING[check], count)
    } else {
      if (count !== undefined) await tally($, count)
      // The subagent's mini-Pingo shows what it is at.
      const detail = check === undefined ? detailOf(e.tool, input) : ''
      const agentId = e.agentId as string

      if (setDoing(last.helpers, agentId, mood, detail) !== last.helpers) {
        await changeHelpers($, was => setDoing(was, agentId, mood, detail))
      }
    }

    const agentCall = AGENTS.has(e.tool) ? `call-${++serial}` : undefined

    if (agentCall !== undefined) {
      await startHelper($, {
        id: agentCall,
        kind: 'agent',
        label: typeof input.description === 'string' ? input.description : 'um ajudante',
      })
    }

    let result: Awaited<ReturnType<typeof next>> | undefined

    try {
      result = await next(e)

      return result
    } finally {
      await afterTool($, e.tool, input, result, agentCall, e.agentId)
      if (isMain) {
        running = Math.max(0, running - 1)
        if (running === 0) {
          if (isInTurn) await show($, 'thinking')
          else {
            await show($, 'idle')
            rest($, 0)
          }
        }
      }
    }
  }).catch((_, e, next) => next(e))

  // A subagent started: the helper its call listed learns its id, so that its
  // tool calls reach its mini-Pingo.
  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)

    try {
      const agentId = started.deny === undefined ? started.agentId : undefined

      if (agentId !== undefined) {
        const at = await now($)

        await changeHelpers($, was => bindAgent(was, agentId, e.description || 'um ajudante', at))
      }
    } catch {
      // The helpers card never holds the work up.
    }

    return started
  }).catch((_, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    // A subagent that answered is done, whoever started it.
    if (e.agentId !== undefined && helperOf(last.helpers, e.agentId)?.id === e.agentId) {
      const agentId = e.agentId

      await changeHelpers($, was => endHelper(was, agentId, e.reason === 'answer' ? 'finished' : e.reason === 'aborted' ? 'stopped' : 'failed'))
    }
    // The engine stops the commands and monitors a subagent left running.
    if (e.agentId !== undefined && last.helpers.running.some(one => one.owner === e.agentId)) {
      const agentId = e.agentId

      await changeHelpers($, was => endOwnedBy(was, agentId))
    }
    if (e.agentId === undefined) {
      isInTurn = false
      running = 0
      const mood: Mood = e.reason === 'answer' ? 'done' : e.reason === 'aborted' ? 'idle' : 'oops'
      const at = await now($)

      await changeStats($, was => ({ ...was, turns: was.turns + 1, at }))
      await show($, mood)
      rest($)
      void look($).then(async found => {
        const open = found?.open === undefined ? 0 : found.open.added + found.open.removed

        // An alert about tokens comes first: it is the most pressing.
        if (alertToSay !== undefined) {
          const says = alertToSay

          alertToSay = undefined
          if (shown === 'done|' || shown === 'idle|') await show($, 'tired', says)

          return
        }
        if (open < BIG) hasNudged = false
        else if (!hasNudged && shown === 'done|') {
          hasNudged = true
          await show($, 'done', 'Ah: tem bastante coisa sem commit, dá uma olhada no cartão Projeto.')
        }
      })
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    void measure($)

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) =>
    drawPane($, e, {
      scene: await read($, scene),
      helpers: await read($, helpers),
      project: await read($, project),
      stats: await read($, stats),
      usage: await read($, usage),
      outfit: await read($, outfit),
      // Only a terminal draws the text frames; elsewhere nothing reads them.
      frame: e.surface === 'terminal' ? await read($, frame) : 0,
    }),
  )
}

/** What a finished tool call means for helpers, the project and Pingo. */
async function afterTool(
  $: EngineInterface,
  tool: string,
  input: Record<string, unknown>,
  result: { result?: unknown; isError?: boolean; deny?: string; text?: string } | undefined,
  agentCall: string | undefined,
  owner: string | undefined,
): Promise<void> {
  const isMain = owner === undefined
  const owned = owner === undefined ? {} : { owner }

  try {
    const out = (result?.result ?? {}) as Record<string, unknown>
    const text = (key: string): string | undefined =>
      typeof out[key] === 'string' ? (out[key] as string) : undefined
    const failed = result === undefined || result.deny !== undefined || result.isError === true

    if (agentCall !== undefined) {
      const agentId = text('agentId')

      if (!failed && input.run_in_background === true && agentId !== undefined) {
        // It runs on in the background: kept under the id its notification names.
        await changeHelpers($, was => {
          const one = was.running.find(other => other.id === agentCall)

          return one === undefined
            ? was
            : addHelper(endHelper(was, agentCall, 'stopped'), { ...one, id: agentId })
        })
      } else {
        await changeHelpers($, was => endHelper(was, agentCall, failed ? 'failed' : 'finished'))
      }
    }

    if (tool === 'Bash' && result !== undefined && result.deny === undefined) {
      const command = typeof input.command === 'string' ? input.command : ''
      const check = checkOf(command)
      const taskId = text('backgroundTaskId')

      if (taskId !== undefined) {
        await startHelper($, {
          id: taskId,
          kind: 'shell',
          label: typeof input.description === 'string' ? input.description : short(command, 40),
          ...(check === undefined ? {} : { check }),
          ...owned,
        })
      } else if (check !== undefined && isMain && out.interrupted !== true) {
        // Ran in the foreground: its output says how it went.
        const output = [
          text('stdout') ?? '',
          text('stderr') ?? '',
          typeof result.result === 'string' ? result.result : '',
          result.text ?? '',
        ].join('\n')
        const outcome = outcomeOf(output, result.isError === true)

        await checkEnded($, checkSays(check, outcome), outcome.isPassed)
      }
      if (!failed) {
        const feat = featOf(command, text('stdout') ?? '', text('stderr') ?? '')

        if (feat !== undefined) {
          await changeStats($, was =>
            feat.kind === 'commit'
              ? { ...was, commits: was.commits + 1 }
              : feat.kind === 'push'
                ? { ...was, pushes: was.pushes + 1 }
                : { ...was, prs: was.prs + 1 },
          )
          await celebrate($, FEAT_SAYS[feat.kind](feat.detail))
        }
      }
      lookSoon($)

      return
    }

    if (failed) return

    if (tool === 'Monitor') {
      const taskId = text('taskId')

      if (taskId !== undefined) {
        await startHelper($, {
          id: taskId,
          kind: 'monitor',
          label: typeof input.description === 'string' ? input.description : 'um monitor',
          ...owned,
        })
      }
    } else if (tool === 'TaskStop' || tool === 'KillShell') {
      const id = typeof input.task_id === 'string' ? input.task_id : input.shell_id

      if (typeof id === 'string') await changeHelpers($, was => endHelper(was, id, 'stopped'))
    } else if (WRITES.has(tool)) {
      lookSoon($)
    } else if (/create_pull_request/.test(tool)) {
      await changeStats($, was => ({ ...was, prs: was.prs + 1 }))
      await celebrate($, FEAT_SAYS.pr(''))
    }
  } catch {
    // What comes after a tool never holds the work up.
  }
}
