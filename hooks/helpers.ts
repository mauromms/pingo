// Work running in the background (commands, subagents, monitors): Pingo's
// helpers. Kept as a list, drawn as a card, and as text rows for the terminal.

import type { Helper, Helpers, Mood } from '../types'
import { HEAD, PAD, W, cardSize, cardSvg, escape, liveCorner, short } from './card'
import { miniPingo } from './mascot'

export const NO_HELPERS: Helpers = { running: [], finished: 0, failed: 0, at: 0 }

export const addHelper = (was: Helpers, one: Helper): Helpers => ({
  ...was,
  running: [...was.running.filter(other => other.id !== one.id), one],
  at: Math.max(was.at, one.startedAt),
})

/** Takes a helper off the list; `outcome` says how it ended, if it did. */
export const endHelper = (
  was: Helpers,
  id: string,
  outcome: 'finished' | 'failed' | 'stopped',
): Helpers => {
  if (!was.running.some(one => one.id === id)) return was

  return {
    ...was,
    running: was.running.filter(one => one.id !== id),
    finished: was.finished + (outcome === 'finished' ? 1 : 0),
    failed: was.failed + (outcome === 'failed' ? 1 : 0),
  }
}

/**
 * Takes off the commands and monitors a subagent started: the engine stops
 * them when it ends, and their notifications, meant for it, never come.
 */
export const endOwnedBy = (was: Helpers, agentId: string): Helpers =>
  was.running
    .filter(one => one.owner === agentId)
    .reduce((helpers, one) => endHelper(helpers, one.id, 'stopped'), was)

/** Clears the list, keeping the counts: for work Pingo lost track of. */
export const clearHelpers = (was: Helpers): Helpers => ({ ...was, running: [] })

/**
 * Ties a subagent that just started to the helper its Agent call put on the
 * list: the newest one of that description with no agent yet. With no such
 * helper (a workflow's agent, a fork), it gets one of its own.
 */
export const bindAgent = (was: Helpers, agentId: string, label: string, at: number): Helpers => {
  if (was.running.some(one => one.agentId === agentId || one.id === agentId)) return was

  const free = was.running.filter(one => one.kind === 'agent' && one.agentId === undefined)
  const found = free.filter(one => one.label === label).pop() ?? free.pop()

  if (found === undefined) {
    return addHelper(was, { id: agentId, kind: 'agent', label, startedAt: at, agentId })
  }

  return { ...was, running: was.running.map(one => (one === found ? { ...one, agentId } : one)) }
}

/** The helper a subagent's events belong to. */
export const helperOf = (helpers: Helpers, agentId: string): Helper | undefined =>
  helpers.running.find(one => one.agentId === agentId || one.id === agentId)

/** Notes what a subagent is doing; the same list when nothing changed. */
export const setDoing = (was: Helpers, agentId: string, mood: Mood, detail: string): Helpers => {
  const found = helperOf(was, agentId)

  if (found === undefined || (found.mood === mood && found.detail === detail)) return was

  return { ...was, running: was.running.map(one => (one === found ? { ...one, mood, detail } : one)) }
}

const DOING: Partial<Record<Mood, (detail: string) => string>> = {
  reading: d => (d ? `lendo ${d}` : 'lendo arquivos'),
  searching: d => (d ? `pesquisando ${d}` : 'pesquisando na web'),
  writing: d => (d ? `escrevendo ${d}` : 'escrevendo'),
  testing: () => 'conferindo',
  delegating: d => (d ? `chamando ajudante: ${d}` : 'chamando um ajudante'),
  working: d => (d ? `trabalhando: ${d}` : 'trabalhando'),
}

/** "lendo pane.tsx": what a subagent is at, once one of its tools ran. */
export const doingWords = (one: Helper): string | undefined =>
  one.mood === undefined ? undefined : DOING[one.mood]?.(one.detail ?? '')

/** Two faces per mood for a mini-Pingo drawn as text. */
const MINI_FACES: Partial<Record<Mood, [string, string]>> = {
  reading: ['(o-o)', '(-o-)'],
  searching: ['(•o•)', '(°o°)'],
  writing: ['(•ᴗ•)', '(•‿•)'],
  testing: ['(•_•)', '(°_°)'],
  working: ['(•_•)', '(•_-)'],
  delegating: ['(•ᴗ•)', '(^ᴗ^)'],
}

