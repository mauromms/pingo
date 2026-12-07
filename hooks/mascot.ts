// Pingo: a little ink drop with a sprout on its head. One self-animating SVG
// per mood (SMIL, no script), and a few text frames for the terminal.

import type { Hat, Mood } from '../types'
import { hatSvg, hatText } from './outfit'

const INK = '#2B2350'
const BODY = '#8B7CF6'
const BODY_DARK = '#5B4BD6'
const LEAF = '#5ECB8B'
const PINK = '#FF9FC0'
const GOLD = '#F7C948'
const SKY = '#7DD3FC'

const loop = 'repeatCount="indefinite"'

type Look = {
  /** `translate` values of the whole body, and their period. */
  bob: string
  bobDur: number
  /** `scale` values around the feet. */
  squash?: string
  eyes: string
  mouth: string
  arms?: string
  /** Drawn behind the body, in the picture's own coordinates. */
  behind?: string
  /** Drawn over the body and moving with it. */
  held?: string
  /** Drawn over everything, standing still. */
  front?: string
}

const eye = (x: number, dx = 0, dy = 0, hasBlink = true): string =>
  `<ellipse cx="${x + dx}" cy="${118 + dy}" rx="5.5" ry="6.5" fill="${INK}">` +
  (hasBlink
    ? `<animate attributeName="ry" values="6.5;6.5;0.7;6.5;6.5" keyTimes="0;0.9;0.94;0.98;1" dur="4.2s" ${loop}/>`
    : '') +
  `</ellipse><circle cx="${x + dx + 1.8}" cy="${118 + dy - 2.4}" r="1.8" fill="#fff"/>`

const openEyes = (dx = 0, dy = 0, hasBlink = true): string =>
  eye(96, dx, dy, hasBlink) + eye(124, dx, dy, hasBlink)

