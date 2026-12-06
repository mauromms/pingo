// What the session did so far: a card of tiles under Pingo, the same as
// text for the terminal and for `/pingo resumo`, and the milestones Pingo
// cheers along the way.

import type { Scene, Stats } from '../types'
import { HEAD, PAD, W, cardSize, cardSvg, escape, grouped } from './card'
import { since } from './helpers'

export const NO_STATS: Stats = {
  startedAt: 0,
  at: 0,
  turns: 0,
  commits: 0,
  pushes: 0,
  prs: 0,
  checksPassed: 0,
  checksFailed: 0,
  peakContext: 0,
}

/** Whether there is anything to sum up yet. */
export const hasStats = (stats: Stats): boolean => stats.turns > 0

const plural = (n: number, one: string, many: string): string =>
  `${grouped(n)} ${n === 1 ? one : many}`

/** "1h05", "12 min", "agora": how long the session has run. */
export const lasted = (stats: Stats): string =>
  stats.startedAt === 0 ? '—' : since(stats.startedAt, stats.at)

export type Tile = { value: string; label: string }

/** The card's six tiles, in reading order. */
export const tilesOf = (stats: Stats, scene: Scene): Tile[] => [
  { value: lasted(stats), label: 'de sessão' },
  { value: grouped(stats.turns), label: stats.turns === 1 ? 'resposta' : 'respostas' },
  { value: grouped(scene.reads), label: scene.reads === 1 ? 'arquivo lido' : 'arquivos lidos' },
  { value: grouped(scene.writes), label: scene.writes === 1 ? 'arquivo escrito' : 'arquivos escritos' },
  {
    value: grouped(stats.commits),
    // The tile holds about twenty characters: a PR, else a push, fits beside.
    label:
      (stats.commits === 1 ? 'commit' : 'commits') +
      (stats.prs > 0 ? ` · ${stats.prs} PR` : stats.pushes > 0 ? ` · ${stats.pushes} push` : ''),
  },
  {
    value:
      stats.checksPassed + stats.checksFailed === 0
        ? '—'
        : `${stats.checksPassed}✓ ${stats.checksFailed}✗`,
    label: 'testes e builds',
  },
]

/** The text summary: `/pingo resumo`'s answer. */
export const summaryText = (stats: Stats, scene: Scene): string => {
  if (!hasStats(stats)) return 'Pingo ainda não tem o que resumir: a sessão acabou de começar. 💧'
  const lines = [
    `💧 Resumo da sessão (${lasted(stats) === 'agora' ? 'começou agora' : `há ${lasted(stats)}`})`,
    `• ${plural(stats.turns, 'resposta', 'respostas')}`,
    `• ${plural(scene.reads, 'arquivo lido', 'arquivos lidos')}, ${plural(scene.searches, 'busca', 'buscas')} na web, ${plural(scene.writes, 'arquivo escrito', 'arquivos escritos')}`,
    `• ${plural(stats.commits, 'commit', 'commits')}, ${plural(stats.pushes, 'push', 'pushes')}, ${plural(stats.prs, 'pull request', 'pull requests')}`,
  ]

  if (stats.checksPassed + stats.checksFailed > 0) {
    lines.push(
      `• testes e builds: ${plural(stats.checksPassed, 'passou', 'passaram')}, ${plural(stats.checksFailed, 'falhou', 'falharam')}`,
    )
  }
  if (stats.peakContext > 0) lines.push(`• o contexto chegou a ${Math.round(stats.peakContext)}% de uso`)

  return lines.join('\n')
}

const TILE_H = 46

const cardHeight = (): number => HEAD + 3 * TILE_H + 6

export const summarySize = (width: number): { width: number; height: number } =>
  cardSize(cardHeight(), width)

/** The summary card: six tiles, two by two. */
export const summarySvg = (stats: Stats, scene: Scene, width = W): string => {
  const tileW = (W - PAD * 2 - 8) / 2
  const body = tilesOf(stats, scene)
    .map((tile, i) => {
      const x = PAD + (i % 2) * (tileW + 8)
      const y = HEAD + Math.floor(i / 2) * TILE_H

      return (
        `<rect x="${x.toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${TILE_H - 6}" rx="9" class="track"/>` +
        `<text x="${(x + 10).toFixed(1)}" y="${y + 18}" class="t value">${escape(tile.value)}</text>` +
        `<text x="${(x + 10).toFixed(1)}" y="${y + 33}" class="s small">${escape(tile.label)}</text>`
      )
    })
    .join('')

  return cardSvg({ title: 'Sessão', height: cardHeight(), width, body })
}

export const summaryAlt = (stats: Stats, scene: Scene): string =>
  `Sessão: ${tilesOf(stats, scene)
    .map(tile => `${tile.value} ${tile.label}`)
    .join('; ')}`

// Milestones: worth a cheer the moment a count reaches one of them.
const MILESTONES: Record<'reads' | 'searches' | 'writes', number[]> = {
  reads: [50, 100, 250, 500, 1000],
  searches: [10, 25, 50, 100],
  writes: [10, 25, 50, 100, 250],
}

const MILESTONE_SAYS: Record<'reads' | 'searches' | 'writes', (n: number) => string> = {
  reads: n => `📚 ${grouped(n)} arquivos lidos nesta sessão!`,
  searches: n => `🔎 ${grouped(n)} buscas na web nesta sessão!`,
  writes: n => `✏️ ${grouped(n)} arquivos escritos nesta sessão!`,
}

/** The words for a count that just reached a milestone, if it did. */
export const milestoneOf = (count: 'reads' | 'searches' | 'writes', value: number): string | undefined =>
  MILESTONES[count].includes(value) ? MILESTONE_SAYS[count](value) : undefined