/** A mini-Pingo in two rows of text, for a surface that draws text alone. */
export const miniText = (one: Helper, frame: number): string => {
  const faces = (one.mood === undefined ? undefined : MINI_FACES[one.mood]) ?? ['(•ᴗ•)', '(-ᴗ-)']

  return `   ,\n ${faces[frame % 2]}`
}

type Ended = { id: string; outcome: 'finished' | 'failed' | 'stopped' }

/** The task one notification reports on, and how it went. */
const endedOf = (text: string): Ended | undefined => {
  const id = /<task-id>\s*([^<\s]+)\s*<\/task-id>/.exec(text)?.[1]
  const status = /<status>\s*([^<\s]+)\s*<\/status>/.exec(text)?.[1]?.toLowerCase()

  if (id === undefined || status === undefined) return undefined
  if (/^(running|pending|waiting|progress)/.test(status)) return undefined

  return {
    id,
    outcome: /fail|error/.test(status) ? 'failed' : /kill|stop|cancel/.test(status) ? 'stopped' : 'finished',
  }
}

/**
 * Every task a prompt's notifications report on: tasks that end together
 * arrive as one prompt, each in its own `<task-notification>` block.
 */
export const notificationsOf = (text: string): Ended[] => {
  const blocks = text.match(/<task-notification>[\s\S]*?<\/task-notification>/g) ?? [text]

  return blocks.map(endedOf).filter(one => one !== undefined)
}

/**
 * Takes off the list what the engine no longer runs, counted as finished:
 * a backstop for a notification Pingo never heard. `live` holds the ids of the
 * work the engine says is still in flight.
 */
export const settleHelpers = (was: Helpers, live: ReadonlySet<string>): { helpers: Helpers; gone: Helper[] } => {
  const gone = was.running.filter(
    one => !live.has(one.id) && (one.agentId === undefined || !live.has(one.agentId)),
  )

  if (gone.length === 0) return { helpers: was, gone }

  return {
    helpers: {
      ...was,
      running: was.running.filter(one => !gone.includes(one)),
      finished: was.finished + gone.length,
    },
    gone,
  }
}

/** "agora", "3 min", "1h05". */
export const since = (startedAt: number, at: number): string => {
  const minutes = Math.max(0, Math.floor((at - startedAt) / 60_000))

  if (minutes < 1) return 'agora'
  if (minutes < 60) return `${minutes} min`

  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`
}

const KIND_WORDS: Record<Helper['kind'], string> = {
  shell: 'Comando',
  agent: 'Ajudante',
  monitor: 'De olho',
}

/** A sign for each kind, where only text is drawn. */
export const KIND_SIGNS: Record<Helper['kind'], string> = { shell: '⌨', agent: '💧', monitor: '👀' }

/** "Comando · npm test", the row's words; a subagent's say what it is at. */
export const helperLabel = (one: Helper): string => {
  const doing = doingWords(one)

  return `${KIND_WORDS[one.kind]} · ${one.label}${doing === undefined ? '' : ` (${doing})`}`
}

/** "✓ 6 concluídas · ✗ 1 falhou". */
export const endedWords = (helpers: Helpers): string | undefined => {
  const parts: string[] = []

  if (helpers.finished > 0) {
    parts.push(`✓ ${helpers.finished} ${helpers.finished === 1 ? 'concluída' : 'concluídas'}`)
  }
  if (helpers.failed > 0) {
    parts.push(`✗ ${helpers.failed} ${helpers.failed === 1 ? 'falhou' : 'falharam'}`)
  }

  return parts.length === 0 ? undefined : parts.join(' · ')
}

/** Whether the card is worth a place: something runs or has run. */
export const hasHelpers = (helpers: Helpers): boolean =>
  helpers.running.length > 0 || helpers.finished > 0 || helpers.failed > 0

/** Most rows the card lists before it says "e mais N". */
const MOST = 5
const ROW = 34

const ICON_COLORS: Record<Helper['kind'], string> = {
  shell: '#475569',
  agent: '#8B7CF6',
  monitor: '#2B8FC7',
}

const icon = (kind: Helper['kind'], x: number, y: number): string => {
  const color = ICON_COLORS[kind]
  const inner =
    kind === 'shell'
      ? `<path d="M-5 -3 L-1 0 L-5 3 M0 4 H5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
      : kind === 'agent'
        ? `<path d="M0 -6 C-1.6 -3.4 -4 -1 -4 1.4 A4 4 0 0 0 4 1.4 C4 -1 1.6 -3.4 0 -6 Z" fill="#fff"/>` +
          `<circle cx="-1.4" cy="1.2" r=".7" fill="${color}"/><circle cx="1.4" cy="1.2" r=".7" fill="${color}"/>`
        : `<ellipse rx="5.5" ry="3.4" fill="none" stroke="#fff" stroke-width="1.6"/><circle r="1.7" fill="#fff"/>`

  return (
    `<g transform="translate(${x} ${y})">` +
    `<circle r="11" fill="${color}"/>` +
    // A ring that turns while the work runs.
    `<circle r="13.5" fill="none" stroke="${color}" stroke-opacity=".45" stroke-width="2" stroke-dasharray="14 71" stroke-linecap="round">` +
    `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1.6s" repeatCount="indefinite"/></circle>` +
    inner +
    `</g>`
  )
}