const line = (d: string, width = 3, color = INK): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`

const happyEyes = line('M90 120 Q96 111 102 120') + line('M118 120 Q124 111 130 120')
const shutEyes = line('M90 117 Q96 123 102 117') + line('M118 117 Q124 123 130 117')

const smile = line('M104 131 Q110 137 116 131')
const ooh = `<ellipse cx="110" cy="133" rx="3" ry="3.5" fill="${INK}"/>`
const grin =
  `<path d="M101 129 Q110 146 119 129 Z" fill="${INK}"/>` +
  `<path d="M106 136 Q110 141 114 136 Q110 133 106 136 Z" fill="${PINK}"/>`
const tongue = smile + `<ellipse cx="114" cy="135" rx="3" ry="3.5" fill="${PINK}"/>`
const wavy = line('M102 134 Q106 129 110 134 T118 134')

const restingArms =
  `<ellipse cx="69" cy="130" rx="6" ry="10" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="2.5" transform="rotate(18 69 130)"/>` +
  `<ellipse cx="151" cy="130" rx="6" ry="10" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="2.5" transform="rotate(-18 151 130)"/>`

const raisedArms =
  line('M75 118 Q60 104 57 88', 9, BODY_DARK) +
  line('M75 118 Q60 104 57 88', 5, BODY) +
  line('M145 118 Q160 104 163 88', 9, BODY_DARK) +
  line('M145 118 Q160 104 163 88', 5, BODY)

const sparkle = (x: number, y: number, color: string, begin: number, size = 1): string =>
  `<g transform="translate(${x} ${y})"><path d="M0 -8 L2.2 -2.2 L8 0 L2.2 2.2 L0 8 L-2.2 2.2 L-8 0 L-2.2 -2.2 Z" fill="${color}">` +
  `<animateTransform attributeName="transform" type="scale" values="0;${size};0" dur="1.6s" begin="${begin}s" ${loop}/>` +
  `</path></g>`

const thoughts = [0, 1, 2]
  .map(
    i =>
      `<circle cx="${178 + i * 9}" cy="42" r="2.6" fill="${BODY_DARK}">` +
      `<animate attributeName="opacity" values="0.2;1;0.2" dur="1.2s" begin="${i * 0.3}s" ${loop}/></circle>`,
  )
  .join('')

const thinkingBubble =
  `<circle cx="154" cy="86" r="4" fill="#fff" stroke="${BODY_DARK}" stroke-width="2">` +
  `<animate attributeName="opacity" values="0;1;1;1" dur="2.4s" ${loop}/></circle>` +
  `<circle cx="165" cy="70" r="6" fill="#fff" stroke="${BODY_DARK}" stroke-width="2">` +
  `<animate attributeName="opacity" values="0;0;1;1" dur="2.4s" ${loop}/></circle>` +
  `<ellipse cx="187" cy="42" rx="22" ry="15" fill="#fff" stroke="${BODY_DARK}" stroke-width="2.5"/>` +
  thoughts

const glasses =
  `<circle cx="96" cy="118" r="10" fill="#fff" fill-opacity="0.25" stroke="${INK}" stroke-width="2.2"/>` +
  `<circle cx="124" cy="118" r="10" fill="#fff" fill-opacity="0.25" stroke="${INK}" stroke-width="2.2"/>` +
  line('M106 117 Q110 114 114 117', 2.2)

const scanningEyes =
  `<g>${openEyes(0, 2, false)}<animateTransform attributeName="transform" type="translate" ` +
  `values="-2.5 0;2.5 0;-2.5 0" dur="1.5s" ${loop}/></g>`

const book =
  `<path d="M78 141 L110 149 L142 141 L142 163 L110 171 L78 163 Z" fill="#E08A3C" stroke="#A85F1E" stroke-width="2.5" stroke-linejoin="round"/>` +
  `<path d="M82 139 L110 146 L110 166 L82 159 Z" fill="#FFF7E6" stroke="#C9A36B" stroke-width="1.5"/>` +
  `<path d="M138 139 L110 146 L110 166 L138 159 Z" fill="#FFF7E6" stroke="#C9A36B" stroke-width="1.5"/>` +
  line('M87 146 L105 150.5', 1.4, '#C9A36B') +
  line('M87 152 L105 156.5', 1.4, '#C9A36B') +
  line('M133 146 L115 150.5', 1.4, '#C9A36B') +
  line('M133 152 L115 156.5', 1.4, '#C9A36B') +
  `<path d="M110 146 L134 138 L138 139 L110 146 Z" fill="#fff" stroke="#C9A36B" stroke-width="1">` +
  `<animate attributeName="d" dur="2.6s" ${loop} keyTimes="0;0.7;0.85;1" ` +
  `values="M110 146 L134 138 L138 139 L110 146 Z;M110 146 L134 138 L138 139 L110 146 Z;M110 146 L110 126 L112 127 L110 146 Z;M110 146 L86 138 L82 139 L110 146 Z"/></path>`

const magnifier =
  `<g><animateTransform attributeName="transform" type="translate" values="150 100;172 92;168 122;150 100" dur="2.6s" ${loop}/>` +
  line('M9 9 L22 22', 6, '#A85F1E') +
  `<circle r="13" fill="${SKY}" fill-opacity="0.45" stroke="${INK}" stroke-width="4"/>` +
  line('M-7 -4 Q-4 -8 1 -8', 2, '#fff') +
  `</g>`

const globe =
  `<g transform="translate(44 66)"><circle r="15" fill="${SKY}" fill-opacity="0.35" stroke="#2B8FC7" stroke-width="2.5"/>` +
  `<ellipse rx="15" ry="15" fill="none" stroke="#2B8FC7" stroke-width="1.8">` +
  `<animate attributeName="rx" values="15;0;15" dur="2.2s" ${loop}/></ellipse>` +
  line('M-15 0 L15 0', 1.8, '#2B8FC7') +
  line('M-12 -8 Q0 -5 12 -8', 1.4, '#2B8FC7') +
  line('M-12 8 Q0 5 12 8', 1.4, '#2B8FC7') +
  `</g>`

const written = (y: number, values: string, keyTimes: string): string =>
  `<path d="M8 ${y} L42 ${y}" stroke="${BODY_DARK}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="34" stroke-dashoffset="34">` +
  `<animate attributeName="stroke-dashoffset" values="${values}" keyTimes="${keyTimes}" dur="3s" ${loop}/></path>`

