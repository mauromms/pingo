// The working copy the session is in: its branch, what changed, and a tip
// about what to do next. Read through `$.vcs`, drawn as a card, as text rows
// for the terminal, and as a few words for the status line.

import type { EngineInterface, VcsDiffFile } from 'claude-code'

import type { Change, Project } from '../types'
import {
  HEAD,
  PAD,
  W,
  branchIcon,
  cardSize,
  cardSvg,
  compact,
  escape,
  grouped,
  pillCorner,
  short,
  wrap,
} from './card'

export const NO_PROJECT: Project = { isRepo: false }

const changeOf = (files: readonly VcsDiffFile[]): Change => ({
  files: files.length,
  added: files.reduce((sum, one) => sum + one.added, 0),
  removed: files.reduce((sum, one) => sum + one.removed, 0),
})

/** Looks at the working copy again; `NO_PROJECT` outside one. */
export async function lookAtProject($: EngineInterface, cwd: string): Promise<Project> {
  const copy = await $.vcs.detect({ path: cwd })

  if (copy === null) return NO_PROJECT

  const diff = async (base: 'head' | 'default'): Promise<Change | undefined> => {
    try {
      const got = await $.vcs.diff({ path: copy.root, vcs: copy.vcs, base, isStatOnly: true })

      return got.files === undefined ? undefined : changeOf(got.files)
    } catch {
      return undefined
    }
  }
  const isOnDefault = copy.branch !== null && copy.branch === copy.defaultBranch
  const [open, onBranch] = await Promise.all([
    diff('head'),
    isOnDefault || copy.defaultBranch === null ? Promise.resolve(undefined) : diff('default'),
  ])

  return {
    isRepo: true,
    branch: copy.branch ?? undefined,
    defaultBranch: copy.defaultBranch ?? undefined,
    open,
    onBranch,
  }
}

const lines = (change: Change | undefined): number =>
  change === undefined ? 0 : change.added + change.removed

/** Uncommitted lines past this make Pingo suggest a commit. */
export const BIG = 500

export type Ask = 'commit' | 'pr' | 'branch'

/** What the prompt box is filled with when a person presses a suggestion. */
export const ASKS: Record<Ask, { label: string; text: string }> = {
  commit: {
    label: '✍️  Pedir um commit',
    text: 'Faça um commit das alterações atuais, com uma mensagem clara do que mudou.',
  },
  pr: {
    label: '🚀  Pedir um PR',
    text: 'Abra um pull request desta branch, com um bom título e uma descrição do que mudou.',
  },
  branch: {
    label: '🌱  Pedir uma branch nova',
    text: 'Crie uma branch nova para estas alterações antes de continuar.',
  },
}

export type Tip = { text: string; ask?: Ask }

const isOnDefault = (project: Project): boolean =>
  project.branch !== undefined && project.branch === project.defaultBranch

/** The one thing worth saying about the project now, if any. */
export const tipOf = (project: Project): Tip | undefined => {
  if (!project.isRepo) return undefined
  const open = project.open?.files ?? 0

  if (isOnDefault(project) && open > 0) {
    return {
      text: `Você está mexendo direto na ${project.branch}. Uma branch separada deixa essas mudanças mais seguras.`,
      ask: 'branch',
    }
  }
  if (lines(project.open) >= BIG) {
    return {
      text: `Tem bastante coisa sem commit (${compact(lines(project.open))} linhas). Um commit agora guarda esse progresso.`,
      ask: 'commit',
    }
  }
  if (open === 0 && (project.onBranch?.files ?? 0) > 0) {
    return { text: 'Esta branch está pronta para virar um pull request.', ask: 'pr' }
  }
  if (open > 0) return { text: 'Quando chegar num bom ponto, vale fazer um commit.', ask: 'commit' }

  return undefined
}

/** The figures the card leads with, and the words under them. */
const headline = (project: Project): { change: Change; caption: string } => {
  if (project.onBranch !== undefined && project.onBranch.files > 0) {
    return {
      change: project.onBranch,
      caption: `nesta branch, comparada com a ${project.defaultBranch ?? 'principal'}`,
    }
  }

  return { change: project.open ?? { files: 0, added: 0, removed: 0 }, caption: 'ainda sem commit' }
}

