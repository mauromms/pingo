// What Pingo wears on his head: a hat the person picks with `/pingo chapéu`,
// or, left to him, one for the date (a Santa hat in December, a top hat at
// New Year, a witch's hat at Halloween, a straw hat at festa junina), and a
// nightcap whenever he dozes off.

import type { Hat, HatChoice, Mood, Outfit } from '../types'

const INK = '#2B2350'

export const NO_OUTFIT: Outfit = { choice: 'auto' }

/** Each hat's name in Pingo's words, with an emoji, in the order listed. */
export const HATS: Record<Hat, { name: string; emoji: string }> = {
  noel: { name: 'gorro de Papai Noel', emoji: '🎅' },
  cartola: { name: 'cartola', emoji: '🎩' },
  bruxa: { name: 'chapéu de bruxa', emoji: '🧙' },
  palha: { name: 'chapéu de palha', emoji: '🌽' },
  gorro: { name: 'gorro de lã', emoji: '🧶' },
  bone: { name: 'boné', emoji: '🧢' },
  coroa: { name: 'coroa', emoji: '👑' },
  laco: { name: 'laço', emoji: '🎀' },
  touca: { name: 'touca de dormir', emoji: '🌙' },
}

const ALIASES: Record<string, HatChoice> = {
  auto: 'auto',
  automatico: 'auto',
  festas: 'auto',
  nenhum: 'nenhum',
  sem: 'nenhum',
  tirar: 'nenhum',
  tira: 'nenhum',
  none: 'nenhum',
  noel: 'noel',
  natal: 'noel',
  'papai noel': 'noel',
  'gorro de natal': 'noel',
  cartola: 'cartola',
  'ano novo': 'cartola',
  bruxa: 'bruxa',
  halloween: 'bruxa',
  palha: 'palha',
  junina: 'palha',
  caipira: 'palha',
  gorro: 'gorro',
  la: 'gorro',
  'gorro de la': 'gorro',
  bone: 'bone',
  coroa: 'coroa',
  rei: 'coroa',
  laco: 'laco',
  touca: 'touca',
}

/** "Chapéu de Palha" → "chapeu de palha": no accents, no case. */
const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')

/** The hat a person's words name, or undefined when they name none. */
export const choiceOf = (words: string): HatChoice | undefined => {
  const said = plain(words).replace(/^(o |a |um |uma )/, '')

  return ALIASES[said] ?? ALIASES[said.replace(/^(chapeu|gorro) (de |da |do )?/, '')]
}

/** The hat of a festive date, in the month (1 to 12) and day given. */
export const festiveOf = (month: number, day: number): Hat | undefined => {
  if (month === 12 && day <= 26) return 'noel'
  if ((month === 12 && day === 31) || (month === 1 && day === 1)) return 'cartola'
  if (month === 10 && day >= 29) return 'bruxa'
  if (month === 6) return 'palha'

  return undefined
}

/** The hat Pingo wears now, in a mood; a party brings its own. */
export const hatOf = (outfit: Outfit, mood: Mood): Hat | undefined => {
  if (mood === 'party' || outfit.choice === 'nenhum') return undefined
  if (mood === 'sleeping') return 'touca'

  return outfit.choice === 'auto' ? outfit.festive : outfit.choice
}

/** "de gorro de Papai Noel", for the picture's description; '' bareheaded. */
export const wearing = (hat: Hat | undefined): string =>
  hat === undefined ? '' : `, de ${HATS[hat].name}`

/** What `/pingo chapéu` answers with no name: what he wears and the rest. */
export const hatsText = (outfit: Outfit): string => {
  const now =
    outfit.choice === 'nenhum'
      ? 'Pingo está sem chapéu.'
      : outfit.choice === 'auto'
        ? outfit.festive === undefined
          ? 'Pingo está sem chapéu hoje: ele põe um sozinho nas datas festivas.'
          : `Pingo está de ${HATS[outfit.festive].name} ${HATS[outfit.festive].emoji}, para a data.`
        : `Pingo está de ${HATS[outfit.choice].name} ${HATS[outfit.choice].emoji}.`
  const list = (Object.keys(HATS) as Hat[]).map(hat => `${HATS[hat].emoji} ${hat}`).join(' · ')

  return [
    now,
    `Chapéus: ${list}`,
    'Use /pingo chapéu <nome> para escolher, /pingo chapéu auto para ele se vestir conforme a data (Natal, Ano Novo, Halloween, festa junina) ou /pingo chapéu nenhum para tirar.',
  ].join('\n')
}