const paper =
  `<g transform="translate(148 124) rotate(-5)">` +
  `<rect width="50" height="44" rx="4" fill="#fff" stroke="#B9B4D6" stroke-width="2"/>` +
  written(12, '34;0;0', '0;0.2;1') +
  written(22, '34;34;0;0', '0;0.4;0.6;1') +
  written(32, '34;34;0', '0;0.8;1') +
  `<g><animateTransform attributeName="transform" type="translate" values="8 12;42 12;8 22;42 22;8 32;42 32" dur="3s" ${loop}/>` +
  `<polygon points="0,0 3,-8 8,-3" fill="#F3D2A8" stroke="${INK}" stroke-width="1"/>` +
  `<polygon points="3,-8 8,-3 28,-23 23,-28" fill="${GOLD}" stroke="${INK}" stroke-width="1"/>` +
  `<polygon points="23,-28 28,-23 32,-27 27,-32" fill="${PINK}" stroke="${INK}" stroke-width="1"/>` +
  `</g></g>`

const gear = (x: number, y: number, r: number, dur: number, turn: 1 | -1): string => {
  const tooth = (2 * Math.PI * (r + 3)) / 16

  return (
    `<g transform="translate(${x} ${y})"><g>` +
    `<animateTransform attributeName="transform" type="rotate" from="0" to="${360 * turn}" dur="${dur}s" ${loop}/>` +
    `<circle r="${r + 3}" fill="none" stroke="${GOLD}" stroke-width="7" stroke-dasharray="${tooth.toFixed(2)} ${tooth.toFixed(2)}"/>` +
    `<circle r="${r}" fill="${GOLD}" stroke="#B8860B" stroke-width="1.5"/>` +
    `<circle r="${r / 3}" fill="#fff" stroke="#B8860B" stroke-width="1.5"/>` +
    `</g></g>`
  )
}

const snores = [0, 1, 2]
  .map(
    i =>
      `<text x="${150 + i * 12}" y="${88 - i * 18}" font-family="sans-serif" font-weight="700" font-size="${14 + i * 5}" fill="${BODY}" opacity="0">z` +
      `<animate attributeName="opacity" values="0;1;0" dur="3s" begin="${i * 0.8}s" ${loop}/>` +
      `<animateTransform attributeName="transform" type="translate" values="0 6;0 -6" dur="3s" begin="${i * 0.8}s" ${loop}/></text>`,
  )
  .join('')

const sweat =
  `<path d="M0 -7 C4 -1 5 2 5 4 A5 5 0 0 1 -5 4 C-5 2 -4 -1 0 -7 Z" fill="${SKY}" stroke="#2B8FC7" stroke-width="1.5">` +
  `<animateTransform attributeName="transform" type="translate" values="146 78;146 100" dur="1.4s" ${loop}/>` +
  `<animate attributeName="opacity" values="1;1;0" dur="1.4s" ${loop}/></path>`

const brows = line('M89 108 L101 104', 2.6) + line('M131 108 L119 104', 2.6)


/** A little Pingo standing at `x`, `y`, hopping: one of his helpers. */
export const miniPingo = (x: number, y: number, begin: number, scale = 0.24): string =>
  `<g transform="translate(${x} ${y})"><g>` +
  `<animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="0.9s" begin="${begin}s" ${loop}/>` +
  `<g transform="scale(${scale}) translate(-110 -166)">` +
  line('M110 50 L110 38', 6, '#3FA76A') +
  `<path d="M110 40 C100 26 88 30 86 34 C92 42 104 42 110 40 Z" fill="${LEAF}"/>` +
  `<ellipse cx="96" cy="165" rx="10" ry="5.5" fill="${BODY_DARK}"/><ellipse cx="124" cy="165" rx="10" ry="5.5" fill="${BODY_DARK}"/>` +
  `<path d="M110 46 C97 68 70 94 70 124 A40 40 0 0 0 150 124 C150 94 123 68 110 46 Z" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="6"/>` +
  `<ellipse cx="97" cy="120" rx="7" ry="8.5" fill="${INK}"/><ellipse cx="123" cy="120" rx="7" ry="8.5" fill="${INK}"/>` +
  line('M102 138 Q110 146 118 138', 5) +
  `</g></g></g>`

