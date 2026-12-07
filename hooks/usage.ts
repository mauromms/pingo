// What is left of the context window and of the plan's rate-limit windows,
// as a drawn card, as text rows for the terminal, and as one status line.

import type { SessionUsage } from 'claude-code'

import type { Usage } from '../types'
import { HEAD, PAD, W, cardSize, cardSvg, escape, liveCorner } from './card'

export const EMPTY_USAGE: Usage = { contextWindow: 0, limits: [], at: 0 }

export const usageOf = (from: SessionUsage, at: number): Usage => ({
  contextTokens: from.context.tokens,
  contextWindow: from.context.window,
  contextPercent: from.context.percent,
  limits: from.rateLimits.map(one => ({
    kind: one.kind,
    percentUsed: one.percentUsed,
    resetsAt: one.resetsAt,
  })),
  at,
})

const LIMIT_NAMES: Record<string, string> = {
  five_hour: 'Limite de 5 horas',
  seven_day: 'Limite semanal',
  spend_limit: 'Limite de gasto',
}

const SHORT_NAMES: Record<string, string> = {
  five_hour: '5h',
  seven_day: 'semana',
  spend_limit: 'gasto',
}

export const kilo = (n: number): string =>
  n >= 999_500
    ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 1000
      ? `${Math.round(n / 1000)}k`
      : String(n)

const freeOf = (used: number): number => Math.max(0, Math.round(100 - used))

/** "em 2h10", "em 3 dias", "em 12 min", from a reset time and a now. */
export const untilReset = (resetsAt: string | undefined, at: number): string | undefined => {
  if (resetsAt === undefined) return undefined
  const when = Date.parse(resetsAt)

  if (Number.isNaN(when)) return undefined
  const minutes = Math.max(0, Math.round((when - at) / 60_000))

  if (minutes < 60) return `em ${minutes} min`
  if (minutes < 48 * 60) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60

    return m === 0 ? `em ${h}h` : `em ${h}h${String(m).padStart(2, '0')}`
  }

  return `em ${Math.round(minutes / (24 * 60))} dias`
}

type Level = 'good' | 'mid' | 'low'

const levelOf = (used: number): Level => (used >= 85 ? 'low' : used >= 60 ? 'mid' : 'good')

/** Text color of a level, for a surface that draws no SVG: a theme key, so it reads on light and dark. */
export const levelKey = (used: number): 'success' | 'warning' | 'error' =>
  (({ good: 'success', mid: 'warning', low: 'error' }) as const)[levelOf(used)]

export type UsageRow = {
  label: string
  used: number
  free: number
  /** "85% livre", "87% disponível". */
  value: string
  /** "154k de 1M usados". */
  caption?: string
  /** "renova em 4h06". */
  note?: string
}

export const usageRows = (usage: Usage): UsageRow[] => {
  const rows: UsageRow[] = []

  if (usage.contextWindow > 0) {
    const used = usage.contextPercent ?? 0

    rows.push({
      label: 'Contexto',
      used,
      free: freeOf(used),
      value: `${freeOf(used)}% livre`,
      caption:
        usage.contextTokens === undefined
          ? `janela de ${kilo(usage.contextWindow)}`
          : `${kilo(usage.contextTokens)} de ${kilo(usage.contextWindow)} usados`,
    })
  }
  for (const one of usage.limits) {
    const reset = untilReset(one.resetsAt, usage.at)

    rows.push({
      label: LIMIT_NAMES[one.kind] ?? one.kind,
      used: one.percentUsed,
      free: freeOf(one.percentUsed),
      value: `${freeOf(one.percentUsed)}% disponível`,
      caption: `${Math.round(one.percentUsed)}% usado`,
      note: reset === undefined ? undefined : `renova ${reset}`,
    })
  }

  return rows
}

/** A bar of `width` cells for the terminal, filled by what is left. */
export const bar = (free: number, width = 16): string => {
  const cells = Math.min(width, Math.max(0, Math.round((free / 100) * width)))

  return '━'.repeat(cells) + '╌'.repeat(width - cells)
}

const TRACK = W - PAD * 2
const ROW = 64
/** Where a reset note starts, its clock just before it. */
const NOTE_X = 168

const GRADIENTS: Record<Level, [string, string]> = {
  good: ['#5EEAD4', '#22C55E'],
  mid: ['#FDE68A', '#F59E0B'],
  low: ['#FDA4AF', '#EF4444'],
}

const VALUE_CLASS: Record<Level, string> = { good: 'vg', mid: 'vm', low: 'vl' }

