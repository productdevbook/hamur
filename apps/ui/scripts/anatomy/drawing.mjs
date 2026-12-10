// Slider as a flat technical drawing (the other components are in sheets.mjs): front elevation, parts exploded down the sheet in DOM
// order, assembly axes, numbered balloons, dimensions, a parts list and a title block.
// Static SVG, ink in the site's tokens, the framework colour only on the indicator.

const S = 1.6 // drawing scale against the real px sizes
const X0 = 56,
  W = 240 * S,
  X1 = X0 + W
const R = 8 * S,
  TRACK = 6 * S
const TX = X0 + (8 + 0.7 * 224) * S // thumb centre at value 70, thumbAlignment edge
const ROWS = { thumb: 46, indicator: 92, track: 132, control: 174, root: 220 }
const BX = X1 + 34 // balloon column

const f = (n) => +n.toFixed(1)
const pill = (x, y, w, h, cls) =>
  `<rect class="${cls}" x="${f(x)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}"/>`
const box = (x, y, w, h, r, cls) =>
  `<rect class="${cls}" x="${f(x)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${r}"/>`
const line = (x1, y1, x2, y2, cls = 'ink') =>
  `<path class="${cls}" d="M${f(x1)} ${f(y1)}H${f(x2)}${y2 !== y1 ? 'V' + f(y2) : ''}"/>`
const vline = (x, y1, y2, cls) => `<path class="${cls}" d="M${f(x)} ${f(y1)}V${f(y2)}"/>`
const dot = (x, y) => `<circle class="dot" cx="${f(x)}" cy="${f(y)}" r="1.4"/>`
// a balloon: leader from a dot on the part to a numbered circle
const balloon = (n, x, y) =>
  `${dot(x, y)}${line(x, y, BX - 9, y, 'thin')}<circle class="ink" cx="${BX}" cy="${y}" r="9"/><text class="num" x="${BX}" y="${y + 3.2}">${n}</text>`
// a dimension: extension lines, a line with ticks at both ends, the value centred
function dimH(x1, x2, y, from, label) {
  return [
    vline(x1, from, y + 4, 'thin'),
    vline(x2, from, y + 4, 'thin'),
    line(x1, y, x2, y, 'thin'),
    `<path class="thin" d="M${f(x1 - 3)} ${f(y + 3)}L${f(x1 + 3)} ${f(y - 3)}M${f(x2 - 3)} ${f(y + 3)}L${f(x2 + 3)} ${f(y - 3)}"/>`,
    `<text class="dim" x="${f((x1 + x2) / 2)}" y="${f(y - 4)}">${label}</text>`,
  ].join('')
}
function dimV(x, y1, y2, from, label) {
  return [
    line(from, y1, x - 4, y1, 'thin'),
    line(from, y2, x - 4, y2, 'thin'),
    vline(x, y1, y2, 'thin'),
    `<path class="thin" d="M${f(x - 3)} ${f(y1 + 3)}L${f(x + 3)} ${f(y1 - 3)}M${f(x - 3)} ${f(y2 + 3)}L${f(x + 3)} ${f(y2 - 3)}"/>`,
    `<text class="dim" text-anchor="end" x="${f(x - 6)}" y="${f((y1 + y2) / 2 + 3)}">${label}</text>`,
  ].join('')
}

const PARTS = [
  ['Thumb', 'size-4 · bg-white'],
  ['Indicator', 'bg-primary'],
  ['Track', 'h-1.5 · bg-muted'],
  ['Control', 'pointer area'],
  ['Root', 'w-full'],
]