/** Up to three helpers at Pingo's left, and "+N" for the rest. */
const helpersBy = (count: number): string => {
  if (count <= 0) return ''
  const shown = Math.min(3, count)
  const drops = [22, 42, 62]
    .slice(0, shown)
    .map((x, i) => miniPingo(x, 171, i * 0.3))
    .join('')

  return (
    drops +
    (count > 3
      ? `<text x="18" y="140" font-family="sans-serif" font-weight="700" font-size="13" fill="${BODY_DARK}">+${count - 3}</text>`
      : '')
  )
}

const CONFETTI = [GOLD, PINK, SKY, LEAF, BODY]
const confetti = Array.from({ length: 14 }, (_, i) => {
  const x = 18 + ((i * 53) % 186)
  const color = CONFETTI[i % CONFETTI.length]
  const dur = (1.6 + ((i * 7) % 9) / 10).toFixed(1)
  const begin = ((i * 0.23) % 1.6).toFixed(2)

  return (
    `<rect x="-3" y="-1.6" width="6" height="3.2" rx="1" fill="${color}">` +
    `<animateTransform attributeName="transform" type="translate" values="${x} -8;${x + (i % 2 === 0 ? 10 : -10)} 186" dur="${dur}s" begin="${begin}s" ${loop}/>` +
    `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" dur="${dur}s" begin="${begin}s" ${loop}/>` +
    `</rect>`
  )
}).join('')

const partyHat =
  `<g transform="rotate(-14 110 40)">` +
  `<path d="M96 52 L110 14 L124 52 Z" fill="${PINK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
  line('M100 42 L120 42', 2.4, GOLD) +
  line('M104 30 L116 30', 2.4, SKY) +
  `<circle cx="110" cy="13" r="4.5" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/>` +
  `</g>`

const wavingArm =
  `<ellipse cx="69" cy="130" rx="6" ry="10" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="2.5" transform="rotate(18 69 130)"/>` +
  `<g><animateTransform attributeName="transform" type="rotate" values="-12 146 120;14 146 120;-12 146 120" dur="0.8s" ${loop}/>` +
  line('M146 120 Q160 108 164 92', 9, BODY_DARK) +
  line('M146 120 Q160 108 164 92', 5, BODY) +
  `</g>`

/** A helper hopping off to the right, again and again. */
const sentOff =
  `<g><animateTransform attributeName="transform" type="translate" values="0 0;22 -14;44 0;44 0" keyTimes="0;0.35;0.7;1" dur="1.8s" ${loop}/>` +
  `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.7;1" dur="1.8s" ${loop}/>` +
  miniPingo(160, 171, 0, 0.26) +
  `</g>`

/** A flask that bubbles: tests, builds and linters at work. */
const flask =
  `<g transform="translate(170 104)">` +
  `<path d="M-6 -26 L6 -26 M-4 -26 L-4 -10 L-16 12 Q-18 18 -12 18 L12 18 Q18 18 16 12 L4 -10 L4 -26" fill="#fff" fill-opacity=".55" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>` +
  `<path d="M-11 4 L11 4 L15 12 Q16 16 12 16 L-12 16 Q-16 16 -15 12 Z" fill="${LEAF}"/>` +
  [0, 1, 2]
    .map(
      i =>
        `<circle cx="${-5 + i * 5}" cy="10" r="${2 + (i % 2)}" fill="#fff" opacity="0">` +
        `<animate attributeName="cy" values="12;-30" dur="1.5s" begin="${i * 0.5}s" ${loop}/>` +
        `<animate attributeName="opacity" values="0;.9;0" dur="1.5s" begin="${i * 0.5}s" ${loop}/></circle>`,
    )
    .join('') +
  `</g>`

/** A checklist, ticking itself, on Pingo's other side. */
const checklist =
  `<g transform="translate(26 92)">` +
  `<rect width="30" height="40" rx="4" fill="#fff" stroke="#B9B4D6" stroke-width="2"/>` +
  [0, 1, 2]
    .map(
      i =>
        `<path d="M6 ${11 + i * 10} l3 3 l6 -6" fill="none" stroke="${LEAF}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="14" stroke-dashoffset="14">` +
        `<animate attributeName="stroke-dashoffset" values="14;14;0;0" keyTimes="0;${(0.2 + i * 0.25).toFixed(2)};${(0.3 + i * 0.25).toFixed(2)};1" dur="2.4s" ${loop}/></path>` +
        line(`M19 ${9 + i * 10} L25 ${9 + i * 10}`, 1.6, '#B9B4D6'),
    )
    .join('') +
  `</g>`

