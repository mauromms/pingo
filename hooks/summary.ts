// What the session did so far: a card of tiles under Pingo, the whole of it
// as text for `/pingo resumo`, and the milestones Pingo cheers along the way.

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

/**
 * The card's tiles, in reading order: how long the session has run, then
 * only what it has done. A count still at zero says nothing, so it has no tile.
 */
export const tilesOf = (stats: Stats, scene: Scene): Tile[] => {
  const time = lasted(stats)
  const tiles: Tile[] = [{ value: time === 'agora' ? '<1 min' : time, label: 'de sessão' }]
  const count = (n: number, one: string, many: string): void => {
    if (n > 0) tiles.push({ value: grouped(n), label: n === 1 ? one : many })
  }

  count(scene.reads, 'lido', 'lidos')
  count(scene.writes, 'escrito', 'escritos')
  count(scene.searches, 'busca', 'buscas')
  count(stats.commits, 'commit', 'commits')
  count(stats.pushes, 'push', 'pushes')
  count(stats.prs, 'PR', 'PRs')
  if (stats.checksPassed + stats.checksFailed > 0) {
    tiles.push({
      value:
        stats.checksFailed === 0
          ? `${stats.checksPassed} ✓`
          : stats.checksPassed === 0
            ? `${stats.checksFailed} ✗`
            : `${stats.checksPassed} ✓ ${stats.checksFailed} ✗`,
      label: 'testes',
    })
  }

  return tiles
}

/** Whether the card is worth a place: the session did something to count. */
export const hasTiles = (stats: Stats, scene: Scene): boolean =>
  hasStats(stats) && tilesOf(stats, scene).length > 1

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
const ACROSS = 3
const GAP = 8

const cardHeight = (tiles: Tile[]): number =>
  HEAD + Math.max(1, Math.ceil(tiles.length / ACROSS)) * TILE_H + 6

export const summarySize = (stats: Stats, scene: Scene, width: number): { width: number; height: number } =>
  cardSize(cardHeight(tilesOf(stats, scene)), width)

/** The summary card: small tiles, three across, a figure over its word. */
export const summarySvg = (stats: Stats, scene: Scene, width = W): string => {
  const tiles = tilesOf(stats, scene)
  const tileW = (W - PAD * 2 - GAP * (ACROSS - 1)) / ACROSS
  const body = tiles
    .map((tile, i) => {
      const x = PAD + (i % ACROSS) * (tileW + GAP)
      const y = HEAD + Math.floor(i / ACROSS) * TILE_H
      const middle = (x + tileW / 2).toFixed(1)

      return (
        `<rect x="${x.toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${TILE_H - 6}" rx="9" class="track"/>` +
        `<text x="${middle}" y="${y + 18}" text-anchor="middle" class="t value">${escape(tile.value)}</text>` +
        `<text x="${middle}" y="${y + 33}" text-anchor="middle" class="s small">${escape(tile.label)}</text>`
      )
    })
    .join('')

  return cardSvg({ title: 'Sessão', height: cardHeight(tiles), width, body })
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
