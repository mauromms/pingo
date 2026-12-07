// Pingo's pane: the mascot and his balloon, the alerts, and the cards under
// him, each thing said once. Drawn as SVG cards where the surface draws them, and
// as text rows on the terminal.

import type { EngineInterface, RenderInput } from 'claude-code'

import type { Helpers, Outfit, Project, Scene, Stats, Usage } from '../types'

import { ALERT_ASKS, alertsOf } from './alerts'
import { short } from './card'
import {
  KIND_SIGNS,
  doingWords,
  endedWords,
  hasHelpers,
  helpersAlt,
  helpersSize,
  helpersSvg,
  miniText,
  since,
} from './helpers'
import { mascotSize, mascotSvg, mascotText } from './mascot'
import { hatOf, wearing } from './outfit'
import { ASKS, projectAlt, projectRows, projectSize, projectSvg, tipOf } from './project'
import { saysOf } from './scene'
import { hasTiles, summaryAlt, summarySize, summarySvg } from './summary'
import { levelKey, usageAlt, usageLines, usageRows, usageSize, usageSvg } from './usage'

const ALERT_COLORS = { mid: '#F5A524', low: '#E5484D' } as const
// On the terminal every run names a theme key: text left to the terminal's own
// foreground, or painted a fixed hex, washes out on a light background.
const ALERT_KEYS = { mid: 'warning', low: 'error' } as const

/** What the pane draws: the values the module holds, as just read. */
export type PaneData = {
  scene: Scene
  helpers: Helpers
  project: Project
  stats: Stats
  usage: Usage
  outfit: Outfit
  frame: number
}