/** A speech balloon with a "!" that pops: Pingo needs the person. */
const calling =
  `<g transform="translate(178 46)"><g>` +
  `<animateTransform attributeName="transform" type="scale" values="1;1.12;1" dur="0.9s" ${loop}/>` +
  `<path d="M-20 -16 H20 Q26 -16 26 -10 V8 Q26 14 20 14 H-4 L-14 24 L-12 14 H-20 Q-26 14 -26 8 V-10 Q-26 -16 -20 -16 Z" fill="${GOLD}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>` +
  line('M0 -8 L0 2', 4.5) +
  `<circle cx="0" cy="8.5" r="2.4" fill="${INK}"/>` +
  `</g></g>`

const callingArm =
  `<ellipse cx="69" cy="130" rx="6" ry="10" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="2.5" transform="rotate(18 69 130)"/>` +
  `<g><animateTransform attributeName="transform" type="rotate" values="-22 146 118;18 146 118;-22 146 118" dur="0.5s" ${loop}/>` +
  line('M146 118 Q158 100 160 82', 9, BODY_DARK) +
  line('M146 118 Q158 100 160 82', 5, BODY) +
  `</g>`

/** A battery running low, blinking its last bar. */
const battery =
  `<g transform="translate(168 66)">` +
  `<rect x="-16" y="-9" width="30" height="18" rx="4" fill="#fff" stroke="${INK}" stroke-width="2.2"/>` +
  `<rect x="15" y="-4" width="4" height="8" rx="1.5" fill="${INK}"/>` +
  `<rect x="-13" y="-6" width="7" height="12" rx="2" fill="#EF4444">` +
  `<animate attributeName="opacity" values="1;.2;1" dur="1.2s" ${loop}/></rect>` +
  `</g>`

const sleepyEyes =
  `<path d="M90 118 Q96 114 102 118 Q96 124 90 118 Z" fill="${INK}"/>` +
  `<path d="M118 118 Q124 114 130 118 Q124 124 118 118 Z" fill="${INK}"/>` +
  line('M88 114 L104 115', 2.2) +
  line('M116 115 L132 114', 2.2)

