// What every card under Pingo shares: one width, one frame, one set of
// styles that read in light and dark, so the cards look like one family.

export const W = 300
export const PAD = 16
export const HEAD = 44

export const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const short = (text: string, most = 38): string =>
  text.length > most ? `${text.slice(0, most - 1)}…` : text

/** 2428 → "2.428", the way a Brazilian reader groups thousands. */
export const grouped = (n: number): string =>
  String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** 2428 → "2,4k", for where room is short. */
export const compact = (n: number): string =>
  n >= 999_500
    ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}M`
    : n >= 10_000
      ? `${Math.round(n / 1000)}k`
      : n >= 1000
        ? `${(n / 1000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}k`
        : String(n)

const STYLE =
  `<style>` +
  `text{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}` +
  `.t{fill:#2B2350}.s{fill:#6E6A8C;color:#6E6A8C}` +
  `.label{font-size:14px;font-weight:600}.value{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}` +
  `.big{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums}` +
  `.small{font-size:11.5px;font-variant-numeric:tabular-nums}` +
  `.title{font-size:12px;font-weight:700;letter-spacing:.08em}` +
  `.track{fill:#8B7CF6;fill-opacity:.14}.card{fill:#8B7CF6;fill-opacity:.07;stroke:#8B7CF6;stroke-opacity:.28}` +
  `.pill{fill:#8B7CF6;fill-opacity:.16}.pt{fill:#5B4BD6;font-size:11.5px;font-weight:600}.ps{stroke:#5B4BD6}` +
  `.tip{fill:#F7C948;fill-opacity:.16}` +
  `.vg{fill:#15935A}.vm{fill:#B7700A}.vl{fill:#D9363E}` +
  `@media (prefers-color-scheme:dark){.t{fill:#F1EEFF}.s{fill:#A7A2C6;color:#A7A2C6}` +
  `.track{fill-opacity:.2}.card{fill-opacity:.1;stroke-opacity:.35}.pill{fill-opacity:.28}.pt{fill:#C9C1FF}.ps{stroke:#C9C1FF}` +
  `.tip{fill-opacity:.12}.vg{fill:#4ADE80}.vm{fill:#FBBF24}.vl{fill:#FB7185}}` +
  `</style>`

/** The pixel size of a card `height` units tall, drawn `width` wide. */
export const cardSize = (height: number, width: number): { width: number; height: number } => ({
  width,
  height: Math.round((height * width) / W),
})

/**
 * A whole card: its frame, its title in small caps at the top left, an
 * optional corner at the top right, and the body under them.
 */
export const cardSvg = (args: {
  title: string
  height: number
  width: number
  corner?: string
  body: string
}): string => {
  const size = cardSize(args.height, args.width)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${args.height}" width="${size.width}" height="${size.height}">` +
    STYLE +
    `<rect x="1" y="1" width="${W - 2}" height="${args.height - 2}" rx="14" class="card"/>` +
    `<text x="${PAD}" y="27" class="t title">${escape(args.title.toUpperCase())}</text>` +
    (args.corner ?? '') +
    args.body +
    `</svg>`
  )
}

/** A pulsing dot and a few words at the card's top right. */
export const liveCorner = (words: string, color = '#22C55E'): string =>
  `<circle cx="${W - PAD - 4}" cy="23" r="4" fill="${color}"><animate attributeName="opacity" values="1;.35;1" dur="2s" repeatCount="indefinite"/></circle>` +
  `<text x="${W - PAD - 14}" y="27" text-anchor="end" class="s small">${escape(words)}</text>`

/** A rounded label at the card's top right, an icon drawn before its words. */
export const pillCorner = (words: string, icon: string): string => {
  // A rough width: the font is proportional, so this errs a little wide.
  const width = Math.round(words.length * 6.6 + 30)
  const x = W - PAD - width

  return (
    `<rect x="${x}" y="12" width="${width}" height="21" rx="10.5" class="pill"/>` +
    `<g transform="translate(${x + 11} 22.5)">${icon}</g>` +
    `<text x="${x + 22}" y="26.5" class="pt">${escape(words)}</text>`
  )
}

/** A git branch, drawn small: two dots joined by a forking line. */
export const branchIcon =
  `<g fill="none" class="ps" stroke-width="1.5" stroke-linecap="round">` +
  `<circle cx="-3" cy="-4" r="1.8"/><circle cx="-3" cy="5" r="1.8"/><circle cx="4" cy="-2" r="1.8"/>` +
  `<path d="M-3 -2.2 V3.2 M4 -0.2 Q4 3 -1.4 3.6"/></g>`

/** Wraps `text` into lines of about `most` characters, at spaces. */
export const wrap = (text: string, most: number, lines = 2): string[] => {
  const out: string[] = []
  let now = ''

  for (const word of text.split(' ')) {
    if (now.length > 0 && now.length + 1 + word.length > most) {
      out.push(now)
      now = word
    } else now = now.length === 0 ? word : `${now} ${word}`
  }
  if (now.length > 0) out.push(now)
  if (out.length > lines) {
    const kept = out.slice(0, lines)

    kept[lines - 1] = short(`${kept[lines - 1]} ${out.slice(lines).join(' ')}`, most)

    return kept
  }

  return out
}
