// What Pingo feels and says: the mood a tool puts him in, the words in his
// balloon (a few ways of saying each, so he does not sound like a robot),
// and his hello by the time of day.

import type { Mood, Scene } from '../types'
import { short } from './card'
import { checkOf } from './checks'

export const START: Scene = { mood: 'idle', detail: '', reads: 0, searches: 0, writes: 0 }

export const READS = new Set(['Read', 'Glob', 'Grep', 'NotebookRead', 'LS'])
export const SEARCHES = new Set(['WebSearch', 'WebFetch'])
export const WRITES = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
export const AGENTS = new Set(['Agent', 'Task'])
/** Tools that stop and wait for the person's answer. */
export const ASKING = new Set(['AskUserQuestion', 'ExitPlanMode'])

export type Count = 'reads' | 'searches' | 'writes'

export const moodOf = (tool: string, input: Record<string, unknown> = {}): Mood => {
  if (READS.has(tool)) return 'reading'
  if (SEARCHES.has(tool) || /web_?(search|fetch)/i.test(tool)) return 'searching'
  if (WRITES.has(tool)) return 'writing'
  if (AGENTS.has(tool)) return 'delegating'
  if (ASKING.has(tool)) return 'asking'
  if (tool === 'Bash' && typeof input.command === 'string' && checkOf(input.command) !== undefined) {
    return 'testing'
  }

  return 'working'
}

export const countOf = (mood: Mood): Count | undefined =>
  mood === 'reading'
    ? 'reads'
    : mood === 'searching'
      ? 'searches'
      : mood === 'writing'
        ? 'writes'
        : undefined

const fileName = (path: string): string => path.split('/').pop() ?? path

export const detailOf = (tool: string, input: Record<string, unknown>): string => {
  const one = (key: string): string | undefined =>
    typeof input[key] === 'string' ? (input[key] as string) : undefined
  const path = one('file_path') ?? one('notebook_path')

  if (path !== undefined) return fileName(path)
  if (ASKING.has(tool)) return ''

  const words = one('description') ?? one('query') ?? one('pattern') ?? one('url') ?? one('command')

  return words !== undefined ? short(words) : tool.replace(/^mcp__/, '').replace(/__/g, ' · ')
}

/** A few ways of saying each mood; `detail` fills in what it is about. */
const SAYS: Record<Mood, ((detail: string) => string)[]> = {
  idle: [
    d => d || 'Pingo está de boa, esperando você.',
    d => d || 'Tudo tranquilo por aqui. Bora?',
    d => d || 'Pingo está pronto pro próximo pedido.',
  ],
  sleeping: [() => 'Zzz… Pingo tirou um cochilo.', () => 'Zzz… sonhando com código limpo.'],
  thinking: [() => 'Pensando…', () => 'Hmm, deixa eu pensar…', () => 'Matutando aqui…'],
  reading: [d => (d ? `Lendo ${d}` : 'Lendo arquivos…'), d => (d ? `Dando uma olhada em ${d}` : 'Folheando o código…')],
  searching: [d => (d ? `Pesquisando: ${d}` : 'Pesquisando na web…'), d => (d ? `Procurando na web: ${d}` : 'Garimpando na web…')],
  writing: [d => (d ? `Escrevendo ${d}` : 'Escrevendo…'), d => (d ? `Mexendo em ${d}` : 'Rabiscando…')],
  working: [d => (d ? `Trabalhando: ${d}` : 'Trabalhando…'), d => (d ? `Mão na massa: ${d}` : 'Mão na massa…')],
  testing: [d => d || 'Conferindo se está tudo certo…'],
  delegating: [d => (d ? `Chamando um ajudante: ${d}` : 'Chamando um ajudante…')],
  asking: [d => d || 'Ei, preciso de você! Dá uma olhada no chat. 👋'],
  party: [d => d || 'Uhuu! 🎉'],
  done: [
    d => (d === '' ? 'Prontinho! Terminei.' : d.includes('!') ? d : `Prontinho! ${d}`),
    d => (d === '' ? 'Feito! Sua vez. 💧' : d.includes('!') ? d : `Feito! ${d}`),
  ],
  tired: [d => d || 'Ufa… os tokens estão acabando.'],
  oops: [d => d || 'Ops… algo deu errado.', d => d || 'Eita, deu ruim. Vamos ver o que foi.'],
}

/**
 * The balloon's words. Which of a mood's ways is picked follows the scene's
 * counts, so it stays put while Pingo is drawn again and changes as the
 * work moves on. A done detail that already exclaims (a check's outcome)
 * is said as it is, with no "Prontinho!" ahead of it.
 */
export const saysOf = (scene: Scene): string => {
  const ways = SAYS[scene.mood]
  const seed = scene.reads + scene.searches * 3 + scene.writes * 7 + scene.detail.length

  return ways[seed % ways.length]!(scene.detail)
}

/** "Bom dia", "Boa tarde" or "Boa noite", for an hour of the day. */
export const greetingOf = (hour: number): string =>
  hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite'

/** What a waiting session waits on, in Pingo's words. */
export const WAITING_SAYS: Record<string, string> = {
  'permission prompt': 'Ei, preciso da sua permissão para continuar! 👋',
  'input needed': 'Ei, o Claude está esperando uma resposta sua! 👋',
  'dialog open': 'Tem uma janela esperando por você. 👋',
  'goal proposal': 'Tem uma proposta esperando a sua decisão. 👋',
  'sandbox request': 'O Claude pediu para sair da sandbox: dá uma olhada. 👋',
  'worker request': 'Um pedido está esperando por você. 👋',
}