const LOOKS: Record<Mood, Look> = {
  idle: { bob: '0 0;0 -3;0 0', bobDur: 3, squash: '1 1;1.02 0.98;1 1', eyes: openEyes(), mouth: smile },
  sleeping: {
    bob: '0 0;0 1;0 0',
    bobDur: 4,
    squash: '1 1;1.04 0.96;1 1',
    eyes: shutEyes,
    mouth: ooh,
    front: snores,
  },
  thinking: {
    bob: '0 0;0 -2;0 0',
    bobDur: 2.4,
    eyes: openEyes(2.5, -2.5),
    mouth: line('M105 133 Q110 131 115 133'),
    front: thinkingBubble,
  },
  reading: {
    bob: '0 0;0 -1.5;0 0',
    bobDur: 2.6,
    eyes: scanningEyes + glasses,
    mouth: line('M106 132 Q110 135 114 132', 2.4),
    arms: '',
    held: book,
  },
  searching: {
    bob: '0 0;0 -4;0 0',
    bobDur: 1.3,
    eyes: openEyes(2.5, 0),
    mouth: ooh,
    behind: globe,
    front: magnifier,
  },
  writing: {
    bob: '0 0;0 -2;0 0',
    bobDur: 1,
    eyes: openEyes(2.5, 2.5, false),
    mouth: tongue,
    front: paper,
  },
  working: {
    bob: '0 0;0 -5;0 0',
    bobDur: 0.7,
    squash: '1 1;0.97 1.03;1 1',
    eyes: openEyes(2, 0),
    mouth: line('M104 132 L116 132'),
    behind: gear(174, 88, 12, 3, 1) + gear(194, 112, 7, 2, -1),
  },
  testing: {
    bob: '0 0;0 -2;0 0',
    bobDur: 1.1,
    eyes: openEyes(3, -1),
    mouth: line('M105 132 Q110 135 115 132', 2.4),
    behind: checklist,
    front: flask,
  },
  asking: {
    bob: '0 0;0 -6;0 0',
    bobDur: 0.9,
    squash: '1 1;0.97 1.03;1 1',
    eyes: openEyes(0, -1),
    mouth: ooh,
    arms: callingArm,
    front: calling,
  },
  tired: {
    bob: '0 0;0 1.5;0 0',
    bobDur: 3.2,
    squash: '1 1;1.03 0.97;1 1',
    eyes: sleepyEyes,
    mouth: wavy,
    front: battery + sweat,
  },
  delegating: {
    bob: '0 0;0 -2;0 0',
    bobDur: 1.2,
    eyes: openEyes(3, 0),
    mouth: smile,
    arms: wavingArm,
    front: sentOff,
  },
  party: {
    bob: '0 0;0 -18;0 0;0 -18;0 0',
    bobDur: 1.1,
    squash: '1 1;0.95 1.06;1.06 0.94;0.95 1.06;1 1',
    eyes: happyEyes,
    mouth: grin,
    arms: raisedArms,
    held: partyHat,
    front: confetti,
  },
  done: {
    bob: '0 0;0 -24;0 0;0 -8;0 0;0 0',
    bobDur: 1.6,
    squash: '1 1;0.94 1.07;1.08 0.92;1 1;1 1;1 1',
    eyes: happyEyes,
    mouth: grin,
    arms: raisedArms,
    behind:
      sparkle(40, 62, GOLD, 0, 1.2) +
      sparkle(182, 50, PINK, 0.4, 1) +
      sparkle(50, 124, SKY, 0.8, 0.8) +
      sparkle(178, 120, GOLD, 1.1, 0.9) +
      sparkle(150, 22, LEAF, 0.6, 0.8) +
      sparkle(70, 26, PINK, 0.2, 0.7),
  },
  oops: {
    bob: '0 0;-2 0;2 0;-2 0;0 0;0 0;0 0',
    bobDur: 1.4,
    eyes: openEyes(0, 1) + brows,
    mouth: wavy,
    front: sweat,
  },
}

/** The pixel size of Pingo drawn `size` wide. */
export const mascotSize = (size: number): { width: number; height: number } => ({
  width: size,
  height: Math.round((size * 190) / 220),
})

/** The picture of Pingo in a mood: a whole SVG document, animated by itself. */
export const mascotSvg = (mood: Mood, size = 220, helpers = 0, hat?: Hat): string => {
  const look = LOOKS[mood]
  const squash = look.squash ?? '1 1;1 1'
  const worn = hatSvg(hat)
  // The sprout, swaying.
  const sprout =
    `<g><animateTransform attributeName="transform" type="rotate" values="-7 110 48;7 110 48;-7 110 48" dur="2.8s" ${loop}/>` +
    line('M110 50 L110 36', 3, '#3FA76A') +
    `<path d="M110 37 C102 24 91 27 87 31 C93 40 104 40 110 37 Z" fill="${LEAF}" stroke="#3FA76A" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M110 37 C116 27 125 28 129 31 C124 39 115 40 110 37 Z" fill="${LEAF}" stroke="#3FA76A" stroke-width="2" stroke-linejoin="round"/>` +
    `</g>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 190" width="${size}" height="${Math.round((size * 190) / 220)}">` +
    `<ellipse cx="110" cy="172" rx="36" ry="5" fill="#000" opacity="0.14">` +
    `<animate attributeName="rx" values="36;32;36" dur="${look.bobDur}s" ${loop}/></ellipse>` +
    (look.behind ?? '') +
    helpersBy(helpers) +
    `<g><animateTransform attributeName="transform" type="translate" values="${look.bob}" dur="${look.bobDur}s" ${loop}/>` +
    `<g transform="translate(110 166)"><g>` +
    `<animateTransform attributeName="transform" type="scale" values="${squash}" dur="${look.bobDur}s" ${loop}/>` +
    `<g transform="translate(-110 -166)">` +
    (worn.sprout === 'behind' ? sprout : '') +
    // Feet, then the drop itself.
    `<ellipse cx="96" cy="165" rx="10" ry="5.5" fill="${BODY_DARK}"/>` +
    `<ellipse cx="124" cy="165" rx="10" ry="5.5" fill="${BODY_DARK}"/>` +
    `<path d="M110 46 C97 68 70 94 70 124 A40 40 0 0 0 150 124 C150 94 123 68 110 46 Z" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<ellipse cx="90" cy="98" rx="5.5" ry="11" fill="#fff" opacity="0.38" transform="rotate(24 90 98)"/>` +
    `<ellipse cx="85" cy="131" rx="7" ry="4.2" fill="${PINK}" opacity="0.85"/>` +
    `<ellipse cx="135" cy="131" rx="7" ry="4.2" fill="${PINK}" opacity="0.85"/>` +
    look.eyes +
    look.mouth +
    (look.arms ?? restingArms) +
    (look.held ?? '') +
    worn.svg +
    (worn.sprout === 'over' ? sprout : '') +
    `</g></g></g></g>` +
    (look.front ?? '') +
    `</svg>`
  )
}