const cardHeight = (helpers: Helpers): number => {
  const shown = Math.min(MOST, helpers.running.length)
  const more = helpers.running.length > MOST ? 1 : 0

  return (
    HEAD +
    (helpers.running.length === 0 ? 26 : (shown + more) * ROW) +
    (endedWords(helpers) === undefined ? 0 : 26) +
    6
  )
}

export const helpersSize = (helpers: Helpers, width: number): { width: number; height: number } =>
  cardSize(cardHeight(helpers), width)

export const helpersSvg = (helpers: Helpers, width = W): string => {
  let y = HEAD
  let body = ''

  if (helpers.running.length === 0) {
    body += `<text x="${PAD}" y="${y + 12}" class="s small">Nada rodando agora.</text>`
    y += 26
  }
  for (const [i, one] of helpers.running.slice(0, MOST).entries()) {
    const middle = y + 15

    body +=
      // A subagent is a mini-Pingo; a command or a monitor keeps its badge.
      (one.kind === 'agent' ? miniPingo(PAD + 12, middle + 14, i * 0.3, 0.2) : icon(one.kind, PAD + 12, middle)) +
      `<text x="${PAD + 34}" y="${middle - 2}" class="t label" font-size="13">${escape(short(one.label, 24))}</text>` +
      `<text x="${PAD + 34}" y="${middle + 12}" class="s small">${escape(short(doingWords(one) ?? KIND_WORDS[one.kind], 30))}</text>` +
      `<text x="${W - PAD}" y="${middle + 4}" text-anchor="end" class="s small">${escape(since(one.startedAt, helpers.at))}</text>`
    y += ROW
  }
  if (helpers.running.length > MOST) {
    body += `<text x="${PAD + 34}" y="${y + 16}" class="s small">e mais ${helpers.running.length - MOST}…</text>`
    y += ROW
  }

  const ended = endedWords(helpers)

  if (ended !== undefined) {
    body +=
      `<line x1="${PAD}" x2="${W - PAD}" y1="${y + 4}" y2="${y + 4}" stroke="#8B7CF6" stroke-opacity=".2"/>` +
      `<text x="${PAD}" y="${y + 20}" class="s small">${escape(ended)}</text>`
  }

  return cardSvg({
    title: 'Em segundo plano',
    height: cardHeight(helpers),
    width,
    corner:
      helpers.running.length === 0
        ? undefined
        : liveCorner('', '#8B7CF6'),
    body,
  })
}

export const helpersAlt = (helpers: Helpers): string => {
  const parts = [
    helpers.running.length === 0
      ? 'Em segundo plano: nada rodando'
      : `Em segundo plano: ${helpers.running
          .map(one => {
            const ran = since(one.startedAt, helpers.at)

            return `${helperLabel(one)}, ${ran === 'agora' ? 'começou agora' : `há ${ran}`}`
          })
          .join('; ')}`,
  ]
  const ended = endedWords(helpers)

  if (ended !== undefined) parts.push(ended)

  return parts.join('; ')
}