export function drawPane($: EngineInterface, e: RenderInput<'Pane'>, data: PaneData) {
  const table = $.ui.resolve(e)
  const { Box, Button, Text } = table
  const { scene: now, helpers: work, project: repo, stats: sums, usage: measured } = data
  const busy = work.running.length
  const says =
    now.mood === 'idle' && busy > 0
      ? `Pingo está de olho em ${busy} ${busy === 1 ? 'tarefa' : 'tarefas'} em segundo plano.`
      : saysOf(now)
  const hat = hatOf(data.outfit, now.mood)
  const isSmall = e.props.placement === 'widget'
  const rows = usageRows(measured)
  const alerts = alertsOf(measured)
  const tip = tipOf(repo)
  const ask = tip?.ask === undefined ? undefined : ASKS[tip.ask]
  const fill = (text: string) => $.prompt.fill({ text, mode: 'replace' })

  if (e.surface === 'terminal' || !('Svg' in table)) {
    const tick = data.frame
    const ended = endedWords(work)
    const meters = usageLines(rows, e.props.bodyColumns - 2)
    const labelWidth = Math.max(0, ...projectRows(repo).map(row => row.label.length))

    return (
      <Box flexDirection="column">
        <Text color="magenta">
          {mascotText(now.mood, tick, hat)}
          {busy > 0 ? `   ${'o'.repeat(Math.min(3, busy))}` : ''}
        </Text>
        <Text color="text" weight="semibold">{says}</Text>
        {alerts.map(alert => (
          <Box flexDirection="column" marginTop={1}>
            <Text color={ALERT_KEYS[alert.level]}>{`⚠ ${alert.text}`}</Text>
            {alert.ask !== undefined && (
              <Button
                key={`alert-${alert.ask}`}
                variant="primary"
                label={ALERT_ASKS[alert.ask].label}
                onPress={() => fill(ALERT_ASKS[alert.ask!].text)}
              />
            )}
          </Box>
        ))}
        {hasHelpers(work) && (
          <Box flexDirection="column" marginTop={1}>
            <Text color="text" weight="semibold">Em segundo plano</Text>
            {work.running.slice(0, 5).map(one =>
              one.kind === 'agent' ? (
                // A subagent at work is a mini-Pingo, with what it is at.
                <Box flexDirection="row" gap={2}>
                  <Text color="magenta">{miniText(one, tick)}</Text>
                  <Box flexDirection="column">
                    <Text color="text">{short(one.label, Math.max(16, e.props.bodyColumns - 10))}</Text>
                    <Text dimColor>
                      {[doingWords(one), since(one.startedAt, work.at)]
                        .filter(part => part !== undefined)
                        .map(part => short(part!, Math.max(16, e.props.bodyColumns - 18)))
                        .join(' · ')}
                    </Text>
                  </Box>
                </Box>
              ) : (
              <Text color="text">
                {`  ${one.check === undefined ? KIND_SIGNS[one.kind] : '🧪'}  `}
                {short(one.label, Math.max(16, e.props.bodyColumns - 16))}
                <Text dimColor> · {since(one.startedAt, work.at)}</Text>
              </Text>
              ),
            )}
            {busy > 5 && <Text dimColor>{`  e mais ${busy - 5}…`}</Text>}
            {ended !== undefined && <Text dimColor>{`  ${ended}`}</Text>}
          </Box>
        )}
        <Box flexDirection="column" marginTop={1}>
          <Text color="text" weight="semibold">Uso de tokens</Text>
          {rows.length === 0 && <Text dimColor>{'  Aparece depois da primeira resposta.'}</Text>}
          {meters.lines.map(line => (
            // One line a meter: the name, the bar, what is left, and when it renews.
            <Box flexDirection="column">
              <Text color="text">
                {`  ${line.name}`}
                <Text color={levelKey(line.used)}>{line.bar}</Text>{' '}
                <Text color={levelKey(line.used)} weight="semibold">{line.value}</Text>
                {line.note !== undefined && !meters.isNoteUnder && <Text dimColor>{` · ${line.note}`}</Text>}
              </Text>
              {line.note !== undefined && meters.isNoteUnder && (
                <Text dimColor>{`  ${''.padEnd(line.name.length)}${line.note}`}</Text>
              )}
            </Box>
          ))}
        </Box>
        {repo.isRepo && (
          <Box flexDirection="column" marginTop={1}>
            <Text color="text" weight="semibold">Projeto</Text>
            {projectRows(repo).map(row => (
              <Box flexDirection="column">
                <Text color="text">
                  {'  '}
                  {row.label === '✓' ? (
                    <Text color="success">{row.label.padEnd(labelWidth)}</Text>
                  ) : (
                    <Text dimColor>{row.label.padEnd(labelWidth)}</Text>
                  )}{' '}
                  <Text color={row.label === 'Alterações' ? 'success' : 'text'}>{row.value}</Text>
                </Text>
                {row.dim !== undefined && <Text dimColor>{`  ${''.padEnd(labelWidth)} ${row.dim}`}</Text>}
              </Box>
            ))}
            {tip !== undefined && <Text color="warning">{`  💡 ${tip.text}`}</Text>}
            {ask !== undefined && (
              <Box marginTop={1}>
                <Button key={`ask-${tip?.ask}`} variant="primary" label={ask.label} onPress={() => fill(ask.text)} />
              </Box>
            )}
          </Box>
        )}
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
  const helpersCard = helpersSize(work, cardWidth)
  const projectCard = projectSize(repo, cardWidth)
  const summaryCard = summarySize(sums, now, cardWidth)

  return (
    <Box flexDirection="column" alignItems="center" gap={1} paddingY={1}>
      <Box borderStyle="round" borderColor="#8B7CF6" backgroundColor="#8B7CF61A" paddingX={2} paddingY={1}>
        <Text weight="semibold" size={isSmall ? 'caption' : 'body'}>
          {says}
        </Text>
      </Box>
      <Svg
        source={mascotSvg(now.mood, pingoWidth, busy, hat)}
        alt={`Pingo, o mascote${wearing(hat)}: ${says}`}
        width={pingo.width}
        height={pingo.height}
        isInteractive
      />
      {alerts.map(alert => (
        <Box
          flexDirection="column"
          alignItems="center"
          gap={1}
          borderStyle="round"
          borderColor={ALERT_COLORS[alert.level]}
          backgroundColor={`${ALERT_COLORS[alert.level]}1A`}
          paddingX={2}
          paddingY={1}
        >
          <Text size="caption" weight="semibold">{`⚠️ ${alert.text}`}</Text>
          {alert.ask !== undefined && (
            <Button
              key={`alert-${alert.ask}`}
              variant="secondary"
              label={ALERT_ASKS[alert.ask].label}
              onPress={() => fill(ALERT_ASKS[alert.ask!].text)}
            />
          )}
        </Box>
      ))}
      {!isSmall && hasHelpers(work) && (
        <Svg
          source={helpersSvg(work, cardWidth)}
          alt={helpersAlt(work)}
          width={helpersCard.width}
          height={helpersCard.height}
          isInteractive
        />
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
        // The button only writes the request in the prompt box: the person sends it.
        <Button key={`ask-${tip?.ask}`} variant="secondary" label={ask.label} onPress={() => fill(ask.text)} />
      )}
      {!isSmall && hasTiles(sums, now) && (
        <Svg
          source={summarySvg(sums, now, cardWidth)}
          alt={summaryAlt(sums, now)}
          width={summaryCard.width}
          height={summaryCard.height}
          isInteractive
        />
      )}
    </Box>
  )
}