/** What Pingo says when the person picks a hat. */
export const pickedText = (choice: HatChoice, festive: Hat | undefined): string =>
  choice === 'nenhum'
    ? 'Pingo tirou o chapéu. 💧'
    : choice === 'auto'
      ? festive === undefined
        ? 'Combinado: Pingo põe um chapéu sozinho nas datas festivas. 💧'
        : `Combinado: para a data, Pingo está de ${HATS[festive].name} ${HATS[festive].emoji}`
      : `Pingo agora está de ${HATS[choice].name} ${HATS[choice].emoji}`

/** Whether the sprout stays behind the hat, pokes out of it, or hides under it. */
export type Sprout = 'behind' | 'over' | 'hide'

const line = (d: string, width: number, color: string): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`

const pom = (x: number, y: number, r: number, fill: string, stroke: string): string =>
  `<g transform="translate(${x} ${y})"><g>` +
  `<animateTransform attributeName="transform" type="rotate" values="-8;8;-8" dur="2.2s" repeatCount="indefinite"/>` +
  `<circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/></g></g>`

/**
 * Each hat drawn on the drop's tip (at 110, 46 in the mascot's picture),
 * moving with his body; and what becomes of the sprout under it.
 */
const DRAWN: Record<Hat, { svg: string; sprout: Sprout }> = {
  noel: {
    sprout: 'hide',
    svg:
      `<path d="M88 66 C89 42 104 26 124 24 C139 24 149 34 151 48 C143 41 133 40 127 46 C131 52 132 59 132 66 Z" fill="#E5484D" stroke="#B42330" stroke-width="2" stroke-linejoin="round"/>` +
      `<rect x="83" y="60" width="54" height="13" rx="6.5" fill="#fff" stroke="#D9D4EA" stroke-width="1.6"/>` +
      pom(151, 50, 6.5, '#fff', '#D9D4EA'),
  },
  cartola: {
    sprout: 'hide',
    svg:
      `<g transform="rotate(-6 110 66)">` +
      `<rect x="92" y="26" width="36" height="40" rx="3" fill="${INK}"/>` +
      `<rect x="92" y="55" width="36" height="7" fill="#F7C948"/>` +
      `<rect x="96" y="30" width="5" height="22" rx="2.5" fill="#fff" opacity=".18"/>` +
      `<ellipse cx="110" cy="66" rx="30" ry="5.5" fill="${INK}"/>` +
      `</g>`,
  },
  bruxa: {
    sprout: 'hide',
    svg:
      `<path d="M92 64 C98 50 104 36 108 26 C112 18 120 12 132 12 C124 18 120 26 120 36 C122 46 126 56 128 64 Z" fill="#3B2A6B" stroke="#22174A" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M95 56 L126 56 L128 63 L93 63 Z" fill="#F59E0B"/>` +
      `<rect x="106" y="55" width="9" height="9" rx="1.5" fill="none" stroke="#F7C948" stroke-width="2"/>` +
      `<ellipse cx="110" cy="66" rx="38" ry="7" fill="#3B2A6B" stroke="#22174A" stroke-width="2"/>`,
  },
  palha: {
    sprout: 'over',
    svg:
      `<ellipse cx="110" cy="66" rx="40" ry="8.5" fill="#F2C76B" stroke="#B98A2E" stroke-width="2"/>` +
      `<path d="M92 65 Q92 40 110 40 Q128 40 128 65 Z" fill="#F2C76B" stroke="#B98A2E" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M92.5 58 L127.5 58 L128 65 L92 65 Z" fill="#E5484D"/>` +
      line('M80 68 L86 66 M134 66 L140 68', 1.4, '#B98A2E') +
      line('M100 47 L104 52 M116 46 L120 51', 1.4, '#D9A441'),
  },
  gorro: {
    sprout: 'over',
    svg:
      `<path d="M87 66 Q87 38 110 38 Q133 38 133 66 Z" fill="#4FB3BF" stroke="#2E8F9B" stroke-width="2" stroke-linejoin="round"/>` +
      line('M91 54 Q110 49 129 54', 3, '#fff') +
      line('M95 45 Q110 41 125 45', 3, '#FF9FC0') +
      `<rect x="84" y="60" width="52" height="12" rx="5" fill="#2E8F9B"/>` +
      [92, 100, 108, 116, 124].map(x => line(`M${x} 62 L${x} 70`, 1.6, '#4FB3BF')).join(''),
  },
  bone: {
    sprout: 'hide',
    svg:
      `<path d="M126 64 Q152 58 162 68 Q146 75 126 71 Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M88 69 Q88 40 110 40 Q132 40 132 69 Z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="2" stroke-linejoin="round"/>` +
      line('M110 41 L110 68', 1.4, '#1E3A8A') +
      `<circle cx="110" cy="40" r="3" fill="#1E3A8A"/>` +
      `<circle cx="99" cy="56" r="5" fill="#fff"/>` +
      `<path d="M97 56 l1.6 1.8 l3 -3.6" fill="none" stroke="#3B82F6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  coroa: {
    sprout: 'behind',
    svg:
      `<path d="M90 68 L88 44 L100 55 L110 38 L120 55 L132 44 L130 68 Z" fill="#F7C948" stroke="#B8860B" stroke-width="2" stroke-linejoin="round"/>` +
      `<circle cx="88" cy="43" r="3" fill="#F7C948" stroke="#B8860B" stroke-width="1.5"/>` +
      `<circle cx="110" cy="37" r="3" fill="#F7C948" stroke="#B8860B" stroke-width="1.5"/>` +
      `<circle cx="132" cy="43" r="3" fill="#F7C948" stroke="#B8860B" stroke-width="1.5"/>` +
      `<circle cx="100" cy="62" r="3" fill="#E5484D"/><circle cx="110" cy="61" r="3.4" fill="#7DD3FC"/><circle cx="120" cy="62" r="3" fill="#5ECB8B"/>`,
  },
  laco: {
    sprout: 'behind',
    svg:
      `<g transform="rotate(14 124 62)">` +
      `<path d="M124 62 L110 53 Q106 62 110 71 Z" fill="#FF9FC0" stroke="#D9567E" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M124 62 L138 53 Q142 62 138 71 Z" fill="#FF9FC0" stroke="#D9567E" stroke-width="2" stroke-linejoin="round"/>` +
      `<circle cx="124" cy="62" r="4.2" fill="#F472A6" stroke="#D9567E" stroke-width="1.8"/>` +
      `</g>`,
  },
  touca: {
    sprout: 'hide',
    svg:
      `<path d="M88 66 C90 44 106 32 122 36 C140 40 152 60 156 84 C148 68 139 59 132 66 Z" fill="#7DD3FC" stroke="#2B8FC7" stroke-width="2" stroke-linejoin="round"/>` +
      `<circle cx="104" cy="50" r="1.8" fill="#fff"/><circle cx="122" cy="44" r="1.6" fill="#fff"/><circle cx="138" cy="58" r="1.6" fill="#fff"/><circle cx="114" cy="58" r="1.4" fill="#fff"/>` +
      `<rect x="84" y="60" width="52" height="11" rx="5.5" fill="#fff" stroke="#BFE6F7" stroke-width="1.6"/>` +
      pom(156, 86, 5.5, '#fff', '#BFE6F7'),
  },
}

/** The hat's picture and what it does to the sprout; nothing bareheaded. */
export const hatSvg = (hat: Hat | undefined): { svg: string; sprout: Sprout } =>
  hat === undefined ? { svg: '', sprout: 'behind' } : DRAWN[hat]

/** The hat's line atop the text frames, in place of the sprout. */
const LINES: Record<Hat, string> = {
  noel: '   _▲_o',
  cartola: '   _█_',
  bruxa: '   _/\\_',
  palha: '  ⌒‿,‿⌒',
  gorro: '   (≈,)',
  bone: '   (▔)=',
  coroa: '   ♔',
  laco: '    , ⋈',
  touca: '   _▲_ₒ',
}

/** A text frame with the hat in place of the sprout's line. */
export const hatText = (frame: string, hat: Hat | undefined): string => {
  if (hat === undefined) return frame
  const [first = '', ...rest] = frame.split('\n')
  // Whatever the frame keeps beside the sprout (a "z", a "!") stays there.
  const beside = first.replace(/^\s*,/, '')

  return [LINES[hat] + beside.slice(Math.max(0, LINES[hat].length - 5)), ...rest].join('\n')
}
