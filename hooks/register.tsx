import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Mood, Scene } from '../types'
import { mascotSize, mascotSvg, mascotText } from './mascot'
import {
  EMPTY_USAGE,
  bar,
  levelColor,
  statusLine,
  usageAlt,
  usageOf,
  usageRows,
  usageSize,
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

// Reads the figures the status line has, keeps them, and pins the line.
async function measure($: EngineInterface): Promise<void> {
  try {
    const now = usageOf(await $.session.usage(), await $.clock.now())

    await update($, usage, () => now)
    $.ui.status(statusLine(now))
  } catch {
    // A missed reading waits for the next one.
  }
}

const READS = new Set(['Read', 'Glob', 'Grep', 'NotebookRead'])
const SEARCHES = new Set(['WebSearch', 'WebFetch'])
const WRITES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

const moodOf = (tool: string): Mood =>
  READS.has(tool)
    ? 'reading'
    : SEARCHES.has(tool) || /web_?(search|fetch)/i.test(tool)
      ? 'searching'
      : WRITES.has(tool)
        ? 'writing'
        : 'working'

const short = (text: string, most = 38): string =>
  text.length > most ? `${text.slice(0, most - 1)}…` : text

const fileName = (path: string): string => path.split('/').pop() ?? path

const detailOf = (tool: string, input: Record<string, unknown>): string => {
  const one = (key: string): string | undefined =>
    typeof input[key] === 'string' ? (input[key] as string) : undefined
  const path = one('file_path') ?? one('notebook_path')

  if (path !== undefined) return fileName(path)

  const words = one('query') ?? one('pattern') ?? one('url') ?? one('description')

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
  done: () => 'Prontinho! Terminei.',
  oops: () => 'Ops… algo deu errado.',
}

// The module's own: gone at a reload, where the next event sets them again.
let shown = ''
let change = 0
let running = 0
let isInTurn = false

const show = async (
  $: EngineInterface,
  mood: Mood,
  detail = '',
  count?: 'reads' | 'searches' | 'writes',
): Promise<void> => {
  const key = `${mood}|${detail}`

  if (key === shown && count === undefined) return
  shown = key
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

// Settles to rest a while after `mood`, unless something happened since.
const rest = ($: EngineInterface): void => {
  const at = change

  $.clock.after(8000, () => {
    if (change !== at) return
    void show($, 'idle').then(() => {
      const idleAt = change

      $.clock.after(120_000, () => {
        if (change === idleAt) void show($, 'sleeping')
      })
    })
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'pingo',
      description: 'Abre o painel do Pingo, o mascote',
    })
    void $.ui.open({ id: PANE, title: 'Pingo' })
    if (e.surface === 'terminal') {
      $.clock.every(700, () => void update($, frame, n => (n + 1) % 1000))
    }
    await measure($)
    // Each minute, so the "renova em" countdown keeps moving.
    $.clock.every(60_000, () => void measure($))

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
    const mood = moodOf(e.tool)
    const detail = detailOf(e.tool, e as unknown as Record<string, unknown>)

    running += 1
    await show(
      $,
      mood,
      detail,
      mood === 'reading'
        ? 'reads'
        : mood === 'searching'
          ? 'searches'
          : mood === 'writing'
            ? 'writes'
            : undefined,
    )
    try {
      return await next(e)
    } finally {
      running = Math.max(0, running - 1)
      if (running === 0) {
        if (isInTurn) await show($, 'thinking')
        else await show($, 'idle')
      }
    }
  }).catch((_, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      isInTurn = false
      running = 0
      await show(
        $,
        e.reason === 'answer' ? 'done' : e.reason === 'aborted' ? 'idle' : 'oops',
      )
      rest($)
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    void measure($)

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const table = $.ui.resolve(e)
    const { Box, Text } = table
    const now = await read($, scene)
    const says = SAYS[now.mood](now.detail)
    const isSmall = e.props.placement === 'widget'
    const rows = usageRows(await read($, usage))

    if (e.surface === 'terminal' || !('Svg' in table)) {
      const tick = await read($, frame)
      const width = Math.max(8, Math.min(28, e.props.bodyColumns - 2))

      return (
        <Box flexDirection="column">
          <Text color="magenta">{mascotText(now.mood, tick)}</Text>
          <Text weight="semibold">{says}</Text>
          <Text dimColor>
            lidos {now.reads} · buscas {now.searches} · escritos {now.writes}
          </Text>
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

    return (
      <Box flexDirection="column" alignItems="center" gap={1} paddingY={1}>
        <Box borderStyle="round" borderColor="#8B7CF6" backgroundColor="#8B7CF61A" paddingX={2} paddingY={1}>
          <Text weight="semibold" size={isSmall ? 'caption' : 'body'}>
            {says}
          </Text>
        </Box>
        <Svg
          source={mascotSvg(now.mood, pingoWidth)}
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
