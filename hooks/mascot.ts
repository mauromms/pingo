// Pingo: a little ink drop with a sprout on its head. One self-animating SVG
// per mood (SMIL, no script), and a few text frames for the terminal.

import type { Mood } from '../types'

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
export const mascotSvg = (mood: Mood, size = 220): string => {
  const look = LOOKS[mood]
  const squash = look.squash ?? '1 1;1 1'

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 190" width="${size}" height="${Math.round((size * 190) / 220)}">` +
    `<ellipse cx="110" cy="172" rx="36" ry="5" fill="#000" opacity="0.14">` +
    `<animate attributeName="rx" values="36;32;36" dur="${look.bobDur}s" ${loop}/></ellipse>` +
    (look.behind ?? '') +
    `<g><animateTransform attributeName="transform" type="translate" values="${look.bob}" dur="${look.bobDur}s" ${loop}/>` +
    `<g transform="translate(110 166)"><g>` +
    `<animateTransform attributeName="transform" type="scale" values="${squash}" dur="${look.bobDur}s" ${loop}/>` +
    `<g transform="translate(-110 -166)">` +
    // The sprout, swaying.
    `<g><animateTransform attributeName="transform" type="rotate" values="-7 110 48;7 110 48;-7 110 48" dur="2.8s" ${loop}/>` +
    line('M110 50 L110 36', 3, '#3FA76A') +
    `<path d="M110 37 C102 24 91 27 87 31 C93 40 104 40 110 37 Z" fill="${LEAF}" stroke="#3FA76A" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M110 37 C116 27 125 28 129 31 C124 39 115 40 110 37 Z" fill="${LEAF}" stroke="#3FA76A" stroke-width="2" stroke-linejoin="round"/>` +
    `</g>` +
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
  oops: ['    ,   ;\n   / \\\n  ( •﹏• )\n   ‿ ‿', '    ,  ;\n   / \\\n  ( >﹏< )\n   ‿ ‿'],
}

export const mascotText = (mood: Mood, frame: number): string => FRAMES[mood][frame % 2] ?? FRAMES[mood][0]