/** Two frames per mood for a surface that draws text alone. */
const FRAMES: Record<Mood, [string, string]> = {
  idle: ['    ,\n   / \\\n  ( •ᴗ• )\n   ‿ ‿', '    ,\n   / \\\n  ( -ᴗ- )\n   ‿ ‿'],
  sleeping: ['    ,      z\n   / \\   z\n  ( -ᴗ- )\n   ‿ ‿', '    ,     Z\n   / \\    z\n  ( -o- )\n   ‿ ‿'],
  thinking: ['    ,     . o O\n   / \\\n  ( •~• )\n   ‿ ‿', '    ,      . o\n   / \\\n  ( °~° )\n   ‿ ‿'],
  reading: ['    ,\n   / \\\n  (o-o  )\n   [_|_]', '    ,\n   / \\\n  (  o-o)\n   [_|_]'],
  searching: ['    ,\n   / \\\n  ( •o• ) O\n   ‿ ‿    \\', '    ,\n   / \\      O\n  ( •o• )    \\\n   ‿ ‿'],
  writing: ['    ,\n   / \\\n  ( •ᴗ•)P  /\n   ‿ ‿  __/', '    ,\n   / \\\n  ( •ᴗ•)P    /\n   ‿ ‿  ____/'],
  working: ['    ,\n   / \\\n  ( •_• ) *\n   ‿ ‿', '    ,\n   / \\\n  ( •_• ) +\n    ‿ ‿'],
  done: ['  *  ,   *\n   \\/ \\/\n  ( ^ᴗ^ )\n   ‿ ‿', '    ,\n * \\/ \\/ *\n  ( ^ᴗ^ )\n\n'],
  testing: ['    ,\n   / \\     _\n  ( •_• ) |o|\n   ‿ ‿    |_|', '    ,       °\n   / \\     _\n  ( •_• ) |°|\n   ‿ ‿    |_|'],
  asking: ['    ,    !\n   / \\  /\n  ( •o• )/\n   ‿ ‿', '    ,   !!\n   / \\   \\\n  ( •o• )/\n   ‿ ‿'],
  tired: ['    ,   [▮  ]\n   / \\\n  ( ─﹏─ )\n   ‿ ‿', '    ,   [   ]\n   / \\\n  ( ─﹏─ )\n   ‿ ‿'],
  delegating: ['    ,\n   / \\\n  ( •ᴗ•)/  o\n   ‿ ‿', '    ,\n   / \\\n  ( •ᴗ•)/     o\n   ‿ ‿    '],
  party: ['  * ,  *\n * \\/ \\/ *\n  ( ^o^ )\n   ‿ ‿', '*   ,   *\n   \\/ \\/\n * ( ^o^ ) *\n   ‿ ‿'],
  oops: ['    ,   ;\n   / \\\n  ( •﹏• )\n   ‿ ‿', '    ,  ;\n   / \\\n  ( >﹏< )\n   ‿ ‿'],
}

export const mascotText = (mood: Mood, frame: number, hat?: Hat): string =>
  hatText(FRAMES[mood][frame % 2] ?? FRAMES[mood][0], hat)
