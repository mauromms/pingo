import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Helper, Helpers, Mood, Project, Scene, Usage } from '../types'
import { short } from './card'
import {
  NO_HELPERS,
  addHelper,
  endHelper,
  endedWords,
  hasHelpers,
  KIND_SIGNS,
  helpersAlt,
  helpersSize,
  helpersSvg,
  notificationOf,
  runningWords,
  since,
} from './helpers'
import { mascotSize, mascotSvg, mascotText } from './mascot'
import {
  ASKS,
  BIG,
  FEAT_SAYS,
  NO_PROJECT,
  featOf,
  lookAtProject,
  projectAlt,
  projectRows,
  projectSize,
  projectStatus,
  projectSvg,
  tipOf,
} from './project'
import {
  EMPTY_USAGE,
  bar,
  levelColor,
  usageAlt,
  usageOf,
  usageRows,
  usageSize,
  usageStatus,
  usageSvg,
} from './usage'

const PANE = 'pingo'
const START: Scene = { mood: 'idle', detail: '', reads: 0, searches: 0, writes: 0 }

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

// Reads the figures the status line has, keeps them, and pins the line.
async function measure($: EngineInterface): Promise<void> {
  try {
    const read = usageOf(await $.session.usage(), await now($))

    last.usage = await update($, usage, () => read)
    pinStatus($)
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

const READS = new Set(['Read', 'Glob', 'Grep', 'NotebookRead'])
const SEARCHES = new Set(['WebSearch', 'WebFetch'])
const WRITES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const AGENTS = new Set(['Agent', 'Task'])

const moodOf = (tool: string): Mood =>
  READS.has(tool)
    ? 'reading'
    : SEARCHES.has(tool) || /web_?(search|fetch)/i.test(tool)
      ? 'searching'
      : WRITES.has(tool)
        ? 'writing'
        : AGENTS.has(tool)
          ? 'delegating'
          : 'working'

const countOf = (mood: Mood): 'reads' | 'searches' | 'writes' | undefined =>
  mood === 'reading'
    ? 'reads'
    : mood === 'searching'
      ? 'searches'
      : mood === 'writing'
        ? 'writes'
        : undefined

const fileName = (path: string): string => path.split('/').pop() ?? path

const detailOf = (tool: string, input: Record<string, unknown>): string => {
  const one = (key: string): string | undefined =>
    typeof input[key] === 'string' ? (input[key] as string) : undefined
  const path = one('file_path') ?? one('notebook_path')

  if (path !== undefined) return fileName(path)

  const words = one('description') ?? one('query') ?? one('pattern') ?? one('url') ?? one('command')

  return words !== undefined ? short(words) : tool.replace(/^mcp__/, '').replace(/__/g, ' · ')
}

const SAYS: Record<Mood, (detail: string) => string> = {
  idle: () => 'Pingo está de boa, esperando você.',
  sleeping: () => 'Zzz… Pingo tirou um cochilo.',
  thinking: () => 'Pensando…',
  reading: d => (d ? `Lendo ${d}` : 'Lendo arquivos…'),
  searching: d => (d ? `Pesquisando: ${d}` : 'Pesquisando na web…'),
  writing: d => (d ? `Escrevendo ${d}` : 'Escrevendo…'),
  working: d => (d ? `Trabalhando: ${d}` : 'Trabalhando…'),
  delegating: d => (d ? `Chamando um ajudante: ${d}` : 'Chamando um ajudante…'),
  party: d => d || 'Uhuu! 🎉',
  done: d => (d ? `Prontinho! ${d}` : 'Prontinho! Terminei.'),
  oops: () => 'Ops… algo deu errado.',
}

// The module's own: gone at a reload, where the next event sets them again.
let shown = ''
let shownMood: Mood = 'idle'
let change = 0
let running = 0
let isInTurn = false
// While Pingo celebrates, other moods wait their turn.
let isHeld = false
let waiting: [Mood, string] | undefined
let serial = 0

const show = async (
  $: EngineInterface,
  mood: Mood,
  detail = '',
  count?: 'reads' | 'searches' | 'writes',
): Promise<void> => {
  const key = `${mood}|${detail}`

  if (isHeld && mood !== 'party') {
    waiting = [mood, detail]
    if (count !== undefined) await tally($, count)

    return
  }
  if (key === shown && count === undefined) return
  shown = key
  shownMood = mood
  change += 1
  try {
    await update($, scene, was => ({
      ...was,
      mood,
      detail,
      ...(count === undefined ? {} : { [count]: was[count] + 1 }),
    }))
  } catch {
    // The mascot never holds the work up.
  }
}

/** Counts a read, search or write without changing Pingo's mood. */
const tally = async ($: EngineInterface, count: 'reads' | 'searches' | 'writes'): Promise<void> => {
  try {
    await update($, scene, was => ({ ...was, [count]: was[count] + 1 }))
  } catch {
    // Nor does the counting.
  }
}

const celebrate = async ($: EngineInterface, says: string): Promise<void> => {
  waiting = undefined
  await show($, 'party', says)
  isHeld = true
  const at = change

  try {
    $.clock.after(4500, () => {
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

// Settles to rest a while after now, unless something happened since; dozes
// off two minutes later, unless helpers are still at work.
const rest = ($: EngineInterface, wait = 8000): void => {
  const at = change

  const doze = (): void => {
    const idleAt = change

    $.clock.after(120_000, () => {
      if (change !== idleAt) return
      if (last.helpers.running.length > 0) doze()
      else void show($, 'sleeping')
    })
  }

  try {
    $.clock.after(wait, () => {
      if (change !== at) return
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

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    cwd = e.cwd
    await $.command.register({
      name: 'pingo',
      description: 'Abre o painel do Pingo, o mascote',
    })
    void $.ui.open({ id: PANE, title: 'Pingo' })
    if (e.surface === 'terminal') {
      let tick = 0

      $.clock.every(700, () => {
        tick += 1
        // At rest the frames change slowly: a blink now and then.
        const isResting = shownMood === 'idle' || shownMood === 'sleeping'

        if (!isResting || tick % 4 === 0) void update($, frame, n => (n + 1) % 1000)
      })
    }
    // What a reload kept, so the status line starts whole.
    await changeHelpers($, was => was)
    await measure($)
    // A local, stat-only diff: quick, and the pane opens with the card whole.
    await look($)
    rest($, 0)
    // Each minute, so the "renova em" countdown and the helpers' time move.
    $.clock.every(60_000, () => {
      void measure($)
      if (last.helpers.running.length > 0) {
        void now($).then(at => changeHelpers($, was => ({ ...was, at })))
        void checkAgents($)
      }
      lookSoon($, 0)
    })

    return next(e)
  })

  // An app that attaches (opened again, another device) finds Pingo open.
  on('session.attach', async ($, e, next) => {
    const result = await next(e)

    void $.ui.open({ id: PANE, title: 'Pingo' }).catch(() => undefined)

    return result
  })

  on('command.run', { command: 'pingo' }, async $ => {
    const opened = await $.ui.open({ id: PANE, title: 'Pingo' })

    return {
      text: opened.isPlaced
        ? 'Pingo chegou! 💧 O painel dele está aberto ao lado do chat.'
        : `Pingo está pronto, mas este app não desenhou o painel (${opened.reason ?? 'sem motivo informado'}).`,
    }
  })

  // A background task's notification: the helper it reports on is done.
  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind === 'task-notification') {
      const ended = notificationOf(e.text)

      if (ended !== undefined) await changeHelpers($, was => endHelper(was, ended.id, ended.outcome))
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
        else if (chunk.kind === 'tool') await show($, moodOf(chunk.name))
      } catch {
        // The mascot never holds the answer up.
      }
      yield chunk
    }
  })

  on('tool.call', async ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    const mood = moodOf(e.tool)
    const count = countOf(mood)
    // A subagent's work counts, but Pingo keeps the main conversation's mood.
    const isMain = e.agentId === undefined

    if (isMain) {
      running += 1
      await show($, mood, detailOf(e.tool, input), count)
    } else if (count !== undefined) await tally($, count)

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
      await afterTool($, e.tool, input, result, agentCall)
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

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      isInTurn = false
      running = 0
      const mood: Mood = e.reason === 'answer' ? 'done' : e.reason === 'aborted' ? 'idle' : 'oops'

      await show($, mood)
      rest($)
      void look($).then(async found => {
        const open = found?.open === undefined ? 0 : found.open.added + found.open.removed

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

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const table = $.ui.resolve(e)
    const { Box, Button, Text } = table
    const now = await read($, scene)
    const work = await read($, helpers)
    const repo = await read($, project)
    const busy = work.running.length
    const says =
      now.mood === 'idle' && busy > 0
        ? `Pingo está de olho em ${busy} ${busy === 1 ? 'tarefa' : 'tarefas'} em segundo plano.`
        : SAYS[now.mood](now.detail)
    const isSmall = e.props.placement === 'widget'
    const rows = usageRows(await read($, usage))
    const tip = tipOf(repo)
    const ask = tip?.ask === undefined ? undefined : ASKS[tip.ask]
    const fill = (text: string) => $.prompt.fill({ text, mode: 'replace' })

    if (e.surface === 'terminal' || !('Svg' in table)) {
      const tick = await read($, frame)
      const width = Math.max(8, Math.min(28, e.props.bodyColumns - 2))
      const ended = endedWords(work)

      return (
        <Box flexDirection="column">
          <Text color="magenta">
            {mascotText(now.mood, tick)}
            {busy > 0 ? `   ${'o'.repeat(Math.min(3, busy))}` : ''}
          </Text>
          <Text weight="semibold">{says}</Text>
          <Text dimColor>
            lidos {now.reads} · buscas {now.searches} · escritos {now.writes}
          </Text>
          {hasHelpers(work) && (
            <Box flexDirection="column" marginTop={1}>
              <Text>
                <Text weight="semibold">Em segundo plano</Text>
                {busy > 0 && <Text color="magenta"> · {runningWords(work)}</Text>}
              </Text>
              {work.running.slice(0, 5).map(one => (
                <Text>
                  {`  ${KIND_SIGNS[one.kind]}  `}
                  {short(one.label, Math.max(16, e.props.bodyColumns - 16))}
                  <Text dimColor> · {since(one.startedAt, work.at)}</Text>
                </Text>
              ))}
              {busy > 5 && <Text dimColor>{`  e mais ${busy - 5}…`}</Text>}
              {ended !== undefined && <Text dimColor>{`  ${ended}`}</Text>}
            </Box>
          )}
          {repo.isRepo && (
            <Box flexDirection="column" marginTop={1}>
              <Text weight="semibold">Projeto</Text>
              {projectRows(repo).map(row => (
                <Box flexDirection="column">
                  <Text>
                    {'  '}
                    <Text dimColor>{row.label}</Text>{' '}
                    <Text color={row.label === 'Alterações' ? 'green' : undefined}>{row.value}</Text>
                  </Text>
                  {row.dim !== undefined && <Text dimColor>{`  ${row.dim}`}</Text>}
                </Box>
              ))}
              {tip !== undefined && <Text color="yellow">{`  💡 ${tip.text}`}</Text>}
              {ask !== undefined && (
                <Box marginTop={1}>
                  <Button key={`ask-${tip?.ask}`} label={ask.label} onPress={() => fill(ask.text)} />
                </Box>
              )}
            </Box>
          )}
          <Box flexDirection="column" marginTop={1}>
            <Text weight="semibold">Uso de tokens</Text>
            {rows.length === 0 && <Text dimColor>Aparece depois da primeira resposta.</Text>}
            {rows.map(row => (
              <Box flexDirection="column" marginTop={1}>
                <Text>
                  <Text weight="semibold">{row.label}</Text>{' '}
                  <Text color={levelColor(row.used)}>{row.value}</Text>
                </Text>
                <Text color={levelColor(row.used)}>{bar(row.free, width)}</Text>
                <Text dimColor>
                  {[row.caption, row.note].filter(one => one !== undefined).join(' · ')}
                </Text>
              </Box>
            ))}
          </Box>
        </Box>
      )
    }

    const { Svg } = table
    // Pixels across the pane, from its columns. Every Svg gets its size
    // spelled out: without one the app shrinks it into a small frame.
    const across = Math.round(Math.min(560, Math.max(240, e.props.bodyColumns * 8)))
    const cardWidth = across - 16
    const pingoWidth = isSmall ? 120 : Math.min(300, Math.round(across * 0.62))
    const pingo = mascotSize(pingoWidth)
    const card = usageSize(rows, cardWidth)
    const chip = (icon: string, count: number, one: string, many: string) => (
      <Box borderStyle="round" borderColor="#8B7CF6" paddingX={1}>
        <Text size="caption" tabular>
          {icon} {count} {count === 1 ? one : many}
        </Text>
      </Box>
    )
    const helpersCard = helpersSize(work, cardWidth)
    const projectCard = projectSize(repo, cardWidth)

    return (
      <Box flexDirection="column" alignItems="center" gap={1} paddingY={1}>
        <Box borderStyle="round" borderColor="#8B7CF6" backgroundColor="#8B7CF61A" paddingX={2} paddingY={1}>
          <Text weight="semibold" size={isSmall ? 'caption' : 'body'}>
            {says}
          </Text>
        </Box>
        <Svg
          source={mascotSvg(now.mood, pingoWidth, busy)}
          alt={`Pingo, o mascote: ${says}`}
          width={pingo.width}
          height={pingo.height}
          isInteractive
        />
        {!isSmall && (
          <Box flexDirection="row" gap={1} flexWrap="wrap" justifyContent="center">
            {chip('📖', now.reads, 'lido', 'lidos')}
            {chip('🔎', now.searches, 'busca', 'buscas')}
            {chip('✏️', now.writes, 'escrito', 'escritos')}
          </Box>
        )}
        {!isSmall && hasHelpers(work) && (
          <Svg
            source={helpersSvg(work, cardWidth)}
            alt={helpersAlt(work)}
            width={helpersCard.width}
            height={helpersCard.height}
            isInteractive
          />
        )}
        {!isSmall && repo.isRepo && (
          <Svg
            source={projectSvg(repo, cardWidth)}
            alt={projectAlt(repo)}
            width={projectCard.width}
            height={projectCard.height}
            isInteractive
          />
        )}
        {!isSmall && repo.isRepo && ask !== undefined && (
          <Box flexDirection="column" alignItems="center" gap={0}>
            <Button
              key={`ask-${tip?.ask}`}
              variant="secondary"
              label={ask.label}
              onPress={() => fill(ask.text)}
            />
            <Text size="caption" dimColor>
              Escreve o pedido no campo de mensagem. Você revisa e envia.
            </Text>
          </Box>
        )}
        {!isSmall && (
          <Svg
            source={usageSvg(rows, cardWidth)}
            alt={usageAlt(rows)}
            width={card.width}
            height={card.height}
            isInteractive
          />
        )}
      </Box>
    )
  })
}

/** What a finished tool call means for helpers, the project and Pingo. */
async function afterTool(
  $: EngineInterface,
  tool: string,
  input: Record<string, unknown>,
  result: { result?: unknown; isError?: boolean; deny?: string } | undefined,
  agentCall: string | undefined,
): Promise<void> {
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

    if (failed) return

    if (tool === 'Bash') {
      const command = typeof input.command === 'string' ? input.command : ''
      const taskId = text('backgroundTaskId')

      if (taskId !== undefined) {
        await startHelper($, {
          id: taskId,
          kind: 'shell',
          label: typeof input.description === 'string' ? input.description : short(command, 40),
        })
      }
      const feat = featOf(command, text('stdout') ?? '', text('stderr') ?? '')

      if (feat !== undefined) await celebrate($, FEAT_SAYS[feat.kind](feat.detail))
      lookSoon($)
    } else if (tool === 'Monitor') {
      const taskId = text('taskId')

      if (taskId !== undefined) {
        await startHelper($, {
          id: taskId,
          kind: 'monitor',
          label: typeof input.description === 'string' ? input.description : 'um monitor',
        })
      }
    } else if (tool === 'TaskStop' || tool === 'KillShell') {
      const id = typeof input.task_id === 'string' ? input.task_id : input.shell_id

      if (typeof id === 'string') await changeHelpers($, was => endHelper(was, id, 'stopped'))
    } else if (WRITES.has(tool)) {
      lookSoon($)
    } else if (/create_pull_request/.test(tool)) {
      await celebrate($, FEAT_SAYS.pr(''))
    }
  } catch {
    // What comes after a tool never holds the work up.
  }
}