/** A little ink drop, Pingo's own, riding at the end of a bar. */
const drop = (x: number, y: number): string =>
  `<g transform="translate(${x.toFixed(1)} ${y})">` +
  `<path d="M0 -9 C-2.5 -5 -6 -1.5 -6 2 A6 6 0 0 0 6 2 C6 -1.5 2.5 -5 0 -9 Z" fill="#8B7CF6" stroke="#fff" stroke-width="1.6"/>` +
  `<circle cx="-2" cy="1.5" r="0.9" fill="#2B2350"/><circle cx="2" cy="1.5" r="0.9" fill="#2B2350"/>` +
  `</g>`

const meter = (row: UsageRow, index: number): string => {
  const top = HEAD + index * ROW
  const level = levelOf(row.used)
  const [from, to] = GRADIENTS[level]
  const fill = Math.max(row.free > 0 ? 10 : 0, (row.free / 100) * TRACK)
  const id = `g${index}`
  const barY = top + 22

  return (
    `<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>` +
    `<clipPath id="c${index}"><rect x="${PAD}" y="${barY}" width="${fill.toFixed(1)}" height="10" rx="5"/></clipPath></defs>` +
    `<text x="${PAD}" y="${top + 12}" class="t label">${escape(row.label)}</text>` +
    `<text x="${W - PAD}" y="${top + 12}" text-anchor="end" class="value ${VALUE_CLASS[level]}">${escape(row.value)}</text>` +
    `<rect x="${PAD}" y="${barY}" width="${TRACK}" height="10" rx="5" class="track"/>` +
    (fill > 0
      ? `<rect x="${PAD}" y="${barY}" width="${fill.toFixed(1)}" height="10" rx="5" fill="url(#${id})"/>` +
        `<g clip-path="url(#c${index})">` +
        `<rect x="${PAD}" y="${barY + 1.5}" width="${fill.toFixed(1)}" height="3" rx="1.5" fill="#fff" opacity="0.35"/>` +
        `<rect x="${PAD - 60}" y="${barY}" width="40" height="10" fill="#fff" opacity="0.28" transform="skewX(-20)">` +
        `<animate attributeName="x" values="${PAD - 60};${PAD + fill + 40}" dur="2.8s" begin="${index * 0.5}s" repeatCount="indefinite"/></rect>` +
        `</g>` +
        drop(PAD + Math.min(TRACK - 6, Math.max(6, fill)), barY + 3)
      : '') +
    (row.caption === undefined
      ? ''
      : `<text x="${PAD}" y="${top + 50}" class="s small">${escape(row.caption)}</text>`) +
    (row.note === undefined
      ? ''
      : `<g class="s"><circle cx="${NOTE_X - 9}" cy="${top + 46}" r="4.6" fill="none" stroke="currentColor" stroke-width="1.3"/>` +
        `<path d="M${NOTE_X - 9} ${top + 43.5} v2.7 h2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></g>` +
        `<text x="${NOTE_X}" y="${top + 50}" class="s small">${escape(row.note)}</text>`)
  )
}

/** The card's height in its own units, where it is `W` wide. */
const cardHeight = (rows: UsageRow[]): number => HEAD + Math.max(1, rows.length) * ROW + 4

/** The pixel size of the card drawn `width` wide. */
export const usageSize = (rows: UsageRow[], width: number): { width: number; height: number } =>
  cardSize(cardHeight(rows), width)

/** The usage card: a whole SVG document that reads in light and dark. */
export const usageSvg = (rows: UsageRow[], width = W): string =>
  cardSvg({
    title: 'Uso de tokens',
    height: cardHeight(rows),
    width,
    corner: liveCorner('ao vivo'),
    body:
      rows.length === 0
        ? `<text x="${PAD}" y="${HEAD + 16}" class="s small">Aparece depois da primeira resposta.</text>`
        : rows.map(meter).join(''),
  })

export const usageAlt = (rows: UsageRow[]): string =>
  rows.length === 0
    ? 'Uso de tokens: sem leitura ainda'
    : `Uso de tokens: ${rows
        .map(row => `${row.label} ${row.value}${row.note === undefined ? '' : `, ${row.note}`}`)
        .join('; ')}`

/** The usage's parts of the one line kept under the prompt. */
export const usageStatus = (usage: Usage): string[] => {
  const parts: string[] = []

  if (usage.contextWindow > 0 && usage.contextPercent !== undefined) {
    parts.push(`contexto ${freeOf(usage.contextPercent)}% livre`)
  }
  for (const one of usage.limits) {
    const reset = untilReset(one.resetsAt, usage.at)

    parts.push(
      `${SHORT_NAMES[one.kind] ?? one.kind} ${freeOf(one.percentUsed)}% disp.` +
        (reset === undefined ? '' : ` (renova ${reset})`),
    )
  }

  return parts
}