const files = (n: number): string => `${grouped(n)} ${n === 1 ? 'arquivo' : 'arquivos'}`

/** "3 arquivos sem commit (+120 −4)", or that everything is saved. */
const openLine = (project: Project): { text: string; isClean: boolean } | undefined => {
  if (project.open === undefined) return undefined
  // When the headline already is the uncommitted work, saying it twice helps no one.
  if (!(project.onBranch !== undefined && project.onBranch.files > 0)) return undefined
  const { files: n, added, removed } = project.open

  return n === 0
    ? { text: 'Tudo salvo em commits', isClean: true }
    : { text: `${files(n)} sem commit (+${grouped(added)} −${grouped(removed)})`, isClean: false }
}

const GREEN = '#22C55E'
const RED = '#EF4444'

const TIP_CHARS = 44

const bodyHeight = (project: Project): number => {
  const tip = tipOf(project)
  const tipLines = tip === undefined ? 0 : wrap(tip.text, TIP_CHARS).length

  return (
    HEAD +
    (headline(project).change.files === 0 ? 34 : 76) +
    (openLine(project) === undefined ? 0 : 22) +
    (tip === undefined ? 0 : 18 + tipLines * 15) +
    6
  )
}

export const projectSize = (project: Project, width: number): { width: number; height: number } =>
  cardSize(bodyHeight(project), width)

/** The project card: a whole SVG document that reads in light and dark. */
export const projectSvg = (project: Project, width = W): string => {
  const { change, caption } = headline(project)
  const height = bodyHeight(project)
  const track = W - PAD * 2
  let y = HEAD
  let body = ''

  if (change.files === 0) {
    body +=
      `<circle cx="${PAD + 8}" cy="${y + 10}" r="8" fill="${GREEN}" fill-opacity=".18"/>` +
      `<path d="M${PAD + 4} ${y + 10} l3 3 l5 -6" fill="none" stroke="${GREEN}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<text x="${PAD + 24}" y="${y + 14.5}" class="t label">Nenhuma alteração por enquanto</text>`
    y += 34
  } else {
    const total = Math.max(1, change.added + change.removed)
    const greenWidth = Math.max(change.added > 0 ? 6 : 0, (change.added / total) * track)
    const plus = `+${grouped(change.added)}`

    body +=
      `<text x="${PAD}" y="${y + 18}" class="big vg">${escape(plus)}</text>` +
      `<text x="${PAD + plus.length * 13 + 12}" y="${y + 18}" class="big vl">−${escape(grouped(change.removed))}</text>` +
      `<text x="${W - PAD}" y="${y + 17}" text-anchor="end" class="s small">${escape(files(change.files))}</text>` +
      `<rect x="${PAD}" y="${y + 30}" width="${track}" height="8" rx="4" fill="${RED}" fill-opacity=".85"/>` +
      `<rect x="${PAD}" y="${y + 30}" width="${greenWidth.toFixed(1)}" height="8" rx="4" fill="${GREEN}">` +
      `<animate attributeName="width" from="0" to="${greenWidth.toFixed(1)}" dur=".8s" fill="freeze"/></rect>` +
      `<text x="${PAD}" y="${y + 57}" class="s small">${escape(caption)}</text>`
    y += 76
  }

  const open = openLine(project)

  if (open !== undefined) {
    body += open.isClean
      ? `<path d="M${PAD + 1} ${y + 2} l3 3 l5 -6" fill="none" stroke="${GREEN}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<circle cx="${PAD + 5}" cy="${y}" r="4" fill="#F59E0B"/>`
    body += `<text x="${PAD + 16}" y="${y + 4}" class="t small">${escape(open.text)}</text>`
    y += 22
  }

  const tip = tipOf(project)

  if (tip !== undefined) {
    const rows = wrap(tip.text, TIP_CHARS)

    body +=
      `<rect x="${PAD - 6}" y="${y}" width="${track + 12}" height="${rows.length * 15 + 12}" rx="9" class="tip"/>` +
      `<text x="${PAD + 2}" y="${y + 17}" font-size="12">💡</text>` +
      rows
        .map(
          (row, i) =>
            `<text x="${PAD + 22}" y="${y + 18 + i * 15}" class="t small">${escape(row)}</text>`,
        )
        .join('')
  }

  return cardSvg({
    title: 'Projeto',
    height,
    width,
    corner: project.branch === undefined ? undefined : pillCorner(short(project.branch, 24), branchIcon),
    body,
  })
}