export function sliderDrawing({ cover = false } = {}) {
  const r = ROWS
  const parts = [
    // assembly axes: the thumb centre and both track ends, through every part
    vline(TX, r.thumb - R - 8, r.root + 18, 'axis'),
    vline(X0, r.indicator - 14, r.root + 18, 'axis'),
    vline(X1, r.track - 14, r.root + 18, 'axis'),
    // 1 thumb
    `<circle class="part" cx="${f(TX)}" cy="${r.thumb}" r="${f(R)}"/>`,
    `<circle class="thin" cx="${f(TX)}" cy="${r.thumb}" r="${f(R - 2.4)}"/>`,
    // 2 indicator
    pill(X0, r.indicator, TX - X0, TRACK, 'part fw'),
    // 3 track
    pill(X0, r.track, W, TRACK, 'part'),
    // 4 control
    box(X0, r.control, W, 2 * R, 3, 'part dashed'),
    // 5 root
    box(X0 - 10, r.root, W + 20, 2 * R + 14, 4, 'part'),
    box(X0, r.root, W, 2 * R, 3, 'thin dashed'),
    // balloons
    balloon(1, TX + R, r.thumb),
    balloon(2, TX, r.indicator),
    balloon(3, X1, r.track),
    balloon(4, X1, r.control),
    balloon(5, X1 + 10, r.root),
  ]
  if (!cover) {
    parts.push(
      dimH(X0, X1, r.root + 40, r.root + 18, '240'),
      dimV(X0 - 22, r.track - TRACK / 2, r.track + TRACK / 2, X0 - 2, '6'),
      `<text class="dim" x="${f(TX + R + 4)}" y="${r.thumb - R - 4}" text-anchor="start">Ø16</text>`,
    )
  }
  // parts list and title block, on the right of the sheet
  const TL = BX + 22,
    TW = 640 - 16 - TL
  const list = cover
    ? ''
    : [
        `<rect class="ink" x="${TL}" y="24" width="${TW}" height="${PARTS.length * 26 + 22}"/>`,
        `<text class="th" x="${TL + 8}" y="39">No.</text><text class="th" x="${TL + 34}" y="39">Part</text>`,
        line(TL, 46, TL + TW, 46),
        ...PARTS.map(([name, note], i) => {
          const y = 46 + i * 26
          return `<text class="td" x="${TL + 8}" y="${y + 17}">${i + 1}</text><text class="td" x="${TL + 34}" y="${y + 12}">${name}</text><text class="tn" x="${TL + 34}" y="${y + 22}">${note}</text>${i < PARTS.length - 1 ? line(TL, y + 26, TL + TW, y + 26, 'thin') : ''}`
        }),
        vline(TL + 26, 24, 46 + PARTS.length * 26, 'thin'),
        `<rect class="ink" x="${TL}" y="214" width="${TW}" height="82"/>`,
        `<text class="title" x="${TL + 10}" y="244">SLIDER</text>`,
        line(TL, 254, TL + TW, 254, 'thin'),
        `<text class="tn" x="${TL + 10}" y="267">productdevbook</text>`,
        `<text class="tn" x="${TL + 10}" y="278">5 of 7 parts</text>`,
        `<text class="tn" x="${TL + 10}" y="289">front elevation · 1.6 : 1</text>`,
      ].join('')
  const vb = cover ? `${X0 - 20} 22 ${BX + 12 - (X0 - 20)} 222` : '0 0 640 320'
  return `<svg class="dw" viewBox="${vb}" role="img" aria-label="Slider: exploded front elevation">${parts.join('')}${list}</svg>`
}

// The cover: the assembled Slider, large and centred, so it reads from across the page; the
// drawing survives only as faint traces (the thumb's axis, the end lines, one dimension).
export function sliderCover() {
  const VW = 280,
    VH = 100,
    w = 206,
    x0 = 26,
    x1 = x0 + w,
    y = 50
  const r = 13,
    h = 9,
    tx = x0 + r + 0.68 * (w - 2 * r)
  return `<svg class="dw cvr" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Slider">${[
    vline(tx, 2, 98, 'axis'),
    vline(x0, 34, 82, 'thin'),
    vline(x1, 34, 82, 'thin'),
    line(x0, 78, x1, 78, 'thin'),
    `<path class="thin" d="M${f(x0 - 2.5)} 80.5L${f(x0 + 2.5)} 75.5M${f(x1 - 2.5)} 80.5L${f(x1 + 2.5)} 75.5"/>`,
    pill(x0, y, w, h, 'part'),
    pill(x0, y, tx - x0, h, 'part fw'),
    `<circle class="part knob" cx="${f(tx)}" cy="${y}" r="${r}"/>`,
    `<circle class="thin" cx="${f(tx)}" cy="${y}" r="${r - 3.5}"/>`,
  ].join('')}</svg>`
}

export const DRAWING_CSS = `
.dw { width: 100%; height: auto; display: block; font-family: var(--font-mono, ui-monospace, monospace); }
.dw .part { fill: var(--bg); stroke: var(--fg2); stroke-width: 1.1; }
.dw .part.fw { fill: var(--fw, var(--fg)); stroke: color-mix(in oklab, var(--fw, var(--fg)) 70%, #000); }
.dw .ink { fill: none; stroke: var(--fg2); stroke-width: 0.9; }
.dw .thin { fill: none; stroke: var(--muted2); stroke-width: 0.6; }
.dw .dashed { stroke-dasharray: 4 3; }
.dw .axis { fill: none; stroke: var(--muted2); stroke-width: 0.6; stroke-dasharray: 10 3 2 3; }
.dw .dot { fill: var(--fg2); }
.dw text { fill: var(--fg2); }
.dw .num { font-size: 9px; text-anchor: middle; }
.dw .dim { font-size: 8px; text-anchor: middle; fill: var(--muted2); }
.dw .th { font-size: 8px; fill: var(--muted2); text-transform: uppercase; letter-spacing: .06em; }
.dw .td { font-size: 9.5px; }
.dw .tn { font-size: 7px; fill: var(--muted2); }
.dw .title { font-size: 18px; letter-spacing: .12em; }
.dw.cvr .part { stroke-width: 1.4; }
.dw.cvr .knob { fill: #fff; }
`

export { f, pill, box, line, vline, dot, dimH, dimV }
