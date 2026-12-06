// What is left of the context window and of the plan's rate-limit windows,
// as a drawn card, as text rows for the terminal, and as one status line.

import type { SessionUsage } from 'claude-code'

import type { Usage } from '../types'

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

const kilo = (n: number): string =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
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

/** Text color of a level, for a surface that draws no SVG. */
export const levelColor = (used: number): string =>
  ({ good: '#30A46C', mid: '#F5A524', low: '#E5484D' })[levelOf(used)]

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

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const W = 300
const PAD = 16
const TRACK = W - PAD * 2
const HEAD = 44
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

/** The usage card: a whole SVG document that reads in light and dark. */
/** The card's height in its own units, where it is `W` wide. */
const cardHeight = (rows: UsageRow[]): number => HEAD + Math.max(1, rows.length) * ROW + 4

/** The pixel size of the card drawn `width` wide. */
export const usageSize = (rows: UsageRow[], width: number): { width: number; height: number } => ({
  width,
  height: Math.round((cardHeight(rows) * width) / W),
})

export const usageSvg = (rows: UsageRow[], width = W): string => {
  const height = cardHeight(rows)
  const size = usageSize(rows, width)
  const body =
    rows.length === 0
      ? `<text x="${PAD}" y="${HEAD + 16}" class="s small">Aparece depois da primeira resposta.</text>`
      : rows.map(meter).join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${size.width}" height="${size.height}">` +
    `<style>` +
    `text{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}` +
    `.t{fill:#2B2350}.s{fill:#6E6A8C;color:#6E6A8C}` +
    `.label{font-size:14px;font-weight:600}.value{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}` +
    `.small{font-size:11.5px;font-variant-numeric:tabular-nums}` +
    `.title{font-size:12px;font-weight:700;letter-spacing:.08em}` +
    `.track{fill:#8B7CF6;fill-opacity:.14}.card{fill:#8B7CF6;fill-opacity:.07;stroke:#8B7CF6;stroke-opacity:.28}` +
    `.vg{fill:#15935A}.vm{fill:#B7700A}.vl{fill:#D9363E}` +
    `@media (prefers-color-scheme:dark){.t{fill:#F1EEFF}.s{fill:#A7A2C6;color:#A7A2C6}` +
    `.track{fill-opacity:.2}.card{fill-opacity:.1;stroke-opacity:.35}.vg{fill:#4ADE80}.vm{fill:#FBBF24}.vl{fill:#FB7185}}` +
    `</style>` +
    `<rect x="1" y="1" width="${W - 2}" height="${height - 2}" rx="14" class="card"/>` +
    `<text x="${PAD}" y="27" class="t title">USO DE TOKENS</text>` +
    `<circle cx="${W - PAD - 4}" cy="23" r="4" fill="#22C55E"><animate attributeName="opacity" values="1;.35;1" dur="2s" repeatCount="indefinite"/></circle>` +
    `<text x="${W - PAD - 14}" y="27" text-anchor="end" class="s small">ao vivo</text>` +
    body +
    `</svg>`
  )
}

export const usageAlt = (rows: UsageRow[]): string =>
  rows.length === 0
    ? 'Uso de tokens: sem leitura ainda'
    : `Uso de tokens: ${rows
        .map(row => `${row.label} ${row.value}${row.note === undefined ? '' : `, ${row.note}`}`)
        .join('; ')}`

/** The one line kept under the prompt. */
export const statusLine = (usage: Usage): string | undefined => {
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

  return parts.length === 0 ? undefined : `💧 ${parts.join(' · ')}`
}