export const projectAlt = (project: Project): string => {
  const { change, caption } = headline(project)
  const parts = [
    project.branch === undefined ? 'Projeto' : `Projeto na branch ${project.branch}`,
    change.files === 0
      ? 'nenhuma alteração'
      : `${files(change.files)}, ${grouped(change.added)} linhas somadas e ${grouped(change.removed)} removidas, ${caption}`,
  ]
  const open = openLine(project)
  const tip = tipOf(project)

  if (open !== undefined) parts.push(open.text)
  if (tip !== undefined) parts.push(`dica: ${tip.text}`)

  return parts.join('; ')
}

/** Text rows for a surface that draws no SVG. */
export const projectRows = (project: Project): { label: string; value: string; dim?: string }[] => {
  const { change, caption } = headline(project)
  const rows: { label: string; value: string; dim?: string }[] = []

  if (project.branch !== undefined) rows.push({ label: 'Branch', value: project.branch })
  rows.push(
    change.files === 0
      ? { label: 'Alterações', value: 'nenhuma por enquanto' }
      : {
          label: 'Alterações',
          value: `+${grouped(change.added)} −${grouped(change.removed)}`,
          dim: `${files(change.files)} · ${caption}`,
        },
  )
  const open = openLine(project)

  if (open !== undefined) rows.push({ label: 'Commit', value: open.text })

  return rows
}

/** "main +2,4k −34", the project's part of the status line. */
export const projectStatus = (project: Project): string | undefined => {
  if (!project.isRepo) return undefined
  const { change } = headline(project)
  const name = project.branch === undefined ? undefined : short(project.branch, 28)
  const counts = change.files === 0 ? undefined : `+${compact(change.added)} −${compact(change.removed)}`
  const parts = [name, counts].filter(one => one !== undefined)

  return parts.length === 0 ? undefined : `⎇ ${parts.join(' ')}`
}

// What a finished git command did, for Pingo to celebrate.

const COMMIT = /^\[([^\]\s]+)[^\]]*?\s([0-9a-f]{7,40})\]\s+(.+)$/m
const PR_URL = /https:\/\/github\.com\/[^\s/]+\/[^\s/]+\/pull\/(\d+)/

export type Feat = { kind: 'commit' | 'push' | 'pr'; detail: string }

export const featOf = (command: string, stdout: string, stderr: string): Feat | undefined => {
  const out = `${stdout}\n${stderr}`

  if (/\bgh\s+pr\s+create\b/.test(command) || /\/pulls\b/.test(command)) {
    const pr = PR_URL.exec(out)

    if (pr !== null) return { kind: 'pr', detail: `#${pr[1]}` }
  }
  if (/\bgit\b[^|;&]*\bcommit\b/.test(command)) {
    const made = COMMIT.exec(stdout)

    if (made !== null) return { kind: 'commit', detail: short(made[3]!.trim(), 40) }
  }
  if (/\bgit\b[^|;&]*\bpush\b/.test(command)) {
    if (/rejected|fatal:|error:/i.test(out)) return undefined
    const to = /->\s+(\S+)/.exec(out)

    if (to !== null) return { kind: 'push', detail: to[1]! }
  }

  return undefined
}

export const FEAT_SAYS: Record<Feat['kind'], (detail: string) => string> = {
  commit: d => `Commit feito! 🎉 “${d}”`,
  push: d => `Push enviado para ${d}! 🚀`,
  pr: d => (d ? `Pull request ${d} aberto! 🎉` : 'Pull request aberto! 🎉'),
}
