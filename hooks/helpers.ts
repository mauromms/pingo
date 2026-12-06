// Work running in the background (commands, subagents, monitors): Pingo's
// helpers. Kept as a list, drawn as a card, and as text rows for the terminal.

import type { Helper, Helpers } from '../types'
import { HEAD, PAD, W, cardSize, cardSvg, escape, liveCorner, short } from './card'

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

/** The task a background task's notification reports on, and how it went. */
export const notificationOf = (
  text: string,
): { id: string; outcome: 'finished' | 'failed' | 'stopped' } | undefined => {
  const id = /<task-id>\s*([^<\s]+)\s*<\/task-id>/.exec(text)?.[1]
  const status = /<status>\s*([^<\s]+)\s*<\/status>/.exec(text)?.[1]?.toLowerCase()

  if (id === undefined || status === undefined) return undefined
  if (/^(running|pending|waiting|progress)/.test(status)) return undefined

  return {
    id,
    outcome: /fail|error/.test(status) ? 'failed' : /kill|stop|cancel/.test(status) ? 'stopped' : 'finished',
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

/** "Comando · npm test", the row's words. */
export const helperLabel = (one: Helper): string => `${KIND_WORDS[one.kind]} · ${one.label}`

/** "2 rodando", the card's corner and the status line's part. */
export const runningWords = (helpers: Helpers): string =>
  helpers.running.length === 0
    ? 'nada rodando'
    : `${helpers.running.length} rodando`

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
  for (const one of helpers.running.slice(0, MOST)) {
    const middle = y + 15

    body +=
      icon(one.kind, PAD + 12, middle) +
      `<text x="${PAD + 34}" y="${middle - 2}" class="t label" font-size="13">${escape(short(one.label, 24))}</text>` +
      `<text x="${PAD + 34}" y="${middle + 12}" class="s small">${escape(KIND_WORDS[one.kind])}</text>` +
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
        : liveCorner(runningWords(helpers), '#8B7CF6'),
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
