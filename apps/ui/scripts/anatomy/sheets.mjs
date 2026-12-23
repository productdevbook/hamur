// Covers and technical sheets for the other components, in the Slider's drawing language:
// front elevation, parts exploded top to bottom (innermost first), real px of the registry
// styles (packages/ui/styles) times the sheet's scale, balloons, a parts list and a title block.
import { f, pill, box, line, vline, dot, dimH, dimV } from './drawing.mjs'

const BX = 474,
  TL = 496,
  TW = 128

// balloon: dot on the part, leader to the balloon column; `by` bends the leader's end
const balloon = (n, x, y, by = y) =>
  `${dot(x, y)}<path class="thin" d="M${f(x)} ${f(y)}H${by === y ? BX - 9 : BX - 26}${by === y ? '' : `L${BX - 9} ${f(by)}`}"/>` +
  `<circle class="ink" cx="${BX}" cy="${f(by)}" r="9"/><text class="num" x="${BX}" y="${f(by + 3.2)}">${n}</text>`

// the sheet: drawing body, balloons, parts list, title block
function frame({ name, parts, total, scale, body, bals, rowH }) {
  const n = parts.length,
    rh = rowH ?? (n > 5 ? 22 : 26)
  const list = [
    `<rect class="ink" x="${TL}" y="24" width="${TW}" height="${n * rh + 22}"/>`,
    `<text class="th" x="${TL + 8}" y="39">No.</text><text class="th" x="${TL + 34}" y="39">Part</text>`,
    line(TL, 46, TL + TW, 46),
    ...parts.map(([nm, note], i) => {
      const y = 46 + i * rh
      return `<text class="td" x="${TL + 8}" y="${y + rh / 2 + 4}">${i + 1}</text><text class="td" x="${TL + 34}" y="${y + rh / 2 - 1}"${nm.length > 14 ? ` style="font-size:${f((9.5 * 14) / nm.length)}px"` : ''}>${nm}</text><text class="tn" x="${TL + 34}" y="${y + rh / 2 + 8}"${note.length > 21 ? ` style="font-size:${f((7 * 21) / note.length)}px"` : ''}>${note}</text>${i < n - 1 ? line(TL, y + rh, TL + TW, y + rh, 'thin') : ''}`
    }),
    vline(TL + 26, 24, 46 + n * rh, 'thin'),
    `<rect class="ink" x="${TL}" y="214" width="${TW}" height="82"/>`,
    `<text class="title" x="${TL + 10}" y="244"${name.length > 8 ? ` style="font-size:${f((18 * 8) / name.length)}px"` : ''}>${name.toUpperCase()}</text>`,
    line(TL, 254, TL + TW, 254, 'thin'),
    `<text class="tn" x="${TL + 10}" y="267">productdevbook</text>`,
    `<text class="tn" x="${TL + 10}" y="278">${n === total ? n : `${n} of ${total}`} ${total === 1 ? 'part' : 'parts'}</text>`,
    `<text class="tn" x="${TL + 10}" y="289">front elevation · ${scale} : 1</text>`,
  ].join('')
  return `<svg class="dw" viewBox="0 0 640 320" role="img" aria-label="${name}: exploded front elevation">${body.join('')}${bals.map((b) => balloon(...b)).join('')}${list}</svg>`
}
const cover = (label, body) =>
  `<svg class="dw cvr" viewBox="0 0 280 100" role="img" aria-label="${label}">${body.join('')}</svg>`
const bar = (x, y, w, h = 5, cls = 'bar') =>
  `<rect class="${cls}" x="${f(x)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}"/>`
const circle = (cx, cy, r, cls) =>
  `<circle class="${cls}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>`
const path = (d, cls) => `<path class="${cls}" d="${d}"/>`
// lucide check (24 grid) and chevron-down / x, scaled into a box of side s centred at cx, cy
const icon = (pts, cx, cy, s, cls) =>
  path(
    pts
      .map(
        (seg) =>
          'M' +
          seg
            .map(([x, y]) => `${f(cx + ((x - 12) * s) / 24)} ${f(cy + ((y - 12) * s) / 24)}`)
            .join('L'),
      )
      .join(''),
    cls,
  )
const CHECK = [
  [
    [20, 6],
    [9, 17],
    [4, 12],
  ],
]
const CHEVRON = [
  [
    [6, 9],
    [12, 15],
    [18, 9],
  ],
]
const XMARK = [
  [
    [18, 6],
    [6, 18],
  ],
  [
    [6, 6],
    [18, 18],
  ],
]
const HATCH = `<defs><pattern id="hx" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="hl" d="M0 0V6"/></pattern></defs>`
const ticks = (x1, x2, y) =>
  path(
    `M${f(x1 - 2.5)} ${f(y + 2.5)}L${f(x1 + 2.5)} ${f(y - 2.5)}M${f(x2 - 2.5)} ${f(y + 2.5)}L${f(x2 + 2.5)} ${f(y - 2.5)}`,
    'thin',
  )

// ── Switch: Root h-[18.4px] w-8, Thumb size-4 moved 14px when checked ──────────────────────
export function switchDrawing() {
  const S = 6,
    x0 = 128,
    w = 32 * S,
    h = 18.4 * S,
    x1 = x0 + w,
    ry = 205,
    ty = 70
  const on = x0 + 23 * S,
    off = x0 + 9 * S
  return frame({
    name: 'Switch',
    total: 2,
    scale: 6,
    parts: [
      ['Thumb', 'size-4 · bg-background'],
      ['Root', 'h-[18.4px] · w-8'],
    ],
    body: [
      vline(on, ty - 58, ry + h / 2 + 10, 'axis'),
      vline(off, 128, ry + h / 2 + 10, 'axis'),
      line(off, 136, on, 136, 'thin'),
      ticks(off, on, 136),
      `<text class="dim" x="${f((off + on) / 2)}" y="132">14</text>`,
      circle(on, ty, 8 * S, 'part'),
      pill(x0, ry, w, h, 'part fw'),
      circle(off, ry, 8 * S, 'ghost'),
      dimH(x0, x1, 296, ry + h / 2 + 2, '32'),
      dimV(x0 - 22, ry - h / 2, ry + h / 2, x0 - 4, '18.4'),
      `<text class="dim" x="${f(on + 8 * S + 4)}" y="${ty - 8 * S + 4}" text-anchor="start">Ø16</text>`,
    ],
    bals: [
      [1, on + 8 * S, ty],
      [2, x1, ry],
    ],
  })
}
export function switchCover() {
  const w = 120,
    h = 69,
    x0 = 80,
    x1 = x0 + w,
    y = 44,
    r = 30
  const on = x0 + (23 / 32) * w,
    off = x0 + (9 / 32) * w
  return cover('Switch', [
    vline(on, 4, 96, 'axis'),
    `<g class="trace">${vline(x0, y, 94, 'thin')}${vline(x1, y, 94, 'thin')}${line(x0, 90, x1, 90, 'thin')}${ticks(x0, x1, 90)}</g>`,
    pill(x0, y, w, h, 'part fw'),
    circle(off, y, r, 'ghost'),
    circle(on, y, r, 'part knob'),
  ])
}

// ── Checkbox: Root size-4 rounded-[4px] bg-primary, Indicator with a size-3.5 check ─────────
export function checkboxDrawing() {
  const S = 7,
    s = 16 * S,
    x0 = 184,
    x1 = x0 + s,
    cx = x0 + s / 2,
    ry = 212,
    iy = 78,
    is = 14 * S
  return frame({
    name: 'Checkbox',
    total: 2,
    scale: 7,
    parts: [
      ['Indicator', 'check · size-3.5'],
      ['Root', 'size-4 · rounded-[4px]'],
    ],
    body: [
      vline(cx, iy - is / 2 - 10, ry + s / 2 + 10, 'axis'),
      box(cx - is / 2, iy, is, is, 2, 'thin dashed'),
      icon(CHECK, cx, iy, is, 'tick ink thick'),
      box(x0, ry, s, s, 4 * S, 'part fw'),
      box(cx - is / 2, ry, is, is, 2, 'ghost'),
      dimH(x0, x1, 298, ry + s / 2 + 2, '16'),
      dimV(x0 - 22, ry - s / 2, ry + s / 2, x0 - 4, '16'),
      `<text class="dim" x="${f(x1 + 6)}" y="${f(ry - s / 2 + 2)}" text-anchor="start">R4</text>`,
      `<text class="dim" x="${f(cx - is / 2)}" y="${f(iy - is / 2 - 5)}" text-anchor="start">14 × 14</text>`,
    ],
    bals: [
      [1, cx + is / 2, iy],
      [2, x1, ry],
    ],
  })
}
export function checkboxCover() {
  const s = 70,
    x0 = 105,
    y = 45
  return cover('Checkbox', [
    vline(140, 2, 98, 'axis'),
    line(70, y, 210, y, 'axis'),
    `<g class="trace">${vline(x0, y + s / 2, 96, 'thin')}${vline(x0 + s, y + s / 2, 96, 'thin')}${line(x0, 92, x0 + s, 92, 'thin')}${ticks(x0, x0 + s, 92)}</g>`,
    box(x0, y, s, s, 15, 'part fw'),
    icon(CHECK, 140, y, 60, 'tick w heavy'),
  ])
}

// ── Tabs: List h-9 p-[3px] bg-muted, three Tabs, the Indicator under the active one, Panel ──
export function tabsDrawing() {
  const S = 1.4,
    x0 = 56,
    w = 234 * S,
    x1 = x0 + w,
    p = 3 * S,
    tw = (w - 2 * p) / 3,
    th = 29 * S,
    lh = 36 * S
  const tx = (i) => x0 + p + i * tw,
    act = tx(0) + tw / 2
  const R = { tab: 40, ind: 88, list: 140, panel: 212, root: 278 }
  return frame({
    name: 'Tabs',
    total: 5,
    scale: 1.4,
    parts: [
      ['Tab', 'flex-1 · rounded-md'],
      ['Indicator', 'under the active tab'],
      ['List', 'h-9 · bg-muted'],
      ['Panel', 'flex-1 · text-sm'],
      ['Root', 'flex-col · gap-2'],
    ],
    body: [
      vline(act, 12, R.root + 18, 'axis'),
      vline(x0, R.list - 34, R.root + 18, 'axis'),
      vline(x1, R.list - 34, R.root + 18, 'axis'),
      box(tx(0), R.tab, tw, th, 6 * S, 'part'),
      bar(act - 24, R.tab, 48, 5, 'bar dk'),
      box(tx(1), R.tab, tw, th, 6 * S, 'thin dashed'),
      bar(tx(1) + tw / 2 - 22, R.tab, 44),
      box(tx(2), R.tab, tw, th, 6 * S, 'thin dashed'),
      bar(tx(2) + tw / 2 - 18, R.tab, 36),
      pill(tx(0), R.ind, tw, 6, 'part fw'),
      box(x0, R.list, w, lh, 8 * S, 'part muted'),
      ...[0, 1, 2].map((i) => box(tx(i) + 2, R.list, tw - 4, th, 6 * S, 'thin dashed')),
      box(x0, R.panel, w, 76, 6, 'part'),
      bar(x0 + 16, R.panel - 14, 150),
      bar(x0 + 16, R.panel, 220),
      bar(x0 + 16, R.panel + 14, 120),
      box(x0 - 8, R.root, w + 16, 28, 4, 'part'),
      box(x0, R.root, w, 16, 3, 'thin dashed'),
      dimH(x0, x1, 306, R.root + 16, '234'),
      dimV(x0 - 22, R.list - lh / 2, R.list + lh / 2, x0 - 4, '36'),
    ],
    bals: [
      [1, tx(2) + tw, R.tab],
      [2, tx(0) + tw, R.ind],
      [3, x1, R.list],
      [4, x1, R.panel],
      [5, x1 + 8, R.root],
    ],
  })
}
export function tabsCover() {
  const x0 = 50,
    w = 180,
    x1 = x0 + w,
    p = 3,
    tw = (w - 2 * p) / 3,
    ly = 26,
    tx = (i) => x0 + p + i * tw
  return cover('Tabs', [
    vline(tx(0) + tw / 2, 2, 98, 'axis'),
    `<g class="trace">${vline(x1 + 8, 14, 38, 'thin')}${line(x1, 14, x1 + 12, 14, 'thin')}${line(x1, 38, x1 + 12, 38, 'thin')}</g>`,
    box(x0, ly, w, 24, 6, 'part muted'),
    box(tx(0), ly, tw, 18, 4.5, 'part'),
    bar(tx(0) + tw / 2 - 14, ly, 28, 3.5, 'bar dk'),
    bar(tx(1) + tw / 2 - 13, ly, 26, 3.5),
    bar(tx(2) + tw / 2 - 10, ly, 20, 3.5),
    pill(tx(0) + 6, 44, tw - 12, 4, 'part fw'),
    box(x0, 72, w, 36, 6, 'part'),
    bar(x0 + 12, 64, 90, 3.5),
    bar(x0 + 12, 72, 140, 3.5),
    bar(x0 + 12, 80, 70, 3.5),
  ])
}

// ── Select: Trigger h-9 with Value and Icon, Popup p-1 with Items (ItemText, ItemIndicator) ──
export function selectDrawing() {
  const S = 1.2,
    x0 = 80,
    w = 200 * S,
    x1 = x0 + w,
    th = 36 * S,
    ty = 104,
    ic = x1 - 16 * S
  const pt = 150,
    ip = 4 * S,
    ih = 32 * S,
    iy = (i) => pt + ip + ih * i + ih / 2,
    ck = x1 - ip - 16 * S
  return frame({
    name: 'Select',
    total: 14,
    scale: 1.2,
    parts: [
      ['Icon', 'size-4 · chevron'],
      ['Value', 'flex-1 · text-left'],
      ['Trigger', 'h-9 · border-input'],
      ['Popup', 'shadow-md'],
      ['Item', 'py-1.5 · pl-2 pr-8'],
      ['ItemIndicator', 'right-2 · size-4'],
      ['ItemText', 'flex-1'],
    ],
    body: [
      vline(x0, 70, 304, 'axis'),
      vline(x1, 70, 304, 'axis'),
      vline(ic, 10, ty + th / 2 + 6, 'axis'),
      box(ic - 9.6, 26, 19.2, 19.2, 2, 'thin dashed'),
      icon(CHEVRON, ic, 26, 19.2, 'tick ink'),
      bar(x0 + 12, 58, 96, 7, 'bar dk'),
      box(x0, ty, w, th, 6 * S, 'part'),
      box(x0 + 12, ty, 100, 14, 2, 'thin dashed'),
      box(ic - 9.6, ty, 19.2, 19.2, 2, 'thin dashed'),
      `<rect class="part" x="${x0}" y="${pt}" width="${f(w)}" height="${f(3 * ih + 2 * ip)}" rx="${6 * S}"/>`,
      box(x0 + ip, iy(0), w - 2 * ip, ih, 4 * S, 'thin dashed'),
      bar(x0 + ip + 10, iy(0), 70),
      box(x0 + ip, iy(1), w - 2 * ip, ih, 4 * S, 'tint'),
      bar(x0 + ip + 10, iy(1), 96, 5, 'bar dk'),
      icon(CHECK, ck, iy(1), 19.2, 'tick'),
      bar(x0 + ip + 10, iy(2), 60),
      dimV(x0 - 22, ty - th / 2, ty + th / 2, x0 - 4, '36'),
      dimH(x0, x1, 300, pt + 3 * ih + 2 * ip + 2, '200'),
    ],
    bals: [
      [1, ic + 9.6, 26],
      [2, x0 + 108, 58],
      [3, x1, ty],
      [4, x1, pt + 10, pt - 2],
      [5, x1 - ip, iy(0), iy(0) + 6],
      [6, ck + 7, iy(1), iy(1) + 4],
      [7, x0 + ip + 70, iy(2)],
    ],
  })
}
export function selectCover() {
  const x0 = 70,
    w = 140,
    x1 = x0 + w,
    ic = x1 - 13,
    iy = (i) => 46 + 16 * i + 8
  return cover('Select', [
    `<g class="trace">${vline(x1 + 12, 10, 32, 'thin')}${line(x1, 10, x1 + 16, 10, 'thin')}${line(x1, 32, x1 + 16, 32, 'thin')}${vline(ic, 2, 40, 'axis')}</g>`,
    box(x0, 21, w, 22, 5, 'part'),
    bar(x0 + 10, 21, 64, 4, 'bar dk'),
    icon(CHEVRON, ic, 21, 13, 'tick ink'),
    `<rect class="part" x="${x0}" y="40" width="${w}" height="56" rx="5"/>`,
    bar(x0 + 10, iy(0), 50, 3.5),
    box(x0 + 3, iy(1), w - 6, 16, 3, 'tint'),
    bar(x0 + 10, iy(1), 70, 3.5, 'bar dk'),
    icon(CHECK, x1 - 13, iy(1), 12, 'tick'),
    bar(x0 + 10, iy(2), 40, 3.5),
  ])
}

// ── Dialog: Backdrop behind, Popup max-w-md rounded-xl p-6 with Title, Description, Close ────
export function dialogDrawing() {
  const S = 0.75,
    x0 = 64,
    w = 448 * S,
    x1 = x0 + w,
    pad = 24 * S,
    cs = 28 * S,
    cx = x1 - 16 * S - cs / 2
  const pt = 136,
    ph = 129,
    pb = pt + ph
  return frame({
    name: 'Dialog',
    total: 9,
    scale: 0.75,
    parts: [
      ['Close', 'top-4 · right-4'],
      ['Title', 'font-medium'],
      ['Description', 'text-muted'],
      ['Popup', 'max-w-md · p-6'],
      ['Backdrop', 'bg-black/10'],
    ],
    body: [
      HATCH,
      vline(cx, 10, pt + 34, 'axis'),
      box(cx - cs / 2, 26, cs, cs, 4, 'part'),
      icon(XMARK, cx, 26, 12, 'tick ink'),
      bar(x0 + pad, 52, 150, 8, 'bar dk'),
      bar(x0 + pad, 76, 260, 6),
      bar(x0 + pad, 88, 190, 6),
      `<rect class="hatchbox" x="32" y="108" width="400" height="184" rx="3"/>`,
      `<rect class="part" x="${x0}" y="${pt}" width="${f(w)}" height="${ph}" rx="${14 * S}"/>`,
      box(cx - cs / 2, pt + 16 * S + cs / 2, cs, cs, 4, 'thin dashed'),
      box(x0 + pad, pt + pad + 6, 150, 12, 2, 'thin dashed'),
      box(x0 + pad, pt + pad + 34, 260, 28, 2, 'thin dashed'),
      box(x1 - pad - 128, pb - pad - 13, 60, 26, 6, 'part'),
      bar(x1 - pad - 112, pb - pad - 13, 28, 4),
      box(x1 - pad - 62, pb - pad - 13, 62, 26, 6, 'part fw'),
      bar(x1 - pad - 46, pb - pad - 13, 30, 4, 'bar w'),
      vline(x0, pt - 8, 316, 'axis'),
      vline(x1, pt - 8, 316, 'axis'),
      line(x0, 310, x1, 310, 'thin'),
      ticks(x0, x1, 310),
      `<text class="dim" x="${f((x0 + x1) / 2)}" y="306">448</text>`,
    ],
    bals: [
      [1, cx + cs / 2, 26],
      [2, x0 + pad + 150, 52],
      [3, x0 + pad + 260, 76],
      [4, x1, pt + 14],
      [5, 432, 276],
    ],
  })
}
export function dialogCover() {
  const x0 = 62,
    w = 156,
    x1 = x0 + w,
    t = 10,
    b = 90
  return cover('Dialog', [
    HATCH,
    `<rect class="hatchbox" x="14" y="2" width="252" height="96" rx="3"/>`,
    `<rect class="part" x="${x0}" y="${t}" width="${w}" height="${b - t}" rx="7"/>`,
    bar(x0 + 12, t + 15, 64, 5.5, 'bar dk'),
    icon(XMARK, x1 - 13, t + 13, 10, 'tick ink'),
    bar(x0 + 12, t + 29, 124, 4),
    bar(x0 + 12, t + 37, 92, 4),
    box(x1 - 88, b - 15, 38, 15, 4, 'part'),
    box(x1 - 46, b - 15, 36, 15, 4, 'part fw'),
  ])
}

export const SHEETS_CSS = `
.dw .bar { fill: var(--muted2); opacity: .4; stroke: none; }
.dw .bar.dk { opacity: .85; fill: var(--fg2); }
.dw .bar.w { fill: #fff; opacity: .9; }
.dw .part.muted { fill: color-mix(in oklab, var(--fg) 7%, var(--bg)); }
.dw .tint { fill: color-mix(in oklab, var(--fw, var(--fg)) 16%, var(--bg)); stroke: none; }
.dw .tick { fill: none; stroke: var(--fw, var(--fg)); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.dw .tick.ink { stroke: var(--fg2); }
.dw .tick.w { stroke: #fff; }
.dw .tick.thick { stroke-width: 5; }
.dw .tick.heavy { stroke-width: 5.5; }
.dw .ghost { fill: none; stroke: rgb(255 255 255 / .8); stroke-width: .9; stroke-dasharray: 4 3; }
.dw .dim[text-anchor=start] { text-anchor: start; } .dw .dim[text-anchor=end] { text-anchor: end; }
.dw .hl { stroke: var(--line-strong); stroke-width: .8; }
.dw .hatchbox { fill: url(#hx); stroke: var(--muted2); stroke-width: .6; }
.dw.cvr .tick { stroke-width: 2; }
.dw.cvr .tick.heavy { stroke-width: 5.5; }
`

// ════ batch 2 ══════════════════════════════════════════════════════════════════════════════
const text = (x, y, s, cls, size) =>
  `<text class="${cls}" x="${f(x)}" y="${f(y)}"${size ? ` style="font-size:${size}px"` : ''}>${s}</text>`

// ── Radio: Root size-4 rounded-full (checked bg-primary), Indicator size-2 dot ──────────────
export function radioDrawing() {
  const S = 7,
    cx = 240,
    iy = 70,
    ry = 206,
    R = 8 * S,
    r = 4 * S
  return frame({
    name: 'Radio',
    total: 2,
    scale: 7,
    parts: [
      ['Indicator', 'size-2 · rounded-full'],
      ['Root', 'size-4 · rounded-full'],
    ],
    body: [
      vline(cx, iy - r - 12, ry + R + 10, 'axis'),
      line(cx - R - 14, ry, cx + R + 14, ry, 'axis'),
      circle(cx, iy, r, 'part'),
      circle(cx, ry, R, 'part fw'),
      circle(cx, ry, r, 'ghost'),
      dimH(cx - R, cx + R, 298, ry + R + 2, '16'),
      `<text class="dim" text-anchor="start" x="${f(cx + r + 4)}" y="${f(iy - r)}">Ø8</text>`,
    ],
    bals: [
      [1, cx + r, iy],
      [2, cx + R, ry],
    ],
  })
}
export function radioCover() {
  const cx = 140,
    y = 45,
    R = 34
  return cover('Radio', [
    vline(cx, 2, 98, 'axis'),
    line(84, y, 196, y, 'axis'),
    `<g class="trace">${vline(cx - R, y, 96, 'thin')}${vline(cx + R, y, 96, 'thin')}${line(cx - R, 92, cx + R, 92, 'thin')}${ticks(cx - R, cx + R, 92)}</g>`,
    circle(cx, y, R, 'part fw'),
    circle(cx, y, 13, 'dotw'),
  ])
}

// ── Toggle: one part, h-9 min-w-9 px-2.5, drawn off and pressed ─────────────────────────────
export function toggleDrawing() {
  const S = 4,
    s = 36 * S,
    y = 150,
    a = 70,
    b = 262
  return frame({
    name: 'Toggle',
    total: 1,
    scale: 4,
    parts: [['Toggle', 'h-9 · min-w-9 · px-2.5']],
    body: [
      vline(a + s / 2, 60, y + s / 2 + 8, 'axis'),
      vline(b + s / 2, 60, y + s / 2 + 8, 'axis'),
      box(a, y, s, s, 24, 'part'),
      text(a + s / 2, y + 22, 'B', 'glyph', 64),
      box(b, y, s, s, 24, 'part tintp'),
      text(b + s / 2, y + 22, 'B', 'glyph fw', 64),
      text(a + s / 2, y + s / 2 + 22, 'aria-pressed=false', 'dim'),
      text(b + s / 2, y + s / 2 + 22, 'aria-pressed=true', 'dim'),
      dimV(a - 22, y - s / 2, y + s / 2, a - 4, '36'),
      dimH(a, a + s, 290, y + s / 2 + 30, '36'),
    ],
    bals: [[1, b + s, y]],
  })
}
export function toggleCover() {
  const s = 54,
    y = 44,
    a = 76,
    b = 150
  return cover('Toggle', [
    `<g class="trace">${vline(b, y + s / 2, 96, 'thin')}${vline(b + s, y + s / 2, 96, 'thin')}${line(b, 90, b + s, 90, 'thin')}${ticks(b, b + s, 90)}</g>`,
    box(a, y, s, s, 9, 'part'),
    text(a + s / 2, y + 9, 'B', 'glyph', 26),
    box(b, y, s, s, 9, 'part tintp'),
    text(b + s / 2, y + 9, 'B', 'glyph fw', 26),
  ])
}

// ── Button: one part, h-9 px-2.5, default variant bg-primary ────────────────────────────────
export function buttonDrawing() {
  const S = 3,
    px = 10 * S,
    lw = 56 * S,
    w = 2 * px + lw,
    h = 36 * S,
    x0 = 110,
    x1 = x0 + w,
    y = 160
  const t = y - h / 2 - 22
  return frame({
    name: 'Button',
    total: 1,
    scale: 3,
    parts: [['Button', 'h-9 · px-2.5 · bg-primary']],
    body: [
      ...[x0, x0 + px, x1 - px, x1].map((x) => vline(x, t - 4, y - h / 2 - 2, 'thin')),
      line(x0, t, x1, t, 'thin'),
      ticks(x0, x0 + px, t),
      ticks(x1 - px, x1, t),
      text(x0 + px / 2, t - 5, '10', 'dim'),
      text((x0 + x1) / 2, t - 5, 'label', 'dim'),
      text(x1 - px / 2, t - 5, '10', 'dim'),
      vline(x0 + px, y - h / 2, y + h / 2, 'thin dashed'),
      vline(x1 - px, y - h / 2, y + h / 2, 'thin dashed'),
      box(x0, y, w, h, 18, 'part fw'),
      text((x0 + x1) / 2, y + 14, 'Button', 'glyph w', 40),
      dimV(x0 - 22, y - h / 2, y + h / 2, x0 - 4, '36'),
    ],
    bals: [[1, x1, y]],
  })
}
export function buttonCover() {
  const w = 116,
    h = 42,
    x0 = 82,
    x1 = x0 + w,
    y = 50,
    p = 15
  return cover('Button', [
    `<g class="trace">${[x0, x0 + p, x1 - p, x1].map((x) => vline(x, 10, y - h / 2, 'thin')).join('')}${line(x0, 14, x1, 14, 'thin')}${ticks(x0, x0 + p, 14)}${ticks(x1 - p, x1, 14)}</g>`,
    box(x0, y, w, h, 8, 'part fw'),
    text((x0 + x1) / 2, y + 6, 'Button', 'glyph w', 17),
  ])
}

// ── Input: one part, h-9 w-full px-2.5 rounded-md, focus ring-3 ─────────────────────────────
export function inputDrawing() {
  const S = 1.6,
    x0 = 56,
    w = 240 * S,
    x1 = x0 + w,
    h = 36 * S,
    y = 150,
    px = 10 * S
  return frame({
    name: 'Input',
    total: 1,
    scale: 1.6,
    parts: [['Input', 'h-9 · px-2.5 · rounded-md']],
    body: [
      `<rect class="ring" x="${f(x0 - 2.4)}" y="${f(y - h / 2 - 2.4)}" width="${f(w + 4.8)}" height="${f(h + 4.8)}" rx="12" style="stroke-width:4.8"/>`,
      box(x0, y, w, h, 9.6, 'part'),
      vline(x0 + px, y - h / 2, y + h / 2, 'thin dashed'),
      bar(x0 + px, y, 132, 8, 'bar dk'),
      `<path class="caret" d="M${f(x0 + px + 140)} ${y - 13}V${y + 13}"/>`,
      text(x1, y - h / 2 - 10, 'ring-3 · ring/50', 'dim end'),
      dimV(x0 - 22, y - h / 2, y + h / 2, x0 - 4, '36'),
      dimH(x0, x1, 240, y + h / 2 + 4, '240'),
      text(x0 + px / 2, y + h / 2 + 14, '10', 'dim'),
    ],
    bals: [[1, x1 + 2.4, y]],
  })
}
export function inputCover() {
  const x0 = 50,
    w = 180,
    x1 = x0 + w,
    h = 34,
    y = 48
  return cover('Input', [
    `<g class="trace">${vline(x1 + 14, y - h / 2, y + h / 2, 'thin')}${line(x1 + 4, y - h / 2, x1 + 18, y - h / 2, 'thin')}${line(x1 + 4, y + h / 2, x1 + 18, y + h / 2, 'thin')}</g>`,
    `<rect class="ring" x="${x0 - 3}" y="${y - h / 2 - 3}" width="${w + 6}" height="${h + 6}" rx="9" style="stroke-width:3.5"/>`,
    box(x0, y, w, h, 6, 'part'),
    bar(x0 + 12, y, 74, 5, 'bar dk'),
    `<path class="caret" d="M${x0 + 92} ${y - 8}V${y + 8}"/>`,
  ])
}

// ── Clipboard: Label, a read-only Input, the Trigger with its Indicator, a status region ────
const copyGlyph = (cx, cy, s, cls) =>
  `<rect class="${cls}" x="${f(cx - s * 0.35)}" y="${f(cy - s * 0.65)}" width="${f(s)}" height="${f(s)}" rx="${f(s * 0.18)}" style="fill:none"/>` +
  `<path class="${cls}" style="fill:none" d="M${f(cx - s * 0.65)} ${f(cy + s * 0.05)}V${f(cy + s * 0.5)}Q${f(cx - s * 0.65)} ${f(cy + s * 0.65)} ${f(cx - s * 0.5)} ${f(cy + s * 0.65)}H${f(cx + s * 0.05)}"/>`
const checkGlyph = (cx, cy, s, cls) =>
  `<path class="${cls}" style="fill:none" d="M${f(cx - s * 0.5)} ${f(cy)}L${f(cx - s * 0.15)} ${f(cy + s * 0.35)}L${f(cx + s * 0.5)} ${f(cy - s * 0.35)}"/>`
export function clipboardDrawing() {
  const S = 1.6,
    x0 = 56,
    iw = 200 * S,
    bw = 36 * S,
    h = 36 * S,
    x1 = x0 + iw + 8 * S + bw,
    tx = x0 + iw + 8 * S
  const R = { label: 36, input: 92, trigger: 160, ind: 220, root: 276 }
  return frame({
    name: 'Clipboard',
    total: 6,
    scale: S,
    parts: [
      ['Label', 'text-sm · font-medium'],
      ['Input', 'h-9 · readonly · truncate'],
      ['Trigger', 'size-9 · button'],
      ['Indicator', 'aria-hidden · data-copied'],
      ['Root', 'flex · gap-2 · status'],
    ],
    body: [
      vline(tx, R.input - 20, R.root + 18, 'axis'),
      vline(x1, R.input - 20, R.root + 18, 'axis'),
      vline(x0, R.label - 8, R.root + 18, 'axis'),
      bar(x0, R.label, 96, 8, 'bar dk'),
      box(x0, R.input, iw, h, 9.6, 'part'),
      bar(x0 + 16, R.input, 190, 8, 'bar'),
      box(tx, R.trigger, bw, h, 9.6, 'part'),
      copyGlyph(tx + bw / 2, R.trigger, 18, 'ink'),
      copyGlyph(tx + bw / 2 - 30, R.ind, 14, 'ink'),
      checkGlyph(tx + bw / 2 + 10, R.ind, 16, 'tick thick'),
      text(tx + bw / 2 - 30, R.ind + 22, 'idle', 'dim'),
      text(tx + bw / 2 + 10, R.ind + 22, 'copied', 'dim'),
      box(x0 - 10, R.root, x1 - x0 + 20, 52, 4, 'part'),
      box(x0, R.root - 6, iw, 26, 3, 'thin dashed'),
      box(tx, R.root - 6, bw, 26, 3, 'thin dashed'),
      `<rect class="thin dashed" x="${f(x0)}" y="${R.root + 13}" width="60" height="5" rx="1"/>`,
      dimH(tx, x1, R.trigger + h / 2 + 12, R.trigger + h / 2 + 2, '36'),
    ],
    bals: [
      [1, x0 + 96, R.label],
      [2, x0 + iw, R.input],
      [3, x1, R.trigger],
      [4, tx + bw / 2 + 18, R.ind - 6, R.ind],
      [5, x1 + 10, R.root],
    ],
  })
}
export function clipboardCover() {
  const x0 = 46,
    w = 150,
    h = 34,
    y = 50,
    tx = x0 + w + 8
  return cover('Clipboard', [
    `<g class="trace">${vline(tx, 8, 92, 'thin')}${vline(tx + h, 8, 92, 'thin')}</g>`,
    box(x0, y, w, h, 6, 'part'),
    bar(x0 + 12, y, 96, 5, 'bar'),
    box(tx, y, h, h, 6, 'part fw'),
    checkGlyph(tx + h / 2, y, 14, 'ink').replace(
      'style="fill:none"',
      'style="fill:none;stroke:#fff;stroke-width:2.6"',
    ),
  ])
}

// ── QR Code: Root, an svg Frame with the quiet zone, the Pattern path, an Overlay, a DownloadTrigger ──
const QR_MODULES = [
  '111111100001101111111',
  '100000101111001000001',
  '101110100000101011101',
  '101110100111001011101',
  '101110101100101011101',
  '100000100111001000001',
  '111111101010101111111',
  '000000000110100000000',
  '101010100110000010010',
  '100111010101100111001',
  '111100111111101110011',
  '010010010100100100010',
  '100110101011000110001',
  '000000001001100010101',
  '111111100101111111011',
  '100000100100100010011',
  '101110101011010010010',
  '101110100111100110010',
  '101110101011100110101',
  '100000100101100000010',
  '111111101100100111011',
]
const qrPattern = (x0, y0, u) =>
  `<path style="fill:var(--fg);stroke:none;shape-rendering:crispEdges" d="${QR_MODULES.flatMap(
    (row, y) =>
      [...row.matchAll(/1+/g)].map(
        (m) =>
          `M${f(x0 + m.index * u)} ${f(y0 + y * u)}h${f(m[0].length * u)}v${f(u)}h${f(-m[0].length * u)}z`,
      ),
  ).join('')}"/>`
const downloadGlyph = (cx, cy, s) =>
  `<path class="ink" style="fill:none" d="M${f(cx)} ${f(cy - s * 0.5)}V${f(cy + s * 0.2)}M${f(cx - s * 0.3)} ${f(cy - s * 0.1)}L${f(cx)} ${f(cy + s * 0.2)}L${f(cx + s * 0.3)} ${f(cy - s * 0.1)}M${f(cx - s * 0.5)} ${f(cy + s * 0.5)}H${f(cx + s * 0.5)}"/>`
export function qrCodeDrawing() {
  const u = 6,
    q = 4,
    n = 21 + 2 * q,
    x0 = 150,
    y0 = 20,
    w = n * u,
    x1 = x0 + w,
    px = x0 + q * u,
    py = y0 + q * u,
    cx = x0 + w / 2,
    cy = y0 + w / 2,
    ov = 5 * u,
    ty = y1() + 36,
    tw = 132,
    th = 36
  function y1() {
    return y0 + w
  }
  return frame({
    name: 'QR Code',
    total: 5,
    scale: 1.6,
    parts: [
      ['Frame', 'svg · role=img · viewBox'],
      ['Pattern', 'path · currentColor'],
      ['Overlay', 'centered · aria-hidden'],
      ['DownloadTrigger', 'button · PNG or SVG'],
      ['Root', 'flex-col · gap-3'],
    ],
    body: [
      vline(cx, y0 - 8, ty + th / 2 + 12, 'axis'),
      box(x0, cy, w, w, 2, 'part'),
      box(px, cy, 21 * u, 21 * u, 0, 'thin dashed'),
      qrPattern(px, py, u),
      box(cx - ov / 2, cy, ov, ov, 4, 'part'),
      dimV(x0 - 22, y0, y0 + w, x0 - 4, '29'),
      dimH(x0, px, y0 + w + 11, y0 + w + 2, '4'),
      box(cx - tw / 2, ty, tw, th, 8, 'part'),
      downloadGlyph(cx - 38, ty, 14),
      bar(cx - 24, ty, 62, 6, 'bar dk'),
      box(
        x0 - 14,
        (y0 - 14 + ty + th / 2 + 10) / 2,
        w + 28,
        ty + th / 2 + 10 - (y0 - 14),
        4,
        'thin dashed',
      ),
    ],
    bals: [
      [1, x1, y0 + 16, 40],
      [2, px + 21 * u, py + 3.5 * u, 92],
      [3, cx + ov / 2, cy, 144],
      [4, cx + tw / 2, ty, 196],
      [5, x1 + 14, ty + th / 2 + 10, 248],
    ],
  })
}
export function qrCodeCover() {
  const u = 3,
    s = 21 * u,
    x0 = 140 - s / 2,
    y0 = 50 - s / 2
  return cover('QR Code', [
    `<g class="trace">${vline(x0 - 12, y0, y0 + s, 'thin')}${vline(x0 + s + 12, y0, y0 + s, 'thin')}</g>`,
    qrPattern(x0, y0, u),
  ])
}

const LUCIDE = {
  play: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z',
  pause:
    'M15 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM6 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
  rotateCcw: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5',
}
const lucide = (d, cx, cy, s, extra = '') =>
  `<path class="ink" style="fill:none;vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-linejoin:round${extra}" transform="translate(${f(cx - s / 2)} ${f(cy - s / 2)}) scale(${f(s / 24)})" d="${LUCIDE[d]}"/>`
export function timerDrawing() {
  const S = 1.6,
    x0 = 56,
    sw = 60,
    lw = 22,
    vw = 4 + sw + lw + sw + 4,
    vh = 36 * S,
    bw = 36 * S,
    x1 = x0 + vw,
    s1 = x0 + 4,
    sx = s1 + sw,
    s2 = sx + lw,
    t2 = x0 + bw + 8 * S
  const R = { label: 30, value: 80, segLabel: 134, hidden: 152, trigger: 196, root: 272 }
  return frame({
    name: 'Timer',
    total: 7,
    scale: S,
    parts: [
      ['Label', 'text-sm · font-medium'],
      ['Value', 'time · role=timer'],
      ['Segment', 'two digits · data-unit'],
      ['Separator', "the locale's ':'"],
      ['SegmentLabel', 'unit word · optional'],
      ['Trigger', 'size-9 · icon button'],
      ['Root', 'flex-wrap · status'],
    ],
    body: [
      vline(x0, R.label - 8, R.root + 20, 'axis'),
      vline(x1, R.value - 36, R.root + 20, 'axis'),
      bar(x0, R.label, 110, 8, 'bar dk'),
      box(x0, R.value, vw, vh, 6, 'part'),
      box(s1, R.value, sw, 44, 4, 'part tintp'),
      text(s1 + sw / 2, R.value + 13, '04', 'val c', 38),
      text(sx + lw / 2, R.value + 11, ':', 'val c', 32),
      box(s2, R.value, sw, 44, 4, 'part tintp'),
      text(s2 + sw / 2, R.value + 13, '59', 'val c', 38),
      `<text class="dim" text-anchor="start" x="226" y="${R.value + 4}">text-4xl · tabular-nums</text>`,
      `<text class="dim" text-anchor="start" x="226" y="${R.value + 16}">data-overtime: −0:05 · text-destructive</text>`,
      dot(sx + lw / 2, R.value + 16),
      vline(sx + lw / 2, R.value + 16, 114, 'thin'),
      box(s1, R.segLabel, sw, 14, 2, 'thin dashed'),
      text(s1 + sw / 2, R.segLabel + 2.5, 'minutes', 'dim'),
      box(s2, R.segLabel, sw, 14, 2, 'thin dashed'),
      text(s2 + sw / 2, R.segLabel + 2.5, 'seconds', 'dim'),
      box(x0, R.hidden, 384, 16, 3, 'thin dashed'),
      text(
        x0 + 8,
        R.hidden + 2.5,
        'visually hidden · "4 minutes, 59 seconds" · aria-live off',
        'tn',
      ),
      box(x0, R.trigger, bw, bw, 9.6, 'part'),
      lucide('pause', x0 + bw / 2, R.trigger, 25.6),
      box(t2, R.trigger, bw, bw, 9.6, 'part'),
      lucide('rotateCcw', t2 + bw / 2, R.trigger, 25.6),
      dimH(x0, x0 + bw, R.trigger + bw / 2 + 12, R.trigger + bw / 2 + 2, '36'),
      lucide('play', 266, R.trigger, 16),
      lucide('pause', 336, R.trigger, 16),
      lucide('rotateCcw', 400, R.trigger, 16),
      text(266, R.trigger + 22, 'idle · paused', 'dim'),
      text(336, R.trigger + 22, 'running', 'dim'),
      text(400, R.trigger + 22, 'completed', 'dim'),
      text(336, R.trigger + 36, 'toggle, by status', 'dim'),
      box(x0 - 10, R.root, vw + 20, 56, 4, 'part'),
      `<rect class="thin dashed" x="${f(x0)}" y="${R.root - 21}" width="60" height="5" rx="1"/>`,
      box(x0, R.root - 4, vw, 14, 3, 'thin dashed'),
      box(x0, R.root + 15, 16, 16, 3, 'thin dashed'),
      box(x0 + 20, R.root + 15, 16, 16, 3, 'thin dashed'),
      `<rect class="thin dashed" x="${f(x0 + 44)}" y="${R.root + 13}" width="40" height="5" rx="1"/>`,
    ],
    bals: [
      [1, x0 + 110, R.label],
      [2, x1, R.value - 18, 62],
      [3, s2 + sw, R.value + 8, 88],
      [4, sx + lw / 2, 114],
      [5, s2 + sw, R.segLabel, 140],
      [6, t2 + bw, R.trigger - 20, 196],
      [7, x1 + 10, R.root, 250],
    ],
  })
}
export function timerCover() {
  const sw = 44,
    lw = 16,
    h = 40,
    y = 50,
    x0 = 50,
    s2 = x0 + sw + lw,
    tx = s2 + sw + 18,
    b = 30
  return cover('Timer', [
    `<g class="trace">${vline(x0, 8, 92, 'thin')}${vline(s2 + sw, 8, 92, 'thin')}</g>`,
    box(x0, y, sw, h, 5, 'part'),
    text(x0 + sw / 2, y + 10, '04', 'val c', 28),
    text(x0 + sw + lw / 2, y + 8, ':', 'val c', 24),
    box(s2, y, sw, h, 5, 'part'),
    text(s2 + sw / 2, y + 10, '59', 'val c', 28),
    box(tx, y, b, b, 6, 'part fw'),
    lucide('pause', tx + b / 2, y, 16, ';stroke:#fff;stroke-width:1.8'),
    box(tx + b + 8, y, b, b, 6, 'part'),
    lucide('rotateCcw', tx + b + 8 + b / 2, y, 16, ';stroke-width:1.4'),
  ])
}

export function marqueeDrawing() {
  const S = 1.25,
    x0 = 56,
    b = 32 * S,
    vx0 = x0 + b + 8 * S,
    vx1 = 446,
    vw = vx1 - vx0,
    fade = 32 * S,
    gap = 24 * S,
    iw = 56,
    c0 = vx0 + 10,
    c1 = c0 + 3 * iw + 2 * gap,
    k0 = c1 + gap
  const R = { control: 44, viewport: 114, content: 184, root: 266 }
  const items = (x, y, cls) =>
    [0, 1, 2].map((i) => box(x + 6 + i * (iw + gap) - 6, y, iw - 12, 18, 3, cls))
  return frame({
    name: 'Marquee',
    total: 4,
    scale: S,
    parts: [
      ['PlayControl', 'icon-sm · Pause, Play'],
      ['Viewport', 'clip · gap-6 · fade 2rem'],
      ['Content', 'original · copies hidden'],
      ['Root', 'role marquee · not live'],
    ],
    body: [
      HATCH,
      vline(x0, R.control - 28, R.root + 22, 'axis'),
      vline(vx0, R.viewport - 30, R.root + 22, 'axis'),
      box(x0, R.control, b, b, 7.5, 'part'),
      lucide('pause', x0 + b / 2, R.control, 20),
      dimH(x0, x0 + b, R.control + b / 2 + 12, R.control + b / 2 + 2, '32'),
      lucide('pause', 160, R.control - 4, 16),
      lucide('play', 222, R.control - 4, 16),
      text(160, R.control + 16, 'playing', 'dim'),
      text(222, R.control + 16, 'otherwise', 'dim'),
      `<text class="dim" text-anchor="start" x="262" y="${R.control - 1}">"Pause scrolling" · "Start scrolling"</text>`,
      `<text class="dim" text-anchor="start" x="262" y="${R.control + 11}">aria-disabled: nothing overflows</text>`,
      box(vx0, R.viewport, vw, 44, 4, 'part'),
      ...items(c0, R.viewport, 'part tintp'),
      box(k0, R.viewport, iw - 12, 18, 3, 'thin dashed'),
      `<rect class="hatchbox" x="${f(vx0)}" y="${f(R.viewport - 22)}" width="${f(fade)}" height="44"/>`,
      `<rect class="hatchbox" x="${f(vx1 - fade)}" y="${f(R.viewport - 22)}" width="${f(fade)}" height="44"/>`,
      dimH(vx0, vx0 + fade, R.viewport - 30, R.viewport - 24, '32'),
      dimH(vx1 - fade, vx1, R.viewport - 30, R.viewport - 24, '32'),
      text(vx0 + vw / 2, R.viewport + 34, 'mask-image · linear fade at both inline ends', 'dim'),
      box(c0 - 6, R.content, c1 - c0 + 12, 32, 4, 'part'),
      ...items(c0, R.content, 'part tintp'),
      box(k0 - 6, R.content, vx1 - k0 + 6, 32, 4, 'thin dashed'),
      box(k0, R.content, iw - 12, 18, 3, 'thin dashed'),
      dimH(c1 + 6, k0 - 6, R.content - 24, R.content - 18, '24'),
      path(
        `M${f(c1 - 20)} ${f(R.content - 26)}H${f(c0 + 40)}M${f(c0 + 46)} ${f(R.content - 30)}L${f(c0 + 40)} ${f(R.content - 26)}L${f(c0 + 46)} ${f(R.content - 22)}`,
        'thin',
      ),
      text((c0 + c1) / 2, R.content + 28, 'data-index 0 · linear · --marquee-duration', 'dim'),
      text((k0 + vx1) / 2, R.content + 28, 'aria-hidden', 'dim'),
      text((k0 + vx1) / 2, R.content + 38, 'tabindex -1', 'dim'),
      box(x0 - 10, R.root, vx1 - x0 + 20, 52, 4, 'part'),
      box(x0, R.root, b, b, 6, 'thin dashed'),
      box(vx0, R.root, vw, b, 3, 'thin dashed'),
      text(vx0 + 8, R.root + 2.5, 'role="marquee" · aria-live off · labelled by the app', 'tn'),
      `<text class="dim" text-anchor="start" x="${f(x0 - 10)}" y="${R.root + 38}">relative flex items-center gap-2</text>`,
    ],
    bals: [
      [1, x0 + b, R.control - b / 2 + 4, 30],
      [2, vx1, R.viewport + 10, 92],
      [3, vx1, R.content, 154],
      [4, vx1 + 10, R.root, 216],
    ],
  })
}
export function marqueeCover() {
  const x0 = 30,
    b = 30,
    y = 50,
    vx0 = 72,
    vx1 = 250,
    w = 36,
    g = 12
  return cover('Marquee', [
    HATCH,
    `<g class="trace">${vline(vx0, 8, 92, 'thin')}${vline(vx1, 8, 92, 'thin')}</g>`,
    box(x0, y, b, b, 6, 'part fw'),
    lucide('pause', x0 + b / 2, y, 16, ';stroke:#fff;stroke-width:1.8'),
    box(vx0, y, vx1 - vx0, 40, 5, 'part'),
    ...[0, 1, 2].map((i) => box(vx0 + 12 + i * (w + g), y, w, 18, 3, 'part tintp')),
    box(vx0 + 12 + 3 * (w + g), y, vx1 - 8 - (vx0 + 12 + 3 * (w + g)), 18, 3, 'thin dashed'),
    `<rect class="hatchbox" x="${vx0}" y="${y - 20}" width="20" height="40"/>`,
    `<rect class="hatchbox" x="${vx1 - 20}" y="${y - 20}" width="20" height="40"/>`,
  ])
}

export function agentAvatarDrawing() {
  const S = 1.25,
    x0 = 56,
    w = 330,
    cx = x0 + w / 2
  const R = { face: 74, status: 168, root: 244 }
  const dots = (y, rows) =>
    Array.from({ length: rows }, (_, r) =>
      Array.from({ length: 11 }, (_, c) =>
        (r + c) % 3 === 0 || r === 1 ? dot(cx - 100 + c * 20, y - 20 + r * 20) : '',
      ).join(''),
    ).join('')
  return frame({
    name: 'AgentAvatar',
    total: 3,
    scale: S,
    parts: [
      ['Face', 'canvas · aria-hidden'],
      ['Status', 'polite · atomic'],
      ['Root', 'role img · named'],
    ],
    body: [
      HATCH,
      vline(x0, 20, R.root + 36, 'axis'),
      vline(x0 + w, 20, R.root + 36, 'axis'),
      box(x0 + 60, R.face, w - 120, 90, 14, 'part'),
      dots(R.face, 3),
      text(cx, R.face + 62, 'dots drawn in --agent-avatar-color or the CSS color', 'dim'),
      box(x0 + 60, R.status, w - 120, 22, 4, 'thin dashed'),
      text(cx, R.status + 4, 'role="status" · aria-live polite · empty until a state holds', 'tn'),
      box(x0 - 10, R.root, w + 20, 60, 6, 'part'),
      text(cx, R.root + 2, 'role="img" · aria-label "Researcher is thinking"', 'tn'),
      text(cx, R.root + 18, 'data-state · data-motion', 'dim'),
    ],
    bals: [
      [1, x0 + w - 60, R.face, 74],
      [2, x0 + w - 60, R.status, 168],
      [3, x0 + w + 10, R.root, 244],
    ],
  })
}
export function agentAvatarCover() {
  const x = 90,
    y = 50
  return cover('AgentAvatar', [
    HATCH,
    box(x, y, 100, 56, 10, 'part'),
    ...[0, 1, 2, 3, 4].map((i) => dot(x + 20 + i * 15, y - 6)),
    ...[1, 2, 3].map((i) => dot(x + 20 + i * 15, y + 10)),
    box(x + 10, y + 36, 80, 8, 3, 'thin dashed'),
  ])
}

// ── Scheduler: Root role group, the Heading and the navigation buttons over a week time grid
// (Grid role grid, HeaderCells, RowHeaders on the hour, Slots as gridcells); Events placed by
// their CSS variables, two of them overlapping in two columns, a ResizeHandle on an end ────────
function schedulerGrid({ gx, top, cw, rh, rows, days, hh, corner }) {
  const out = []
  const colX = (c) => gx + corner + c * cw
  const rowY = (r) => top + hh + r * rh
  const x1 = colX(days)
  out.push(line(gx, top + hh, x1, top + hh, 'ink'))
  for (let r = 1; r < rows; r++) out.push(line(gx + corner, rowY(r), x1, rowY(r), 'thin'))
  for (let c = 0; c < days; c++) out.push(vline(colX(c), top, rowY(rows), 'thin'))
  return { out, colX, rowY, x1, bottom: rowY(rows) }
}
export function schedulerDrawing() {
  const x0 = 56,
    gx = 66,
    corner = 40,
    cw = 56,
    rh = 22,
    rows = 8,
    days = 5,
    hh = 26,
    top = 66,
    yHead = 38
  const g = schedulerGrid({ gx, top, cw, rh, rows, days, hh, corner })
  const x1 = g.x1 + 10
  // the Event box of a segment: column c, rows from r for span, column k of n
  const ev = (c, r, span, k, n, cls) =>
    rect(g.colX(c) + 2 + ((cw - 4) * k) / n, g.rowY(r) + 1, (cw - 4) / n - 1, span * rh - 2, 3, cls)
  const body = [
    HATCH,
    vline(x0, 16, 304, 'axis'),
    vline(x1, 16, 304, 'axis'),
    rect(x0, 20, x1 - x0, g.bottom + 12 - 20, 6, 'part'),
    // PrevButton, TodayButton, NextButton and the Heading (aria-live)
    cbox(gx + 12, yHead, 24, 24, 5, 'thin'),
    icon(CHEVRON_L, gx + 12, yHead, 12, 'tick ink'),
    cbox(gx + 52, yHead, 44, 24, 5, 'thin'),
    bar(gx + 52, yHead, 24, 3.5, 'bar dk'),
    cbox(gx + 92, yHead, 24, 24, 5, 'thin'),
    icon(CHEVRON_R, gx + 92, yHead, 12, 'tick ink'),
    bar(gx + 116, yHead, 120, 5, 'bar dk'),
    rect(gx, top, g.x1 - gx, g.bottom - top, 3, 'thin dashed'),
    ...g.out,
  ]
  // HeaderCells: the short weekday and the day; today (column 1) marked
  for (let c = 0; c < days; c++)
    body.push(bar(g.colX(c) + cw / 2 - 11, top + hh / 2, 22, 3.5, c === 1 ? 'bar fwb' : 'bar dk'))
  // RowHeaders: the time on the first row of each hour only
  for (let r = 0; r < rows; r += 2) body.push(bar(gx + 6, g.rowY(r) + 7, 24, 3))
  body.push(
    // an unavailable stretch: Friday's last two slots
    rect(g.colX(4) + 1, g.rowY(6) + 1, cw - 2, 2 * rh - 2, 2, 'hatchbox'),
    // Design review overlaps Standup (two columns); Lunch alone on Thursday
    ev(1, 1, 3, 0, 2, 'part fw'),
    bar(g.colX(1) + 6, g.rowY(1) + 8, 16, 3, 'bar w'),
    ev(1, 2, 1, 1, 2, 'part tintp'),
    bar(g.colX(1) + cw / 2 + 3, g.rowY(2) + 8, 14, 3, 'bar dk'),
    ev(3, 5, 2, 0, 1, 'part tintp'),
    bar(g.colX(3) + 6, g.rowY(5) + 8, 22, 3, 'bar dk'),
    // the ResizeHandle at Design review's end, shown on hover or focus
    bar(g.colX(1) + 2 + (cw - 4) / 4 - 0.5, g.rowY(4) - 4, 12, 3, 'bar w'),
    // the NowIndicator across today's column
    rect(g.colX(1), g.rowY(5) + 9, cw, 1.4, 0, 'part fw'),
    `<circle class="part fw" cx="${f(g.colX(1))}" cy="${f(g.rowY(5) + 9.7)}" r="2.4"/>`,
    // one Slot, the roving tab stop
    rect(g.colX(2) + 1, g.rowY(3) + 1, cw - 2, rh - 2, 2, 'ring fwline'),
    dimH(g.colX(0), g.colX(days), g.bottom + 24, g.bottom + 2, `${days} × ${cw}`),
    dimV(x0 - 16, g.rowY(0), g.rowY(1), gx + 4, `${rh}`),
    text(
      (g.colX(0) + g.colX(days)) / 2,
      g.bottom + 38,
      '--scheduler-event-offset · span · column / columns',
      'dim',
    ),
  )
  return frame({
    name: 'Scheduler',
    total: 22,
    scale: 1,
    rowH: 20.5,
    parts: [
      ['Root', 'role group · status'],
      ['Heading', 'aria-live polite'],
      ['Prev/NextButton', 'steps the range'],
      ['Grid', 'role grid'],
      ['HeaderCell', 'columnheader · abbr'],
      ['Slot', 'gridcell, roving tab stop'],
      ['Event', 'role button · 4 CSS vars'],
      ['ResizeHandle', 'edge · aria-pressed'],
    ],
    body,
    bals: [
      [1, x1, 26, 40],
      [2, gx + 236, yHead, 62],
      [3, gx + 104, yHead + 8, 84],
      [4, g.x1, top + 6, 106],
      [5, g.colX(4) + cw / 2 + 11, top + hh / 2, 128],
      [6, g.colX(3) - 1, g.rowY(3) + rh / 2, 150],
      [7, g.colX(3) + cw - 2, g.rowY(6), 172],
      [8, g.colX(1) + (cw - 4) / 4 + 14, g.rowY(4) - 2.5, 194],
    ],
  })
}
export function schedulerCover() {
  const x0 = 62,
    x1 = 218,
    gx = x0 + 6,
    corner = 18,
    days = 5,
    cw = (x1 - 6 - gx - corner) / days,
    rh = 8.5,
    rows = 7,
    hh = 10,
    top = 22
  const g = schedulerGrid({ gx, top, cw, rh, rows, days, hh, corner })
  const ev = (c, r, span, k, n, cls) =>
    rect(
      g.colX(c) + 1.5 + ((cw - 3) * k) / n,
      g.rowY(r) + 1,
      (cw - 3) / n - 1,
      span * rh - 2,
      2,
      cls,
    )
  const body = [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 6, x1 - x0, 88, 5, 'part'),
    icon(CHEVRON_L, gx + 5, 14, 8, 'tick ink'),
    icon(CHEVRON_R, gx + 15, 14, 8, 'tick ink'),
    bar(gx + 26, 14, 40, 4, 'bar dk'),
    ...g.out,
  ]
  for (let c = 0; c < days; c++)
    body.push(bar(g.colX(c) + cw / 2 - 5, top + hh / 2, 10, 2.5, c === 1 ? 'bar fwb' : 'bar dk'))
  for (let r = 0; r < rows; r += 2) body.push(bar(gx + 2, g.rowY(r) + 3.5, 10, 2))
  body.push(
    ev(1, 1, 3, 0, 2, 'part fw'),
    ev(1, 2, 1, 1, 2, 'part tintp'),
    ev(3, 4, 2, 0, 1, 'part tintp'),
    rect(g.colX(1), g.rowY(5) + 4, cw, 1, 0, 'part fw'),
  )
  return cover('Scheduler', body)
}

// ── Segment Group: Root h-9 p-[3px] bg-muted, Indicator pill under the checked Item ─────────
const SEGMENTS = [
  ['Day', 56],
  ['Week', 64],
  ['Month', 72],
]
export function segmentGroupDrawing() {
  const S = 1.6,
    x0 = 56,
    p = 3 * S,
    w = (SEGMENTS.reduce((sum, [, iw]) => sum + iw, 0) + 6) * S,
    x1 = x0 + w,
    ih = 30 * S,
    rh = 36 * S,
    r = 6 * S
  const ix = (i) => x0 + p + SEGMENTS.slice(0, i).reduce((sum, [, iw]) => sum + iw * S, 0)
  const iw = (i) => SEGMENTS[i][1] * S
  const R = { item: 52, ind: 144, root: 238 }
  const label = (i, y, on) =>
    `<text class="glyph" x="${f(ix(i) + iw(i) / 2)}" y="${f(y + 5)}" style="font-size:14px${on ? '' : ';opacity:.6'}">${SEGMENTS[i][0]}</text>`
  return frame({
    name: 'Segment Group',
    total: 3,
    scale: S,
    parts: [
      ['Item', 'role radio · px-3'],
      ['Indicator', 'pill · --active-segment-*'],
      ['Root', 'role radiogroup · h-9'],
    ],
    body: [
      vline(ix(1), R.item - ih / 2 - 10, R.root + rh / 2 + 8, 'axis'),
      vline(ix(1) + iw(1), R.item - ih / 2 - 10, R.root + rh / 2 + 8, 'axis'),
      vline(x0, R.ind - 40, R.root + rh / 2 + 8, 'axis'),
      ...[0, 1, 2].map(
        (i) =>
          box(ix(i), R.item, iw(i), ih, r, i === 1 ? 'part' : 'thin dashed') +
          label(i, R.item, i === 1),
      ),
      dimV(x0 - 22, R.item - ih / 2, R.item + ih / 2, ix(0) - 4, '30'),
      `<text class="dim" x="${f(ix(1) + iw(1) / 2)}" y="${f(R.item + ih / 2 + 14)}">aria-checked · data-checked</text>`,
      dimH(x0, ix(1), R.ind - 34, R.ind - 26, 'left 59'),
      dimH(ix(1), ix(1) + iw(1), R.ind - 34, R.ind - ih / 2 - 2, 'width 64'),
      box(ix(1), R.ind, iw(1), ih, r, 'part fw'),
      `<text class="dim" x="${f(ix(1) + iw(1) / 2)}" y="${f(R.ind + ih / 2 + 14)}">border foreground/50 · bg-background · 3 : 1</text>`,
      box(x0, R.root, w, rh, 10 * S, 'part muted'),
      box(ix(1), R.root, iw(1), ih, r, 'thin dashed'),
      ...[0, 1, 2].map((i) => label(i, R.root, i === 1)),
      dimV(x0 - 22, R.root - rh / 2, R.root + rh / 2, x0 - 4, '36'),
      dimH(x0, x1, 304, R.root + rh / 2 + 2, '198'),
    ],
    bals: [
      [1, ix(2) + iw(2), R.item],
      [2, ix(1) + iw(1), R.ind],
      [3, x1, R.root],
    ],
  })
}
export function segmentGroupCover() {
  const x0 = 50,
    w = 180,
    y = 44,
    p = 3,
    k = (w - 2 * p) / SEGMENTS.reduce((sum, [, iw]) => sum + iw, 0)
  const ix = (i) => x0 + p + SEGMENTS.slice(0, i).reduce((sum, [, iw]) => sum + iw * k, 0)
  const iw = (i) => SEGMENTS[i][1] * k
  return cover('Segment Group', [
    box(x0, y, w, 34, 7, 'part muted'),
    box(ix(1), y, iw(1), 28, 5, 'part fw'),
    ...[0, 1, 2].map((i) =>
      text(ix(i) + iw(i) / 2, y + 4.5, SEGMENTS[i][0], i === 1 ? 'glyph w' : 'glyph', 12),
    ),
    `<g class="trace">${vline(ix(1), y + 16, 92, 'thin')}${vline(ix(1) + iw(1), y + 16, 92, 'thin')}${line(ix(1), 84, ix(1) + iw(1), 84, 'thin')}${ticks(ix(1), ix(1) + iw(1), 84)}</g>`,
  ])
}

// ── Progress / Meter: Root flex-wrap gap-3 with Label, Value, Track h-1.5, Indicator ────────
function gaugeDrawing(name, v, scaleTicks) {
  const S = 1.6,
    x0 = 56,
    w = 240 * S,
    x1 = x0 + w,
    th = 6 * S,
    ix = x0 + w * v,
    pct = Math.round(v * 100) + '%'
  const R = { label: 34, value: 62, ind: 112, track: 156, root: 232 }
  return frame({
    name,
    total: 5,
    scale: 1.6,
    parts: [
      ['Label', 'text-sm · font-medium'],
      ['Value', 'ml-auto · tabular-nums'],
      ['Indicator', 'h-full · bg-primary'],
      ['Track', 'h-1.5 · bg-muted'],
      ['Root', 'flex-wrap · gap-3'],
    ],
    body: [
      vline(ix, R.ind - 14, R.root + 20, 'axis'),
      vline(x0, R.ind - 14, R.root + 20, 'axis'),
      vline(x1, R.value + 12, R.root + 20, 'axis'),
      bar(x0, R.label, 110, 8, 'bar dk'),
      text(x1, R.value + 5, pct, 'val'),
      pill(x0, R.ind, ix - x0, th, 'part fw'),
      pill(x0, R.track, w, th, 'part'),
      scaleTicks
        ? [...Array(11)]
            .map((_, i) =>
              vline(x0 + (w * i) / 10, R.track + 9, R.track + (i % 5 ? 14 : 19), 'thin'),
            )
            .join('')
        : '',
      box(x0 - 10, R.root, w + 20, 58, 4, 'part'),
      box(x0, R.root - 13, 112, 14, 2, 'thin dashed'),
      box(x1 - 44, R.root - 13, 44, 14, 2, 'thin dashed'),
      box(x0, R.root + 14, w, 12, 3, 'thin dashed'),
      dimH(x0, x1, 304, R.root + 30, '240'),
      dimV(x0 - 22, R.track - th / 2, R.track + th / 2, x0 - 2, '6'),
    ],
    bals: [
      [1, x0 + 110, R.label],
      [2, x1 + 2, R.value],
    ].concat([
      [3, ix, R.ind],
      [4, x1, R.track],
      [5, x1 + 10, R.root],
    ]),
  })
}
function gaugeCover(name, v, scaleTicks) {
  const x0 = 40,
    w = 200,
    x1 = x0 + w,
    y = 58,
    ix = x0 + w * v
  return cover(name, [
    vline(ix, 6, 94, 'axis'),
    scaleTicks
      ? `<g class="trace">${[...Array(11)].map((_, i) => vline(x0 + (w * i) / 10, y + 9, y + (i % 5 ? 14 : 20), 'thin')).join('')}</g>`
      : `<g class="trace">${vline(x0, y, 92, 'thin')}${vline(x1, y, 92, 'thin')}${line(x0, 88, x1, 88, 'thin')}${ticks(x0, x1, 88)}</g>`,
    bar(x0, 30, 76, 6, 'bar dk'),
    text(x1, 36, Math.round(v * 100) + '%', 'val', 16),
    pill(x0, y, w, 10, 'part'),
    pill(x0, y, ix - x0, 10, 'part fw'),
  ])
}
export const progressDrawing = () => gaugeDrawing('Progress', 0.6, false)
export const progressCover = () => gaugeCover('Progress', 0.6, false)
export const meterDrawing = () => gaugeDrawing('Meter', 0.72, true)
export const meterCover = () => gaugeCover('Meter', 0.72, true)

// ── Angle Slider: a dial, 0 at 12 o'clock and clockwise, the thumb on the rim ─────────────────
const polar = (cx, cy, r, deg) => [
  cx + r * Math.sin((deg * Math.PI) / 180),
  cy - r * Math.cos((deg * Math.PI) / 180),
]
const arcPath = (cx, cy, r, a0, a1) => {
  const [x0, y0] = polar(cx, cy, r, a0),
    [x1, y1] = polar(cx, cy, r, a1)
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`
}
export function angleSliderDrawing() {
  const cx = 250,
    cy = 168,
    R = 92,
    v = 120,
    S = 1.6
  const [tx, ty] = polar(cx, cy, R, v)
  const [nx, ny] = polar(cx, cy, R - 30, v)
  const marks = [...Array(12)].map((_, i) => {
    const a = i * 30,
      [x0, y0] = polar(cx, cy, R - 14, a),
      [x1, y1] = polar(cx, cy, R - (i % 3 ? 20 : 26), a)
    return `<path class="${a <= v ? 'tick' : 'thin'}" d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}"/>`
  })
  return frame({
    name: 'AngleSlider',
    total: 7,
    scale: S,
    parts: [
      ['Label', 'text-sm · font-medium'],
      ['Control', 'size-28 · rounded-full'],
      ['Marker', 'every 30° · data-filled'],
      ['Value', 'tabular-nums · centered'],
      ['Indicator', 'inset-0 · rotate(angle)'],
      ['Thumb', 'size-4 · on the rim'],
      ['Root', 'flex-col · gap-2'],
    ],
    body: [
      vline(cx, cy - R - 16, cy + R + 12, 'axis'),
      `<path class="axis" d="M${f(cx - R - 12)} ${cy}H${f(cx + R + 12)}"/>`,
      bar(cx - 56, 34, 112, 8, 'bar dk'),
      circle(cx, cy, R, 'part'),
      path(arcPath(cx, cy, R, 0, v), 'tick'),
      ...marks,
      `<path class="tick thick" d="M${cx} ${cy}L${f(nx)} ${f(ny)}"/>`,
      circle(cx, cy, 3, 'part fw'),
      text(cx + 22, cy - 22, v + '°', 'val'),
      circle(tx, ty, 8 * S, 'part fw'),
      circle(tx, ty, 8 * S + 5, 'thin dashed'),
      box(cx - R - 28, cy - 14, 2 * R + 56, 2 * R + 112, 4, 'thin dashed'),
    ],
    bals: [
      [1, cx + 56, 34],
      [2, ...polar(cx, cy, R, 30), 80],
      [3, ...polar(cx, cy, R - 20, 60), 114],
      [4, cx + 24, cy - 28, 148],
      [5, ...polar(cx, cy, R - 50, v), 184],
      [6, tx + 13, ty, 220],
      [7, cx + R + 28, 268],
    ],
  })
}
export function angleSliderCover() {
  const cx = 140,
    cy = 52,
    R = 38,
    v = 120
  const [tx, ty] = polar(cx, cy, R, v)
  return cover('AngleSlider', [
    `<g class="trace">${vline(cx, 6, 96, 'thin')}</g>`,
    circle(cx, cy, R, 'part'),
    path(arcPath(cx, cy, R, 0, v), 'tick'),
    `<path class="tick" d="M${cx} ${cy}L${f(polar(cx, cy, R - 12, v)[0])} ${f(polar(cx, cy, R - 12, v)[1])}"/>`,
    circle(tx, ty, 7, 'part fw'),
  ])
}

// ── MeterGroup / ProgressGroup: one track of segments from a running sum, a legend of Items ───
const groupShares = [0.38, 0.22, 0.14]
const groupCls = ['part fw', 'part tintp', 'part muted']
function groupDrawing(name, labels) {
  const S = 1.6,
    x0 = 56,
    w = 240 * S,
    x1 = x0 + w,
    th = 6 * S
  const R = { label: 34, value: 58, ind: 90, track: 124, item: 168, root: 244 }
  const starts = groupShares.map((_, i) => groupShares.slice(0, i).reduce((a, b) => a + b, 0))
  const total = Math.round(groupShares.reduce((a, b) => a + b, 0) * 100) + '%'
  const iw = w / 3
  const items = labels.map((l, i) => {
    const x = x0 + iw * i
    return [
      box(x, R.item, iw - 10, 22, 3, 'part'),
      `<circle class="${groupCls[i]}" cx="${f(x + 10)}" cy="${R.item}" r="4"/>`,
      bar(x + 20, R.item, 44, 6, 'bar dk'),
      text(x + iw - 16, R.item + 4, Math.round(groupShares[i] * 100) + '%', 'val'),
    ].join('')
  })
  return frame({
    name,
    total: 8,
    scale: 1.6,
    rowH: 20,
    parts: [
      ['Label', 'text-sm · font-medium'],
      ['Value', 'ml-auto · tabular-nums'],
      ['Indicator', 'h-full · one per value'],
      ['Track', 'flex · h-1.5 · bg-muted'],
      ['Item', 'flex · gap-1.5 · role'],
      ['ItemLabel', 'text-muted-foreground'],
      ['ItemValue', 'tabular-nums'],
      ['Root', 'flex-wrap · gap-3'],
    ],
    body: [
      ...starts.map((st) => vline(x0 + w * st, R.ind - 14, R.track + 12, 'axis')),
      vline(x0 + w * (starts[2] + groupShares[2]), R.ind - 14, R.track + 12, 'axis'),
      vline(x1, R.value + 12, R.root + 20, 'axis'),
      bar(x0, R.label, 110, 8, 'bar dk'),
      text(x1, R.value + 5, total, 'val'),
      ...groupShares.map((v, i) => box(x0 + w * starts[i], R.ind, w * v, th, 0, groupCls[i])),
      pill(x0, R.track, w, th, 'part'),
      ...items,
      box(x0 - 10, R.root, w + 20, 62, 4, 'part'),
      box(x0, R.root - 17, 112, 12, 2, 'thin dashed'),
      box(x1 - 44, R.root - 17, 44, 12, 2, 'thin dashed'),
      box(x0, R.root, w, 8, 3, 'thin dashed'),
      ...[0, 1, 2].map((i) => box(x0 + iw * i, R.root + 17, iw - 10, 12, 2, 'thin dashed')),
      dimH(x0, x0 + w * groupShares[0], R.ind + 18, R.ind + 8, '38%'),
    ],
    bals: [
      [1, x0 + 110, R.label],
      [2, x1 + 2, R.value],
      [3, x0 + w * (starts[2] + groupShares[2]), R.ind],
      [4, x1, R.track],
      [5, x1 - 10, R.item - 11, R.item - 24],
      [6, x0 + iw * 2 + 64, R.item],
      [7, x1 - 10, R.item + 6, R.item + 26],
      [8, x1 + 10, R.root],
    ],
  })
}
function groupCover(name) {
  const x0 = 40,
    w = 200,
    y = 52
  const starts = groupShares.map((_, i) => groupShares.slice(0, i).reduce((a, b) => a + b, 0))
  return cover(name, [
    `<g class="trace">${starts.map((st) => vline(x0 + w * st, 18, 90, 'thin')).join('')}${vline(x0 + w * 0.74, 18, 90, 'thin')}</g>`,
    bar(x0, 28, 76, 6, 'bar dk'),
    text(x0 + w, 34, '74%', 'val', 16),
    pill(x0, y, w, 10, 'part'),
    ...groupShares.map((v, i) => box(x0 + w * starts[i], y, w * v, 10, 0, groupCls[i])),
    ...groupShares.map(
      (_, i) =>
        `<circle class="${groupCls[i]}" cx="${f(x0 + 4 + i * 70)}" cy="78" r="3.5"/>${bar(x0 + 12 + i * 70, 78, 36, 5, 'bar')}`,
    ),
  ])
}
export const meterGroupDrawing = () => groupDrawing('MeterGroup', ['Apps', 'Photos', 'System'])
export const meterGroupCover = () => groupCover('MeterGroup')
export const progressGroupDrawing = () =>
  groupDrawing('ProgressGroup', ['Upload', 'Process', 'Publish'])
export const progressGroupCover = () => groupCover('ProgressGroup')

// ── Separator: one part, h-px w-full bg-border, horizontal and vertical ─────────────────────
export function separatorDrawing() {
  const x0 = 56,
    x1 = 440,
    y = 118
  return frame({
    name: 'Separator',
    total: 1,
    scale: 2,
    parts: [['Separator', 'h-px · w-full · bg-border']],
    body: [
      box(x0, y - 40, x1 - x0, 44, 3, 'thin dashed'),
      box(x0, y + 40, x1 - x0, 44, 3, 'thin dashed'),
      `<rect class="sep" x="${x0}" y="${y - 1}" width="${x1 - x0}" height="2"/>`,
      text(x0, y - 70, 'horizontal', 'dim start'),
      dimV(x0 - 22, y - 1, y + 1, x0 - 4, '1'),
      text(x0, 214, 'vertical', 'dim start'),
      ...[0, 1, 2].map((i) => box(x0 + i * 132, 254, 112, 36, 3, 'thin dashed')),
      ...[1, 2].map(
        (i) => `<rect class="sep" x="${x0 + i * 132 - 11}" y="234" width="2" height="40"/>`,
      ),
    ],
    bals: [[1, x1, y]],
  })
}
export function separatorCover() {
  const x0 = 56,
    x1 = 224
  return cover('Separator', [
    bar(x0, 22, 80, 6, 'bar dk'),
    bar(x0, 34, 150, 4),
    `<rect class="sep" x="${x0}" y="48" width="${x1 - x0}" height="2.5"/>`,
    ...[0, 1, 2].map((i) => bar(x0 + i * 58, 70, 40, 5)),
    ...[1, 2].map(
      (i) => `<rect class="sep" x="${x0 + i * 58 - 10}" y="60" width="2.5" height="20"/>`,
    ),
  ])
}

// ── Avatar: Root size-8 rounded-full, Image, Fallback bg-muted with initials ────────────────
const silhouette = (cx, cy, r, id) =>
  `<clipPath id="${id}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/></clipPath><g clip-path="url(#${id})"><circle class="sil" cx="${f(cx)}" cy="${f(cy - r * 0.18)}" r="${f(r * 0.36)}"/><ellipse class="sil" cx="${f(cx)}" cy="${f(cy + r * 0.85)}" rx="${f(r * 0.72)}" ry="${f(r * 0.55)}"/></g>`
export function avatarDrawing() {
  const S = 2.5,
    R = 16 * S,
    cx = 240,
    Y = { img: 56, fb: 150, root: 244 }
  return frame({
    name: 'Avatar',
    total: 3,
    scale: 2.5,
    parts: [
      ['Image', 'size-full · object-cover'],
      ['Fallback', 'bg-muted · text-sm'],
      ['Root', 'size-8 · rounded-full'],
    ],
    body: [
      vline(cx, 8, Y.root + R + 8, 'axis'),
      circle(cx, Y.img, R, 'part'),
      silhouette(cx, Y.img, R, 'avs'),
      circle(cx, Y.img, R, 'thin'),
      circle(cx, Y.fb, R, 'part muted'),
      text(cx, Y.fb + 9, 'PD', 'glyph', 26),
      circle(cx, Y.root, R, 'part'),
      circle(cx, Y.root, R - 6, 'thin dashed'),
      dimH(cx - R, cx + R, 304, Y.root + R + 2, '32'),
    ],
    bals: [
      [1, cx + R, Y.img],
      [2, cx + R, Y.fb],
      [3, cx + R, Y.root],
    ],
  })
}
export function avatarCover() {
  const cx = 140,
    y = 48,
    R = 36
  return cover('Avatar', [
    vline(cx, 2, 98, 'axis'),
    line(84, y, 196, y, 'axis'),
    circle(cx, y, R, 'part'),
    silhouette(cx, y, R, 'avc'),
    circle(cx, y, R, 'part ring0'),
    `<circle class="badge" cx="${f(cx + R * 0.7)}" cy="${f(y + R * 0.7)}" r="8"/>`,
  ])
}

export const SHEETS2_CSS = `
.dw .glyph { font-family: var(--font-sans, Inter, sans-serif); font-weight: 600; text-anchor: middle; fill: var(--fg2); }
.dw .glyph.fw { fill: var(--fw, var(--fg)); }
.dw .glyph.w { fill: #fff; font-weight: 500; }
.dw .val { font-family: var(--font-mono); font-size: 14px; text-anchor: end; fill: var(--fg2); }
.dw .dim.start { text-anchor: start; } .dw .dim.end { text-anchor: end; }
.dw .caret { stroke: var(--fw, var(--fg)); stroke-width: 2; stroke-linecap: round; }
.dw .ring { fill: none; stroke: color-mix(in oklab, var(--fw, var(--fg)) 45%, transparent); }
.dw .part.tintp { fill: color-mix(in oklab, var(--fw, var(--fg)) 16%, var(--bg)); }
.dw .sep { fill: var(--fw, var(--fg)); }
.dw .sil { fill: var(--muted2); opacity: .5; }
.dw .dotw { fill: #fff; }
.dw .part.ring0 { fill: none; }
.dw .badge { fill: var(--fw, var(--fg)); stroke: var(--subtle); stroke-width: 3; }
`

// ════ batch 3 ══════════════════════════════════════════════════════════════════════════════
const rect = (x, y, w, h, r, cls) =>
  `<rect class="${cls}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}"/>`

// ── Radio Group / Checkbox Group: assembled list (grid gap-3), items with labels ────────────
function choiceGroup(kind) {
  const S = 2.5,
    s = 16 * S,
    ys = [100, 170, 240],
    x = 110,
    lab = [120, 150, 100]
  const checked = kind === 'radio' ? [false, true, false] : [true, true, false]
  const item = (y, on) =>
    kind === 'radio'
      ? circle(x, y, s / 2, on ? 'part fw' : 'part') + (on ? circle(x, y, 10, 'dotw') : '')
      : box(x - s / 2, y, s, s, 10, on ? 'part fw' : 'part') +
        (on ? icon(CHECK, x, y, 34, 'tick w thick') : '')
  const name = kind === 'radio' ? 'Radio Group' : 'Checkbox Group'
  const pre = kind === 'radio' ? 'Radio' : 'Checkbox'
  return frame({
    name,
    total: 3,
    scale: 2.5,
    parts: [
      [`${pre}.Indicator`, kind === 'radio' ? 'size-2' : 'check'],
      [`${pre}.Root`, kind === 'radio' ? 'size-4 · rounded-full' : 'size-4 · rounded-[4px]'],
      [
        kind === 'radio' ? 'RadioGroup' : 'CheckboxGroup',
        kind === 'radio' ? 'grid · gap-3' : 'flex-col · gap-3',
      ],
    ],
    body: [
      rect(64, 64, 340, 212, 4, 'thin dashed'),
      vline(x, 54, 286, 'axis'),
      ...ys.map((y, i) => item(y, checked[i]) + bar(146, y, lab[i], 8, i === 1 ? 'bar dk' : 'bar')),
      dimV(40, ys[0] - s / 2, ys[0] + s / 2, x - s / 2 - 4, '16'),
      dimV(40, ys[0] + s / 2, ys[1] - s / 2, x - s / 2 - 4, '12'),
    ],
    bals: [
      [1, x, ys[1] - (kind === 'radio' ? 10 : 12), ys[1] - 22],
      [2, x, ys[2] + s / 2, ys[2] + 8],
      [3, 404, 80],
    ],
  })
}
function choiceCover(kind) {
  const x = 92,
    ys = [24, 50, 76],
    lab = [90, 120, 70]
  const checked = kind === 'radio' ? [false, true, false] : [true, true, false]
  return cover(kind === 'radio' ? 'Radio Group' : 'Checkbox Group', [
    `<g class="trace">${rect(74, 8, 150, 84, 3, 'thin dashed')}</g>`,
    ...ys.map(
      (y, i) =>
        (kind === 'radio'
          ? circle(x, y, 9, checked[i] ? 'part fw' : 'part') +
            (checked[i] ? circle(x, y, 3.5, 'dotw') : '')
          : box(x - 9, y, 18, 18, 4, checked[i] ? 'part fw' : 'part') +
            (checked[i] ? icon(CHECK, x, y, 14, 'tick w') : '')) +
        bar(110, y, lab[i], 5, checked[i] ? 'bar dk' : 'bar'),
    ),
  ])
}
export const radioGroupDrawing = () => choiceGroup('radio')
export const radioGroupCover = () => choiceCover('radio')
export const checkboxGroupDrawing = () => choiceGroup('checkbox')
export const checkboxGroupCover = () => choiceCover('checkbox')

// ── Toggle Group: ToggleGroup joins its Toggles; B pressed ──────────────────────────────────
const glyphs = (cx, y, g, size, cls) =>
  g === 'U'
    ? text(cx, y + size * 0.36, 'U', cls, size) +
      `<path class="${cls.includes('fw') ? 'caret' : 'uline'}" d="M${f(cx - size * 0.3)} ${f(y + size * 0.52)}H${f(cx + size * 0.3)}"/>`
    : text(cx, y + size * 0.36, g, cls + (g === 'I' ? ' it' : ''), size)
export function toggleGroupDrawing() {
  const S = 2.5,
    s = 36 * S,
    x0 = 100,
    gap = 12,
    ty = 80,
    gy = 220,
    G = ['B', 'I', 'U']
  return frame({
    name: 'Toggle Group',
    total: 2,
    scale: 2.5,
    parts: [
      ['Toggle', 'h-9 · min-w-9'],
      ['ToggleGroup', 'flex · rounded-md'],
    ],
    body: [
      ...G.map((g, i) => {
        const x = x0 + i * (s + gap)
        return (
          vline(x + s / 2, ty - s / 2 - 8, gy + s / 2 + 8, 'axis') +
          box(x, ty, s, s, 15, i === 0 ? 'part tintp' : 'part') +
          glyphs(x + s / 2, ty, g, 40, i === 0 ? 'glyph fw' : 'glyph')
        )
      }),
      rect(x0, gy - s / 2, 3 * s + 2 * gap, s, 15, 'part'),
      ...[1, 2].map((i) => vline(x0 + i * (s + gap) - gap / 2, gy - s / 2, gy + s / 2, 'thin')),
      ...G.map((g, i) => box(x0 + i * (s + gap) + 6, gy, s - 12, s - 12, 10, 'thin dashed')),
      dimV(x0 - 22, ty - s / 2, ty + s / 2, x0 - 4, '36'),
      dimH(x0, x0 + 3 * s + 2 * gap, 296, gy + s / 2 + 2, '112'),
    ],
    bals: [
      [1, x0 + 3 * s + 2 * gap, ty],
      [2, x0 + 3 * s + 2 * gap, gy],
    ],
  })
}
export function toggleGroupCover() {
  const s = 46,
    x0 = 71,
    y = 48,
    G = ['B', 'I', 'U']
  return cover('Toggle Group', [
    rect(x0, y - s / 2, 3 * s, s, 8, 'part'),
    box(x0 + 3, y, s - 6, s - 6, 6, 'tint'),
    ...[1, 2].map((i) => vline(x0 + i * s, y - s / 2, y + s / 2, 'thin')),
    ...G.map((g, i) => glyphs(x0 + i * s + s / 2, y, g, 22, i === 0 ? 'glyph fw' : 'glyph')),
    `<g class="trace">${vline(x0, y + s / 2, 94, 'thin')}${vline(x0 + 3 * s, y + s / 2, 94, 'thin')}${line(x0, 90, x0 + 3 * s, 90, 'thin')}${ticks(x0, x0 + 3 * s, 90)}</g>`,
  ])
}

// ── Accordion: assembled, first item open ───────────────────────────────────────────────────
export function accordionDrawing() {
  const x0 = 56,
    x1 = 440,
    chev = (y, up, cls = 'tick ink') =>
      icon(
        up
          ? [
              [
                [6, 15],
                [12, 9],
                [18, 15],
              ],
            ]
          : CHEVRON,
        x1 - 14,
        y,
        19,
        cls,
      )
  return frame({
    name: 'Accordion',
    total: 5,
    scale: 1.2,
    parts: [
      ['Trigger', 'py-4 · text-sm'],
      ['Header', 'flex'],
      ['Panel', 'h-(--panel-height)'],
      ['Item', 'border-b'],
      ['Root', 'flex-col · w-full'],
    ],
    body: [
      rect(48, 32, 400, 262, 4, 'thin dashed'),
      bar(x0, 71, 150, 8, 'bar dk'),
      chev(71, true, 'tick'),
      bar(x0, 116, 330, 6),
      bar(x0, 130, 300, 6),
      bar(x0, 144, 200, 6),
      line(x0, 166, x1, 166),
      bar(x0, 197, 170, 8, 'bar dk'),
      chev(197, false),
      line(x0, 228, x1, 228),
      rect(x0 - 4, 232, x1 - x0 + 8, 54, 3, 'thin dashed'),
      bar(x0, 259, 130, 8, 'bar dk'),
      chev(259, false),
      dimV(x0 - 22 + 2, 40, 102, x0 - 6, '52'),
      line(x0, 310, x1, 310, 'thin'),
      ticks(x0, x1, 310),
      text((x0 + x1) / 2, 306, '320', 'dim'),
    ],
    bals: [
      [1, x1 - 4, 71],
      [2, x1 + 4, 259],
      [3, x0 + 330, 116],
      [4, x1, 228, 222],
      [5, 448, 40],
    ],
  })
}
export function accordionCover() {
  const x0 = 50,
    x1 = 230,
    ch = (y, up, cls) =>
      icon(
        up
          ? [
              [
                [6, 15],
                [12, 9],
                [18, 15],
              ],
            ]
          : CHEVRON,
        x1 - 8,
        y,
        13,
        cls,
      )
  return cover('Accordion', [
    bar(x0, 16, 70, 5, 'bar dk'),
    ch(16, true, 'tick'),
    bar(x0, 29, 160, 3.5),
    bar(x0, 37, 120, 3.5),
    line(x0, 48, x1, 48),
    bar(x0, 61, 90, 5, 'bar dk'),
    ch(61, false, 'tick ink'),
    line(x0, 74, x1, 74),
    bar(x0, 87, 60, 5, 'bar dk'),
    ch(87, false, 'tick ink'),
  ])
}

// ── Collapsible: Trigger, Panel (height from --collapsible-panel-height), Root ───────────────
export function collapsibleDrawing() {
  const x0 = 96,
    w = 300,
    x1 = x0 + w,
    R = { trig: 52, panel: 150, root: 262 }
  return frame({
    name: 'Collapsible',
    total: 3,
    scale: 1.5,
    parts: [
      ['Trigger', 'button · aria-expanded'],
      ['Panel', 'h-(--panel-height)'],
      ['Root', 'flex-col · gap-2'],
    ],
    body: [
      vline(x0, 24, 290, 'axis'),
      rect(x0 - 6, R.trig - 20, 190, 40, 4, 'thin dashed'),
      icon(CHEVRON, x0 + 12, R.trig, 22, 'tick'),
      bar(x0 + 34, R.trig, 130, 8, 'bar dk'),
      rect(x0, R.panel - 44, w, 88, 8, 'part'),
      bar(x0 + 18, R.panel - 18, 210),
      bar(x0 + 18, R.panel, 250),
      bar(x0 + 18, R.panel + 18, 150),
      dimV(x1 + 20, R.panel - 44, R.panel + 44, x1 + 4, ''),
      text(x1 + 26, R.panel + 3, 'panel-height', 'dim start'),
      rect(x0 - 10, R.root - 30, w + 20, 60, 4, 'part'),
      rect(x0, R.root - 22, 190, 14, 2, 'thin dashed'),
      rect(x0, R.root - 2, w, 22, 3, 'thin dashed'),
    ],
    bals: [
      [1, x0 + 184, R.trig],
      [2, x1, R.panel - 30, R.panel - 40],
      [3, x1 + 10, R.root],
    ],
  })
}
export function collapsibleCover() {
  const x0 = 60,
    w = 160
  return cover('Collapsible', [
    vline(x0, 4, 96, 'axis'),
    icon(CHEVRON, x0 + 8, 20, 14, 'tick'),
    bar(x0 + 22, 20, 80, 5, 'bar dk'),
    rect(x0, 34, w, 54, 6, 'part'),
    bar(x0 + 12, 48, 110, 3.5),
    bar(x0 + 12, 60, 130, 3.5),
    bar(x0 + 12, 72, 80, 3.5),
    `<g class="trace">${vline(x0 + w + 12, 34, 88, 'thin')}${line(x0 + w + 4, 34, x0 + w + 16, 34, 'thin')}${line(x0 + w + 4, 88, x0 + w + 16, 88, 'thin')}</g>`,
  ])
}

// ── Number Field: ScrubArea label, Decrement | Input | Increment in a Group ─────────────────
const plus = (cx, cy, s, cls) =>
  path(`M${f(cx - s)} ${f(cy)}H${f(cx + s)}M${f(cx)} ${f(cy - s)}V${f(cy + s)}`, cls)
const minus = (cx, cy, s, cls) => path(`M${f(cx - s)} ${f(cy)}H${f(cx + s)}`, cls)
export function numberFieldDrawing() {
  const S = 1.4,
    h = 36 * S,
    b = 36 * S,
    w = 200 * S,
    x0 = 110,
    x1 = x0 + w,
    R = { scrub: 30, dec: 76, inp: 124, inc: 172, group: 228, root: 286 }
  return frame({
    name: 'Number Field',
    total: 7,
    scale: 1.4,
    parts: [
      ['ScrubArea', 'label · cursor-ew'],
      ['Decrement', 'size-9 · minus'],
      ['Input', 'text-center · tabular-nums'],
      ['Increment', 'size-9 · plus'],
      ['Group', 'h-9 · rounded-md'],
      ['Root', 'flex-col · gap-2'],
    ],
    body: [
      vline(x0, 16, 300, 'axis'),
      vline(x0 + b, 50, 254, 'axis'),
      vline(x1 - b, 50, 254, 'axis'),
      vline(x1, 50, 300, 'axis'),
      bar(x0, R.scrub, 80, 8, 'bar dk'),
      path(`M${x0 + 92} ${R.scrub}h22m-22 0l5-4m-5 4l5 4m17-4l-5-4m5 4l-5 4`, 'tick ink'),
      box(x0, R.dec, b, h, 6, 'part'),
      minus(x0 + b / 2, R.dec, 8, 'tick ink'),
      box(x0 + b, R.inp, w - 2 * b, h, 2, 'part'),
      text(x0 + w / 2, R.inp + 6, '42', 'val c', 18),
      box(x1 - b, R.inc, b, h, 6, 'part tintp'),
      plus(x1 - b / 2, R.inc, 8, 'tick'),
      box(x0, R.group, w, h, 8.4, 'part'),
      ...[x0 + b, x1 - b].map((x) => vline(x, R.group - h / 2, R.group + h / 2, 'thin')),
      rect(x0 - 8, R.root - 14, w + 16, 28, 4, 'part'),
      rect(x0, R.root - 8, 60, 6, 2, 'thin dashed'),
      rect(x0, R.root + 1, w, 7, 2, 'thin dashed'),
      dimV(x0 - 22, R.group - h / 2, R.group + h / 2, x0 - 4, '36'),
      text(x0 + b / 2, R.dec - h / 2 - 5, '36', 'dim'),
    ],
    bals: [
      [1, x0 + 114, R.scrub],
      [2, x0 + b, R.dec],
      [3, x1 - b, R.inp],
      [4, x1, R.inc],
      [5, x1, R.group],
      [6, x1 + 8, R.root, R.root + 4],
    ],
  })
}
export function numberFieldCover() {
  const x0 = 60,
    w = 160,
    x1 = x0 + w,
    b = 40,
    y = 58,
    h = 38
  return cover('Number Field', [
    bar(x0, 22, 56, 5, 'bar dk'),
    path(`M${x0 + 66} 22h16m-16 0l4-3m-4 3l4 3m12-3l-4-3m4 3l-4 3`, 'tick ink'),
    box(x0, y, w, h, 7, 'part'),
    ...[x0 + b, x1 - b].map((x) => vline(x, y - h / 2, y + h / 2, 'thin')),
    minus(x0 + b / 2, y, 6, 'tick ink'),
    text(x0 + w / 2, y + 6, '42', 'val c', 17),
    box(x1 - b + 3, y, b - 6, h - 6, 5, 'tint'),
    plus(x1 - b / 2, y, 6, 'tick'),
  ])
}

// ── OTP Field: Root of six Inputs (size-9) split by a Separator ─────────────────────────────
export function otpDrawing() {
  const S = 1.4,
    s = 36 * S,
    sep = 26,
    x0 = 64,
    R = { inp: 52, sep: 112, root: 206 }
  const sx = (i) => x0 + i * s + (i > 2 ? sep : 0),
    x1 = sx(5) + s,
    D = ['4', '2', '7', '1']
  return frame({
    name: 'OTP Field',
    total: 3,
    scale: 1.4,
    parts: [
      ['Input', 'size-9 · text-center'],
      ['Separator', 'dash · aria-hidden'],
      ['Root', 'flex · items-center'],
    ],
    body: [
      vline(sx(0) + s / 2, 16, R.root + s / 2 + 8, 'axis'),
      vline(x0 + 3 * s + sep / 2, R.sep - 16, R.root + 12, 'axis'),
      box(sx(0), R.inp, s, s, 8, 'part'),
      text(sx(0) + s / 2, R.inp + 7, '4', 'val c', 20),
      bar(x0 + 3 * s + 6, R.sep, sep - 12, 3, 'bar dk'),
      rect(sx(0), R.root - s / 2, 3 * s, s, 8, 'part'),
      rect(sx(3), R.root - s / 2, 3 * s, s, 8, 'part'),
      ...[1, 2, 4, 5].map((i) => vline(sx(i), R.root - s / 2, R.root + s / 2, 'thin')),
      ...D.map((d, i) => text(sx(i) + s / 2, R.root + 7, d, 'val c', 20)),
      rect(sx(4) + 1, R.root - s / 2 + 1, s - 2, s - 2, 3, 'ring fwline'),
      path(`M${f(sx(4) + s / 2)} ${R.root - 10}V${R.root + 10}`, 'caret'),
      bar(x0 + 3 * s + 6, R.root, sep - 12, 3, 'bar dk'),
      dimV(x0 - 22, R.inp - s / 2, R.inp + s / 2, x0 - 4, '36'),
      dimH(x0, x1, 290, R.root + s / 2 + 2, '242'),
    ],
    bals: [
      [1, sx(0) + s, R.inp],
      [2, x0 + 3 * s + sep - 6, R.sep],
      [3, x1, R.root],
    ],
  })
}
export function otpCover() {
  const s = 32,
    sep = 14,
    x0 = 140 - (6 * s + sep) / 2,
    y = 50,
    sx = (i) => x0 + i * s + (i > 2 ? sep : 0),
    D = ['4', '2', '7', '1']
  return cover('OTP Field', [
    rect(sx(0), y - s / 2, 3 * s, s, 6, 'part'),
    rect(sx(3), y - s / 2, 3 * s, s, 6, 'part'),
    ...[1, 2, 4, 5].map((i) => vline(sx(i), y - s / 2, y + s / 2, 'thin')),
    bar(x0 + 3 * s + 4, y, sep - 8, 2.5, 'bar dk'),
    ...D.map((d, i) => text(sx(i) + s / 2, y + 6, d, 'val c', 16)),
    rect(sx(4) + 1, y - s / 2 + 1, s - 2, s - 2, 3, 'ring fwline'),
    path(`M${f(sx(4) + s / 2)} ${y - 8}V${y + 8}`, 'caret'),
  ])
}

// ── Scroll Area: Root, Viewport, Content (taller, dashed below), Scrollbar, Thumb ───────────
export function scrollAreaDrawing() {
  const x0 = 70,
    x1 = 390,
    t = 40,
    b = 220,
    sb = 12
  const rows = [...Array(9)].map((_, i) => t + 16 + i * 20)
  return frame({
    name: 'Scroll Area',
    total: 6,
    scale: 1.2,
    parts: [
      ['Thumb', 'rounded-full · bg-border'],
      ['Scrollbar', 'w-2.5 · p-px'],
      ['Content', 'taller than viewport'],
      ['Viewport', 'size-full'],
      ['Root', 'relative'],
    ],
    body: [
      rect(x0 + 12, t + 4, 266, 270, 3, 'thin dashed'),
      rect(x0, t, x1 - x0, b - t, 6, 'part'),
      rect(x0 + 3, t + 3, x1 - x0 - 6 - sb, b - t - 6, 4, 'thin dashed'),
      ...rows
        .filter((y) => y < b - 8)
        .map((y, i) => bar(x0 + 24, y, [220, 180, 240, 160, 200, 230, 150, 210, 190][i], 6)),
      ...[236, 256, 276, 296].map((y, i) =>
        rect(x0 + 24, y - 3, [200, 160, 220, 140][i], 6, 3, 'thin dashed'),
      ),
      rect(x1 - sb - 1, t + 3, sb, b - t - 6, 6, 'thin'),
      rect(x1 - sb + 1, t + 6, sb - 4, 64, 4, 'part fw'),
    ],
    bals: [
      [1, x1 - 3, t + 30, t + 22],
      [2, x1, 150, 150],
      [3, x0 + 278, 270],
      [4, x1 - sb - 3, b - 12, 198],
      [5, x1, t + 6, 34 - 12],
    ],
  })
}
export function scrollAreaCover() {
  const x0 = 60,
    x1 = 220,
    t = 10,
    b = 82
  return cover('Scroll Area', [
    `<g class="trace">${rect(x0 + 8, t + 4, 130, 92, 2, 'thin dashed')}</g>`,
    rect(x0, t, x1 - x0, b - t, 6, 'part'),
    ...[22, 32, 42, 52, 62, 72].map((y, i) =>
      bar(x0 + 12, y, [110, 90, 120, 80, 100, 115][i], 3.5),
    ),
    rect(x1 - 9, t + 4, 5, b - t - 8, 2.5, 'thin'),
    rect(x1 - 9, t + 6, 5, 26, 2.5, 'part fw'),
  ])
}

// ── Toolbar: Root with Groups of Buttons, Separators and a Link ─────────────────────────────
export function toolbarDrawing() {
  const x0 = 60,
    s = 40,
    R = { btn: 40, sep: 92, grp: 146, link: 196, root: 262 }
  const x1 = x0 + 360
  return frame({
    name: 'Toolbar',
    total: 6,
    scale: 1.2,
    parts: [
      ['Button', 'size-9 · toggle'],
      ['Separator', 'w-px · h-5'],
      ['Group', 'flex · gap-1'],
      ['Link', 'text-sm · underline'],
      ['Root', 'flex · rounded-md · p-1'],
    ],
    body: [
      box(x0 + 4, R.btn, s, s, 6, 'part tintp'),
      text(x0 + 4 + s / 2, R.btn + 7, 'B', 'glyph fw', 20),
      `<rect class="sep" x="${x0 + 3 * s + 16}" y="${R.sep - 12}" width="1.6" height="24"/>`,
      rect(x0 + 4, R.grp - s / 2 - 4, 3 * s + 8, s + 8, 4, 'thin dashed'),
      ...[0, 1, 2].map((i) => box(x0 + 8 + i * s, R.grp, s - 4, s - 4, 6, 'part')),
      ...['B', 'I', 'U'].map((g, i) => glyphs(x0 + 8 + i * s + s / 2 - 2, R.grp, g, 18, 'glyph')),
      text(x1 - 40, R.link + 5, 'Edit', 'val c fwt', 16),
      path(`M${x1 - 58} ${R.link + 9}H${x1 - 22}`, 'caret'),
      rect(x0, R.root - 26, 360, 52, 7, 'part'),
      rect(x0 + 6, R.root - 20, 3 * s + 8, 40, 3, 'thin dashed'),
      `<rect class="sep" x="${x0 + 3 * s + 22}" y="${R.root - 12}" width="1.6" height="24"/>`,
      rect(x0 + 3 * s + 32, R.root - 20, 2 * s + 6, 40, 3, 'thin dashed'),
      `<rect class="sep" x="${x0 + 5 * s + 46}" y="${R.root - 12}" width="1.6" height="24"/>`,
      rect(x1 - 66, R.root - 14, 52, 28, 3, 'thin dashed'),
      dimV(x0 - 18, R.btn - s / 2, R.btn + s / 2, x0, '36'),
    ],
    bals: [
      [1, x0 + 4 + s, R.btn],
      [2, x0 + 3 * s + 18, R.sep],
      [3, x0 + 3 * s + 12, R.grp],
      [4, x1 - 22, R.link + 9, R.link],
      [5, x1, R.root],
    ],
  })
}
export function toolbarCover() {
  const x0 = 34,
    w = 212,
    y = 50,
    s = 30
  return cover('Toolbar', [
    rect(x0, y - 21, w, 42, 7, 'part'),
    box(x0 + 6, y, s, s, 5, 'tint'),
    ...['B', 'I', 'U'].map((g, i) =>
      glyphs(x0 + 6 + i * s + s / 2, y, g, 15, i === 0 ? 'glyph fw' : 'glyph'),
    ),
    `<rect class="sep" x="${x0 + 6 + 3 * s + 6}" y="${y - 10}" width="1.6" height="20"/>`,
    ...[0, 1].map((i) =>
      path(
        `M${x0 + 112 + i * s} ${y - 6}h14M${x0 + 112 + i * s} ${y}h${i ? 14 : 9}M${x0 + 112 + i * s} ${y + 6}h${i ? 10 : 14}`,
        'tick ink',
      ),
    ),
    `<rect class="sep" x="${x0 + 164}" y="${y - 10}" width="1.6" height="20"/>`,
    text(x0 + 190, y + 5, 'Edit', 'val c fwt', 13),
    path(`M${x0 + 177} ${y + 8}H${x0 + 203}`, 'caret'),
  ])
}

// ── Field: Root with Label, Control, Description, Error ─────────────────────────────────────
export function fieldDrawing() {
  const S = 1.4,
    x0 = 96,
    w = 240 * S,
    x1 = x0 + w,
    h = 36 * S,
    R = { label: 32, ctrl: 86, desc: 140, err: 176, root: 254 }
  return frame({
    name: 'Field',
    total: 7,
    scale: 1.4,
    parts: [
      ['Label', 'text-sm · font-medium'],
      ['Control', 'h-9 · input'],
      ['Description', 'text-muted-foreground'],
      ['Error', 'text-destructive'],
      ['Root', 'flex-col · gap-2'],
    ],
    body: [
      vline(x0, 18, 296, 'axis'),
      bar(x0, R.label, 90, 8, 'bar dk'),
      `<rect class="ring" x="${x0 - 2}" y="${R.ctrl - h / 2 - 2}" width="${w + 4}" height="${h + 4}" rx="10" style="stroke-width:4"/>`,
      box(x0, R.ctrl, w, h, 8.4, 'part'),
      bar(x0 + 14, R.ctrl, 120, 7, 'bar dk'),
      path(`M${x0 + 140} ${R.ctrl - 11}V${R.ctrl + 11}`, 'caret'),
      bar(x0, R.desc, 220, 6),
      circle(x0 + 6, R.err, 6, 'err'),
      bar(x0 + 18, R.err, 150, 6, 'bar errb'),
      rect(x0 - 10, R.root - 46, w + 20, 92, 4, 'part'),
      rect(x0, R.root - 38, 90, 10, 2, 'thin dashed'),
      rect(x0, R.root - 22, w, 30, 3, 'thin dashed'),
      rect(x0, R.root + 14, 220, 8, 2, 'thin dashed'),
      rect(x0, R.root + 28, 170, 8, 2, 'thin dashed'),
      dimV(x0 - 22, R.ctrl - h / 2, R.ctrl + h / 2, x0 - 4, '36'),
    ],
    bals: [
      [1, x0 + 90, R.label],
      [2, x1 + 2, R.ctrl],
      [3, x0 + 220, R.desc],
      [4, x0 + 168, R.err],
      [5, x1 + 10, R.root],
    ],
  })
}
export function fieldCover() {
  const x0 = 50,
    w = 180,
    y = 46,
    h = 30
  return cover('Field', [
    bar(x0, 16, 56, 5, 'bar dk'),
    `<rect class="ring" x="${x0 - 3}" y="${y - h / 2 - 3}" width="${w + 6}" height="${h + 6}" rx="8" style="stroke-width:3.5"/>`,
    box(x0, y, w, h, 6, 'part'),
    bar(x0 + 10, y, 64, 4.5, 'bar dk'),
    path(`M${x0 + 80} ${y - 7}V${y + 7}`, 'caret'),
    bar(x0, 74, 130, 3.5),
    circle(x0 + 3, 86, 3, 'err'),
    bar(x0 + 10, 86, 90, 3.5, 'bar errb'),
  ])
}

// ── Form: one part around Fields and a submit Button ────────────────────────────────────────
export function formDrawing() {
  const x0 = 96,
    w = 300,
    x1 = x0 + w
  const fieldAt = (y, lw) =>
    bar(x0, y, lw, 7, 'bar dk') + box(x0, y + 30, w, 40, 7, 'part') + bar(x0 + 12, y + 30, 110, 6)
  return frame({
    name: 'Form',
    total: 1,
    scale: 1.2,
    parts: [['Form', 'form · onFormSubmit']],
    body: [
      rect(x0 - 16, 26, w + 32, 270, 6, 'thin dashed'),
      fieldAt(50, 70),
      fieldAt(130, 96),
      box(x1 - 96, 240, 96, 40, 7, 'part fw'),
      bar(x1 - 74, 240, 52, 6, 'bar w'),
      path(`M${x0} 240h120`, 'thin'),
      text(x0, 236, 'submit', 'dim start'),
    ],
    bals: [[1, x1 + 16, 60]],
  })
}
export function formCover() {
  const x0 = 64,
    w = 152,
    x1 = x0 + w
  return cover('Form', [
    `<g class="trace">${rect(x0 - 10, 4, w + 20, 92, 4, 'thin dashed')}</g>`,
    bar(x0, 14, 44, 4, 'bar dk'),
    box(x0, 30, w, 20, 4, 'part'),
    bar(x0, 58, 56, 4, 'bar dk'),
    box(x0, 74, 90, 20, 4, 'part'),
    box(x1 - 52, 74, 52, 20, 4, 'part fw'),
    bar(x1 - 40, 74, 28, 3.5, 'bar w'),
  ])
}

export const SHEETS3_CSS = `
.dw .val.c { text-anchor: middle; }
.dw .val.fwt, .dw .glyph.fwt { fill: var(--fw, var(--fg)); }
.dw .glyph.it { font-style: italic; }
.dw .uline { stroke: var(--fg2); stroke-width: 1.6; stroke-linecap: round; }
.dw .ring.fwline { stroke: var(--fw, var(--fg)); stroke-width: 1.6; fill: none; }
.dw .err { fill: #e5484d; }
.dw .bar.errb { fill: #e5484d; opacity: .7; }
`

// ════ batch 4: overlays, menus, pickers, toast, providers ══════════════════════════════════
// an arrow on a popup edge: open triangle, its base masked in the popup's fill
const arrow = (ax, ey, dir, s = 7, fw = false) => {
  const t = ey + (dir === 'up' ? -s : s)
  return (
    path(`M${f(ax - s)} ${f(ey)}L${f(ax)} ${f(t)}L${f(ax + s)} ${f(ey)}`, fw ? 'part fw' : 'part') +
    path(`M${f(ax - s + 1.2)} ${f(ey)}H${f(ax + s - 1.2)}`, fw ? 'maskfw' : 'mask')
  )
}
const topRounded = (x0, x1, top, bot, r, cls) =>
  path(
    `M${f(x0)} ${f(bot)}V${f(top + r)}Q${f(x0)} ${f(top)} ${f(x0 + r)} ${f(top)}H${f(x1 - r)}Q${f(x1)} ${f(top)} ${f(x1)} ${f(top + r)}V${f(bot)}`,
    cls,
  )
const chevR = (cx, cy, s, cls) =>
  icon(
    [
      [
        [9, 6],
        [15, 12],
        [9, 18],
      ],
    ],
    cx,
    cy,
    s,
    cls,
  )
const chevU = (cx, cy, s, cls) =>
  icon(
    [
      [
        [6, 15],
        [12, 9],
        [18, 15],
      ],
    ],
    cx,
    cy,
    s,
    cls,
  )

// ── Alert Dialog: Dialog without the corner close; Close is the cancel button ──────────────
export function alertDialogDrawing() {
  const S = 0.75,
    x0 = 64,
    w = 448 * S,
    x1 = x0 + w,
    pad = 18,
    pt = 136,
    ph = 129,
    pb = pt + ph
  return frame({
    name: 'Alert Dialog',
    total: 9,
    scale: 0.75,
    parts: [
      ['Title', 'font-medium'],
      ['Description', 'text-muted'],
      ['Close', 'cancel button'],
      ['Popup', 'max-w-md · p-6'],
      ['Backdrop', 'bg-black/10'],
    ],
    body: [
      HATCH,
      bar(x0 + pad, 26, 150, 8, 'bar dk'),
      bar(x0 + pad, 50, 260, 6),
      bar(x0 + pad, 62, 190, 6),
      box(x1 - pad - 128, 92, 60, 26, 6, 'part'),
      bar(x1 - pad - 112, 92, 28, 4),
      vline(x1 - pad - 98, 70, pb + 8, 'axis'),
      `<rect class="hatchbox" x="32" y="114" width="400" height="178" rx="3"/>`,
      rect(x0, pt, w, ph, 10.5, 'part'),
      box(x0 + pad, pt + pad + 6, 150, 12, 2, 'thin dashed'),
      box(x0 + pad, pt + pad + 34, 260, 28, 2, 'thin dashed'),
      box(x1 - pad - 128, pb - pad - 13, 60, 26, 6, 'thin dashed'),
      box(x1 - pad - 62, pb - pad - 13, 62, 26, 6, 'part fw'),
      bar(x1 - pad - 46, pb - pad - 13, 30, 4, 'bar w'),
    ],
    bals: [
      [1, x0 + pad + 150, 26],
      [2, x0 + pad + 260, 50],
      [3, x1 - pad - 68, 92],
      [4, x1, pt + 16],
      [5, 432, 276],
    ],
  })
}
export function alertDialogCover() {
  const x0 = 62,
    w = 156,
    x1 = x0 + w,
    t = 10,
    b = 90
  return cover('Alert Dialog', [
    HATCH,
    `<rect class="hatchbox" x="14" y="2" width="252" height="96" rx="3"/>`,
    rect(x0, t, w, b - t, 7, 'part'),
    circle(x0 + 20, t + 20, 10, 'tint'),
    text(x0 + 20, t + 25, '!', 'glyph fw', 14),
    bar(x0 + 38, t + 15, 64, 5.5, 'bar dk'),
    bar(x0 + 38, t + 27, 100, 4),
    bar(x0 + 38, t + 35, 76, 4),
    box(x1 - 88, b - 15, 38, 15, 4, 'part'),
    box(x1 - 46, b - 15, 36, 15, 4, 'part fw'),
  ])
}

// ── Drawer: Popup anchored to the bottom edge, a handle, Content ────────────────────────────
export function drawerDrawing() {
  const x0 = 64,
    x1 = 400,
    top = 168,
    bot = 292
  return frame({
    name: 'Drawer',
    total: 10,
    scale: 0.75,
    parts: [
      ['Title', 'font-medium'],
      ['Description', 'text-muted'],
      ['Content', 'scrollable body'],
      ['Popup', 'bottom · rounded-t-xl'],
      ['Backdrop', 'bg-black/10'],
    ],
    body: [
      HATCH,
      bar(x0 + 20, 26, 150, 8, 'bar dk'),
      bar(x0 + 20, 50, 240, 6),
      bar(x0 + 20, 62, 180, 6),
      `<rect class="hatchbox" x="32" y="88" width="400" height="${bot - 88}" rx="3"/>`,
      topRounded(x0, x1, top, bot, 14, 'part'),
      bar(232 - 20, top + 12, 40, 5, 'bar dk'),
      box(x0 + 20, top + 36, 150, 12, 2, 'thin dashed'),
      box(x0 + 20, top + 58, 240, 22, 2, 'thin dashed'),
      rect(x0 + 14, top + 88, x1 - x0 - 28, 30, 3, 'thin dashed'),
      box(x0 + 20, top + 103, x1 - x0 - 40, 18, 5, 'part fw'),
      vline(x0, 80, 306, 'axis'),
      vline(x1, 80, 306, 'axis'),
      line(x0, 304, x1, 304, 'thin'),
      ticks(x0, x1, 304),
      text(232, 300, 'w-full', 'dim'),
    ],
    bals: [
      [1, x0 + 170, 26],
      [2, x0 + 260, 50],
      [3, x1 - 14, top + 96, top + 70],
      [4, x1, top + 16, top - 6],
      [5, 432, 110],
    ],
  })
}
export function drawerCover() {
  const x0 = 40,
    x1 = 240,
    top = 34
  return cover('Drawer', [
    HATCH,
    `<rect class="hatchbox" x="14" y="2" width="252" height="98" rx="3"/>`,
    topRounded(x0, x1, top, 101, 10, 'part'),
    bar(126, top + 8, 28, 4, 'bar dk'),
    bar(x0 + 14, top + 22, 70, 5, 'bar dk'),
    bar(x0 + 14, top + 33, 140, 3.5),
    box(x0 + 14, top + 52, x1 - x0 - 28, 14, 4, 'part fw'),
  ])
}

// ── Popover: Trigger, Positioner (sideOffset), Popup with Arrow and Title ───────────────────
export function popoverDrawing() {
  const tx = 240,
    x0 = 120,
    x1 = 360,
    pt = 120,
    pb = 236
  return frame({
    name: 'Popover',
    total: 10,
    scale: 1,
    parts: [
      ['Arrow', 'follows data-side'],
      ['Title', 'font-medium'],
      ['Popup', 'w-72 · rounded-md · p-4'],
      ['Positioner', 'sideOffset 8'],
      ['Trigger', 'button'],
    ],
    body: [
      vline(tx, 30, 250, 'axis'),
      box(tx - 55, 60, 110, 40, 6, 'part tintp'),
      bar(tx - 32, 60, 64, 6, 'bar dk'),
      rect(x0 - 8, pt - 14, x1 - x0 + 16, pb - pt + 22, 3, 'thin dashed'),
      rect(x0, pt, x1 - x0, pb - pt, 8, 'part'),
      arrow(tx, pt, 'up'),
      bar(x0 + 18, 146, 110, 7, 'bar dk'),
      bar(x0 + 18, 170, 190, 5),
      bar(x0 + 18, 184, 160, 5),
      bar(x0 + 18, 198, 120, 5),
      dimV(96, 80, pt, tx - 55 - 4, '8'),
    ],
    bals: [
      [1, tx + 6, pt - 4, pt - 22],
      [2, x0 + 128, 146],
      [3, x1, 200],
      [4, x1 + 8, pb + 6, pb + 4],
      [5, tx + 55, 60],
    ],
  })
}
export function popoverCover() {
  return cover('Popover', [
    vline(140, 2, 98, 'axis'),
    box(112, 16, 56, 22, 5, 'part tintp'),
    bar(124, 16, 32, 4, 'bar dk'),
    rect(70, 38, 140, 54, 6, 'part'),
    arrow(140, 38, 'up', 6),
    bar(82, 52, 56, 5, 'bar dk'),
    bar(82, 64, 110, 3.5),
    bar(82, 73, 90, 3.5),
  ])
}

// ── Tooltip: Trigger, Popup above with its Arrow ────────────────────────────────────────────
export function tooltipDrawing() {
  const tx = 240,
    pt = 140,
    pb = 180,
    ty = 236
  return frame({
    name: 'Tooltip',
    total: 7,
    scale: 2,
    parts: [
      ['Arrow', 'points at the trigger'],
      ['Popup', 'rounded-md · px-3 py-1.5'],
      ['Positioner', 'sideOffset 4'],
      ['Trigger', 'button'],
    ],
    body: [
      vline(tx, 110, 280, 'axis'),
      rect(160, pt - 8, 160, pb - pt + 24, 3, 'thin dashed'),
      rect(170, pt, 140, pb - pt, 8, 'part fw'),
      arrow(tx, pb, 'down', 7, true),
      bar(196, (pt + pb) / 2, 88, 6, 'bar w'),
      box(tx - 24, ty, 48, 48, 8, 'part'),
      text(tx, ty + 8, '?', 'glyph', 24),
      dimV(140, pb + 7, ty - 24, tx - 26, '4'),
    ],
    bals: [
      [1, tx + 4, pb + 4, pb + 16],
      [2, 310, 156, 150],
      [3, 320, pt - 8, pt - 20],
      [4, tx + 24, ty],
    ],
  })
}
export function tooltipCover() {
  return cover('Tooltip', [
    vline(140, 2, 98, 'axis'),
    rect(92, 18, 96, 30, 6, 'part fw'),
    arrow(140, 48, 'down', 6, true),
    bar(108, 33, 64, 4.5, 'bar w'),
    box(124, 76, 32, 32, 6, 'part'),
    text(140, 82, '?', 'glyph', 17),
  ])
}

// ── Preview Card: a link Trigger, the card Popup above it ──────────────────────────────────
export function previewCardDrawing() {
  const tx = 240,
    x0 = 110,
    x1 = 370,
    pt = 56,
    pb = 222
  return frame({
    name: 'Preview Card',
    total: 6,
    scale: 1,
    parts: [
      ['Arrow', 'points at the link'],
      ['Popup', 'w-64 · p-4'],
      ['Positioner', 'sideOffset 8'],
      ['Trigger', 'link'],
    ],
    body: [
      vline(tx, 30, 296, 'axis'),
      rect(x0 - 8, pt - 8, x1 - x0 + 16, pb - pt + 22, 3, 'thin dashed'),
      rect(x0, pt, x1 - x0, pb - pt, 8, 'part'),
      arrow(tx, pb, 'down'),
      circle(x0 + 34, pt + 36, 20, 'part'),
      silhouette(x0 + 34, pt + 36, 20, 'pcs'),
      circle(x0 + 34, pt + 36, 20, 'thin'),
      bar(x0 + 66, pt + 30, 110, 7, 'bar dk'),
      bar(x0 + 66, pt + 44, 70, 5),
      bar(x0 + 18, pt + 82, 210, 5),
      bar(x0 + 18, pt + 96, 180, 5),
      bar(x0 + 18, pt + 124, 50, 5, 'bar dk'),
      bar(x0 + 90, pt + 124, 50, 5, 'bar dk'),
      text(tx, 268, '@productdevbook', 'val c fwt', 15),
      path(`M${tx - 66} 273H${tx + 66}`, 'caret'),
    ],
    bals: [
      [1, tx + 4, pb + 4, pb + 14],
      [2, x1, pt + 60],
      [3, x1 + 8, pt - 8 + 14, pt - 12],
      [4, tx + 66, 273, 268],
    ],
  })
}
export function previewCardCover() {
  return cover('Preview Card', [
    rect(76, 6, 128, 62, 6, 'part'),
    arrow(140, 68, 'down', 6),
    circle(94, 24, 10, 'part'),
    silhouette(94, 24, 10, 'pcc'),
    circle(94, 24, 10, 'thin'),
    bar(110, 21, 60, 5, 'bar dk'),
    bar(110, 30, 40, 3.5),
    bar(86, 46, 100, 3.5),
    bar(86, 55, 80, 3.5),
    text(140, 90, '@productdevbook', 'val c fwt', 12),
    path('M86 93H194', 'caret'),
  ])
}

// ── Menus: popup rows ───────────────────────────────────────────────────────────────────────
const menuRows = (x0, x1, top, rh, rows) => {
  let y = top,
    out = ''
  for (const r of rows) {
    if (r === 'sep') {
      out += line(x0 + 4, y + 4, x1 - 4, y + 4, 'thin')
      y += 8
      continue
    }
    const cy = y + rh / 2
    if (r.hl) out += box(x0 + 4, cy, x1 - x0 - 8, rh - 4, 4, 'tint')
    if (r.check) out += icon(CHECK, x0 + 14, cy, rh * 0.5, 'tick')
    out += bar(
      x0 + (r.check != null ? 26 : 12),
      cy,
      r.w,
      Math.max(3.5, rh * 0.16),
      r.hl ? 'bar dk' : 'bar',
    )
    if (r.kbd) out += bar(x1 - 12 - r.kbd, cy, r.kbd, Math.max(3, rh * 0.13))
    if (r.sub) out += chevR(x1 - 12, cy, rh * 0.45, 'tick ink')
    y += rh
  }
  return out
}

export function contextMenuDrawing() {
  const x0 = 126,
    x1 = 306,
    top = 96,
    rh = 28
  return frame({
    name: 'Context Menu',
    total: 9,
    scale: 1,
    parts: [
      ['Item', 'highlighted on hover'],
      ['CheckboxItem', 'aria-checked'],
      ['Popup', 'min-w-32 · rounded-md'],
      ['Trigger', 'the right-click area'],
    ],
    body: [
      rect(40, 30, 290, 262, 6, 'thin dashed'),
      text(52, 50, 'contextmenu', 'dim start'),
      path('M118 88l0 18l5-5l4 9l3-1.5l-4-9h7z', 'part'),
      rect(x0, top, x1 - x0, 4 * rh + 8 + 8, 6, 'part'),
      menuRows(x0, x1, top + 4, rh, [
        { w: 80, kbd: 24 },
        { w: 100, hl: true, kbd: 24 },
        { w: 70, check: true },
        'sep',
        { w: 90, sub: true },
      ]),
    ],
    bals: [
      [1, x1 - 4, top + 4 + rh * 1.5],
      [2, x1 - 4, top + 4 + rh * 2.5, top + 4 + rh * 2.5 + 6],
      [3, x1, top + 4 * rh + 16, 250],
      [4, 330, 280],
    ],
  })
}
export function contextMenuCover() {
  return cover('Context Menu', [
    `<g class="trace">${rect(30, 6, 220, 88, 4, 'thin dashed')}</g>`,
    path('M92 18l0 13l3.6-3.6l2.9 6.5l2.2-1l-2.9-6.5h5z', 'part'),
    rect(100, 26, 100, 70, 5, 'part'),
    menuRows(100, 200, 29, 14, [
      { w: 40, kbd: 14 },
      { w: 54, hl: true, kbd: 14 },
      'sep',
      { w: 46, sub: true },
      { w: 36 },
    ]),
  ])
}

export function menuDrawing() {
  const x0 = 100,
    x1 = 330,
    top = 92,
    rh = 30
  return frame({
    name: 'Menu',
    total: 14,
    scale: 1,
    parts: [
      ['Item', 'highlighted on hover'],
      ['CheckboxItem', 'aria-checked'],
      ['SubmenuTrigger', 'opens a nested menu'],
      ['Popup', 'min-w-32 · rounded-md'],
      ['Trigger', 'button · aria-expanded'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      box(x0, 40, 100, 40, 6, 'part tintp'),
      bar(x0 + 14, 40, 50, 6, 'bar dk'),
      icon(CHEVRON, x0 + 82, 40, 16, 'tick'),
      rect(x0, top, x1 - x0, 5 * rh + 8 + 8, 6, 'part'),
      menuRows(x0, x1, top + 4, rh, [
        { w: 90, kbd: 26 },
        { w: 110, hl: true, kbd: 26 },
        { w: 80, check: true },
        'sep',
        { w: 100, sub: true },
        { w: 70 },
      ]),
      text(x1 + 8, top - 2, 'sideOffset 4', 'dim start'),
    ],
    bals: [
      [1, x1 - 4, top + 4 + rh * 1.5],
      [2, x1 - 4, top + 4 + rh * 2.5],
      [3, x1 - 4, top + 12 + rh * 3.5],
      [4, x1, top + 5 * rh + 14, 266],
      [5, x0 + 100, 40],
    ],
  })
}
export function menuCover() {
  return cover('Menu', [
    box(60, 13, 56, 20, 5, 'part tintp'),
    bar(68, 13, 26, 4, 'bar dk'),
    icon(CHEVRON, 106, 13, 11, 'tick'),
    rect(60, 27, 150, 70, 5, 'part'),
    menuRows(60, 210, 30, 14, [
      { w: 50, kbd: 18 },
      { w: 64, hl: true, kbd: 18 },
      'sep',
      { w: 56, sub: true },
      { w: 40 },
    ]),
  ])
}

export function menubarDrawing() {
  const x0 = 60,
    x1 = 420,
    y = 50,
    h = 44,
    tw = 70,
    ws = [36, 36, 40, 34]
  return frame({
    name: 'Menubar',
    total: 5,
    scale: 1,
    parts: [
      ['Menu.Item', 'inside the open menu'],
      ['Menu.Popup', 'under its trigger'],
      ['Menu.Trigger', 'one per menu'],
      ['Menubar', 'flex · rounded-md · p-1'],
    ],
    body: [
      vline(x0 + 6 + tw / 2, 20, 290, 'axis'),
      rect(x0, y - h / 2, x1 - x0, h, 7, 'part'),
      box(x0 + 6, y, tw, h - 12, 5, 'tint'),
      ...ws.map((w, i) => bar(x0 + 6 + i * tw + (tw - w) / 2, y, w, 6, i === 0 ? 'bar dk' : 'bar')),
      rect(x0 + 6, y + h / 2 + 8, 210, 4 * 30 + 16, 6, 'part'),
      menuRows(x0 + 6, x0 + 216, y + h / 2 + 12, 30, [
        { w: 80, kbd: 26 },
        { w: 100, hl: true, kbd: 26 },
        'sep',
        { w: 70 },
        { w: 90, sub: true },
      ]),
    ],
    bals: [
      [1, x0 + 212, y + h / 2 + 12 + 45],
      [2, x0 + 216, y + h / 2 + 140, 216],
      [3, x0 + 6 + 4 * tw - 10, y],
      [4, x1, y - 14, y - 26],
    ],
  })
}
export function menubarCover() {
  const x0 = 40,
    tw = 46
  return cover('Menubar', [
    rect(x0, 10, 200, 24, 5, 'part'),
    box(x0 + 3, 22, tw, 18, 4, 'tint'),
    ...[26, 26, 30, 22].map((w, i) =>
      bar(x0 + 3 + i * tw + (tw - w) / 2, 22, w, 4, i === 0 ? 'bar dk' : 'bar'),
    ),
    rect(x0 + 3, 40, 110, 56, 5, 'part'),
    menuRows(x0 + 3, x0 + 113, 43, 13, [
      { w: 40, kbd: 14 },
      { w: 52, hl: true, kbd: 14 },
      'sep',
      { w: 44, sub: true },
    ]),
  ])
}

// ── Navigation Menu: List of Triggers, a wide Content of Links in the Viewport ──────────────
export function navigationMenuDrawing() {
  const x0 = 60,
    x1 = 420,
    y = 40,
    pt = 80,
    pb = 276
  const card = (x, yy, hl) =>
    rect(x, yy, 160, 80, 6, hl ? 'part tintp' : 'part') +
    bar(x + 14, yy + 24, 80, 6, 'bar dk') +
    bar(x + 14, yy + 42, 120, 5) +
    bar(x + 14, yy + 54, 90, 5)
  return frame({
    name: 'Navigation Menu',
    total: 12,
    scale: 1,
    parts: [
      ['Link', 'a card in the content'],
      ['Content', 'per trigger'],
      ['Trigger', 'chevron · aria-expanded'],
      ['List', 'flex · gap-1'],
      ['Viewport', 'sized to the content'],
    ],
    body: [
      rect(x0 - 4, y - 22, 300, 44, 4, 'thin dashed'),
      bar(x0 + 10, y, 60, 6, 'bar dk'),
      chevU(x0 + 82, y, 14, 'tick'),
      bar(x0 + 110, y, 60, 6),
      icon(CHEVRON, x0 + 182, y, 14, 'tick ink'),
      bar(x0 + 210, y, 50, 6),
      rect(x0, pt, x1 - x0, pb - pt, 8, 'part'),
      arrow(x0 + 46, pt, 'up'),
      rect(x0 + 12, pt + 12, x1 - x0 - 24, pb - pt - 24, 4, 'thin dashed'),
      card(x0 + 22, pt + 22, true),
      card(x0 + 196, pt + 22),
      card(x0 + 22, pt + 112),
      card(x0 + 196, pt + 112),
    ],
    bals: [
      [1, x0 + 356, pt + 62],
      [2, x1 - 12, pb - 30, pb - 24],
      [3, x0 + 190, y, y],
      [4, x0 + 296, y - 20, y - 26 + 50 - 50 + 6],
      [5, x1, pt + 14, pt + 14 + 92 - 92 + 2],
    ],
  })
}
export function navigationMenuCover() {
  const x0 = 40
  const card = (x, y, hl) =>
    rect(x, y, 90, 24, 4, hl ? 'part tintp' : 'part') +
    bar(x + 8, y + 9, 40, 3.5, 'bar dk') +
    bar(x + 8, y + 16, 60, 3)
  return cover('Navigation Menu', [
    bar(x0 + 6, 14, 36, 4.5, 'bar dk'),
    chevU(x0 + 50, 14, 9, 'tick'),
    bar(x0 + 66, 14, 36, 4.5),
    icon(CHEVRON, x0 + 110, 14, 9, 'tick ink'),
    bar(x0 + 124, 14, 30, 4.5),
    rect(x0, 26, 200, 70, 6, 'part'),
    arrow(x0 + 28, 26, 'up', 5),
    card(x0 + 8, 34, true),
    card(x0 + 102, 34),
    card(x0 + 8, 64),
    card(x0 + 102, 64),
  ])
}

// ── Autocomplete / Combobox: an Input, a Popup List of Items ────────────────────────────────
const suggest = (x0, x1, cy, rh, hl, mw, rw) =>
  (hl ? box(x0 + 4, cy, x1 - x0 - 8, rh - 4, 4, 'tint') : '') +
  bar(x0 + 12, cy, mw, Math.max(3.5, rh * 0.18), 'bar fwb') +
  bar(x0 + 12 + mw + 3, cy, rw, Math.max(3.5, rh * 0.18))
export function autocompleteDrawing() {
  const x0 = 80,
    x1 = 380,
    iy = 50,
    h = 44,
    pt = 104,
    rh = 36
  return frame({
    name: 'Autocomplete',
    total: 9,
    scale: 1.2,
    parts: [
      ['Item', 'matches the query'],
      ['List', 'role listbox'],
      ['Popup', 'w-(--anchor-width)'],
      ['Input', 'role combobox'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      box(x0, iy, x1 - x0, h, 8, 'part'),
      text(x0 + 14, iy + 6, 'ap', 'val st', 17),
      path(`M${x0 + 38} ${iy - 11}V${iy + 11}`, 'caret'),
      rect(x0, pt, x1 - x0, 4 * rh + 8, 8, 'part'),
      rect(x0 + 2, pt + 2, x1 - x0 - 4, 4 * rh + 4, 6, 'thin dashed'),
      ...[0, 1, 2, 3].map((i) =>
        suggest(x0, x1, pt + 4 + rh * i + rh / 2, rh, i === 1, 24, [90, 120, 70, 100][i]),
      ),
    ],
    bals: [
      [1, x1 - 4, pt + 4 + rh * 1.5],
      [2, x1 - 2, pt + 4 * rh, pt + 4 * rh - 10],
      [3, x1, pt + 8, pt + 4],
      [4, x1, iy],
    ],
  })
}
export function autocompleteCover() {
  const x0 = 60,
    x1 = 220
  return cover('Autocomplete', [
    box(x0, 20, x1 - x0, 26, 5, 'part'),
    text(x0 + 10, 25, 'ap', 'val st', 13),
    path(`M${x0 + 29} 13V27`, 'caret'),
    rect(x0, 38, x1 - x0, 56, 5, 'part'),
    ...[0, 1, 2].map((i) => suggest(x0, x1, 46 + 17 * i + 3, 17, i === 0, 14, [60, 80, 46][i])),
  ])
}
export function comboboxDrawing() {
  const x0 = 80,
    x1 = 380,
    iy = 50,
    h = 44,
    pt = 104,
    rh = 36,
    ck = x1 - 22,
    rows = [0, 1, 2, 3]
  return frame({
    name: 'Combobox',
    total: 14,
    scale: 1.2,
    parts: [
      ['ItemIndicator', 'check · selected'],
      ['Item', 'role option'],
      ['Popup', 'w-(--anchor-width)'],
      ['Clear', 'clears the input'],
      ['Trigger', 'chevron · opens'],
      ['Input', 'role combobox'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      box(x0, iy, x1 - x0, h, 8, 'part'),
      bar(x0 + 14, iy, 70, 7, 'bar dk'),
      path(`M${x0 + 90} ${iy - 11}V${iy + 11}`, 'caret'),
      icon(XMARK, x1 - 48, iy, 14, 'tick ink'),
      icon(CHEVRON, x1 - 22, iy, 16, 'tick ink'),
      vline(x1 - 36, iy - 12, iy + 12, 'thin'),
      rect(x0, pt, x1 - x0, 4 * rh + 8, 8, 'part'),
      ...rows.map((i) => {
        const cy = pt + 4 + rh * i + rh / 2
        return (
          (i === 1 ? box(x0 + 4, cy, x1 - x0 - 8, rh - 4, 4, 'tint') : '') +
          bar(x0 + 14, cy, [90, 110, 70, 100][i], 6, i === 1 ? 'bar dk' : 'bar') +
          (i === 1 ? icon(CHECK, ck, cy, 18, 'tick') : '')
        )
      }),
    ],
    bals: [
      [1, ck + 8, pt + 4 + rh * 1.5],
      [2, x1 - 4, pt + 4 + rh * 2.5],
      [3, x1, pt + 8, pt + 4 + 2],
      [4, x1 - 48, iy - 8, 26],
      [5, x1 - 15, iy - 8 + 16, iy + 2],
      [6, x1, iy + h / 2 - 2, iy + 26],
    ],
  })
}
export function comboboxCover() {
  const x0 = 60,
    x1 = 220
  return cover('Combobox', [
    box(x0, 20, x1 - x0, 26, 5, 'part'),
    bar(x0 + 10, 20, 50, 4.5, 'bar dk'),
    path(`M${x0 + 64} 13V27`, 'caret'),
    icon(XMARK, x1 - 30, 20, 10, 'tick ink'),
    icon(CHEVRON, x1 - 12, 20, 11, 'tick ink'),
    rect(x0, 38, x1 - x0, 56, 5, 'part'),
    ...[0, 1, 2].map((i) => {
      const cy = 49 + 17 * i
      return (
        (i === 1 ? box(x0 + 3, cy, x1 - x0 - 6, 15, 3, 'tint') : '') +
        bar(x0 + 10, cy, [60, 76, 50][i], 3.5, i === 1 ? 'bar dk' : 'bar') +
        (i === 1 ? icon(CHECK, x1 - 13, cy, 11, 'tick') : '')
      )
    }),
  ])
}

// ── Toast: Viewport in a corner, stacked Roots ──────────────────────────────────────────────
export function toastDrawing() {
  const x0 = 140,
    x1 = 430,
    t = 196,
    b = 284
  return frame({
    name: 'Toast',
    total: 8,
    scale: 1,
    parts: [
      ['Close', 'top-right'],
      ['Title', 'font-medium'],
      ['Description', 'text-muted'],
      ['Root', 'one toast · swipe'],
      ['Viewport', 'fixed · bottom-right'],
    ],
    body: [
      rect(40, 30, 400, 266, 6, 'thin dashed'),
      rect(x0 + 28, t - 22, x1 - x0 - 56, 60, 8, 'part'),
      rect(x0 + 14, t - 11, x1 - x0 - 28, 60, 8, 'part'),
      rect(x0, t, x1 - x0, b - t, 8, 'part'),
      icon(XMARK, x1 - 18, t + 12, 12, 'tick ink'),
      bar(x0 + 18, t + 24, 120, 7, 'bar dk'),
      bar(x0 + 18, t + 44, 200, 5),
      box(x1 - 82, b - 24, 64, 26, 5, 'part fw'),
      bar(x1 - 66, b - 24, 32, 4, 'bar w'),
      text(52, 50, 'viewport · bottom-right', 'dim start'),
    ],
    bals: [
      [1, x1 - 12, t + 12, t - 6],
      [2, x0 + 138, t + 24, t + 20],
      [3, x0 + 218, t + 44, t + 46],
      [4, x1, b - 24, b - 4],
      [5, 440, 60],
    ],
  })
}
export function toastCover() {
  const x0 = 70,
    x1 = 236,
    t = 44,
    b = 92
  return cover('Toast', [
    `<g class="trace">${path('M250 4V96H20', 'thin dashed')}</g>`,
    rect(x0 + 20, t - 20, x1 - x0 - 40, 40, 6, 'part'),
    rect(x0 + 10, t - 10, x1 - x0 - 20, 40, 6, 'part'),
    rect(x0, t, x1 - x0, b - t, 6, 'part'),
    icon(XMARK, x1 - 10, t + 9, 8, 'tick ink'),
    bar(x0 + 12, t + 14, 64, 5, 'bar dk'),
    bar(x0 + 12, t + 25, 100, 3.5),
    box(x1 - 44, b - 12, 34, 14, 4, 'part fw'),
  ])
}

// ── Providers: no visual of their own; drawn as a wrapper around what they configure ───────
export function cspProviderDrawing() {
  return frame({
    name: 'CSP Provider',
    total: 1,
    scale: 1,
    parts: [['CSPProvider', 'nonce · styles']],
    body: [
      rect(56, 40, 384, 250, 8, 'thin dashed'),
      text(70, 60, '<CSPProvider nonce>', 'dim start'),
      rect(80, 80, 336, 56, 6, 'part'),
      bar(96, 100, 120, 6, 'bar dk'),
      bar(96, 116, 200, 5),
      rect(80, 150, 336, 56, 6, 'part'),
      bar(96, 170, 100, 6, 'bar dk'),
      bar(96, 186, 170, 5),
      ...[0, 1, 2].map(
        (i) =>
          rect(80 + i * 116, 228, 104, 36, 5, 'part tintp') +
          text(80 + i * 116 + 52, 251, '&lt;style&gt;', 'val c fwt', 13),
      ),
    ],
    bals: [[1, 440, 60]],
  })
}
export function cspProviderCover() {
  return cover('CSP Provider', [
    rect(34, 6, 212, 88, 6, 'thin dashed'),
    text(44, 20, 'nonce', 'dim start'),
    rect(48, 28, 184, 20, 4, 'part'),
    bar(58, 38, 70, 4, 'bar dk'),
    ...[0, 1, 2].map(
      (i) =>
        rect(48 + i * 63, 58, 58, 26, 4, 'part tintp') +
        text(48 + i * 63 + 29, 75, '&lt;style&gt;', 'val c fwt', 10),
    ),
  ])
}
export function directionProviderDrawing() {
  const row = (y, rtl) =>
    [140, 90, 170]
      .map((w, i) => bar(rtl ? 400 - w : 80, y + i * 18, w, 6, i === 0 ? 'bar dk' : 'bar'))
      .join('')
  return frame({
    name: 'Direction Provider',
    total: 1,
    scale: 1,
    parts: [['DirectionProvider', 'direction ltr | rtl']],
    body: [
      rect(56, 40, 384, 250, 8, 'thin dashed'),
      text(70, 60, '<DirectionProvider direction>', 'dim start'),
      rect(70, 76, 356, 92, 6, 'part'),
      row(100, false),
      path('M80 152h44m-6-5l6 5l-6 5', 'tick ink'),
      text(410, 156, 'ltr', 'dim end'),
      rect(70, 184, 356, 92, 6, 'part tintp'),
      row(208, true),
      path('M400 260h-44m6-5l-6 5l6 5', 'tick'),
      text(86, 264, 'rtl', 'dim start'),
    ],
    bals: [[1, 440, 60]],
  })
}
export function directionProviderCover() {
  return cover('Direction Provider', [
    rect(34, 6, 212, 88, 6, 'thin dashed'),
    bar(50, 20, 90, 4.5, 'bar dk'),
    bar(50, 29, 60, 3.5),
    path('M50 40h30m-4-3.5l4 3.5l-4 3.5', 'tick ink'),
    bar(140, 58, 90, 4.5, 'bar dk'),
    bar(170, 67, 60, 3.5),
    path('M230 80h-30m4-3.5l-4 3.5l4 3.5', 'tick'),
  ])
}

// ── Calendar / RangeCalendar: a month in a 7-column grid. Root (role group, p-8) holds the
// heading row (28px Prev/Next buttons around the Heading), the Grid (role grid, 36px cells,
// 32px Day spans inside focusable Cells) with a 22px GridHeader of HeaderCells and a GridBody of five GridRows ─
// box centred on x, like the other drawings of this sheet use it from the left
const cbox = (cx, cy, w, h, r, cls) => box(cx - w / 2, cy, w, h, r, cls)
const MONTH = { x0: 70, pad: 8, cell: 36, top: 24, headH: 28, hdrH: 22, rows: 5 }
function monthGeometry() {
  const { x0, pad, cell, top, headH, hdrH, rows } = MONTH
  const gx = x0 + pad,
    gw = 7 * cell,
    w = gw + 2 * pad,
    yHead = top + pad + headH / 2,
    hdrTop = top + pad + headH + 6,
    rowTop = hdrTop + hdrH,
    bottom = rowTop + rows * cell + pad
  return {
    x0,
    pad,
    cell,
    top,
    headH,
    hdrH,
    rows,
    gx,
    gw,
    w,
    yHead,
    hdrTop,
    rowTop,
    bottom,
    x1: x0 + w,
    cx: (c) => gx + cell * c + cell / 2,
    cy: (r) => rowTop + cell * r + cell / 2,
  }
}
// everything the two months share: root, heading row, header row, day numbers. `day(r, c)`
// returns the class of that day's number bar, or null when the sheet draws the cell itself.
function monthBase(m) {
  const out = [
    vline(m.x0, 12, 306, 'axis'),
    vline(m.x1, 12, 306, 'axis'),
    cbox(m.x0 + m.w / 2, (m.top + m.bottom) / 2, m.w, m.bottom - m.top, 8, 'part'),
    // heading row: PrevButton, Heading (aria-live), NextButton
    cbox(m.gx + 14, m.yHead, 28, 28, 6, 'thin'),
    icon(CHEVRON_L, m.gx + 14, m.yHead, 14, 'tick ink'),
    cbox(m.gx + m.gw - 14, m.yHead, 28, 28, 6, 'thin'),
    icon(CHEVRON_R, m.gx + m.gw - 14, m.yHead, 14, 'tick ink'),
    bar(m.gx + m.gw / 2 - 34, m.yHead, 68, 5, 'bar dk'),
    cbox(m.gx + m.gw / 2 + 50, m.yHead, 24, 24, 6, 'thin'),
    icon(CHEVRON, m.gx + m.gw / 2 + 50, m.yHead, 12, 'tick ink'),
  ]
  // header cells: abbreviated weekday names
  for (let c = 0; c < 7; c++) out.push(bar(m.cx(c), m.hdrTop + m.hdrH / 2, 10, 3.5))
  return out
}
const dayBar = (m, r, c, cls) => bar(m.cx(c), m.cy(r), 10, 3.5, cls)
const NOV = (r, c) => (r === 0 && c < 2) || (r === 4 && c > 3) // outside-month cells
const CHEVRON_L = [
  [
    [15, 6],
    [9, 12],
    [15, 18],
  ],
]
const CHEVRON_R = [
  [
    [9, 6],
    [15, 12],
    [9, 18],
  ],
]
// the other views' grids, as insets under the day view: MonthGrid and YearGrid, 4 columns of 3 rows
function viewInsets(x, y) {
  const one = (x0, label, sel) => {
    const out = [
      rect(x0, y, 46, 38, 3, 'thin dashed'),
      `<text class="dim" x="${f(x0 + 23)}" y="${y - 4}" style="font-size:6.5px">${label}</text>`,
    ]
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        const cx = x0 + 5.75 + 11.5 * c,
          cy = y + 6.33 + 12.67 * r
        out.push(
          r * 4 + c === sel
            ? rect(cx - 4.5, cy - 4.5, 9, 9, 2.5, 'part fw')
            : bar(cx, cy, 6, 2.5, 'bar dk'),
        )
      }
    return out
  }
  return [...one(x, 'MonthGrid', 10), ...one(x + 50, 'YearGrid', 6)]
}
const monthFrame = (name, parts, body, bals, m) =>
  frame({
    name,
    total: parts.length,
    scale: 1,
    rowH: 18,
    parts,
    body: [
      ...body,
      ...viewInsets(344, 246),
      dimH(m.gx, m.gx + m.gw, 300, m.bottom + 2, '7 × 36'),
      dimV(m.x0 - 22, m.rowTop, m.rowTop + m.cell, m.x0 - 4, '36'),
    ],
    bals,
  })
// the outlines that name the structure: GridHeader, GridBody and one GridRow, Cell
function monthParts(m) {
  return [
    cbox(m.gx + m.gw / 2, m.hdrTop + m.hdrH / 2, m.gw, m.hdrH, 2, 'thin dashed'),
    cbox(
      m.gx + m.gw / 2,
      m.rowTop + (m.rows * m.cell) / 2,
      m.gw + 4,
      m.rows * m.cell + 4,
      3,
      'thin dashed',
    ),
    cbox(m.gx + m.gw / 2, m.cy(0), m.gw, m.cell - 2, 3, 'thin dashed'),
    cbox(m.cx(6), m.cy(3), m.cell, m.cell, 2, 'thin dashed'),
  ]
}
const CAL_NAMES = [
  ['Root', 'role group'],
  ['Prev/NextButton', 'steps the period'],
  ['Heading', 'aria-live polite'],
  ['ViewTrigger', 'button · data-view'],
  ['Grid', 'role grid, day view'],
  ['GridHeader / Body', 'HeaderCell · GridRow'],
  ['Cell', 'gridcell, roving tab stop'],
  ['Day / Month / Year', 'presentational span'],
  ['MonthGrid / YearGrid', 'role grid, other views'],
]
const monthBals = (m, dx, dy) => [
  [1, m.x1, m.top + 6, 40],
  [2, m.gx + 28, m.yHead - 8, 62],
  [3, m.gx + m.gw / 2 + 34, m.yHead - 3, 84],
  [4, m.gx + m.gw / 2 + 62, m.yHead + 9, 106],
  [5, m.x1 - 2, m.rowTop + 2.5 * m.cell, 128],
  [6, m.gx + m.gw, m.hdrTop + m.hdrH / 2, 150],
  [7, m.cx(6), m.cy(3), 172],
  [8, dx, dy, 194],
  [9, 440, 265, 216],
]
export function calendarDrawing() {
  const m = monthGeometry()
  const sel = [2, 3],
    today = [1, 4],
    na = [
      [3, 1],
      [3, 2],
    ]
  const body = monthBase(m)
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < 7; c++) {
      if (r === sel[0] && c === sel[1]) continue
      body.push(dayBar(m, r, c, NOV(r, c) ? 'bar' : 'bar dk'))
    }
  // today: ring on the day; unavailable: struck through; selected: filled, with the focus ring
  body.push(circle(m.cx(today[1]), m.cy(today[0]), 16, 'ring'))
  for (const [r, c] of na) body.push(line(m.cx(c) - 9, m.cy(r), m.cx(c) + 9, m.cy(r), 'ink'))
  body.push(
    cbox(m.cx(sel[1]), m.cy(sel[0]), 32, 32, 16, 'part fw'),
    dayBar(m, sel[0], sel[1], 'bar w'),
    cbox(m.cx(sel[1]), m.cy(sel[0]), 38, 38, 19, 'ring fwline'),
    ...monthParts(m),
  )
  return monthFrame(
    'Calendar',
    CAL_NAMES,
    body,
    monthBals(m, m.cx(sel[1]) + 16, m.cy(sel[0]) - 6),
    m,
  )
}
export function calendarCover() {
  const x0 = 80,
    w = 120,
    cw = 15,
    gx = x0 + (w - 7 * cw) / 2,
    rh = 11,
    rt = 34,
    cx = (c) => gx + cw * c + cw / 2,
    cy = (r) => rt + rh * r + rh / 2
  const body = [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x0 + w, 4, 96, 'axis')}</g>`,
    `<rect class="part" x="${x0}" y="6" width="${w}" height="88" rx="6"/>`,
    icon(CHEVRON_L, gx + 6, 17, 9, 'tick ink'),
    icon(CHEVRON_R, gx + 7 * cw - 6, 17, 9, 'tick ink'),
    bar(x0 + w / 2 - 17, 17, 34, 4, 'bar dk'),
    icon(CHEVRON, x0 + w / 2 + 25, 17, 7, 'tick ink'),
  ]
  for (let c = 0; c < 7; c++) body.push(bar(cx(c), 28, 5, 2.5))
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 7; c++) {
      if (r === 2 && c === 3) continue
      body.push(bar(cx(c), cy(r), 5, 2.5, NOV(r, c) ? 'bar' : 'bar dk'))
    }
  body.push(
    circle(cx(4), cy(1), 5.4, 'ring'),
    `<circle class="part fw" cx="${f(cx(3))}" cy="${f(cy(2))}" r="5"/>`,
    bar(cx(3), cy(2), 5, 2.5, 'bar w'),
    circle(cx(3), cy(2), 6.6, 'ring fwline'),
  )
  return cover('Calendar', body)
}

const RANGE_NAMES = [
  ['RangeCalendar.Root', 'role group'],
  ['Prev/NextButton', 'steps the period'],
  ['Heading', 'aria-live polite'],
  ['ViewTrigger', 'button · data-view'],
  ['Grid', 'role grid, day view'],
  ['GridHeader / Body', 'HeaderCell abbr · GridRow'],
  ['Cell', 'gridcell, aria-selected'],
  ['Day / Month / Year', 'range-start/in-range/end'],
  ['MonthGrid / YearGrid', 'role grid, other views'],
]
// a horizontal band across cells c0..c1 of row r (cell centres c0 to c1)
export function rangeCalendarDrawing() {
  const m = monthGeometry()
  const band = (r, c0, c1, cls, left = false, right = false) => {
    const xa = left ? m.cx(c0) : m.gx + m.cell * c0,
      xb = right ? m.cx(c1) : m.gx + m.cell * (c1 + 1)
    return cbox((xa + xb) / 2, m.cy(r), xb - xa, 32, 0, cls)
  }
  const body = monthBase(m)
  // selected range: start (1,3) -> in-range -> end (2,1); pending preview from the anchor (3,3)
  const start = [1, 3],
    end = [2, 1],
    anchor = [3, 3],
    hover = [4, 1]
  body.push(
    band(1, 3, 6, 'tint', true),
    band(2, 0, 1, 'tint', false, true),
    // preview: the cells between the anchor and the hovered cell, dashed
    band(3, 0, 3, 'thin dashed', false, true),
    band(4, 0, 1, 'thin dashed', false, true),
  )
  const special = new Set(['1,3', '2,1', '3,3'])
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < 7; c++) {
      if (special.has(`${r},${c}`)) continue
      const inR = (r === 1 && c > 3) || (r === 2 && c < 1)
      body.push(dayBar(m, r, c, NOV(r, c) ? 'bar' : inR ? 'bar dk' : 'bar dk'))
    }
  for (const [r, c] of [start, end, anchor])
    body.push(cbox(m.cx(c), m.cy(r), 32, 32, 16, 'part fw'), dayBar(m, r, c, 'bar w'))
  body.push(
    circle(m.cx(hover[1]), m.cy(hover[0]), 16, 'ring'),
    cbox(m.cx(anchor[1]), m.cy(anchor[0]), 38, 38, 19, 'ring fwline'),
    ...monthParts(m),
  )
  return monthFrame(
    'RangeCalendar',
    RANGE_NAMES,
    body,
    monthBals(m, m.cx(end[1]) + 16, m.cy(end[0]) - 6),
    m,
  )
}
export function rangeCalendarCover() {
  const x0 = 80,
    w = 120,
    cw = 15,
    gx = x0 + (w - 7 * cw) / 2,
    rh = 11,
    rt = 34,
    cx = (c) => gx + cw * c + cw / 2,
    cy = (r) => rt + rh * r + rh / 2
  const body = [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x0 + w, 4, 96, 'axis')}</g>`,
    `<rect class="part" x="${x0}" y="6" width="${w}" height="88" rx="6"/>`,
    icon(CHEVRON_L, gx + 6, 17, 9, 'tick ink'),
    icon(CHEVRON_R, gx + 7 * cw - 6, 17, 9, 'tick ink'),
    bar(x0 + w / 2 - 17, 17, 34, 4, 'bar dk'),
    icon(CHEVRON, x0 + w / 2 + 25, 17, 7, 'tick ink'),
    // range: (1,3) to (2,1), the tail of the preview dashed on row 3
    cbox((cx(3) + gx + 7 * cw) / 2, cy(1), gx + 7 * cw - cx(3), 9, 0, 'tint'),
    cbox((gx + cx(1)) / 2, cy(2), cx(1) - gx, 9, 0, 'tint'),
    cbox((gx + cx(2)) / 2, cy(3), cx(2) - gx, 9, 0, 'thin dashed'),
  ]
  for (let c = 0; c < 7; c++) body.push(bar(cx(c), 28, 5, 2.5))
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 7; c++) {
      if ((r === 1 && c === 3) || (r === 2 && c === 1)) continue
      body.push(bar(cx(c), cy(r), 5, 2.5, NOV(r, c) ? 'bar' : 'bar dk'))
    }
  for (const [r, c] of [
    [1, 3],
    [2, 1],
  ])
    body.push(
      `<circle class="part fw" cx="${f(cx(c))}" cy="${f(cy(r))}" r="5"/>`,
      bar(cx(c), cy(r), 5, 2.5, 'bar w'),
    )
  return cover('Range Calendar', body)
}

// ════ MonthCalendar, MonthRangeCalendar, YearCalendar, YearRangeCalendar: the Calendar's Root and
// heading row over one 4-column grid of 3 rows (MonthGrid or YearGrid, a table of role grid with a
// GridBody and no header row). The month Roots add the ViewTrigger and the other view's grid, drawn
// as an inset; the year Roots have neither (month-year-picker rows 32, 48, 49).
const UG = { x0: 70, pad: 8, top: 24, headH: 28, cols: 4, rows: 3, cw: 63, ch: 52 }
function unitGeometry() {
  const { x0, pad, top, headH, cols, rows, cw, ch } = UG
  const gx = x0 + pad,
    gw = cols * cw,
    w = gw + 2 * pad,
    yHead = top + pad + headH / 2,
    gridTop = top + pad + headH + 6,
    bottom = gridTop + rows * ch + pad
  return {
    x0,
    pad,
    top,
    cw,
    ch,
    rows,
    gx,
    gw,
    w,
    yHead,
    gridTop,
    bottom,
    x1: x0 + w,
    cx: (c) => gx + cw * c + cw / 2,
    cy: (r) => gridTop + ch * r + ch / 2,
  }
}
function unitFrameBody(m, hw, trigger) {
  const mid = m.gx + m.gw / 2
  const out = [
    vline(m.x0, 12, 306, 'axis'),
    vline(m.x1, 12, 306, 'axis'),
    cbox(m.x0 + m.w / 2, (m.top + m.bottom) / 2, m.w, m.bottom - m.top, 8, 'part'),
    cbox(m.gx + 14, m.yHead, 28, 28, 6, 'thin'),
    icon(CHEVRON_L, m.gx + 14, m.yHead, 14, 'tick ink'),
    cbox(m.gx + m.gw - 14, m.yHead, 28, 28, 6, 'thin'),
    icon(CHEVRON_R, m.gx + m.gw - 14, m.yHead, 14, 'tick ink'),
    bar(mid - hw / 2, m.yHead, hw, 5, 'bar dk'),
  ]
  if (trigger)
    out.push(
      cbox(mid + hw / 2 + 16, m.yHead, 24, 24, 6, 'thin'),
      icon(CHEVRON, mid + hw / 2 + 16, m.yHead, 12, 'tick ink'),
    )
  return out
}
// the cells: a bar per month or year; `sel` filled, `range` a tinted band, `today` a ring, `off` struck
function unitCells(m, unit, { sel = [], range = null, today = null, off = [], focus = null }) {
  const bw = unit === 'year' ? 30 : 22,
    key = (r, c) => `${r},${c}`,
    special = new Set([...sel, ...off].map(([r, c]) => key(r, c)))
  const out = []
  if (range) {
    const [s, e] = range,
      h = m.ch - 14,
      L = (c) => m.gx + m.cw * c
    out.push(
      cbox((m.cx(s[1]) + L(4)) / 2, m.cy(s[0]), L(4) - m.cx(s[1]), h, 0, 'tint'),
      cbox((L(0) + m.cx(e[1])) / 2, m.cy(e[0]), m.cx(e[1]) - L(0), h, 0, 'tint'),
    )
  }
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < UG.cols; c++)
      if (!special.has(key(r, c))) out.push(bar(m.cx(c), m.cy(r), bw, 3.5, 'bar dk'))
  if (today) out.push(cbox(m.cx(today[1]), m.cy(today[0]), m.cw - 14, m.ch - 18, 9, 'ring'))
  for (const [r, c] of off)
    out.push(
      bar(m.cx(c), m.cy(r), bw, 3.5, 'bar'),
      line(m.cx(c) - bw / 2 - 3, m.cy(r), m.cx(c) + bw / 2 + 3, m.cy(r), 'ink'),
    )
  for (const [r, c] of sel)
    out.push(
      cbox(m.cx(c), m.cy(r), m.cw - 14, m.ch - 18, 9, 'part fw'),
      bar(m.cx(c), m.cy(r), bw, 3.5, 'bar w'),
    )
  if (focus) out.push(cbox(m.cx(focus[1]), m.cy(focus[0]), m.cw - 8, m.ch - 12, 12, 'ring fwline'))
  return out
}
function unitOutlines(m) {
  return [
    cbox(
      m.gx + m.gw / 2,
      m.gridTop + (m.rows * m.ch) / 2,
      m.gw + 4,
      m.rows * m.ch + 4,
      3,
      'thin dashed',
    ),
    cbox(m.gx + m.gw / 2, m.cy(0), m.gw, m.ch - 2, 3, 'thin dashed'),
    cbox(m.cx(3), m.cy(1), m.cw, m.ch, 2, 'thin dashed'),
  ]
}
function unitNotes(m, lines) {
  const y = m.bottom + 36
  return [
    rect(m.x0, y, m.w, 12 + lines.length * 9.5, 4, 'thin'),
    ...lines.map((s, i) => text(m.x0 + 8, y + 10 + i * 9.5, s, 'tn')),
  ]
}
const UNIT_NOTES = {
  month: [
    'ViewTrigger: next coarser view, then back to the unit',
    'focus stays on the trigger, the Heading names the period',
    'Prev / Next page by one year; a press keeps the value',
  ],
  year: [
    'Prev / Next page by yearsPerPage (12), via visibleYear',
    'Heading is the page, 2020 – 2031; Year text in locale digits',
    'cells outside min / max are aria-disabled, not hidden',
  ],
}
function unitCalendarDrawing(unit, range) {
  const m = unitGeometry(),
    isMonth = unit === 'month',
    name = `${isMonth ? 'Month' : 'Year'}${range ? 'Range' : ''}Calendar`,
    hw = isMonth ? 44 : 84,
    mid = m.gx + m.gw / 2
  const body = [
    ...unitFrameBody(m, hw, isMonth),
    ...unitCells(
      m,
      unit,
      range
        ? {
            range: [
              [0, 2],
              [1, 1],
            ],
            sel: [
              [0, 2],
              [1, 1],
            ],
            today: [2, 0],
            off: [[2, 3]],
            focus: [1, 1],
          }
        : { sel: [[1, 2]], today: [2, 0], off: [[2, 3]], focus: [1, 2] },
    ),
    ...unitOutlines(m),
  ]
  const e = range ? [1, 1] : [1, 2]
  const parts = [
    ['Root', range ? 'role group, status region' : 'role group'],
    ['Prev/NextButton', isMonth ? 'steps the year' : 'steps the page'],
    ['Heading', 'aria-live polite'],
    ...(isMonth ? [['ViewTrigger', 'button · data-view']] : []),
    [isMonth ? 'MonthGrid' : 'YearGrid', 'role grid'],
    ['GridBody', 'GridRow rows'],
    ['Cell', range ? 'gridcell, aria-selected' : 'gridcell, roving tab stop'],
    [isMonth ? 'Month / Year' : 'Year', 'presentational span'],
    ...(isMonth ? [['YearGrid', 'role grid, year view']] : []),
  ]
  const bals = [
    [1, m.x1, m.top + 6, 40],
    [2, m.gx + 28, m.yHead - 8, 62],
    [3, mid + hw / 2, m.yHead - 3, 84],
  ]
  let n = 4,
    by = 106
  const add = (x, y) => {
    bals.push([n++, x, y, by])
    by += 22
  }
  if (isMonth) add(mid + hw / 2 + 28, m.yHead + 9)
  add(m.x1 - 2, m.gridTop + 1.5 * m.ch)
  add(m.gx + m.gw + 2, m.gridTop + 2.5 * m.ch)
  add(m.cx(3), m.cy(1))
  add(m.cx(e[1]) + 14, m.cy(e[0]) - 6)
  const insetX = 360
  const extra = []
  if (isMonth) {
    extra.push(
      rect(insetX, 246, 60, 44, 3, 'thin dashed'),
      `<text class="dim" x="${insetX + 30}" y="242" style="font-size:6.5px">YearGrid</text>`,
    )
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        const cx = insetX + 7.5 + 15 * c,
          cy = 246 + 7.33 + 14.67 * r
        extra.push(
          r * 4 + c === 6
            ? rect(cx - 5.5, cy - 5, 11, 10, 2.5, 'part fw')
            : bar(cx, cy, 8, 2.5, 'bar dk'),
        )
      }
    bals.push([n, insetX + 60, 268, by])
  }
  return frame({
    name,
    total: parts.length,
    scale: 1,
    rowH: isMonth ? 18 : 20.5,
    parts,
    body: [
      ...body,
      ...extra,
      dimH(m.gx, m.gx + m.gw, m.bottom + 22, m.bottom + 2, '4 × 63'),
      dimV(m.x0 - 22, m.gridTop, m.gridTop + m.ch, m.x0 - 4, '52'),
      ...unitNotes(m, UNIT_NOTES[unit]),
    ],
    bals,
  })
}
function unitCalendarCover(unit, range) {
  const isMonth = unit === 'month',
    x0 = 80,
    w = 120,
    cw = 26,
    ch = 17,
    gx = x0 + (w - 4 * cw) / 2,
    rt = 36,
    cx = (c) => gx + cw * c + cw / 2,
    cy = (r) => rt + ch * r + ch / 2
  const body = [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x0 + w, 4, 96, 'axis')}</g>`,
    `<rect class="part" x="${x0}" y="6" width="${w}" height="88" rx="6"/>`,
    icon(CHEVRON_L, gx + 6, 17, 9, 'tick ink'),
    icon(CHEVRON_R, gx + 4 * cw - 6, 17, 9, 'tick ink'),
    bar(x0 + w / 2 - (isMonth ? 11 : 21), 17, isMonth ? 22 : 42, 4, 'bar dk'),
  ]
  if (isMonth) body.push(icon(CHEVRON, x0 + w / 2 + 18, 17, 7, 'tick ink'))
  if (range)
    body.push(
      cbox((cx(2) + gx + 4 * cw) / 2, cy(0), gx + 4 * cw - cx(2), 12, 0, 'tint'),
      cbox((gx + cx(1)) / 2, cy(1), cx(1) - gx, 12, 0, 'tint'),
    )
  const sel = range
    ? [
        [0, 2],
        [1, 1],
      ]
    : [[1, 2]]
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      if (sel.some(([a, b]) => a === r && b === c)) continue
      body.push(bar(cx(c), cy(r), isMonth ? 11 : 15, 2.5, 'bar dk'))
    }
  body.push(cbox(cx(0), cy(2), cw - 6, ch - 4, 4, 'ring'))
  for (const [r, c] of sel)
    body.push(
      cbox(cx(c), cy(r), cw - 6, ch - 4, 4, 'part fw'),
      bar(cx(c), cy(r), isMonth ? 11 : 15, 2.5, 'bar w'),
    )
  body.push(
    cbox(cx(sel[sel.length - 1][1]), cy(sel[sel.length - 1][0]), cw - 2, ch, 5, 'ring fwline'),
  )
  return cover(`${isMonth ? 'Month' : 'Year'} ${range ? 'Range ' : ''}Calendar`, body)
}
export const monthCalendarDrawing = () => unitCalendarDrawing('month', false)
export const monthCalendarCover = () => unitCalendarCover('month', false)
export const monthRangeCalendarDrawing = () => unitCalendarDrawing('month', true)
export const monthRangeCalendarCover = () => unitCalendarCover('month', true)
export const yearCalendarDrawing = () => unitCalendarDrawing('year', false)
export const yearCalendarCover = () => unitCalendarCover('year', false)
export const yearRangeCalendarDrawing = () => unitCalendarDrawing('year', true)
export const yearRangeCalendarCover = () => unitCalendarCover('year', true)

export const SHEETS4_CSS = `
.dw .mask { fill: none; stroke: var(--bg); stroke-width: 2; }
.dw .maskfw { fill: none; stroke: var(--fw, var(--fg)); stroke-width: 2; }
.dw .val.st { text-anchor: start; }
.dw .bar.fwb { fill: var(--fw, var(--fg)); opacity: 1; }
`

// ── Listbox: Root (role listbox, w 220, p-5), Group + GroupLabel, Item (py-7, check in a
// 16px leading column), ItemText, Separator; inline, no popup ──────────────────────────────
export function listboxDrawing() {
  const x0 = 80,
    w = 220,
    x1 = x0 + w,
    top = 34,
    pad = 5,
    gl = 22,
    ih = 32,
    sep = 11,
    ix = x0 + pad,
    iw = w - 2 * pad,
    ck = ix + 16,
    tx = ix + 32
  const g1 = top + pad,
    item = (start, i) => start + gl + ih * i + ih / 2,
    s = g1 + gl + 3 * ih,
    g2 = s + sep,
    bottom = g2 + gl + 2 * ih + pad
  const row = (y, len, cls) => bar(tx, y, len, 5, cls)
  return frame({
    name: 'Listbox',
    total: 8,
    scale: 1,
    parts: [
      ['Root', 'role listbox'],
      ['GroupLabel', 'aria-labelledby'],
      ['Group', 'role group'],
      ['Item', 'role option'],
      ['ItemIndicator', '16px column'],
      ['Separator', 'presentational'],
      ['ItemText', 'typeahead label'],
    ],
    body: [
      vline(x0, 20, 304, 'axis'),
      vline(x1, 20, 304, 'axis'),
      box(x0, (top + bottom) / 2, w, bottom - top, 6, 'part'),
      // group 1: label, three items (the second selected and highlighted)
      bar(tx, g1 + gl / 2, 54, 4, 'bar'),
      box(ix, g1 + (gl + 3 * ih) / 2, iw, gl + 3 * ih, 3, 'thin dashed'),
      row(item(g1, 0), 70),
      box(ix, item(g1, 1), iw, ih, 4, 'tint'),
      icon(CHECK, ck, item(g1, 1), 14, 'tick'),
      row(item(g1, 1), 96, 'bar dk'),
      box(tx - 3, item(g1, 1), 102, 13, 2, 'thin dashed'),
      icon(CHECK, ck, item(g1, 2), 14, 'tick'),
      row(item(g1, 2), 58, 'bar dk'),
      // separator
      line(ix, s + sep / 2, ix + iw, s + sep / 2, 'ink'),
      // group 2: label, two items
      bar(tx, g2 + gl / 2, 46, 4, 'bar'),
      row(item(g2, 0), 84),
      row(item(g2, 1), 64),
      dimH(x0, x1, 300, bottom + 2, '220'),
      dimV(x0 - 22, item(g1, 1) - ih / 2, item(g1, 1) + ih / 2, x0 - 4, '32'),
    ],
    bals: [
      [1, x1, top + 6, 40],
      [2, tx + 54, g1 + gl / 2, 72],
      [3, ix + iw, g1 + gl + ih, 104],
      [4, ix + iw, item(g1, 1), 136],
      [5, ck + 5, item(g1, 2) + 7, 168],
      [6, ix + iw, s + sep / 2, 200],
      [7, tx + 84, item(g2, 0), 232],
    ],
  })
}
export function listboxCover() {
  const x0 = 80,
    w = 120,
    x1 = x0 + w,
    iy = (i) => 18 + 17 * i + 8.5,
    ck = x0 + 13,
    tx = x0 + 24
  return cover('Listbox', [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x1, 4, 96, 'axis')}${line(x0, 96, x1, 96, 'thin')}</g>`,
    `<rect class="part" x="${x0}" y="14" width="${w}" height="76" rx="5"/>`,
    bar(tx, iy(0), 52, 3.5),
    box(x0 + 3, iy(1), w - 6, 17, 3, 'tint'),
    icon(CHECK, ck, iy(1), 11, 'tick'),
    bar(tx, iy(1), 66, 3.5, 'bar dk'),
    icon(CHECK, ck, iy(2), 11, 'tick'),
    bar(tx, iy(2), 44, 3.5, 'bar dk'),
    bar(tx, iy(3), 58, 3.5),
  ])
}

const CHEVRON_RIGHT = [
  [
    [9, 6],
    [15, 12],
    [9, 18],
  ],
]
const CHEVRON_LEFT = [
  [
    [15, 6],
    [9, 12],
    [15, 18],
  ],
]
const CHEVRONS_RIGHT = [
  [
    [6, 7],
    [11, 12],
    [6, 17],
  ],
  [
    [13, 7],
    [18, 12],
    [13, 17],
  ],
]
const CHEVRONS_LEFT = [
  [
    [11, 7],
    [6, 12],
    [11, 17],
  ],
  [
    [18, 7],
    [13, 12],
    [18, 17],
  ],
]
const TRANSFER_ACTIONS = [CHEVRONS_RIGHT, CHEVRON_RIGHT, CHEVRON_LEFT, CHEVRONS_LEFT]
export function transferListDrawing() {
  const S = 0.8,
    x0 = 60,
    lw = 192 * S,
    ab = 32 * S,
    gap = 12 * S,
    ax = x0 + lw + gap,
    tx = ax + ab + gap,
    x1 = tx + lw,
    top = 40,
    ly = top + 28 * S,
    lh = 256 * S,
    ih = 32 * S,
    pad = 5 * S,
    iw = lw - 2 * pad,
    box16 = 16 * S
  const row = (i) => ly + pad + ih / 2 + i * (ih + 2 * S)
  const ab0 = top + (28 * S + lh - (4 * ab + 3 * 8 * S)) / 2
  const by = (i) => ab0 + ab / 2 + i * (ab + 8 * S)
  const indicatorX = (lx) => lx + pad + iw - 16 * S
  const item = (lx, i, len, selected) =>
    [
      selected ? box(lx + pad, row(i), iw, ih, 3, 'tint') : '',
      bar(lx + pad + 8 * S, row(i), len, 4, selected ? 'bar dk' : 'bar'),
      box(indicatorX(lx) - box16 / 2, row(i), box16, box16, 2, selected ? 'part fw' : 'thin'),
      selected ? icon(CHECK, indicatorX(lx), row(i), 10, 'tick w') : '',
    ].join('')
  return frame({
    name: 'Transfer List',
    total: 12,
    scale: S,
    parts: [
      ['Label', 'text-sm · names the List'],
      ['Item', 'role option · h-8'],
      ['Action', 'icon-sm · aria-disabled'],
      ['ItemIndicator', 'bg-primary · 3 : 1'],
      ['List', 'role listbox · h-64'],
      ['Actions', 'ui only · no role'],
      ['Root', 'role group · grid'],
    ],
    body: [
      vline(x0, 22, 300, 'axis'),
      vline(x1, 22, 300, 'axis'),
      rect(x0 - 6, top - 6, x1 - x0 + 12, ly + lh - top + 12, 6, 'thin dashed'),
      bar(x0, top + 8, 52, 5, 'bar dk'),
      bar(tx, top + 8, 44, 5, 'bar dk'),
      rect(x0, ly, lw, lh, 6, 'part'),
      rect(tx, ly, lw, lh, 6, 'part'),
      item(x0, 0, 62, false),
      item(x0, 1, 84, false),
      item(x0, 2, 40, true),
      item(tx, 0, 66, false),
      rect(ax - 3, by(0) - ab / 2 - 3, ab + 6, 4 * ab + 3 * 8 * S + 6, 4, 'thin dashed'),
      ...TRANSFER_ACTIONS.map(
        (shape, i) =>
          box(ax, by(i), ab, ab, 5, 'part') + icon(shape, ax + ab / 2, by(i), 14, 'tick ink'),
      ),
      dimV(x0 - 36, ly, ly + lh, x0 - 4, '256'),
      dimV(x0 - 14, row(0) - ih / 2, row(0) + ih / 2, x0 - 4, '32'),
      `<text class="dim" x="${f(x0 + lw / 2)}" y="${f(ly + lh + 18)}">border foreground/50 · 3 : 1</text>`,
      dimH(ax, ax + ab, 300, by(3) + ab / 2 + 2, '32'),
      dot(indicatorX(x0) + box16 / 2, row(2)),
      `<path class="thin" d="M${f(indicatorX(x0) + box16 / 2)} ${f(row(2))}V${f(by(1) - ab / 2 - 4 * S)}H${BX - 26}L${BX - 9} 136"/>`,
      `<circle class="ink" cx="${BX}" cy="136" r="9"/><text class="num" x="${BX}" y="139.2">4</text>`,
    ],
    bals: [
      [1, tx + 44, top + 8, 40],
      [2, tx + pad + iw, row(0), 72],
      [3, ax + ab, by(0), 104],
      [5, x1, ly + lh - 80, 168],
      [6, ax + ab + 3, by(3) + ab / 2 + 3, 200],
      [7, x1 + 6, ly + lh + 6, 232],
    ],
  })
}
export function transferListCover() {
  const lw = 80,
    x0 = 44,
    ax = x0 + lw + 6,
    ab = 20,
    tx = ax + ab + 6,
    y0 = 14,
    h = 76,
    iy = (i) => y0 + 4 + 8.5 + 17 * i
  const item = (lx, i, len, selected) =>
    [
      selected ? box(lx + 3, iy(i), lw - 6, 15, 3, 'tint') : '',
      bar(lx + 9, iy(i), len, 3.5, selected ? 'bar dk' : 'bar'),
      box(lx + lw - 16, iy(i), 8, 8, 1.5, selected ? 'part fw' : 'thin'),
    ].join('')
  return cover('Transfer List', [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(tx + lw, 4, 96, 'axis')}${line(x0, 96, tx + lw, 96, 'thin')}</g>`,
    rect(x0, y0, lw, h, 5, 'part'),
    rect(tx, y0, lw, h, 5, 'part'),
    item(x0, 0, 40, false),
    item(x0, 1, 52, false),
    item(x0, 2, 28, true),
    item(tx, 0, 44, false),
    box(ax, y0 + h / 2 - 12, ab, ab, 4, 'part'),
    icon(CHEVRON_RIGHT, ax + ab / 2, y0 + h / 2 - 12, 11, 'tick ink'),
    box(ax, y0 + h / 2 + 12, ab, ab, 4, 'part'),
    icon(CHEVRON_LEFT, ax + ab / 2, y0 + h / 2 + 12, 11, 'tick ink'),
  ])
}

// ════ DateField, TimeField, DateTimeField: one Root group over an Input of editable Segments
// (real inputs, role spinbutton) split by literal spans, an optional Clear, and the hidden
// native input plus the visually hidden value text that sit in the Root.
// The three sheets share one drawing; the segment run, the rules box and the keys differ.
const DATE_FIELDS = {
  date: {
    name: 'DateField',
    // [kind, text, sheet width, cover width]
    segs: [
      ['seg', '11', 50, 34],
      ['lit', '/', 12, 12],
      ['seg', '07', 50, 34],
      ['lit', '/', 12, 12],
      ['seg', '2026', 76, 54],
    ],
    focus: 2,
    size: [14, 17],
    aria: ['day', 'aria-valuemin 1 · max 30 · now 7'],
    hidden: ['date', '2026-11-07'],
    valueText: '"Saturday, November 7, 2026"',
    pgs: 'day 7 · month 3 · year 10',
    letters: 'month name prefix (no = November)',
    rules: [
      'day max follows month and year',
      'Feb accepts 29 while year is blank',
      '2026-02-30 is not a value',
      'last segment filled commits',
      'a partial value is never emitted',
    ],
    title: 'Date rules',
  },
  month: {
    name: 'MonthField',
    segs: [
      ['seg', '11', 50, 34],
      ['lit', '/', 12, 12],
      ['seg', '2026', 76, 54],
    ],
    focus: 0,
    size: [14, 17],
    aria: ['month', 'aria-valuemin 1 · max 12 · now 11'],
    hidden: ['month', '2026-11'],
    valueText: '"November 2026"',
    pgs: 'month 3 · year 10',
    letters: 'month name prefix (no = November)',
    rules: [
      'layout from the locale: MM/YYYY, YYYY/MM',
      'year under 1000 commits zero-padded',
      'last segment filled commits',
      'a partial value is never emitted',
    ],
    title: 'Month rules',
  },
  year: {
    name: 'YearField',
    segs: [['seg', '2026', 76, 54]],
    focus: 0,
    size: [14, 17],
    aria: ['year', 'aria-valuenow 2026'],
    hidden: ['number', '2026'],
    valueText: '"2026"',
    pgs: 'year 10',
    letters: 'not used',
    rules: [
      'four or more digits, above 0',
      '999 commits as 0999, no century guessed',
      'one segment: filled commits',
      'a partial value is never emitted',
    ],
    title: 'Year rules',
  },
  time: {
    name: 'TimeField',
    segs: [
      ['seg', '02', 50, 34],
      ['lit', ':', 10, 10],
      ['seg', '30', 50, 34],
      ['lit', '', 8, 8],
      ['seg', 'PM', 54, 38],
    ],
    focus: 2,
    size: [14, 17],
    aria: ['minute', 'aria-valuemin 0 · max 59 · now 30'],
    hidden: ['time', '14:30'],
    valueText: '"2:30 PM"',
    pgs: 'hour 6 · minute and second 15',
    letters: 'a / p sets AM / PM',
    rules: ['hourCycle 12 or 24, from locale', 'model value is 24 h: 2 PM is 14'],
    title: 'Time rules',
    strip: true,
  },
  duration: {
    name: 'DurationField',
    segs: [
      ['seg', '1', 40, 26],
      ['lit', 'hr', 26, 20],
      ['seg', '30', 50, 34],
      ['lit', 'min', 32, 26],
    ],
    focus: 2,
    size: [14, 17],
    aria: ['minute', 'aria-valuemin 0 · max 59 · now 30'],
    hidden: ['text', 'PT1H30M'],
    valueText: '"1 hour, 30 minutes"',
    pgs: 'day 7 · hour 6 · minute and second 15',
    letters: 'not used',
    rules: [
      'value is an ISO 8601 duration',
      'an empty segment counts as 0',
      'the top segment ends at max or 999',
      'the top stops, the others wrap',
    ],
    title: 'Duration rules',
  },
  dateTime: {
    name: 'DateTimeField',
    segs: [
      ['seg', '11', 40, 24],
      ['lit', '/', 10, 7],
      ['seg', '07', 40, 24],
      ['lit', '/', 10, 7],
      ['seg', '2026', 62, 38],
      ['lit', ',', 14, 9],
      ['seg', '02', 40, 24],
      ['lit', ':', 10, 7],
      ['seg', '30', 40, 24],
      ['lit', '', 8, 7],
      ['seg', 'PM', 46, 28],
    ],
    focus: 8,
    size: [13, 12],
    aria: ['minute', 'aria-valuemin 0 · max 59 · now 30'],
    hidden: ['datetime-local', '2026-11-07T14:30'],
    valueText: '"Saturday, November 7, 2026 at 2:30 PM"',
    pgs: 'day 7 · hour 6 · minute 15',
    letters: 'month name prefix · a / p',
    rules: [
      'value 2026-11-07T14:30, one Input',
      'date segments, then time segments',
      'seconds only when granularity asks',
      'min > max warns, no wrap',
      'hourCycle as TimeField',
    ],
    title: 'Date-time rules',
  },
}

function dateFieldSheetOf(k) {
  const F = DATE_FIELDS[k],
    x0 = 40,
    x1 = 452,
    cy = 63,
    ix0 = 52
  // segment run, left to right
  let x = ix0 + 14
  const run = F.segs.map(([t, s, w], i) => {
    const o = { t, s, w, x, i }
    x += w
    return o
  })
  const ix1 = x + 14
  const segs = run.filter((r) => r.t === 'seg'),
    lits = run.filter((r) => r.t === 'lit' && r.s),
    last = segs[segs.length - 1],
    firstLit = lits[0]
  const body = [
    // Root: the group, with the label row, the Input, the hidden input and the value text in it
    rect(x0, 14, x1 - x0, 138, 8, 'part'),
    bar(ix0, 29, 46, 5, 'bar dk'),
    `<text class="dim" text-anchor="end" x="${x1 - 46}" y="32">data-filled · data-focused</text>`,
    // Clear: optional, out of the tab order
    cbox(x1 - 24, 29, 22, 22, 6, 'part'),
    icon(XMARK, x1 - 24, 29, 9, 'tick ink'),
    // Input
    rect(ix0, 42, ix1 - ix0, 42, 7, 'part'),
  ]
  for (const r of run) {
    if (r.t === 'lit') {
      if (r.s) body.push(text(r.x + r.w / 2, cy + 5, r.s, 'dim', F.size[0]))
      continue
    }
    const on = r.i === F.focus
    body.push(
      rect(r.x + 1, cy - 14, r.w - 2, 28, 4, on ? 'part tintp' : 'part'),
      text(r.x + r.w / 2, cy + 5, r.s, 'val c', F.size[0]),
    )
    if (on) body.push(rect(r.x - 1, cy - 16, r.w + 2, 32, 5, 'ring fwline'))
  }
  body.push(
    // the hidden native input and the visually hidden value text
    rect(52, 108, 388, 18, 3, 'thin dashed'),
    text(60, 120, `input type="${F.hidden[0]}" tabindex="-1" · ${F.hidden[1]}`, 'tn'),
    `<text class="dim" text-anchor="end" x="432" y="120">aria-hidden</text>`,
    rect(52, 130, 388, 18, 3, 'thin dashed'),
    text(60, 142, `visually hidden · ${F.valueText}`, 'tn'),
    `<text class="dim" text-anchor="end" x="432" y="142">in the group name</text>`,
  )
  if (firstLit)
    body.push(
      dot(firstLit.x + firstLit.w / 2, 70),
      vline(firstLit.x + firstLit.w / 2, 70, 92, 'thin'),
    )
  // the segment's ARIA and the keys
  const [segName, range] = F.aria
  body.push(
    rect(x0, 160, 212, 78, 4, 'thin'),
    text(48, 172, 'Segment · aria', 'th'),
    ...[
      'role="spinbutton" inputmode="numeric"',
      `name "${segName}" + the Field label`,
      range,
      'blank: no valuenow, valuetext "Empty"',
      'invalid: aria-invalid + errormessage',
      'on the segment, never on the group',
    ].map((s, i) => text(48, 183 + i * 9.5, s, 'tn')),
    rect(262, 160, x1 - 262, 78, 4, 'thin'),
    text(270, 172, F.title, 'th'),
  )
  const rules = F.rules
  if (F.strip) {
    // 24 h strip: the reversed range 22:00 to 06:00 wraps across midnight
    const sx = 274,
      sw = 166,
      at = (h) => sx + (sw * h) / 24
    body.push(
      ...rules.map((s, i) => text(270, 183 + i * 9.5, s, 'tn')),
      text(270, 202, 'min 22:00 > max 06:00 wraps midnight', 'tn'),
      rect(sx, 208, sw, 6, 3, 'part'),
      rect(sx, 208, at(6) - sx, 6, 3, 'part fw'),
      rect(at(22), 208, sx + sw - at(22), 6, 3, 'part fw'),
      ...[0, 6, 12, 18, 24].flatMap((h) => [
        vline(at(h), 205, 217, 'thin'),
        `<text class="dim" x="${f(at(h))}" y="228">${h}</text>`,
      ]),
    )
  } else body.push(...rules.map((s, i) => text(270, 183 + i * 9.5, s, 'tn')))
  const keys = [
    ['Up Down', '±1, wraps inside the segment'],
    ['PgUp PgDn', F.pgs],
    ['Home End', 'segment min / max'],
    ['Left Right', 'previous / next segment'],
    ['Backspace', 'last digit; blank: step back'],
    ['Delete', 'clear the segment'],
    ['0-9', 'type; auto-advance when full'],
    ['letters', F.letters],
  ]
  body.push(
    rect(x0, 246, x1 - x0, 62, 4, 'thin'),
    text(48, 257, 'Keys · focused segment', 'th'),
    ...keys.flatMap(([a, b], i) => {
      const cx = i < 4 ? 48 : 250,
        y = 268 + (i % 4) * 10
      return [text(cx, y, a, 'td', 7.5), text(cx + 56, y, b, 'tn')]
    }),
  )
  const parts = [
    ['Root', 'role group'],
    ['Clear', 'button · tabindex -1'],
    ['Input', 'wraps the segments'],
    ['Segment', 'input · spinbutton'],
    ...(firstLit ? [['Literal', 'span · aria-hidden']] : []),
    ['Hidden input', 'native · for forms'],
    ['Value text', 'visually hidden'],
  ]
  const at = [
    [x1, 24],
    [x1 - 13, 34],
    [ix1, 52],
    [last.x + last.w - 1, cy + 3],
    ...(firstLit ? [[firstLit.x + firstLit.w / 2, 92]] : []),
    [440, 117],
    [440, 139],
  ]
  return frame({
    name: F.name,
    total: parts.length,
    scale: 1,
    parts,
    body,
    bals: at.map(([x, y], i) => [i + 1, x, y, i === 0 ? 20 : 18 + i * 22]),
  })
}

function dateFieldCoverOf(k) {
  const F = DATE_FIELDS[k],
    sz = F.size[1],
    pad = 8,
    gap = 6,
    clr = 18
  const total = F.segs.reduce((a, s) => a + s[3], 0) + 2 * pad
  const x0 = 140 - (total + gap + clr) / 2,
    x1 = x0 + total,
    cy = 54,
    h = 40
  let x = x0 + pad
  const body = [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x1, 4, 96, 'axis')}</g>`,
    bar(x0, 18, 34, 4, 'bar dk'),
    rect(x0, cy - h / 2, total, h, 7, 'part'),
  ]
  F.segs.forEach(([t, s, , w], i) => {
    if (t === 'lit') {
      if (s) body.push(text(x + w / 2, cy + sz * 0.35, s, 'dim', sz - 2))
    } else {
      const on = i === F.focus
      body.push(
        rect(x + 1, cy - 13, w - 2, 26, 4, on ? 'part tintp' : 'part'),
        text(x + w / 2, cy + sz * 0.35, s, 'val c', sz),
      )
      if (on) body.push(rect(x - 1, cy - 15, w + 2, 30, 5, 'ring fwline'))
    }
    x += w
  })
  body.push(
    cbox(x1 + gap + clr / 2, cy, clr, clr, 5, 'part'),
    icon(XMARK, x1 + gap + clr / 2, cy, 8, 'tick ink'),
  )
  return cover(F.name, body)
}
export const dateFieldDrawing = () => dateFieldSheetOf('date')
export const dateFieldCover = () => dateFieldCoverOf('date')
export const monthFieldDrawing = () => dateFieldSheetOf('month')
export const monthFieldCover = () => dateFieldCoverOf('month')
export const yearFieldDrawing = () => dateFieldSheetOf('year')
export const yearFieldCover = () => dateFieldCoverOf('year')
export const timeFieldDrawing = () => dateFieldSheetOf('time')
export const timeFieldCover = () => dateFieldCoverOf('time')
export const durationFieldDrawing = () => dateFieldSheetOf('duration')
export const durationFieldCover = () => dateFieldCoverOf('duration')
export const dateTimeFieldDrawing = () => dateFieldSheetOf('dateTime')
export const dateTimeFieldCover = () => dateFieldCoverOf('dateTime')

// ════ DatePicker, DateRangePicker: one Control group (the DateField Input, or two with a
// Separator, plus the Trigger button) anchoring a Positioner, whose dialog Popup holds the
// presets, the Calendar and a Close. The Control is the anchor and
// counts as inside the popup: a press on a segment never dismisses it.
// Opening moves focus to the highlighted day; closing returns it to the Trigger, or to the
// Segment that had it when the popup was opened with Alt+Down. In the range picker the first press
// sets a pending anchor (not committed), the second press commits and closes, and Escape cancels
// the pending start before it closes.
const CAL_ICON = (cx, cy, s, cls = 'ink') => [
  rect(cx - s / 2, cy - s / 2 + 1, s, s - 1, 1.5, cls),
  line(cx - s / 2, cy - s / 6, cx + s / 2, cy - s / 6, cls),
  vline(cx - s / 4, cy - s / 2 - 1, cy - s / 2 + 2.5, cls),
  vline(cx + s / 4, cy - s / 2 - 1, cy - s / 2 + 2.5, cls),
]
const ARROW = (x, y, d, cls = 'tick ink') =>
  path(
    d === 'd'
      ? `M${f(x - 3)} ${f(y - 4)}L${f(x)} ${f(y)}L${f(x + 3)} ${f(y - 4)}`
      : `M${f(x - 3)} ${f(y + 4)}L${f(x)} ${f(y)}L${f(x + 3)} ${f(y + 4)}`,
    cls,
  )
// the popup's month: 27 × 21 cells under a heading row, in a Popup that hangs under the Control
const PICK = { px0: 222, px1: 432, py0: 86, py1: 296, cell: 27, ch: 21 }
PICK.gx = PICK.px0 + (PICK.px1 - PICK.px0 - 7 * PICK.cell) / 2
PICK.cx = (c) => PICK.gx + PICK.cell * c + PICK.cell / 2
PICK.cy = (r) => 160.5 + PICK.ch * r
const SEG_RUN = [
  ['seg', '11', 28],
  ['lit', '/', 10],
  ['seg', '07', 28],
  ['lit', '/', 10],
  ['seg', '2026', 44],
]
// a run of segments from x; `on` is the index of the one drawn with a plain ring
function segRun(x, run, on, cy = 46) {
  const out = []
  let i = 0
  for (const [t, s, w] of run) {
    if (t === 'lit') out.push(text(x + w / 2, cy + 4, s, 'dim', 11))
    else {
      out.push(rect(x + 1, cy - 10, w - 2, 20, 4, 'part'), text(x + w / 2, cy + 4, s, 'val c', 11))
      if (i === on) out.push(rect(x - 1, cy - 12, w + 2, 24, 5, 'ring'))
      i++
    }
    x += w
  }
  return [out, x]
}
const PICK_UNITS = {
  day: { run: SEG_RUN, on: 1, segX: 126, noun: 'day', head: 54 },
  month: {
    run: [
      ['seg', '11', 28],
      ['lit', '/', 10],
      ['seg', '2026', 44],
    ],
    on: 0,
    segX: 86,
    noun: 'month',
    head: 40,
  },
  year: { run: [['seg', '2026', 44]], on: 0, segX: 94, noun: 'year', head: 70 },
}
const PICK_NAMES = { day: 'Date', month: 'Month', year: 'Year' }
function pickerFrame(range, unit = 'day') {
  const P = PICK,
    U = PICK_UNITS[unit],
    cx = P.cx,
    cy = P.cy
  const body = [
    // Control: the group that anchors the popup
    bar(64, 13, 46, 4, 'bar dk'),
    rect(56, 24, 376, 40, 8, 'part'),
  ]
  // Input(s); the focused segment stays marked for the Alt+Down return
  let seg
  if (range) {
    body.push(rect(64, 34, 132, 24, 6, 'part'), rect(218, 34, 132, 24, 6, 'part'))
    const [a] = segRun(72, U.run, U.on)
    const [b] = segRun(226, U.run, -1)
    body.push(...a, ...b, text(207, 50, '–', 'dim', 11), dot(207, 28), vline(207, 28, 40, 'thin'))
    seg = U.segX
  } else {
    body.push(rect(64, 34, 310, 24, 6, 'part'))
    const [a] = segRun(72, U.run, U.on)
    body.push(...a)
    seg = U.segX
  }
  // Trigger, the focus-return target
  body.push(
    rect(388, 34, 28, 24, 6, 'part tintp'),
    ...CAL_ICON(402, 46, 12),
    rect(386, 32, 32, 28, 7, 'ring fwline'),
  )
  // open: Alt+Down on the segment goes to the popup; close: focus returns to the Trigger
  body.push(
    dot(seg, 58),
    path(`M${seg} 58V72H262V84`, 'ink dashed'),
    ARROW(262, 84, 'd'),
    text(seg + 8, 69, 'Alt+Down', 'dim start', 6.5),
    dot(402, 86),
    path('M402 86V63', 'ink dashed'),
    ARROW(402, 62, 'u'),
    text(396, 77, 'focus returns', 'dim end', 6.5),
  )
  // Positioner (anchored to the Control) and the dialog Popup
  body.push(
    rect(P.px0 - 4, 80, P.px1 - P.px0 + 8, P.py1 - 80 + 4, 4, 'thin dashed'),
    rect(P.px0, P.py0, P.px1 - P.px0, P.py1 - P.py0, 8, 'part'),
  )
  // presets
  const chips = [
    [232, 58, 24],
    [296, 58, 30],
    [360, 58, 20],
  ]
  for (const [x, w, b] of chips)
    body.push(rect(x, 94, w, 16, 8, 'part'), bar(x + w / 2, 102, b, 3.5))
  // Calendar: heading row, weekday row, five weeks
  body.push(
    rect(P.px0 + 6, 114, P.px1 - P.px0 - 12, 144, 4, 'thin dashed'),
    cbox(P.gx + 14, 124, 20, 20, 5, 'thin'),
    icon(CHEVRON_L, P.gx + 14, 124, 11, 'tick ink'),
    cbox(P.gx + 7 * P.cell - 14, 124, 20, 20, 5, 'thin'),
    icon(CHEVRON_R, P.gx + 7 * P.cell - 14, 124, 11, 'tick ink'),
    bar((P.px0 + P.px1) / 2 - U.head / 2 - (unit === 'year' ? 0 : 9), 124, U.head, 4.5, 'bar dk'),
  )
  if (unit !== 'year')
    body.push(
      cbox((P.px0 + P.px1) / 2 + U.head / 2 + 5, 124, 18, 18, 5, 'thin'),
      icon(CHEVRON, (P.px0 + P.px1) / 2 + U.head / 2 + 5, 124, 10, 'tick ink'),
    )
  if (unit !== 'day') {
    const ux = (c) => P.px0 + 6 + 49.5 * c + 24.75,
      uy = (r) => 154 + 38 * r,
      bw = unit === 'year' ? 20 : 15,
      at = range
        ? [
            [0, 2],
            [1, 1],
          ]
        : [[1, 2]],
      hit = (r, c) => at.some(([a, b]) => a === r && b === c)
    if (range)
      body.push(
        cbox((ux(2) + P.px1 - 6) / 2, uy(0), P.px1 - 6 - ux(2), 24, 0, 'tint'),
        cbox((P.px0 + 6 + ux(1)) / 2, uy(1), ux(1) - P.px0 - 6, 24, 0, 'tint'),
      )
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) if (!hit(r, c)) body.push(bar(ux(c), uy(r), bw, 3, 'bar dk'))
    for (const [r, c] of at)
      body.push(cbox(ux(c), uy(r), 38, 24, 8, 'part fw'), bar(ux(c), uy(r), bw, 3, 'bar w'))
    const [lr, lc] = at[at.length - 1]
    body.push(cbox(ux(lc), uy(lr), 44, 30, 10, 'ring fwline'))
  }
  const sel = range ? [[2, 1]] : [[2, 3]]
  const days = (r, c) => bar(cx(c), cy(r), 9, 3, NOV(r, c) ? 'bar' : 'bar dk')
  if (unit === 'day') for (let c = 0; c < 7; c++) body.push(bar(cx(c), 142, 8, 3))
  if (unit === 'day' && range) {
    // pending anchor (filled, focus ring) and the preview to the
    // hovered cell (dashed); the numbers are the two presses
    const a = [2, 1],
      h = [3, 4]
    body.push(
      cbox(
        cx(1) + (cx(6) - cx(1)) / 2 + P.cell / 2 - P.cell / 4,
        cy(2),
        cx(6) - cx(1) + P.cell / 2,
        17,
        0,
        'thin dashed',
      ),
      cbox((P.gx + cx(h[1])) / 2, cy(3), cx(h[1]) - P.gx, 17, 0, 'thin dashed'),
    )
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 7; c++)
        if (!(r === a[0] && c === a[1]) && !(r === h[0] && c === h[1])) body.push(days(r, c))
    body.push(
      cbox(cx(a[1]), cy(a[0]), 18, 18, 9, 'part fw'),
      bar(cx(a[1]), cy(a[0]), 9, 3, 'bar w'),
      cbox(cx(a[1]), cy(a[0]), 22, 22, 11, 'ring fwline'),
      circle(cx(h[1]), cy(h[0]), 9, 'ring'),
      bar(cx(h[1]), cy(h[0]), 9, 3, 'bar dk'),
      circle(cx(a[1]) - 12, cy(a[0]) + 8, 4.5, 'ink'),
      text(cx(a[1]) - 12, cy(a[0]) + 10.2, '1', 'num', 6),
      circle(cx(h[1]) + 12, cy(h[0]) + 8, 4.5, 'ink'),
      text(cx(h[1]) + 12, cy(h[0]) + 10.2, '2', 'num', 6),
    )
  } else if (unit === 'day') {
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 7; c++) if (!(r === sel[0][0] && c === sel[0][1])) body.push(days(r, c))
    body.push(
      circle(cx(4), cy(1), 9, 'ring'),
      cbox(cx(3), cy(2), 18, 18, 9, 'part fw'),
      bar(cx(3), cy(2), 9, 3, 'bar w'),
      cbox(cx(3), cy(2), 22, 22, 11, 'ring fwline'),
    )
  }
  // Close
  body.push(
    cbox((P.px0 + P.px1) / 2, 277, 64, 20, 6, 'thin'),
    bar((P.px0 + P.px1) / 2, 277, 28, 3.5),
  )
  // the notes: when it opens, when it closes, what is announced
  const notes = range
    ? [
        [
          'Two presses · one commit',
          [
            '1  sets the anchor, popup stays',
            '2  commits the range and closes',
            'a start alone is never emitted',
          ],
        ],
        [
          'Escape, in order',
          [
            'first cancels the pending start',
            'second closes, focus to Trigger',
            'outside / Tab out drop the start',
          ],
        ],
        [
          'ARIA',
          [
            `Inputs: groups Start / End ${U.noun}`,
            'Separator aria-hidden',
            'Trigger aria-haspopup="dialog"',
            'Cell aria-selected on the range',
          ],
        ],
      ]
    : [
        [
          'Open · focus moves in',
          [
            'Enter Space click on Trigger',
            'Alt+Down on a Segment',
            `to the selected ${U.noun}, else ${unit === 'day' ? 'today' : 'the page'}`,
          ],
        ],
        [
          'Close · focus returns',
          [
            'Escape · Close · outside press',
            `a ${U.noun} press (closeOnSelect)`,
            'to the Trigger, or the Segment',
          ],
        ],
        [
          'ARIA',
          [
            'Trigger aria-haspopup="dialog"',
            'aria-expanded · aria-controls',
            'Popup role="dialog", named',
            'aria-modal only when modal',
          ],
        ],
      ]
  const nh = notes.reduce((a, [, l]) => a + 21 + 9.5 * l.length, 0)
  body.push(rect(40, 86, 168, nh + 2, 4, 'thin'))
  let y = 98
  for (const [h, lines] of notes) {
    body.push(text(48, y, h, 'th'))
    y += 11
    for (const s of lines) {
      body.push(text(48, y, s, 'tn'))
      y += 9.5
    }
    y += 10
  }
  const bals = range
    ? [
        [1, 207, 28, 40],
        [2, 350, 46, 62],
        [3, 416, 46, 84],
        [4, 432, 54, 106],
        [5, P.px1 + 4, 84, 128],
        [6, 418, 102, 150],
        [7, P.px1, 130, 172],
        [8, 426, 178, 194],
      ]
    : [
        [1, 374, 46, 40],
        [2, 416, 46, 62],
        [3, 432, 54, 84],
        [4, P.px1 + 4, 84, 106],
        [5, 418, 102, 128],
        [6, P.px1, 130, 150],
        [7, 426, 178, 172],
        [8, 362, 277, 194],
      ]
  return frame({
    name: `${PICK_NAMES[unit]}${range ? 'Range' : ''}Picker`,
    total: range ? 13 : 12,
    scale: 1,
    rowH: 20.5,
    parts: range
      ? [
          ['Separator', 'span · aria-hidden'],
          ['Input', 'start · end groups'],
          ['Trigger', 'button · opens popup'],
          ['Control', 'role group · anchor'],
          ['Positioner', 'anchored to Control'],
          ['Preset', 'sets a range'],
          ['Popup', 'role dialog'],
          ['Calendar', 'range, pending anchor'],
        ]
      : [
          ['Input', 'segments, as DateField'],
          ['Trigger', 'button · opens popup'],
          ['Control', 'role group · anchor'],
          ['Positioner', 'anchored to Control'],
          ['Preset', 'sets a value'],
          ['Popup', 'role dialog'],
          [
            'Calendar',
            unit === 'day' ? 'Calendar + view parts' : `${PICK_NAMES[unit]}Calendar inside`,
          ],
          ['Close', 'button · closes'],
        ],
    body,
    bals,
  })
}

// cover: Control (segments and Trigger) with the dialog hanging from it
function pickerCover(range, unit = 'day') {
  const x0 = 60,
    x1 = 220,
    body = [
      `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x1, 4, 96, 'axis')}</g>`,
      bar(x0, 6, 28, 3, 'bar dk'),
      rect(x0, 10, x1 - x0, 22, 6, 'part'),
    ]
  const small =
    unit === 'year'
      ? [['seg', '2026', 30]]
      : unit === 'month'
        ? [
            ['seg', '11', 16],
            ['lit', '/', 6],
            ['seg', '2026', 28],
          ]
        : range
          ? [
              ['seg', '11', 15],
              ['lit', '/', 5],
              ['seg', '07', 15],
            ]
          : [
              ['seg', '11', 16],
              ['lit', '/', 6],
              ['seg', '07', 16],
              ['lit', '/', 6],
              ['seg', '2026', 28],
            ]
  const run = (x, on) => {
    let i = 0
    for (const [t, s, w] of small) {
      if (t === 'lit') body.push(text(x + w / 2, 25, s, 'dim', 8))
      else {
        body.push(
          rect(x + 0.5, 15, w - 1, 12, 3, i === on ? 'part tintp' : 'part'),
          text(x + w / 2, 24, s, 'val c', 8),
        )
        i++
      }
      x += w
    }
    return x
  }
  if (range) {
    const e = run(x0 + 6, -1)
    body.push(text(e + 5, 24, '–', 'dim', 9))
    run(e + 10, -1)
  } else run(x0 + 6, 1)
  body.push(
    rect(x1 - 24, 14, 18, 14, 4, 'part tintp'),
    ...CAL_ICON(x1 - 15, 21, 8),
    rect(x1 - 26, 12, 22, 18, 5, 'ring fwline'),
  )
  // Popup: hangs from the Control; focus returns to the Trigger
  const px = 112,
    pw = x1 - px,
    cw = 14,
    gx = px + (pw - 7 * cw) / 2,
    cx = (c) => gx + cw * c + cw / 2,
    cy = (r) => 62 + 7.5 * r
  body.push(
    path(`M${x1 - 15} 38V32`, 'ink dashed'),
    ARROW(x1 - 15, 32, 'u'),
    rect(px, 38, pw, 56, 5, 'part'),
    icon(CHEVRON_L, gx + 6, 46, 7, 'tick ink'),
    icon(CHEVRON_R, gx + 7 * cw - 6, 46, 7, 'tick ink'),
    bar(px + pw / 2, 46, 28, 3.5, 'bar dk'),
  )
  if (unit !== 'day') {
    const ux = (c) => px + 6 + 25 * c + 12.5,
      uy = (r) => 60 + 11 * r,
      at = range
        ? [
            [0, 2],
            [1, 1],
          ]
        : [[1, 2]]
    if (range)
      body.push(
        cbox((ux(2) + px + pw - 6) / 2, uy(0), px + pw - 6 - ux(2), 9, 0, 'tint'),
        cbox((px + 6 + ux(1)) / 2, uy(1), ux(1) - px - 6, 9, 0, 'tint'),
      )
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++)
        if (!at.some(([a, b]) => a === r && b === c)) body.push(bar(ux(c), uy(r), 10, 2, 'bar dk'))
    for (const [r, c] of at)
      body.push(cbox(ux(c), uy(r), 22, 9, 3, 'part fw'), bar(ux(c), uy(r), 10, 2, 'bar w'))
    const [lr, lc] = at[at.length - 1]
    body.push(cbox(ux(lc), uy(lr), 24, 11, 4, 'ring fwline'))
  } else {
    for (let c = 0; c < 7; c++) body.push(bar(cx(c), 54, 4, 2))
    if (range) {
      body.push(
        cbox((cx(3) + gx + 7 * cw) / 2, cy(1), gx + 7 * cw - cx(3), 6, 0, 'tint'),
        cbox((gx + cx(2)) / 2, cy(2), cx(2) - gx, 6, 0, 'thin dashed'),
      )
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 7; c++)
          if (!(r === 1 && c === 3) && !(r === 2 && c === 2))
            body.push(bar(cx(c), cy(r), 4, 2, 'bar dk'))
      body.push(
        circle(cx(3), cy(1), 4.2, 'part fw'),
        bar(cx(3), cy(1), 4, 2, 'bar w'),
        circle(cx(3), cy(1), 5.6, 'ring fwline'),
        circle(cx(2), cy(2), 4.2, 'ring'),
        bar(cx(2), cy(2), 4, 2, 'bar dk'),
      )
    } else {
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 7; c++)
          if (!(r === 2 && c === 3)) body.push(bar(cx(c), cy(r), 4, 2, 'bar dk'))
      body.push(
        circle(cx(4), cy(1), 4.4, 'ring'),
        circle(cx(3), cy(2), 4.2, 'part fw'),
        bar(cx(3), cy(2), 4, 2, 'bar w'),
        circle(cx(3), cy(2), 5.6, 'ring fwline'),
      )
    }
  }
  return cover(`${PICK_NAMES[unit]} ${range ? 'Range ' : ''}Picker`, body)
}
export const datePickerDrawing = () => pickerFrame(false)
export const datePickerCover = () => pickerCover(false)
export const dateRangePickerDrawing = () => pickerFrame(true)
export const dateRangePickerCover = () => pickerCover(true)
export const monthPickerDrawing = () => pickerFrame(false, 'month')
export const monthPickerCover = () => pickerCover(false, 'month')
export const monthRangePickerDrawing = () => pickerFrame(true, 'month')
export const monthRangePickerCover = () => pickerCover(true, 'month')
export const yearPickerDrawing = () => pickerFrame(false, 'year')
export const yearPickerCover = () => pickerCover(false, 'year')
export const yearRangePickerDrawing = () => pickerFrame(true, 'year')
export const yearRangePickerCover = () => pickerCover(true, 'year')

// ════ TimePicker, TimeRangePicker: the picker's Control with TimeField segments and a clock
// Trigger, and a dialog Popup that holds a listbox of times by a step. The list opens on the chosen
// time, else the next one from now; an unavailable time is skipped by the arrow keys.
const CLOCK_ICON = (cx, cy, s, cls = 'ink') => [
  circle(cx, cy, s / 2, cls),
  path(`M${f(cx)} ${f(cy - s / 4)}V${f(cy)}L${f(cx + s / 5)} ${f(cy + s / 6)}`, cls),
]
const TIME_RUN = [
  ['seg', '09', 28],
  ['lit', ':', 10],
  ['seg', '30', 28],
  ['lit', '', 6],
  ['seg', 'AM', 30],
]
const TIME_LIST = ['8:30', '8:45', '9:00', '9:15', '9:30', '9:45', '10:00', '10:15']
function timeFrame(range) {
  const px0 = 252,
    px1 = 432,
    oy = (i) => 108 + 22 * i
  const body = [bar(64, 13, 46, 4, 'bar dk'), rect(56, 24, 376, 40, 8, 'part')]
  if (range) {
    body.push(rect(64, 34, 140, 24, 6, 'part'), rect(226, 34, 140, 24, 6, 'part'))
    const [a] = segRun(70, TIME_RUN, 1)
    const [b] = segRun(232, TIME_RUN, -1)
    body.push(...a, ...b, text(215, 50, '–', 'dim', 11), dot(215, 28), vline(215, 28, 40, 'thin'))
  } else {
    body.push(rect(64, 34, 310, 24, 6, 'part'))
    const [a] = segRun(72, TIME_RUN, 1)
    body.push(...a)
  }
  body.push(
    rect(388, 34, 28, 24, 6, 'part tintp'),
    ...CLOCK_ICON(402, 46, 12),
    rect(386, 32, 32, 28, 7, 'ring fwline'),
    dot(120, 58),
    path(`M120 58V72H${px0 + 30}V84`, 'ink dashed'),
    ARROW(px0 + 30, 84, 'd'),
    text(128, 69, 'Alt+Down', 'dim start', 6.5),
    dot(402, 86),
    path('M402 86V63', 'ink dashed'),
    ARROW(402, 62, 'u'),
    text(396, 77, 'focus returns', 'dim end', 6.5),
    rect(px0 - 4, 80, px1 - px0 + 8, 220, 4, 'thin dashed'),
    rect(px0, 86, px1 - px0, 210, 8, 'part'),
    rect(px0 + 6, 94, px1 - px0 - 12, 194, 4, 'thin dashed'),
  )
  const chosen = range ? [2, 6] : [4]
  TIME_LIST.forEach((label, i) => {
    const y = oy(i)
    if (i === 1) {
      body.push(
        cbox((px0 + px1) / 2, y, px1 - px0 - 24, 18, 5, 'thin dashed'),
        text(px0 + 24, y + 3.5, label, 'dim start', 9),
      )
      return
    }
    if (chosen.includes(i))
      body.push(
        cbox((px0 + px1) / 2, y, px1 - px0 - 24, 18, 5, 'part fw'),
        bar(px0 + 34, y, 26, 3.5, 'bar w'),
      )
    else body.push(text(px0 + 24, y + 3.5, label, 'val start', 9))
  })
  const last = chosen[chosen.length - 1]
  body.push(cbox((px0 + px1) / 2, oy(last), px1 - px0 - 20, 22, 7, 'ring fwline'))
  if (range)
    body.push(
      circle(px1 - 22, oy(2), 4.5, 'ink'),
      text(px1 - 22, oy(2) + 2.2, '1', 'num', 6),
      circle(px1 - 22, oy(6), 4.5, 'ink'),
      text(px1 - 22, oy(6) + 2.2, '2', 'num', 6),
    )
  const notes = range
    ? [
        [
          'Two picks · one commit',
          [
            '1  sets the start, popup stays',
            '2  the end from the start on',
            'overnight: an end before the',
            'start is on the next day',
          ],
        ],
        [
          'ARIA',
          [
            'Inputs: groups Start / End time',
            'Separator aria-hidden',
            'List role="listbox", "Times"',
          ],
        ],
      ]
    : [
        [
          'Open · focus moves in',
          ['Enter Space click on Trigger', 'Alt+Down on a Segment', 'to the chosen time, else now'],
        ],
        [
          'List · min to max by step',
          ['Up Down Home End move', 'unavailable times are skipped', 'Enter Space pick and close'],
        ],
        [
          'ARIA',
          ['Popup role="dialog", named', 'List role="listbox", "Times"', 'Option aria-selected'],
        ],
      ]
  const nh = notes.reduce((a, [, l]) => a + 21 + 9.5 * l.length, 0)
  body.push(rect(40, 86, 196, nh + 2, 4, 'thin'))
  let y = 98
  for (const [h, lines] of notes) {
    body.push(text(48, y, h, 'th'))
    y += 11
    for (const s of lines) {
      body.push(text(48, y, s, 'tn'))
      y += 9.5
    }
    y += 10
  }
  const bals = range
    ? [
        [1, 215, 28, 40],
        [2, 350, 46, 62],
        [3, 416, 46, 84],
        [4, 432, 54, 106],
        [5, px1 + 4, 84, 128],
        [6, px1, 100, 150],
        [7, px1 - 12, 120, 172],
        [8, px1 - 12, oy(6), 194],
      ]
    : [
        [1, 374, 46, 40],
        [2, 416, 46, 62],
        [3, 432, 54, 84],
        [4, px1 + 4, 84, 106],
        [5, px1, 100, 128],
        [6, px1 - 12, 120, 150],
        [7, px1 - 12, oy(4), 172],
      ]
  return frame({
    name: range ? 'TimeRangePicker' : 'TimePicker',
    total: range ? 17 : 16,
    scale: 1,
    rowH: 20.5,
    parts: range
      ? [
          ['Separator', 'span · aria-hidden'],
          ['Input', 'start · end groups'],
          ['Trigger', 'button · opens popup'],
          ['Control', 'role group · anchor'],
          ['Positioner', 'anchored to Control'],
          ['Popup', 'role dialog'],
          ['List', 'role listbox · step'],
          ['Option', 'start, then end'],
        ]
      : [
          ['Input', 'segments, as TimeField'],
          ['Trigger', 'button · opens popup'],
          ['Control', 'role group · anchor'],
          ['Positioner', 'anchored to Control'],
          ['Popup', 'role dialog'],
          ['List', 'role listbox · step'],
          ['Option', 'aria-selected'],
        ],
    body,
    bals,
  })
}
function timeCover(range) {
  const x0 = 60,
    x1 = 220,
    body = [
      `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x1, 4, 96, 'axis')}</g>`,
      bar(x0, 6, 28, 3, 'bar dk'),
      rect(x0, 10, x1 - x0, 22, 6, 'part'),
    ]
  const small = [
    ['seg', '09', 15],
    ['lit', ':', 5],
    ['seg', '30', 15],
  ]
  const run = (x, on) => {
    let i = 0
    for (const [t, s, w] of small) {
      if (t === 'lit') body.push(text(x + w / 2, 25, s, 'dim', 8))
      else {
        body.push(
          rect(x + 0.5, 15, w - 1, 12, 3, i === on ? 'part tintp' : 'part'),
          text(x + w / 2, 24, s, 'val c', 8),
        )
        i++
      }
      x += w
    }
    return x
  }
  if (range) {
    const e = run(x0 + 6, -1)
    body.push(text(e + 5, 24, '–', 'dim', 9))
    run(e + 10, -1)
  } else run(x0 + 6, 1)
  body.push(
    rect(x1 - 24, 14, 18, 14, 4, 'part tintp'),
    ...CLOCK_ICON(x1 - 15, 21, 8),
    rect(x1 - 26, 12, 22, 18, 5, 'ring fwline'),
  )
  const px = 140,
    pw = x1 - px,
    oy = (i) => 46 + 10 * i
  body.push(
    path(`M${x1 - 15} 38V32`, 'ink dashed'),
    ARROW(x1 - 15, 32, 'u'),
    rect(px, 38, pw, 58, 5, 'part'),
  )
  const chosen = range ? [1, 4] : [2]
  for (let i = 0; i < 5; i++) {
    if (chosen.includes(i))
      body.push(
        cbox(px + pw / 2, oy(i), pw - 10, 8, 3, 'part fw'),
        bar(px + 16, oy(i), 12, 2, 'bar w'),
      )
    else body.push(bar(px + 16, oy(i), 12, 2, 'bar dk'))
  }
  const last = chosen[chosen.length - 1]
  body.push(cbox(px + pw / 2, oy(last), pw - 6, 10, 4, 'ring fwline'))
  return cover(range ? 'Time Range Picker' : 'Time Picker', body)
}
export const timePickerDrawing = () => timeFrame(false)
export const timePickerCover = () => timeCover(false)
export const timeRangePickerDrawing = () => timeFrame(true)
export const timeRangePickerCover = () => timeCover(true)

const WEEK_NUMBERS = ['45', '46', '47', '48', '49']
const WEEK_OUT = (r, c) => r === 4 && c > 1
const cbar = (cx, y, w, h, cls) => bar(cx - w / 2, y, w, h, cls)
function weekGeometry(S, x0, top) {
  const cell = 32 * S,
    pad = 12 * S,
    gx = x0 + pad,
    gw = 8 * cell,
    yHead = top + pad + cell / 2,
    hdrTop = top + pad + cell + 16 * S,
    hdrH = 18 * S,
    rowTop = hdrTop + hdrH,
    step = 40 * S
  return {
    S,
    cell,
    pad,
    x0,
    top,
    gx,
    gw,
    w: gw + 2 * pad,
    x1: x0 + gw + 2 * pad,
    yHead,
    hdrTop,
    hdrH,
    rowTop,
    step,
    bottom: rowTop + 5 * step + pad,
    cx: (c) => gx + cell * c + cell / 2,
    rowY: (r) => rowTop + step * r + 8 * S,
    cy: (r) => rowTop + step * r + 8 * S + cell / 2,
  }
}
function weekMonth(m, { sel, cur, na, today, ring = true, size = 10, labels = true }) {
  const s = m.S
  const out = [
    cbox(m.gx + m.cell / 2, m.yHead, m.cell, m.cell, 6 * s, 'thin'),
    icon(CHEVRON_L, m.gx + m.cell / 2, m.yHead, 14 * s, 'tick ink'),
    cbox(m.gx + m.gw - m.cell / 2, m.yHead, m.cell, m.cell, 6 * s, 'thin'),
    icon(CHEVRON_R, m.gx + m.gw - m.cell / 2, m.yHead, 14 * s, 'tick ink'),
    bar(m.gx + m.gw / 2 - 34 * s, m.yHead, 68 * s, 5 * s, 'bar dk'),
    labels
      ? text(m.cx(0), m.hdrTop + m.hdrH / 2 + 3 * s, 'Wk', 'dim', 8 * s)
      : cbar(m.cx(0), m.hdrTop + m.hdrH / 2, 12 * s, 3.5 * s),
  ]
  for (let c = 1; c < 8; c++) out.push(cbar(m.cx(c), m.hdrTop + m.hdrH / 2, 10 * s, 3.5 * s))
  out.push(rect(m.gx, m.rowY(sel), m.gw, m.cell, 6 * s, 'part fw'))
  if (today[0] !== sel)
    out.push(rect(m.cx(today[1]) - m.cell / 2, m.rowY(today[0]), m.cell, m.cell, 6 * s, 'tint'))
  for (let r = 0; r < 5; r++) {
    const on = r === sel
    out.push(
      labels
        ? text(m.cx(0), m.cy(r) + 3 * s, WEEK_NUMBERS[r], on ? 'glyph w' : 'dim', 8 * s)
        : cbar(m.cx(0), m.cy(r), size * s, 3.5 * s, on ? 'bar w' : 'bar'),
    )
    for (let c = 1; c < 8; c++) {
      const cls = on ? 'bar w' : WEEK_OUT(r, c - 1) ? 'bar' : 'bar dk'
      out.push(cbar(m.cx(c), m.cy(r), size * s, 3.5 * s, cls))
      if (r === na) out.push(line(m.cx(c) - 8 * s, m.cy(r), m.cx(c) + 8 * s, m.cy(r), 'ink'))
    }
  }
  const by = m.rowY(cur) + m.cell - 4 * s
  out.push(line(m.cx(0) - 6 * s, by, m.cx(0) + 6 * s, by, cur === sel ? 'tick w' : 'uline'))
  if (ring)
    out.push(
      rect(m.gx - 3 * s, m.rowY(sel) - 3 * s, m.gw + 6 * s, m.cell + 6 * s, 8 * s, 'ring fwline'),
    )
  return out
}
export function weekCalendarDrawing() {
  const m = weekGeometry(0.9, 80, 22)
  const body = [
    vline(m.x0, 12, 306, 'axis'),
    vline(m.x1, 12, 306, 'axis'),
    rect(m.x0, m.top, m.w, m.bottom - m.top, 8, 'part'),
    ...weekMonth(m, { sel: 2, cur: 1, na: 3, today: [1, 4] }),
    rect(m.gx, m.hdrTop, m.gw, m.hdrH, 2, 'thin dashed'),
    rect(m.gx - 2, m.rowY(0) - 2, m.cell + 4, 4 * m.step + m.cell + 4, 3, 'thin dashed'),
    rect(m.cx(6) - m.cell / 2, m.rowY(4), m.cell, m.cell, 2, 'thin dashed'),
    dimH(m.gx, m.gx + m.gw, 304, m.bottom + 2, '8 × 32'),
    dimV(m.x0 - 22, m.rowY(2), m.rowY(2) + m.cell, m.x0 - 4, '32'),
  ]
  return frame({
    name: 'Week Calendar',
    total: 14,
    scale: 0.9,
    rowH: 20.5,
    parts: [
      ['Root', 'role group'],
      ['Prev/NextButton', 'steps the month'],
      ['Heading', 'aria-live polite'],
      ['Grid', 'role grid'],
      ['WeekNumberHeaderCell', 'th col · Wk'],
      ['Row', 'aria-selected · tab stop'],
      ['WeekNumber', 'rowheader · current bar'],
      ['Cell', 'gridcell · Day span'],
    ],
    body,
    bals: [
      [1, m.x1, m.top + 6, 40],
      [2, m.gx + m.cell, m.yHead - 8, 62],
      [3, m.gx + m.gw / 2 + 34 * m.S, m.yHead, 84],
      [4, m.x1 - 2, m.rowY(0) + m.step, 106],
      [5, m.cx(0) + 12, m.hdrTop + m.hdrH / 2, 128],
      [6, m.gx + m.gw + 3, m.cy(2), 150],
      [7, m.cx(0) + 6, m.rowY(1) + m.cell - 4 * m.S, 172],
      [8, m.cx(6) + m.cell / 2, m.cy(4), 194],
    ],
  })
}
export function weekCalendarCover() {
  const m = weekGeometry(0.32, 95.2, 3.5)
  return cover('Week Calendar', [
    `<g class="trace">${vline(m.x0, 1, 99, 'axis')}${vline(m.x1, 1, 99, 'axis')}</g>`,
    rect(m.x0, m.top, m.w, m.bottom - m.top, 5, 'part'),
    ...weekMonth(m, { sel: 2, cur: 1, na: -1, today: [1, 4], size: 14, labels: false }),
  ])
}

const CAL_DAYS = (cx, cy, s, cls = 'ink') => {
  const out = CAL_ICON(cx, cy, s, cls)
  for (const [dx, dy] of [
    [-1, 0.15],
    [0, 0.15],
    [1, 0.15],
    [-1, 0.33],
    [0, 0.33],
    [1, 0.33],
  ])
    out.push(circle(cx + (dx * s) / 4, cy + dy * s, s / 22, 'dot'))
  return out
}
export function weekPickerDrawing() {
  const S = 0.75,
    tx = 56,
    tw = 256 * S,
    th = 36 * S,
    ty = 22
  const m = weekGeometry(S, tx, ty + th + 4 * S + 2)
  const closeY = m.bottom + 14 * S,
    py1 = closeY + 14 * S + 12 * S
  const body = [
    vline(tx, 10, 306, 'axis'),
    rect(tx, ty, tw, th, 6, 'part'),
    ...CAL_DAYS(tx + 10 + 8, ty + th / 2, 12),
    rect(tx + 32, ty + th / 2 - 8, tw - 40, 16, 2, 'thin dashed'),
    text(tx + 34, ty + th / 2 + 3.5, 'Week 46, Nov 8 – 14, 2026', 'val st', 9),
    rect(tx - 3, ty - 3, tw + 6, th + 6, 8, 'ring fwline'),
    rect(m.x0 - 4, m.top - 4, m.w + 8, py1 - m.top + 8, 4, 'thin dashed'),
    rect(m.x0, m.top, m.w, py1 - m.top, 8, 'part'),
    rect(m.x0 + 3, m.top + 3, m.w - 6, m.bottom - m.top - 6, 4, 'thin dashed'),
    ...weekMonth(m, { sel: 1, cur: 1, na: -1, today: [1, 4] }),
    cbox(m.x1 - 12 * S - 30, closeY, 60, 21, 6, 'thin'),
    bar(m.x1 - 12 * S - 30, closeY, 26, 3.5),
    text(tx + tw + 4, ty - 6, 'w-64 · outline · CalendarDays', 'dim end', 6.5),
  ]
  const notes = [
    [
      'Open · focus moves in',
      ['Enter Space click on Trigger', 'to the selected week, else', "today's week"],
    ],
    [
      'Close · focus returns',
      ['Escape · Close · outside press', 'a row press (closeOnSelect)', 'to the Trigger'],
    ],
    [
      'ARIA',
      [
        'Trigger aria-haspopup="dialog"',
        'named by the label and Value',
        'Popup role="dialog", named',
      ],
    ],
  ]
  let y = 112
  body.push(rect(290, 100, 160, 21 * 3 + 9.5 * 9 + 2, 4, 'thin'))
  for (const [h, lines] of notes) {
    body.push(text(298, y, h, 'th'))
    y += 11
    for (const s of lines) {
      body.push(text(298, y, s, 'tn'))
      y += 9.5
    }
    y += 10
  }
  return frame({
    name: 'Week Picker',
    total: 8,
    scale: S,
    parts: [
      ['Trigger', 'button · haspopup dialog'],
      ['Value', 'span · week or placeholder'],
      ['Positioner', 'anchored to Trigger'],
      ['Popup', 'role dialog'],
      ['Calendar', 'WeekCalendar parts'],
      ['Close', 'button · closes'],
    ],
    body,
    bals: [
      [1, tx + tw, ty + th / 2, 40],
      [2, tx + tw - 8, ty + th / 2 - 8, 66],
      [3, m.x1 + 4, m.top + 30, 92],
      [4, m.x1, m.top + 8, 118],
      [5, m.x1 - 3, m.bottom - 12, 144],
      [6, m.x1 - 12 * S, closeY, 170],
    ],
  })
}
export function weekPickerCover() {
  const x0 = 76,
    x1 = 204,
    body = [
      `<g class="trace">${vline(x0, 1, 99, 'axis')}</g>`,
      rect(x0, 4, x1 - x0, 16, 4, 'part'),
      ...CAL_DAYS(x0 + 9, 12, 7),
      bar(x0 + 18, 12, 62, 3, 'bar dk'),
      rect(x0 - 2, 2, x1 - x0 + 4, 20, 5, 'ring fwline'),
    ]
  const m = weekGeometry(0.25, x0, 25)
  body.push(
    rect(m.x0, m.top, m.w, m.bottom - m.top, 4, 'part'),
    ...weekMonth(m, {
      sel: 1,
      cur: 1,
      na: -1,
      today: [1, 4],
      ring: false,
      size: 16,
      labels: false,
    }),
  )
  return cover('Week Picker', body)
}

// ════ Pagination, Rating, RatingDisplay ════════════════════════════════════════════════════
// lucide star (24 grid) as a polygon, and the part of it left of a vertical line, so a star can
// be drawn filled up to `--rating-item-fill` from the inline start
const STAR = [
  [12, 2],
  [15.09, 8.26],
  [22, 9.27],
  [17, 14.14],
  [18.18, 21.02],
  [12, 17.77],
  [5.82, 21.02],
  [7, 14.14],
  [2, 9.27],
  [8.91, 8.26],
]
function clipLeft(pts, X) {
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length],
      ina = a[0] <= X,
      inb = b[0] <= X
    if (ina) out.push(a)
    if (ina !== inb) out.push([X, a[1] + ((X - a[0]) * (b[1] - a[1])) / (b[0] - a[0])])
  }
  return out
}
const starPath = (pts, cx, cy, s) =>
  'M' +
  pts.map(([x, y]) => `${f(cx + ((x - 12) * s) / 24)} ${f(cy + ((y - 12) * s) / 24)}`).join('L') +
  'Z'
// a star of side s filled to `fill` (0 to 1) of its width
function star(cx, cy, s, fill) {
  if (fill >= 1) return path(starPath(STAR, cx, cy, s), 'part fw')
  const out = [path(starPath(STAR, cx, cy, s), 'part')]
  if (fill > 0) out.push(path(starPath(clipLeft(STAR, 2 + 20 * fill), cx, cy, s), 'bar fwb'))
  return out.join('')
}
const doubleChev = (pts, cx, cy, s, cls) =>
  icon(pts, cx - s / 5, cy, s, cls) + icon(pts, cx + s / 5, cy, s, cls)
const ellipsisDots = (cx, cy, g, r) => [-g, 0, g].map((d) => circle(cx + d, cy, r, 'dot')).join('')

// ── Pagination: Root (nav), First, Previous, the page Items with the current one filled, the
// Ellipsis of each gap, Next, Last and Value; size-9 controls, gap-1 ────────────────────────
const PAGES = ['«', '‹', '1', '…', '4', '5', '6', '…', '10', '›', '»']
function pageSlot(g, cx, cy, s, size, current) {
  if (g === '…') return ellipsisDots(cx, cy, s / 7, s / 22)
  if (g === '‹' || g === '›')
    return icon(g === '‹' ? CHEVRON_L : CHEVRON_R, cx, cy, s * 0.5, 'tick ink')
  if (g === '«' || g === '»')
    return doubleChev(g === '«' ? CHEVRON_L : CHEVRON_R, cx, cy, s * 0.5, 'tick ink')
  return text(cx, cy + size * 0.36, g, current ? 'glyph w' : 'glyph', size)
}
export function paginationDrawing() {
  const c = 28.8,
    g = 3.2,
    x0 = 82,
    sx = (i) => x0 + i * (c + g),
    mid = (i) => sx(i) + c / 2,
    x1 = sx(PAGES.length - 1) + c,
    cur = 5,
    R = { item: 36, ell: 68, first: 100, prev: 132, next: 164, last: 196, root: 238, value: 282 }
  const control = (i, y) => [
    i === cur ? box(sx(i), y, c, c, 5, 'part fw') : box(sx(i), y, c, c, 5, 'thin dashed'),
    pageSlot(PAGES[i], mid(i), y, c, 12, i === cur),
  ]
  return frame({
    name: 'Pagination',
    total: 11,
    scale: 0.8,
    rowH: 20.5,
    parts: [
      ['Item', 'aria-current="page"'],
      ['Ellipsis', 'aria-hidden'],
      ['First', 'page 1'],
      ['Previous', 'rel="prev"'],
      ['Next', 'rel="next"'],
      ['Last', 'last page'],
      ['Root', 'nav · "Pagination"'],
      ['Value', '"Page 5 of 10"'],
    ],
    body: [
      vline(x0 - 6, 20, R.root + 26, 'axis'),
      vline(x1 + 6, 20, R.root + 26, 'axis'),
      vline(mid(cur), 20, R.root + 26, 'axis'),
      ...[2, 4, 5, 6, 8].flatMap((i) => control(i, R.item)),
      ...[3, 7].flatMap((i) => control(i, R.ell)),
      ...control(0, R.first),
      ...control(1, R.prev),
      ...control(9, R.next),
      ...control(10, R.last),
      rect(x0 - 6, R.root - c / 2 - 6, x1 - x0 + 12, c + 12, 6, 'part'),
      ...PAGES.flatMap((_, i) => control(i, R.root)),
      text(x0 - 6, R.value + 4, 'Page 5 of 10', 'val st', 11),
      dimV(sx(2) - 14, R.item - c / 2, R.item + c / 2, sx(2) - 2, '36'),
    ],
    bals: [
      [1, sx(8) + c, R.item],
      [2, mid(7) + c / 7, R.ell],
      [3, sx(0) + c, R.first],
      [4, sx(1) + c, R.prev],
      [5, sx(9) + c, R.next],
      [6, sx(10) + c, R.last],
      [7, x1 + 6, R.root],
      [8, x0 + 82, R.value],
    ],
  })
}
export function paginationCover() {
  const slots = ['‹', '1', '…', '4', '5', '6', '…', '10', '›'],
    c = 24,
    g = 3,
    x0 = (280 - (slots.length * c + (slots.length - 1) * g)) / 2,
    sx = (i) => x0 + i * (c + g),
    mid = (i) => sx(i) + c / 2,
    x1 = sx(slots.length - 1) + c,
    y = 46,
    cur = 4
  return cover('Pagination', [
    `<g class="trace">${vline(mid(cur), 4, 96, 'axis')}${vline(x0, 64, 90, 'thin')}${vline(x1, 64, 90, 'thin')}${line(x0, 84, x1, 84, 'thin')}${ticks(x0, x1, 84)}</g>`,
    ...slots.flatMap((s, i) => [
      i === cur ? box(sx(i), y, c, c, 5, 'part fw') : box(sx(i), y, c, c, 5, 'thin dashed'),
      pageSlot(s, mid(i), y, c, 11, i === cur),
    ]),
  ])
}

// ── Rating: Root (radiogroup, gap-0.5), Item (size-6 radio, outline star with the filled copy
// clipped to --rating-item-fill), Clear (ghost icon button), Value ("3.5 out of 5") ─────────
const RATING = [1, 1, 1, 0.5, 0]
export function ratingDrawing() {
  const s = 38.4,
    g = 3.2,
    x0 = 72,
    sx = (i) => x0 + i * (s + g),
    mid = (i) => sx(i) + s / 2,
    cx = sx(5),
    vx = cx + s + 9.6,
    x1 = vx + 102,
    R = { item: 52, clear: 136, value: 180, root: 240 }
  const stars = (y, ring) =>
    RATING.flatMap((v, i) => [
      box(sx(i), y, s, s, 4, 'thin dashed'),
      star(mid(i), y, s * 0.82, v),
      ...(ring && i === 3 ? [box(sx(i) - 2.5, y, s + 5, s + 5, 6, 'ring fwline')] : []),
    ])
  return frame({
    name: 'Rating',
    total: 4,
    scale: 1.6,
    parts: [
      ['Item', 'radio · "3.5 stars"'],
      ['Clear', 'button · size-6'],
      ['Value', 'aria-hidden'],
      ['Root', 'role radiogroup'],
    ],
    body: [
      vline(x0, 20, R.root + 30, 'axis'),
      vline(mid(3), 20, R.root + 30, 'axis'),
      vline(x1, R.value - 14, R.root + 30, 'axis'),
      ...stars(R.item, true),
      ...['100%', '100%', '100%', '50%', '0%'].map((t, i) =>
        text(mid(i), R.item + s / 2 + 14, t, 'dim', 8),
      ),
      text(x0, R.item + s / 2 + 28, 'data-fill · --rating-item-fill', 'dim start', 7),
      box(cx, R.clear, s, s, 4, 'thin dashed'),
      icon(XMARK, cx + s / 2, R.clear, 16, 'tick ink'),
      text(vx, R.value + 5, '3.5 out of 5', 'val st', 13),
      rect(x0 - 8, R.root - s / 2 - 8, x1 - x0 + 16, s + 16, 6, 'part'),
      ...stars(R.root, true),
      box(cx, R.root, s, s, 4, 'thin dashed'),
      icon(XMARK, cx + s / 2, R.root, 16, 'tick ink'),
      text(vx, R.root + 5, '3.5 out of 5', 'val st', 13),
      dimV(x0 - 22, R.item - s / 2, R.item + s / 2, x0 - 4, '24'),
      dimH(x0, sx(5) - g, R.root + s / 2 + 34, R.root + s / 2 + 8, '128'),
    ],
    bals: [
      [1, sx(4) + s, R.item],
      [2, cx + s, R.clear],
      [3, vx + 98, R.value],
      [4, x1 + 8, R.root],
    ],
  })
}
export function ratingCover() {
  const s = 32,
    g = 4,
    n = RATING.length,
    x0 = (280 - (n * s + (n - 1) * g + 8 + 22)) / 2,
    sx = (i) => x0 + i * (s + g),
    mid = (i) => sx(i) + s / 2,
    cx = sx(n) + 4,
    y = 44
  return cover('Rating', [
    `<g class="trace">${vline(mid(3), 4, 96, 'axis')}${vline(x0, 66, 90, 'thin')}${vline(sx(n) - g, 66, 90, 'thin')}${line(x0, 84, sx(n) - g, 84, 'thin')}${ticks(x0, sx(n) - g, 84)}</g>`,
    ...RATING.map((v, i) => star(mid(i), y, s * 0.86, v)),
    box(sx(3) - 1, y, s + 2, s + 2, 6, 'ring fwline'),
    box(cx, y, 22, 22, 4, 'thin dashed'),
    icon(XMARK, cx + 11, y, 11, 'tick ink'),
  ])
}

// ── RatingDisplay: Root (role img, "Rated 4.3 out of 5"), Item (size-4 star, data-fill and
// --rating-item-fill, 30% for the fifth star of 4.3) and a detail of the partial star ───────
const DISPLAY = [1, 1, 1, 1, 0.3]
export function ratingDisplayDrawing() {
  const s = 32,
    g = 4,
    x0 = 70,
    sx = (i) => x0 + i * (s + g),
    mid = (i) => sx(i) + s / 2,
    x1 = sx(4) + s,
    R = { item: 56, root: 250 },
    D = { cx: 338, cy: 150, s: 120 },
    cut = D.cx - D.s / 2 + D.s * ((2 + 20 * 0.3) / 24)
  const stars = (y) => DISPLAY.map((v, i) => star(mid(i), y, s * 0.9, v))
  return frame({
    name: 'Rating Display',
    total: 2,
    scale: 2,
    parts: [
      ['Item', 'data-fill · partial'],
      ['Root', 'role img · aria-label'],
    ],
    body: [
      vline(x0, 20, R.root + 26, 'axis'),
      vline(x1, 20, R.root + 26, 'axis'),
      vline(mid(4), R.item - 20, R.root + 26, 'axis'),
      ...DISPLAY.map((_, i) => box(sx(i), R.item, s, s, 3, 'thin dashed')),
      ...stars(R.item),
      ...['full', 'full', 'full', 'full', 'partial'].map((t, i) =>
        text(mid(i), R.item + s / 2 + 14, t, 'dim', 7.5),
      ),
      // detail A: the partial star, cut at --rating-item-fill from the inline start
      circle(mid(4), R.item, s * 0.75, 'thin dashed'),
      path(
        `M${f(mid(4) + s * 0.53)} ${f(R.item + s * 0.53)}L${f(D.cx - D.s * 0.62)} ${f(D.cy - D.s * 0.36)}`,
        'thin',
      ),
      text(mid(4) + s * 0.8, R.item - s * 0.6, 'A', 'dim start', 9),
      circle(D.cx, D.cy, D.s * 0.72, 'thin dashed'),
      star(D.cx, D.cy, D.s, 0.3),
      vline(cut, D.cy - D.s / 2 - 6, D.cy + D.s / 2 + 6, 'ink dashed'),
      dimH(D.cx - D.s / 2 + D.s / 12, cut, D.cy - D.s / 2 - 14, D.cy - D.s / 2 - 6, '30%'),
      text(D.cx, D.cy + D.s / 2 + 26, 'DETAIL A · --rating-item-fill', 'dim', 7.5),
      rect(x0 - 8, R.root - s / 2 - 8, x1 - x0 + 16, s + 16, 6, 'part'),
      ...stars(R.root),
      text(x0 - 8, R.root + s / 2 + 26, '"Rated 4.3 out of 5"', 'val st', 10),
      dimV(x0 - 22, R.item - s / 2, R.item + s / 2, x0 - 4, '16'),
    ],
    bals: [
      [1, D.cx + D.s * 0.72, D.cy],
      [2, x1 + 8, R.root],
    ],
  })
}
export function ratingDisplayCover() {
  const s = 24,
    g = 4,
    n = DISPLAY.length,
    x0 = (280 - (n * s + (n - 1) * g + 50)) / 2,
    sx = (i) => x0 + i * (s + g),
    mid = (i) => sx(i) + s / 2,
    y = 46
  return cover('Rating Display', [
    `<g class="trace">${vline(mid(4), 4, 96, 'axis')}${vline(x0, 62, 88, 'thin')}${vline(sx(n) - g, 62, 88, 'thin')}${line(x0, 82, sx(n) - g, 82, 'thin')}${ticks(x0, sx(n) - g, 82)}</g>`,
    ...DISPLAY.map((v, i) => star(mid(i), y, s * 0.92, v)),
    text(sx(n) + 6, y + 6, '4.3', 'val st', 17),
  ])
}

// ── FileUpload: Root (with the hidden file input and the status region), Trigger, Dropzone (a
// button and drop target, here while a file is dragged over it), List of Items with ItemPreview,
// ItemName, ItemSize, ItemRemove, a rejected Item with ItemError, and Clear ─────────────────
const UPLOAD = (cx, cy, s, cls) =>
  path(
    `M${f(cx - s)} ${f(cy + s * 0.3)}V${f(cy + s)}H${f(cx + s)}V${f(cy + s * 0.3)}M${f(cx)} ${f(cy + s * 0.45)}V${f(cy - s)}M${f(cx - s * 0.55)} ${f(cy - s * 0.45)}L${f(cx)} ${f(cy - s)}L${f(cx + s * 0.55)} ${f(cy - s * 0.45)}`,
    cls,
  )
const PHOTO = (x, y, w, h) =>
  path(
    `M${f(x + 3)} ${f(y + h - 3)}L${f(x + w * 0.38)} ${f(y + h * 0.5)}L${f(x + w * 0.6)} ${f(y + h * 0.72)}L${f(x + w * 0.74)} ${f(y + h * 0.58)}L${f(x + w - 3)} ${f(y + h - 3)}Z`,
    'sil',
  ) + circle(x + w * 0.72, y + h * 0.3, w * 0.09, 'sil')
const DOC = (x, y, w, h) =>
  path(
    `M${f(x)} ${f(y)}H${f(x + w * 0.65)}L${f(x + w)} ${f(y + h * 0.3)}V${f(y + h)}H${f(x)}Z`,
    'ink',
  )
export function fileUploadDrawing() {
  const x0 = 60,
    x1 = 420,
    T = { x: 300, w: 92, y: 36 },
    D = { top: 62, bot: 122 },
    I = { top: 140, bot: 188 },
    J = { top: 200, bot: 244 },
    C = { x: 344, y: 270 }
  const mid = (D.top + D.bot) / 2
  return frame({
    name: 'File Upload',
    total: 11,
    scale: 1,
    rowH: 20.5,
    parts: [
      ['Trigger', 'button · opens picker'],
      ['Dropzone', 'role button · drop'],
      ['Item', 'li · status'],
      ['ItemName', 'file name'],
      ['ItemRemove', 'button · remove'],
      ['ItemPreview', 'img · alt=""'],
      ['ItemError', 'rejection reason'],
      ['Clear', 'button · all files'],
    ],
    body: [
      rect(x0 - 12, 20, x1 - x0 + 24, 280, 6, 'thin dashed'),
      vline(T.x + T.w / 2, T.y + 12, D.bot, 'axis'),
      rect(T.x, T.y - 12, T.w, 24, 5, 'part'),
      text(T.x + T.w / 2, T.y + 4, 'Browse', 'val c', 11),
      rect(x0, D.top, x1 - x0, D.bot - D.top, 8, 'tint'),
      rect(x0, D.top, x1 - x0, D.bot - D.top, 8, 'ring fwline dashed'),
      UPLOAD(x0 + 46, mid, 11, 'tick'),
      bar(x0 + 74, mid - 8, 130, 5, 'bar dk'),
      bar(x0 + 74, mid + 8, 88, 4),
      rect(T.x, mid - 12, T.w, 24, 5, 'thin dashed'),
      rect(x0 - 4, I.top - 4, x1 - x0 + 8, J.bot - I.top + 8, 6, 'thin dashed'),
      rect(x0, I.top, x1 - x0, I.bot - I.top, 6, 'part'),
      rect(x0 + 8, I.top + 6, 36, 36, 4, 'part'),
      PHOTO(x0 + 8, I.top + 6, 36, 36),
      bar(x0 + 54, I.top + 12, 124, 5, 'bar dk'),
      bar(x0 + 54, I.top + 30, 46, 4),
      rect(x1 - 34, I.top + 16, 22, 22, 4, 'thin dashed'),
      icon(XMARK, x1 - 23, I.top + 27, 12, 'tick ink'),
      rect(x0, J.top, x1 - x0, J.bot - J.top, 6, 'part'),
      DOC(x0 + 16, J.top + 9, 20, 26),
      bar(x0 + 54, J.top + 10, 100, 5, 'bar dk'),
      bar(x0 + 54, J.top + 32, 150, 4, 'bar errb'),
      rect(x1 - 34, J.top + 6, 22, 22, 4, 'thin dashed'),
      icon(XMARK, x1 - 23, J.top + 17, 12, 'tick ink'),
      rect(C.x, C.y - 12, x1 - C.x, 24, 5, 'part'),
      text((C.x + x1) / 2, C.y + 4, 'Clear', 'val c', 11),
      dimV(x0 - 24, I.top, I.bot, x0 - 2, '48'),
    ],
    bals: [
      [1, T.x + T.w, T.y],
      [2, x1, mid + 14, 88],
      [3, x1, I.top + 4, 122],
      [4, x0 + 178, I.top + 12, 148],
      [5, x1 - 12, I.top + 27, 174],
      [6, x0 + 44, I.bot - 4, 200],
      [7, x0 + 204, J.top + 32, 230],
      [8, x1, C.y],
    ],
  })
}
export function fileUploadCover() {
  const x0 = 50,
    x1 = 230,
    w = x1 - x0
  return cover('File Upload', [
    `<g class="trace">${vline(x0, 4, 96, 'axis')}${vline(x1, 4, 96, 'axis')}</g>`,
    rect(x0, 8, w, 46, 7, 'tint'),
    rect(x0, 8, w, 46, 7, 'ring fwline dashed'),
    UPLOAD(x0 + 30, 31, 8, 'tick'),
    bar(x0 + 50, 25, 92, 4, 'bar dk'),
    bar(x0 + 50, 37, 62, 3.5),
    rect(x0, 62, w, 30, 5, 'part'),
    rect(x0 + 5, 66, 22, 22, 3, 'part'),
    PHOTO(x0 + 5, 66, 22, 22),
    bar(x0 + 34, 72, 84, 4, 'bar dk'),
    bar(x0 + 34, 83, 34, 3),
    icon(XMARK, x1 - 14, 77, 9, 'tick ink'),
  ])
}

// ════ ColorPicker, ColorSwatch, ColorSwatchPicker ═══════════════════════════════════════════
// sizes are the showcase's (popup 256 wide, Area 4:3, sliders 20 high, thumbs 24, swatch 24,
// swatch item 32); gradients and the checkerboard are drawn as hatching
const swatchFill = (x, y, s, a, r = 3) =>
  a >= 1
    ? rect(x, y, s, s, r, 'part fw')
    : rect(x, y, s, s, r, 'hatchbox') +
      `<rect class="part fw" x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(s)}" rx="${r}" style="fill-opacity:${a}"/>`
const swatchEmpty = (x, y, s, r = 3) =>
  rect(x, y, s, s, r, 'part') +
  path(`M${f(x + 2)} ${f(y + s - 2)}L${f(x + s - 2)} ${f(y + 2)}`, 'ink')
const hueStops = (x, y, w, h) =>
  [1, 2, 3, 4, 5].map((i) => vline(x + (w * i) / 6, y - h / 2 + 2, y + h / 2 - 2, 'thin')).join('')

// ── ColorPicker: Trigger with the Swatch (Value beside it), the dialog Popup with the Area and
// its AreaThumb, the hue and alpha ChannelSliders with their thumbs, and the Input ────────────
export function colorPickerDrawing() {
  const S = 0.75,
    x0 = 56,
    pw = 256 * S,
    pad = 12,
    cx0 = x0 + pad,
    cw = pw - 2 * pad,
    t = 24 * S,
    r = t / 2,
    T = { y: 14, h: 24, w: 30 },
    pt = T.y + T.h + 8 * S,
    A = { y: pt + pad, h: (cw * 3) / 4 },
    sh = 20 * S,
    hy = A.y + A.h + 9 + sh / 2,
    ay = hy + sh + 9,
    iy = ay + sh / 2 + 9,
    pb = iy + 24 + pad,
    ax = cx0 + cw * 0.5,
    aty = A.y + A.h * 0.2,
    along = (v) => cx0 + r + (cw - t) * v
  return frame({
    name: 'ColorPicker',
    total: 17,
    scale: S,
    rowH: 20.5,
    parts: [
      ['Swatch', 'role img · --color'],
      ['Trigger', 'button · opens popup'],
      ['AreaThumb', 'two range inputs'],
      ['Area', 'saturation × value'],
      ['Popup', 'role dialog'],
      ['ChannelSliderThumb', 'range input'],
      ['ChannelSlider', 'hue · alpha'],
      ['Input', 'text · commits on blur'],
    ],
    body: [
      HATCH,
      rect(x0, T.y, T.w, T.h, 5, 'part'),
      swatchFill(x0 + 6, T.y + 3, t, 1),
      text(x0 + T.w + 10, T.y + 16, '#6699cc', 'val st', 11),
      rect(x0 - 4, pt - 4, pw + 8, pb - pt + 8, 4, 'thin dashed'),
      rect(x0, pt, pw, pb - pt, 8, 'part'),
      rect(cx0, A.y, cw, A.h, 4, 'part tintp'),
      path(
        `M${f(cx0 + 8)} ${f(A.y + A.h - 8)}H${f(cx0 + cw - 8)}M${f(cx0 + 8)} ${f(A.y + A.h - 8)}V${f(A.y + 8)}`,
        'thin',
      ),
      text(cx0 + cw - 10, A.y + A.h - 12, 'saturation', 'dim end', 7),
      text(cx0 + 12, A.y + 16, 'value', 'dim start', 7),
      vline(ax, A.y, A.y + A.h, 'axis'),
      circle(ax, aty, r, 'part'),
      circle(ax, aty, r - 3, 'part fw'),
      circle(ax, aty, r + 3, 'ring fwline'),
      pill(cx0, hy, cw, sh, 'part'),
      hueStops(cx0, hy, cw, sh),
      circle(along(210 / 360), hy, r, 'part'),
      pill(cx0, ay, cw, sh, 'hatchbox'),
      circle(along(1), ay, r, 'part'),
      rect(cx0, iy, cw - 62, 24, 5, 'part'),
      text(cx0 + 8, iy + 16, '#6699cc', 'val st', 10),
      rect(cx0 + cw - 54, iy, 54, 24, 5, 'thin'),
      bar(cx0 + cw - 27, iy + 12, 24, 3.5),
      dimV(x0 - 18, hy - sh / 2, hy + sh / 2, cx0 - 2, '20'),
      dimH(x0, x0 + pw, pb + 18, pb + 2, '256'),
      text(cx0 + cw + 18, hy - 4, 'hue', 'dim start', 7),
      text(cx0 + cw + 18, ay + 3, 'alpha', 'dim start', 7),
    ],
    bals: [
      [1, x0 + 6 + t, T.y + 3, 40],
      [2, x0 + T.w, T.y + T.h - 4, 62],
      [3, ax + r, aty, 84],
      [4, cx0 + cw, A.y + A.h - 20, 106],
      [5, x0 + pw, A.y + A.h + 4, 128],
      [6, along(1) + r, ay, 150],
      [7, cx0 + cw, hy, 172],
      [8, cx0 + cw - 62, iy + 12, 194],
    ],
  })
}
export function colorPickerCover() {
  const x0 = 64,
    w = 120,
    h = 66,
    y0 = 8,
    sy = 86,
    sx = 204,
    tx = x0 + w * 0.5,
    ty = y0 + h * 0.2
  return cover('Color Picker', [
    `<g class="trace">${vline(tx, 4, 96, 'axis')}${vline(x0, 4, 96, 'axis')}${vline(x0 + w, 4, 96, 'axis')}</g>`,
    rect(x0, y0, w, h, 4, 'part tintp'),
    circle(tx, ty, 7, 'part'),
    circle(tx, ty, 4.5, 'part fw'),
    pill(x0, sy, w, 10, 'part'),
    hueStops(x0, sy, w, 10),
    circle(x0 + 7 + (w - 14) * (210 / 360), sy, 7, 'part'),
    rect(sx, y0, 36, 36, 4, 'part fw'),
    text(sx + 18, y0 + 52, '#6699cc', 'dim', 8),
  ])
}

// ── ColorSwatch: Root (role img named by the color, --color), opaque, translucent over the
// checkerboard, and empty (data-empty) ───────────────────────────────────────────────────────
export function colorSwatchDrawing() {
  const S = 4,
    s = 24 * S,
    y = 92,
    xs = [64, 192, 320]
  return frame({
    name: 'ColorSwatch',
    total: 1,
    scale: S,
    parts: [['Root', 'role img · --color']],
    body: [
      HATCH,
      ...xs.map((x) => vline(x + s / 2, y - 24, y + s + 24, 'axis')),
      swatchFill(xs[0], y, s, 1, 8),
      swatchFill(xs[1], y, s, 0.5, 8),
      swatchEmpty(xs[2], y, s, 8),
      text(xs[0] + s / 2, y + s + 40, '#6699cc', 'dim', 8),
      text(xs[1] + s / 2, y + s + 40, 'rgb(… / 0.5)', 'dim', 8),
      text(xs[2] + s / 2, y + s + 40, 'null · data-empty', 'dim', 8),
      text(xs[0], y + s + 70, '"#6699cc" · "red, 50% transparent" · no name', 'val st', 10),
      dimV(xs[0] - 18, y, y + s, xs[0] - 2, '24'),
      dimH(xs[0], xs[0] + s, y - 14, y - 2, '24'),
    ],
    bals: [[1, xs[2] + s, y + s / 2]],
  })
}
export function colorSwatchCover() {
  const s = 44,
    g = 16,
    x0 = (280 - (3 * s + 2 * g)) / 2,
    y = 22,
    sx = (i) => x0 + i * (s + g)
  return cover('Color Swatch', [
    HATCH,
    `<g class="trace">${vline(sx(0), y + s, 92, 'thin')}${vline(sx(0) + s, y + s, 92, 'thin')}${line(sx(0), 86, sx(0) + s, 86, 'thin')}${ticks(sx(0), sx(0) + s, 86)}</g>`,
    swatchFill(sx(0), y, s, 1, 5),
    swatchFill(sx(1), y, s, 0.5, 5),
    swatchEmpty(sx(2), y, s, 5),
  ])
}

// ── ColorSwatchPicker: Root (role radiogroup, named by its label), Item (role radio, a swatch
// with its color's name; the checked one has a ring, the focused one a dashed outline) ────────
const TOKENS = ['Danger', 'Warning', 'Caution', 'Success', 'Info', 'Brand']
export function colorSwatchPickerDrawing() {
  const S = 1.5,
    s = 32 * S,
    g = 6 * S,
    x0 = 70,
    sx = (i) => x0 + i * (s + g),
    x1 = sx(5) + s,
    on = 4,
    focus = 5,
    R = { item: 70, root: 210 }
  const items = (y) =>
    TOKENS.flatMap((_, i) => [
      rect(sx(i), y, s, s, 6, i === on ? 'part fw' : 'part tintp'),
      ...(i === on ? [rect(sx(i) - 4, y - 4, s + 8, s + 8, 9, 'ring fwline')] : []),
      ...(i === focus ? [rect(sx(i) - 4, y - 4, s + 8, s + 8, 9, 'ink dashed')] : []),
    ])
  return frame({
    name: 'ColorSwatchPicker',
    total: 2,
    scale: S,
    parts: [
      ['Item', 'radio · "Info"'],
      ['Root', 'role radiogroup'],
    ],
    body: [
      vline(x0, 20, R.root + s + 30, 'axis'),
      vline(sx(on) + s / 2, 20, R.root + s + 30, 'axis'),
      vline(x1, 20, R.root + s + 30, 'axis'),
      ...items(R.item),
      ...TOKENS.map((t, i) => text(sx(i) + s / 2, R.item + s + 16, t, 'dim', 7.5)),
      text(sx(on) + s / 2, R.item + s + 28, 'checked', 'dim', 7),
      text(sx(focus) + s / 2, R.item + s + 28, 'focus', 'dim', 7),
      text(x0 - 8, R.root - 22, 'Accent token', 'val st', 11),
      rect(x0 - 8, R.root - 8, x1 - x0 + 16, s + 16, 6, 'part'),
      ...items(R.root),
      dimV(x0 - 22, R.item, R.item + s, x0 - 4, '32'),
      dimH(sx(0) + s, sx(1), R.root + s + 22, R.root + s + 10, '6'),
    ],
    bals: [
      [1, sx(on) + s + 4, R.item + s / 2],
      [2, x1 + 8, R.root + s / 2],
    ],
  })
}
export function colorSwatchPickerCover() {
  const s = 28,
    g = 8,
    n = TOKENS.length,
    x0 = (280 - (n * s + (n - 1) * g)) / 2,
    sx = (i) => x0 + i * (s + g),
    y = 30
  return cover('Color Swatch Picker', [
    `<g class="trace">${vline(sx(4) + s / 2, 4, 96, 'axis')}${vline(x0, y + s, 90, 'thin')}${vline(sx(n - 1) + s, y + s, 90, 'thin')}${line(x0, 84, sx(n - 1) + s, 84, 'thin')}${ticks(x0, sx(n - 1) + s, 84)}</g>`,
    ...TOKENS.map((_, i) => rect(sx(i), y, s, s, 5, i === 4 ? 'part fw' : 'part tintp')),
    rect(sx(4) - 3, y - 3, s + 6, s + 6, 7, 'ring fwline'),
  ])
}

// ── Tree: Root (role tree), Items nested in Groups (role group) one indent per level,
// ItemToggle (the chevron), ItemIndicator (the selected mark), ItemContent (the row), ItemText ──
const TREE_ROWS = [
  [1, 'open', 54],
  [2, 'closed', 70],
  [2, 'open', 40],
  [3, 'leaf', 58, 'selected'],
  [3, 'leaf', 46],
  [1, 'closed', 44],
  [1, 'leaf', 62],
]
function treeRows({ x0, x1, top, rh, indent, size, bar: bh, pad }) {
  const out = []
  const lx = (level) => x0 + pad + (level - 1) * indent
  TREE_ROWS.forEach(([level, kind, len, sel], i) => {
    const y = top + rh * i + rh / 2,
      tx = lx(level) + size * 1.4
    if (sel) out.push(box(x0 + 3, y, x1 - x0 - 6, rh - 4, 3, 'tint'))
    if (kind === 'open') out.push(icon(CHEVRON, lx(level) + size / 2, y, size, 'tick ink'))
    if (kind === 'closed') out.push(icon(CHEVRON_R, lx(level) + size / 2, y, size, 'tick ink'))
    if (sel) out.push(icon(CHECK, lx(level) + size / 2, y, size, 'tick'))
    out.push(bar(tx, y, len * (size / 14), bh, kind === 'leaf' && !sel ? 'bar' : 'bar dk'))
  })
  return { out, lx, y: (i) => top + rh * i + rh / 2 }
}
export function treeDrawing() {
  const x0 = 70,
    x1 = 330,
    top = 40,
    rh = 30,
    { out, lx, y } = treeRows({ x0, x1, top, rh, indent: 22, size: 14, bar: 5, pad: 10 })
  const bottom = top + rh * TREE_ROWS.length + 6
  const rowTop = (i) => top + rh * i
  return frame({
    name: 'Tree',
    total: 8,
    scale: 1,
    rowH: 22,
    parts: [
      ['Root', 'role tree'],
      ['Group', 'role group'],
      ['ItemToggle', 'chevron · aria-hidden'],
      ['Item', 'treeitem · aria-level'],
      ['ItemContent', 'the row'],
      ['ItemIndicator', 'selected mark'],
      ['ItemText', 'typeahead label'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0, top - 6, x1 - x0, bottom - top + 6, 6, 'part'),
      rect(lx(2) - 6, rowTop(1) + 1, x1 - 6 - (lx(2) - 6), rh * 4 - 2, 3, 'thin dashed'),
      rect(lx(3) - 6, rowTop(3) + 3, x1 - 10 - (lx(3) - 6), rh * 2 - 6, 3, 'thin dashed'),
      ...out,
      rect(lx(3) - 2, y(3) - 10, x1 - 16 - lx(3), 20, 3, 'thin dashed'),
      dimV(x0 - 22, rowTop(3), rowTop(4), x0 - 4, '30'),
      dimH(lx(1), lx(2), bottom + 22, bottom + 2, '22'),
    ],
    bals: [
      [1, x1, top - 6 + 2, 40],
      [2, x1 - 6, rowTop(1) + 4, 72],
      [3, lx(2) + 7, y(2) + 6, 104],
      [4, x1 - 3, rowTop(3) + 4, 136],
      [5, x1 - 16, y(3), 168],
      [6, lx(3) + 7, y(3) + 7, 200],
      [7, lx(3) + 14 * 1.4 + 46, y(4), 232],
    ],
  })
}
export function treeCover() {
  const x0 = 82,
    x1 = 198,
    { out } = treeRows({ x0, x1, top: 9, rh: 12, indent: 12, size: 8, bar: 3, pad: 6 })
  return cover('Tree', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 5, x1 - x0, 92, 5, 'part'),
    ...out,
  ])
}

// ── TreeSelect: Trigger (role combobox, aria-haspopup tree) with Value and Icon, the Popup with
// the filtering Input (aria-activedescendant) over the Tree and its Items ───────────────────
export function treeSelectDrawing() {
  const x0 = 70,
    x1 = 330,
    T = { y: 44, h: 32 },
    P = { top: 84, bot: 292 },
    I = { y: 112 },
    rows = [
      [1, 'open', 54],
      [2, 'closed', 70],
      [2, 'leaf', 58, 'hl'],
      [2, 'leaf', 46],
      [1, 'closed', 44],
    ],
    top = 140,
    rh = 28,
    lx = (l) => x0 + 22 + (l - 1) * 22,
    ry = (i) => top + rh * i + rh / 2
  const tree = []
  rows.forEach(([level, kind, len, hl], i) => {
    const y = ry(i)
    if (hl) {
      tree.push(box(x0 + 14, y, x1 - x0 - 28, rh - 4, 3, 'tint'))
      tree.push(rect(x0 + 13, y - rh / 2 + 1, x1 - x0 - 26, rh - 2, 4, 'ring fwline'))
    }
    if (kind === 'open') tree.push(icon(CHEVRON, lx(level) + 7, y, 14, 'tick ink'))
    if (kind === 'closed') tree.push(icon(CHEVRON_R, lx(level) + 7, y, 14, 'tick ink'))
    tree.push(bar(lx(level) + 20, y, len, 5, kind === 'leaf' && !hl ? 'bar' : 'bar dk'))
  })
  return frame({
    name: 'Tree Select',
    total: 20,
    scale: 1,
    rowH: 20.5,
    parts: [
      ['Trigger', 'role combobox'],
      ['Icon', 'aria-hidden'],
      ['Value', 'selected label'],
      ['Popup', 'focus moves in'],
      ['Input', 'activedescendant'],
      ['Tree', 'role tree'],
      ['ItemToggle', 'chevron'],
      ['Item', 'role treeitem'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0, T.y - T.h / 2, x1 - x0, T.h, 6, 'part'),
      bar(x0 + 14, T.y, 96, 5, 'bar dk'),
      icon(CHEVRON, x1 - 18, T.y, 14, 'tick ink'),
      rect(x0, P.top, x1 - x0, P.bot - P.top, 6, 'part'),
      rect(x0 + 10, I.y - 12, x1 - x0 - 20, 24, 4, 'part'),
      path(`M${x0 + 24} ${I.y - 6}V${I.y + 6}`, 'caret'),
      bar(x0 + 32, I.y, 40, 4),
      rect(x0 + 10, top - 4, x1 - x0 - 20, rh * rows.length + 8, 3, 'thin dashed'),
      ...tree,
      dimV(x0 - 22, T.y - T.h / 2, T.y + T.h / 2, x0 - 4, '32'),
    ],
    bals: [
      [1, x1, T.y - T.h / 2 + 3, 30],
      [2, x1 - 11, T.y, 58],
      [3, x0 + 110, T.y + 6, 86],
      [4, x1, P.top + 8, 114],
      [5, x1 - 10, I.y, 142],
      [6, x1 - 10, top + 6, 170],
      [7, lx(2) + 7, ry(1) + 6, 198],
      [8, x1 - 13, ry(2), 226],
    ],
  })
}
export function treeSelectCover() {
  const x0 = 70,
    x1 = 210,
    rows = [
      [1, 'open', 40],
      [2, 'leaf', 52, 'hl'],
      [2, 'leaf', 36],
      [1, 'closed', 46],
    ],
    lx = (l) => x0 + 10 + (l - 1) * 12,
    ry = (i) => 50 + 11 * i
  const body = [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 8, x1 - x0, 22, 5, 'part'),
    bar(x0 + 9, 19, 62, 3.5, 'bar dk'),
    icon(CHEVRON, x1 - 11, 19, 9, 'tick ink'),
    rect(x0, 36, x1 - x0, 58, 5, 'part'),
  ]
  rows.forEach(([level, kind, len, hl], i) => {
    const y = ry(i)
    if (hl) body.push(box(x0 + 4, y, x1 - x0 - 8, 10, 2, 'tint'))
    if (kind === 'open') body.push(icon(CHEVRON, lx(level) + 3, y, 7, 'tick ink'))
    if (kind === 'closed') body.push(icon(CHEVRON_R, lx(level) + 3, y, 7, 'tick ink'))
    if (hl) body.push(icon(CHECK, lx(level) + 3, y, 7, 'tick'))
    body.push(bar(lx(level) + 10, y, len, 3, kind === 'leaf' && !hl ? 'bar' : 'bar dk'))
  })
  return cover('Tree Select', body)
}
// ════ Carousel ════════════════════════════════════════════════════════════════════════════
// sizes are the showcase's (stage 420 wide, slides 176 high, buttons 40, tab targets 24 with an
// 8px dot, the current one a 20px bar); the slide out of view is hatched, as it is inert
const playIcon = (cx, cy, s, cls) =>
  path(
    `M${f(cx - s * 0.35)} ${f(cy - s / 2)}L${f(cx + s * 0.55)} ${f(cy)}L${f(cx - s * 0.35)} ${f(cy + s / 2)}Z`,
    cls,
  )
const pauseIcon = (cx, cy, s, cls) =>
  rect(cx - s / 2, cy - s / 2, s / 3, s, 0.5, cls) +
  rect(cx + s / 6, cy - s / 2, s / 3, s, 0.5, cls)
const chevL = (cx, cy, s, cls) =>
  icon(
    [
      [
        [15, 6],
        [9, 12],
        [15, 18],
      ],
    ],
    cx,
    cy,
    s,
    cls,
  )
const dots = (cx, cy, n, active, pitch, d, wide) => {
  const x0 = cx - (n * pitch) / 2 + pitch / 2
  return [...Array(n)].map((_, i) => {
    const w = i === active ? wide : d
    return rect(x0 + i * pitch - w / 2, cy - d / 2, w, d, d / 2, i === active ? 'part fw' : 'part')
  })
}

// ── Carousel: Root with AutoplayControl, Value, Previous and Next above the Viewport, the
// current Slide in it and the next one beyond its edge, the TabList with its Tabs under it ──
export function carouselDrawing() {
  const S = 0.75,
    x0 = 56,
    w = 420 * S,
    x1 = x0 + w,
    b = 40 * S,
    gap = 12 * S,
    by0 = 44,
    vy = by0 + b + gap,
    sh = 176 * S,
    vb = vy + sh,
    ty = vb + gap + 12 * S,
    t = 24 * S,
    pitch = t,
    tabs = 5,
    tx0 = x0 + w / 2 - (tabs * pitch) / 2,
    peek = x1 + 8 * S
  const slideBody = (sx, sw, cls) => [
    rect(sx, vy, sw, sh, 2, cls),
    rect(sx + 9, vy + 9, sw - 18, sh - 52, 1, 'part tintp'),
    bar(sx + 9, vb - 30, 60, 5, 'bar dk'),
    bar(sx + 9, vb - 17, 150, 4),
  ]
  return frame({
    name: 'Carousel',
    total: 9,
    scale: S,
    rowH: 18.5,
    parts: [
      ['AutoplayControl', 'button · stops rotation'],
      ['Value', '"2 of 5" · not live'],
      ['Previous', 'button · aria-controls'],
      ['Next', 'button · aria-disabled'],
      ['Slide', 'off view · inert'],
      ['Viewport', 'scroll-snap · aria-live'],
      ['Tab', 'role tab · "Slide 2"'],
      ['TabList', 'role tablist · arrows'],
      ['Root', 'region · carousel'],
    ],
    body: [
      HATCH,
      rect(x0 - 6, by0 - 6, w + 12, ty + t / 2 + 6 - (by0 - 6), 4, 'thin dashed'),
      rect(x0, by0, b, b, 0, 'part'),
      pauseIcon(x0 + b / 2, by0 + b / 2, 10, 'part fw'),
      text(x0 + b + 10, by0 + b / 2 + 3.5, '2 of 5', 'val st', 10),
      rect(x1 - 2 * b - 6, by0, b, b, 0, 'part'),
      chevL(x1 - 1.5 * b - 6, by0 + b / 2, 14, 'tick ink'),
      rect(x1 - b, by0, b, b, 0, 'part'),
      chevR(x1 - b / 2, by0 + b / 2, 14, 'tick ink'),
      rect(x0 - 3, vy - 3, w + 6, sh + 6, 2, 'thin dashed'),
      ...slideBody(x0, w, 'part'),
      `<rect class="hatchbox" x="${f(peek)}" y="${f(vy)}" width="${f(60)}" height="${f(sh)}" rx="2"/>`,
      path(`M${f(peek + 60)} ${f(vy - 4)}V${f(vb + 4)}`, 'thin dashed'),
      ...dots(x0 + w / 2, ty, tabs, 1, pitch, 8 * S, 20 * S),
      rect(tx0 + pitch, ty - t / 2, t, t, 0, 'thin dashed'),
      dimV(x0 - 18, vy, vb, x0 - 4, '176'),
      dimH(x0, x1, ty + t / 2 + 26, ty + t / 2 + 8, '420'),
      dimH(tx0 + pitch, tx0 + 2 * pitch, ty - t / 2 - 6, ty - t / 2 - 2, ''),
    ],
    bals: [
      [1, x0 + b, by0 + 3, 40],
      [2, x0 + b + 46, by0 + b / 2 - 2, 59],
      [3, x1 - b - 6, by0 + b - 4, 78],
      [4, x1, by0 + b / 2, 97],
      [5, peek + 60, vy + sh / 2, 120],
      [6, x1 + 3, vb + 3, 150],
      [7, tx0 + 2 * pitch, ty - 2, 170],
      [8, tx0 + tabs * pitch, ty + 3, 189],
      [9, x1 + 6, ty + t / 2 + 6, 208],
    ],
  })
}
export function carouselCover() {
  const x0 = 60,
    w = 160,
    y0 = 10,
    h = 62
  return cover('Carousel', [
    HATCH,
    `<g class="trace">${rect(x0 - 3, y0 - 3, w + 6, h + 6, 2, 'thin dashed')}</g>`,
    rect(x0, y0, w, h, 3, 'part'),
    rect(x0 + 6, y0 + 6, w - 12, h - 24, 2, 'part tintp'),
    bar(x0 + 6, y0 + h - 10, 50, 4, 'bar dk'),
    `<rect class="hatchbox" x="${x0 + w + 6}" y="${y0}" width="40" height="${h}" rx="3"/>`,
    `<rect class="hatchbox" x="${x0 - 46}" y="${y0}" width="40" height="${h}" rx="3"/>`,
    ...dots(x0 + w / 2, 86, 5, 1, 12, 5, 12),
  ])
}

// ════ Lightbox ═══════════════════════════════════════════════════════════════════════════
// the viewer over the page: a bar with the Value, the zoom buttons and Close, the Viewport with
// the current Slide (its Image and Caption) between Previous and Next, the Thumbnails under it;
// the neighbouring slides wait outside the Viewport, hatched, as they are inert
export function lightboxDrawing() {
  const S = 0.5,
    x0 = 56,
    x1 = 436,
    y0 = 40,
    b = 22,
    vy = y0 + b + 10,
    vb = vy + 136,
    iy = vy + 8,
    ih = 100,
    ix0 = x0 + 70,
    ix1 = x1 - 70,
    ty = vb + 22,
    tw = 30,
    pitch = 36,
    thumbs = 5,
    tx0 = (x0 + x1) / 2 - (thumbs * pitch) / 2 + (pitch - tw) / 2,
    y1 = ty + 24,
    zx = [x1 - 3 * (b + 6), x1 - 2 * (b + 6), x1 - (b + 6)]
  return frame({
    name: 'Lightbox',
    total: 20,
    scale: S,
    rowH: 18.5,
    parts: [
      ['Value', '"2 of 5" · not live'],
      ['ZoomIn', 'button · after load'],
      ['Close', 'button · focus back'],
      ['Previous', 'button · aria-controls'],
      ['Image', 'alt · sizes follow zoom'],
      ['Slide', 'group · "2 of 5" · inert'],
      ['Caption', 'describes the Image'],
      ['Thumbnail', 'aria-current · roving'],
      ['Popup', 'dialog · aria-modal'],
    ],
    body: [
      HATCH,
      rect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, 3, 'thin dashed'),
      rect(x0, y0, x1 - x0, y1 - y0, 0, 'part'),
      text(x0 + 10, y0 + b / 2 + 3.5, '2 of 5', 'val st', 10),
      ...zx.map((x) => circle(x + b / 2, y0 + b / 2, b / 2 - 1, 'part')),
      path(`M${f(zx[0] + 6)} ${f(y0 + b / 2)}H${f(zx[0] + b - 6)}`, 'tick ink'),
      path(
        `M${f(zx[1] + 6)} ${f(y0 + b / 2)}H${f(zx[1] + b - 6)}M${f(zx[1] + b / 2)} ${f(y0 + 6)}V${f(y0 + b - 6)}`,
        'tick ink',
      ),
      icon(XMARK, zx[2] + b / 2, y0 + b / 2, 12, 'tick ink'),
      `<rect class="hatchbox" x="${f(x0 - 46)}" y="${f(vy)}" width="40" height="${f(vb - vy)}" rx="2"/>`,
      `<rect class="hatchbox" x="${f(x1 + 6)}" y="${f(vy)}" width="40" height="${f(vb - vy)}" rx="2"/>`,
      rect(x0 + 4, vy, x1 - x0 - 8, vb - vy, 2, 'thin dashed'),
      rect(ix0, iy, ix1 - ix0, ih, 1, 'part tintp'),
      path(
        `M${f(ix0)} ${f(iy + ih)}L${f(ix0 + 60)} ${f(iy + 50)}L${f(ix0 + 110)} ${f(iy + 80)}L${f(ix0 + 170)} ${f(iy + 36)}L${f(ix1)} ${f(iy + 76)}`,
        'thin',
      ),
      bar((x0 + x1) / 2 - 40, iy + ih + 16, 80, 4),
      circle(x0 + 22, (vy + vb) / 2, 12, 'part'),
      chevL(x0 + 22, (vy + vb) / 2, 12, 'tick ink'),
      circle(x1 - 22, (vy + vb) / 2, 12, 'part'),
      chevR(x1 - 22, (vy + vb) / 2, 12, 'tick ink'),
      ...Array.from({ length: thumbs }, (_, i) =>
        rect(tx0 + i * pitch, ty - 10, tw, 20, 1, i === 1 ? 'part fw' : 'part tintp'),
      ),
    ],
    bals: [
      [1, x0 + 40, y0 + b / 2, 40],
      [2, zx[1] + b / 2, y0 + b - 2, 59],
      [3, zx[2] + b, y0 + b / 2 + 2, 78],
      [4, x0 + 34, (vy + vb) / 2, 97],
      [5, ix1 - 30, iy + 30, 116],
      [6, x1 - 6, vb - 10, 135],
      [7, (x0 + x1) / 2 + 40, iy + ih + 16, 154],
      [8, tx0 + pitch + tw, ty, 173],
      [9, x1, y1, 192],
    ],
  })
}
export function lightboxCover() {
  const x0 = 70,
    w = 140,
    y0 = 10,
    h = 80
  return cover('Lightbox', [
    HATCH,
    `<g class="trace">${rect(x0 - 3, y0 - 3, w + 6, h + 6, 2, 'thin dashed')}</g>`,
    rect(x0, y0, w, h, 3, 'part'),
    rect(x0 + 26, y0 + 10, w - 52, h - 34, 2, 'part tintp'),
    `<rect class="hatchbox" x="${x0 - 46}" y="${y0 + 10}" width="40" height="${h - 34}" rx="3"/>`,
    `<rect class="hatchbox" x="${x0 + w + 6}" y="${y0 + 10}" width="40" height="${h - 34}" rx="3"/>`,
    chevL(x0 + 12, y0 + 33, 10, 'tick ink'),
    chevR(x0 + w - 12, y0 + 33, 10, 'tick ink'),
    ...[0, 1, 2, 3, 4].map((i) =>
      rect(x0 + 34 + i * 15, y0 + h - 16, 12, 9, 1, i === 1 ? 'part fw' : 'part tintp'),
    ),
  ])
}

// ── GridList: Root (role grid), each Item a row with one ItemContent cell (gridcell): the
// ItemHandle grip, the ItemIndicator check, ItemText over ItemDescription, and a row action ──
const GRID_ROWS = [
  [64, 40, true],
  [82, 52, false],
  [56, 34, true],
  [74, 46, false],
]
const GRIP = (cx, cy, s, cls = 'tick ink') =>
  [-1, 1].flatMap((dx) =>
    [-1, 0, 1].map((dy) => circle(cx + dx * s * 0.22, cy + dy * s * 0.32, s * 0.09, cls)),
  )
const ELLIPSIS = (cx, cy, s, cls = 'tick ink') =>
  [-1, 0, 1].map((dx) => circle(cx + dx * s * 0.32, cy, s * 0.1, cls))
function gridRows({ x0, x1, top, rh, size, bar: bh, gap }) {
  const out = []
  const y = (i) => top + rh * i + rh / 2
  GRID_ROWS.forEach(([name, desc, sel], i) => {
    const cy = y(i)
    if (sel) out.push(box(x0 + 3, cy, x1 - x0 - 6, rh - 4, 3, 'tint'))
    out.push(...GRIP(x0 + gap, cy, size))
    out.push(rect(x0 + gap * 2 - size / 2, cy - size / 2, size, size, 2, 'part'))
    if (sel) out.push(icon(CHECK, x0 + gap * 2, cy, size * 0.8, 'tick'))
    out.push(bar(x0 + gap * 3, cy - size * 0.32, name * (size / 14), bh, 'bar dk'))
    out.push(bar(x0 + gap * 3, cy + size * 0.38, desc * (size / 14), bh * 0.8))
    out.push(...ELLIPSIS(x1 - gap, cy, size))
  })
  return { out, y }
}
export function gridListDrawing() {
  const x0 = 70,
    x1 = 330,
    top = 44,
    rh = 52,
    gap = 22,
    { out, y } = gridRows({ x0, x1, top, rh, size: 14, bar: 5, gap })
  const bottom = top + rh * GRID_ROWS.length + 6
  const rowTop = (i) => top + rh * i
  return frame({
    name: 'Grid List',
    total: 10,
    scale: 1,
    rowH: 22,
    parts: [
      ['Root', 'role grid'],
      ['Item', 'role row · aria-selected'],
      ['ItemContent', 'role gridcell'],
      ['ItemHandle', 'drag grip'],
      ['ItemIndicator', 'selected mark'],
      ['ItemText', 'row name'],
      ['ItemDescription', 'aria-describedby'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0, top - 6, x1 - x0, bottom - top + 6, 6, 'part'),
      rect(x0 + 2, rowTop(1) + 1, x1 - x0 - 4, rh - 2, 3, 'thin dashed'),
      rect(x0 + 8, rowTop(1) + 5, x1 - x0 - 16, rh - 10, 3, 'thin dashed'),
      ...out,
      dimV(x0 - 22, rowTop(2), rowTop(3), x0 - 4, '52'),
    ],
    bals: [
      [1, x1, top - 6 + 2, 40],
      [2, x1 - 2, rowTop(1) + 4, 72],
      [3, x1 - 8, rowTop(1) + 10, 104],
      [4, x0 + gap + 4, y(2) - 6, 136],
      [5, x0 + gap * 2 + 7, y(2) - 7, 168],
      [6, x0 + gap * 3 + 56, y(2) - 6, 200],
      [7, x0 + gap * 3 + 34, y(2) + 6, 232],
    ],
  })
}
export function gridListCover() {
  const x0 = 82,
    x1 = 198,
    { out } = gridRows({ x0, x1, top: 7, rh: 22, size: 8, bar: 3, gap: 11 })
  return cover('Grid List', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 4, x1 - x0, 92, 5, 'part'),
    ...out,
  ])
}

// ════ Splitter ════════════════════════════════════════════════════════════════════════════
// sizes are the showcase's (Root 360 by 200, the first Panel at 35%, a 1px Separator with a
// 7 by 24 grip and a 9px hit area)
const resizeArrow = (cx, cy, half, cls) =>
  path(
    `M${f(cx - half)} ${f(cy)}H${f(cx + half)}M${f(cx - half + 4)} ${f(cy - 3)}L${f(cx - half)} ${f(cy)}L${f(cx - half + 4)} ${f(cy + 3)}M${f(cx + half - 4)} ${f(cy - 3)}L${f(cx + half)} ${f(cy)}L${f(cx + half - 4)} ${f(cy + 3)}`,
    cls,
  )

// ── Splitter: Root with two Panels side by side and the Separator between them ──
export function splitterDrawing() {
  const S = 0.75,
    x0 = 56,
    w = 360 * S,
    x1 = x0 + w,
    y0 = 52,
    h = 200 * S,
    y1 = y0 + h,
    sx = x0 + 0.35 * w,
    cy = y0 + h / 2,
    gw = 7 * S,
    gh = 24 * S,
    hit = 9 * S
  return frame({
    name: 'Splitter',
    total: 3,
    scale: S,
    parts: [
      ['Panel', 'flex-grow · inert at 0'],
      ['Separator', 'role separator · valuenow'],
      ['Root', 'flex · no role'],
    ],
    body: [
      rect(x0 - 4, y0 - 4, w + 8, h + 8, 3, 'thin dashed'),
      rect(x0, y0, sx - x0, h, 0, 'part'),
      rect(sx, y0, x1 - sx, h, 0, 'part'),
      bar(x0 + 9, y0 + 14, 40, 5, 'bar dk'),
      bar(x0 + 9, y0 + 28, 60, 4),
      bar(x0 + 9, y0 + 38, 48, 4),
      bar(sx + 10, y0 + 14, 50, 5, 'bar dk'),
      bar(sx + 10, y0 + 28, 140, 4),
      bar(sx + 10, y0 + 38, 110, 4),
      rect(sx - hit / 2, y0, hit, h, 0, 'thin dashed'),
      path(`M${f(sx)} ${f(y0)}V${f(y1)}`, 'ink'),
      rect(sx - gw / 2, cy - gh / 2, gw, gh, 2.6, 'part fw'),
      resizeArrow(sx, y1 - 16, 16, 'ink'),
      dimH(x0, sx, y0 - 18, y0 - 6, '35%'),
      dimV(x0 - 18, y0, y1, x0 - 4, '200'),
      dimH(x0, x1, y1 + 26, y1 + 8, '360'),
    ],
    bals: [
      [1, x1, y0 + 24],
      [2, sx + gw / 2, cy],
      [3, x1 + 4, y1 + 4],
    ],
  })
}
export function splitterCover() {
  const x0 = 50,
    w = 180,
    y0 = 14,
    h = 72,
    sx = x0 + 0.35 * w
  return cover('Splitter', [
    `<g class="trace">${rect(x0 - 3, y0 - 3, w + 6, h + 6, 2, 'thin dashed')}</g>`,
    rect(x0, y0, sx - x0, h, 3, 'part'),
    rect(sx, y0, x0 + w - sx, h, 3, 'part'),
    bar(x0 + 7, y0 + 10, 30, 4, 'bar dk'),
    bar(sx + 8, y0 + 10, 50, 4, 'bar dk'),
    bar(sx + 8, y0 + 20, 80, 3),
    rect(sx - 3, y0 + h / 2 - 11, 6, 22, 3, 'part fw'),
  ])
}

// ── Sidebar: Root (the panel beside the page), a Panel with a Nav of MenuButtons (one active,
// one with a MenuBadge), the ResizeHandle on its edge, and the Trigger in the page ────────────
export function sidebarDrawing() {
  const S = 0.75,
    x0 = 56,
    w = 360 * S,
    x1 = x0 + w,
    y0 = 52,
    h = 200 * S,
    y1 = y0 + h,
    px = x0 + 256 * S * 0.45,
    gw = 7 * S,
    gh = 24 * S,
    hit = 9 * S,
    rows = [0, 1, 2, 3].map((i) => y0 + 40 + i * 24)
  return frame({
    name: 'Sidebar',
    total: 23,
    scale: S,
    parts: [
      ['Panel', 'inline · dialog in drawer'],
      ['Nav', 'nav landmark · Groups'],
      ['MenuButton', 'aria-current · MenuLabel'],
      ['MenuBadge', 'describes the button'],
      ['ResizeHandle', 'role separator · px'],
      ['Trigger', 'aria-expanded · Mod+B'],
      ['Root', 'data-collapsed · width'],
    ],
    body: [
      rect(x0 - 4, y0 - 4, w + 8, h + 8, 3, 'thin dashed'),
      rect(x0, y0, px - x0, h, 0, 'part'),
      bar(x0 + 9, y0 + 14, 48, 5, 'bar dk'),
      line(x0, y0 + 26, px, y0 + 26, 'thin'),
      rect(x0 + 5, rows[0] - 8, px - x0 - 10, 16, 2, 'tint'),
      ...rows.flatMap((y, i) => [
        rect(x0 + 10, y - 4, 8, 8, 1.5, 'part'),
        bar(x0 + 24, y, [40, 30, 44, 36][i], 4, i === 0 ? 'bar dk' : 'bar'),
      ]),
      rect(px - 26, rows[1] - 5, 18, 10, 5, 'part fw'),
      rect(px - hit / 2, y0, hit, h, 0, 'thin dashed'),
      path(`M${f(px)} ${f(y0)}V${f(y1)}`, 'ink'),
      rect(px - gw / 2, y0 + h / 2 - gh / 2, gw, gh, 2.6, 'part fw'),
      resizeArrow(px, y1 - 16, 16, 'ink'),
      line(px, y0 + 26, x1, y0 + 26, 'thin'),
      rect(px + 8, y0 + 6, 14, 14, 2, 'part'),
      bar(px + 30, y0 + 13, 50, 5, 'bar dk'),
      bar(px + 12, y0 + 44, 120, 4),
      bar(px + 12, y0 + 56, 96, 4),
      dimH(x0, px, y0 - 18, y0 - 6, '256'),
      dimV(x0 - 18, y0, y1, x0 - 4, '200'),
    ],
    bals: [
      [1, px - 4, y1 - 30],
      [2, x0 + 70, rows[2]],
      [3, x0 + 60, rows[0]],
      [4, px - 17, rows[1]],
      [5, px + gw / 2, y0 + h / 2],
      [6, px + 22, y0 + 13],
      [7, x1 + 4, y1 + 4],
    ],
  })
}
export function sidebarCover() {
  const x0 = 50,
    w = 180,
    y0 = 14,
    h = 72,
    px = x0 + 0.34 * w
  return cover('Sidebar', [
    `<g class="trace">${rect(x0 - 3, y0 - 3, w + 6, h + 6, 2, 'thin dashed')}</g>`,
    rect(x0, y0, px - x0, h, 3, 'part'),
    rect(px, y0, x0 + w - px, h, 3, 'part'),
    ...[0, 1, 2, 3].map((i) =>
      bar(x0 + 7, y0 + 12 + i * 14, [34, 26, 38, 30][i], 4, i === 0 ? 'bar dk' : 'bar'),
    ),
    bar(px + 8, y0 + 10, 50, 4, 'bar dk'),
    bar(px + 8, y0 + 20, 80, 3),
    rect(px - 3, y0 + h / 2 - 11, 6, 22, 3, 'part fw'),
  ])
}
// ── DataTable: Root (table, or grid in grid mode), Header with the SelectAllCheckbox and the
// ColumnHeaders (one sorted: SortTrigger and SortIndicator, aria-sort), Body Rows with a
// RowCheckbox, a RowHeader and Cells ─────────────────────────────────────────────────────────
const TABLE_ROWS = [
  [52, 70, 30, true],
  [64, 58, 40, false],
  [44, 76, 34, true],
  [58, 62, 28, false],
]
function tableGrid({ x0, x1, top, hh, rh, size, bar: bh, cols }) {
  const out = []
  const cx = cols.map((c) => x0 + c * (x1 - x0))
  const box2 = (x, y, on) => [
    rect(x - size / 2, y - size / 2, size, size, 2, 'part'),
    ...(on ? [icon(CHECK, x, y, size * 0.8, 'tick')] : []),
  ]
  const hy = top + hh / 2
  out.push(line(x0, top + hh, x1, top + hh, 'thin'))
  out.push(...box2(cx[0], hy, false))
  out.push(path(`M${f(cx[0] - size * 0.28)} ${f(hy)}H${f(cx[0] + size * 0.28)}`, 'tick'))
  out.push(bar(cx[1], hy, 34 * (size / 14), bh, 'bar dk'))
  out.push(ARROW(cx[1] + 50 * (size / 14), hy - size * 0.25, 'u', 'tick ink'))
  out.push(bar(cx[2], hy, 30 * (size / 14), bh, 'bar dk'))
  out.push(bar(cx[3], hy, 22 * (size / 14), bh, 'bar dk'))
  TABLE_ROWS.forEach(([a, b, c, sel], i) => {
    const y = top + hh + rh * i + rh / 2
    if (sel) out.push(box(x0 + 2, y, x1 - x0 - 4, rh - 2, 2, 'tint'))
    if (i) out.push(line(x0, y - rh / 2, x1, y - rh / 2, 'thin'))
    out.push(...box2(cx[0], y, sel))
    out.push(bar(cx[1], y, a * (size / 14), bh, 'bar dk'))
    out.push(bar(cx[2], y, b * (size / 14), bh))
    out.push(bar(cx[3], y, c * (size / 14), bh))
  })
  return {
    out,
    cx,
    hy,
    y: (i) => top + hh + rh * i + rh / 2,
    bottom: top + hh + rh * TABLE_ROWS.length,
  }
}
export function dataTableDrawing() {
  const x0 = 60,
    x1 = 320,
    top = 50,
    hh = 34,
    rh = 40,
    cols = [0.08, 0.17, 0.5, 0.8],
    { out, cx, hy, y, bottom } = tableGrid({ x0, x1, top, hh, rh, size: 14, bar: 5, cols })
  return frame({
    name: 'Data Table',
    total: 15,
    scale: 1,
    rowH: 20.5,
    parts: [
      ['Root', 'table · or role grid'],
      ['Header', 'thead'],
      ['ColumnHeader', 'th · aria-sort'],
      ['SortTrigger', 'native button'],
      ['SortIndicator', 'aria-hidden'],
      ['Row', 'tr · data-selected'],
      ['RowCheckbox', 'named by row header'],
      ['Cell', 'td · gridcell in grid'],
    ],
    body: [
      vline(x0, 24, 300, 'axis'),
      vline(x1, 24, 300, 'axis'),
      rect(x0, top, x1 - x0, bottom - top, 5, 'part'),
      rect(x0 + 3, top + 3, x1 - x0 - 6, hh - 6, 3, 'thin dashed'),
      rect(cx[1] - 6, top + 6, cx[2] - cx[1] - 4, hh - 12, 3, 'ring fwline'),
      ...out,
      rect(cx[2] - 6, y(1) - 13, cx[3] - cx[2] - 4, 26, 3, 'thin dashed'),
      dimV(x0 - 22, y(1) - rh / 2, y(1) + rh / 2, x0 - 4, '40'),
    ],
    bals: [
      [1, x1, bottom - 4, 30],
      [2, x1 - 3, top + 6, 58],
      [3, cx[2] - 10, top + 9, 86],
      [4, cx[1] + 20, hy + 3, 114],
      [5, cx[1] + 50, hy - 4, 142],
      [6, x1 - 2, y(2) + rh / 2 - 2, 170],
      [7, cx[0] + 7, y(2) + 4, 198],
      [8, cx[3] - 10, y(1) - 8, 226],
    ],
  })
}
export function dataTableCover() {
  const x0 = 62,
    x1 = 218,
    { out } = tableGrid({
      x0,
      x1,
      top: 8,
      hh: 16,
      rh: 18,
      size: 7,
      bar: 3,
      cols: [0.07, 0.17, 0.47, 0.79],
    })
  return cover('Data Table', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 8, x1 - x0, 88, 4, 'part'),
    ...out,
  ])
}

// ── Treegrid: Root (table, role treegrid), Header with the ColumnHeaders, Body Rows (aria-level,
// aria-posinset, aria-setsize; aria-expanded on parents) whose RowHeader indents by
// --treegrid-row-level and holds the RowToggle and the RowCheckbox, then Cells ─────────────────────
const TREEGRID_ROWS = [
  [1, 'open', 40, 30, true],
  [2, 'closed', 52, 22, true],
  [2, 'leaf', 44, 34, false],
  [1, 'closed', 36, 26, false],
  [1, 'leaf', 48, 30, false],
]
function treeGrid({ x0, x1, top, hh, rh, size, bar: bh, indent }) {
  const out = []
  const k = size / 14
  const sx = x0 + 0.76 * (x1 - x0)
  const hy = top + hh / 2
  out.push(line(x0, top + hh, x1, top + hh, 'thin'))
  out.push(bar(x0 + 12, hy, 34 * k, bh, 'bar dk'))
  out.push(bar(sx, hy, 22 * k, bh, 'bar dk'))
  TREEGRID_ROWS.forEach(([level, state, name, num, checked], i) => {
    const y = top + hh + rh * i + rh / 2
    const tx = x0 + 12 + (level - 1) * indent
    if (checked) out.push(box(x0 + 2, y, x1 - x0 - 4, rh - 2, 2, 'tint'))
    if (i) out.push(line(x0, y - rh / 2, x1, y - rh / 2, 'thin'))
    if (state !== 'leaf')
      out.push(icon(state === 'open' ? CHEVRON : CHEVRON_RIGHT, tx, y, size * 0.9, 'tick ink'))
    const bx = tx + size * 0.9 + 4
    out.push(rect(bx - size / 2, y - size / 2, size, size, 2, 'part'))
    if (checked) out.push(icon(CHECK, bx, y, size * 0.8, 'tick'))
    out.push(bar(bx + size / 2 + 6, y, name * k, bh, level === 1 ? 'bar dk' : 'bar'))
    out.push(bar(sx, y, num * k, bh))
  })
  return {
    out,
    sx,
    hy,
    y: (i) => top + hh + rh * i + rh / 2,
    bottom: top + hh + rh * TREEGRID_ROWS.length,
  }
}
export function treegridDrawing() {
  const x0 = 60,
    x1 = 330,
    top = 50,
    hh = 32,
    rh = 40,
    indent = 22,
    { out, sx, hy, y, bottom } = treeGrid({ x0, x1, top, hh, rh, size: 14, bar: 5, indent })
  return frame({
    name: 'Treegrid',
    total: 16,
    scale: 1,
    rowH: 20.5,
    parts: [
      ['Root', 'table · role treegrid'],
      ['Header', 'thead'],
      ['ColumnHeader', 'th · aria-sort'],
      ['Row', 'tr · aria-level'],
      ['RowHeader', '--treegrid-row-level'],
      ['RowToggle', 'aria-hidden'],
      ['RowCheckbox', 'mixed under cascade'],
      ['Cell', 'td · gridcell'],
    ],
    body: [
      vline(x0, 24, 310, 'axis'),
      vline(x1, 24, 310, 'axis'),
      rect(x0, top, x1 - x0, bottom - top, 5, 'part'),
      rect(x0 + 3, top + 3, x1 - x0 - 6, hh - 6, 3, 'thin dashed'),
      rect(sx - 8, top + 6, 46, hh - 12, 3, 'ring fwline'),
      ...out,
      rect(x0 + 4, y(1) - 15, 150, 30, 3, 'thin dashed'),
      dimH(x0 + 12, x0 + 12 + indent, bottom + 18, bottom + 10, '22'),
    ],
    bals: [
      [1, x1, bottom - 4, 30],
      [2, x1 - 3, top + 6, 58],
      [3, sx + 40, hy - 2, 86],
      [4, x1 - 2, y(2) + rh / 2 - 2, 114],
      [5, x0 + 100, y(1) - 12, 142],
      [6, x0 + 31, y(1) - 3, 170],
      [7, x0 + 47, y(1) + 3, 198],
      [8, sx + 20, y(3) - 4, 226],
    ],
  })
}
export function treegridCover() {
  const x0 = 62,
    x1 = 218,
    { out } = treeGrid({ x0, x1, top: 6, hh: 14, rh: 17, size: 7, bar: 3, indent: 11 })
  return cover('Treegrid', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 6, x1 - x0, 14 + 17 * TREEGRID_ROWS.length, 4, 'part'),
    ...out,
  ])
}

// ── Stepper: Root, List (ol) of Items (li, aria-current="step"), each a Trigger with an
// Indicator and a Title, Separators between them; the current step's Panel, Previous and Next ──
const STEPS = ['done', 'current', 'next', 'next']
function stepRow({ x0, x1, cy, r, size, bar: bh, title }) {
  const out = []
  const step = (x1 - x0) / STEPS.length
  const cx = STEPS.map((_, i) => x0 + step * (i + 0.5))
  STEPS.forEach((s, i) => {
    if (i) out.push(line(cx[i - 1] + r + 3, cy, cx[i] - r - 3, cy, i === 1 ? 'part fw' : 'thin'))
    if (s === 'done') {
      out.push(circle(cx[i], cy, r, 'part fw'))
      out.push(icon(CHECK, cx[i], cy, size, 'tick w'))
    } else if (s === 'current') {
      out.push(circle(cx[i], cy, r + 3, 'ring fwline'))
      out.push(circle(cx[i], cy, r, 'part'))
      out.push(bar(cx[i] - size * 0.12, cy, size * 0.24, size * 0.45, 'bar dk'))
    } else {
      out.push(circle(cx[i], cy, r, 'thin dashed'))
    }
    if (title)
      out.push(bar(cx[i] - title / 2, cy + r + 10, title, bh, s === 'next' ? 'bar' : 'bar dk'))
  })
  return { out, cx, step }
}
export function stepperDrawing() {
  const x0 = 60,
    x1 = 340,
    cy = 62,
    r = 12,
    { out, cx, step } = stepRow({ x0, x1, cy, r, size: 14, bar: 5, title: 38 }),
    pt = 112,
    ph = 108,
    by = 262
  return frame({
    name: 'Stepper',
    total: 12,
    scale: 1,
    rowH: 20.5,
    parts: [
      ['Root', 'div · status region'],
      ['List', 'ol · or tablist'],
      ['Item', 'li · aria-current=step'],
      ['Trigger', 'button · or tab, link'],
      ['Indicator', 'aria-hidden'],
      ['Separator', 'data-completed'],
      ['Panel', 'validated on Next'],
      ['Next', 'Previous · native button'],
    ],
    body: [
      vline(x0, 24, 300, 'axis'),
      vline(x1, 24, 300, 'axis'),
      rect(x0 - 8, 32, x1 - x0 + 16, 260, 5, 'part'),
      rect(x0, 38, x1 - x0, 58, 3, 'thin dashed'),
      rect(cx[1] - step / 2 + 4, 41, step - 8, 52, 3, 'thin dashed'),
      ...out,
      rect(x0, pt, x1 - x0, ph, 4, 'part'),
      bar(x0 + 16, pt + 20, 90, 5, 'bar dk'),
      rect(x0 + 16, pt + 36, x1 - x0 - 32, 22, 3, 'thin'),
      rect(x0 + 16, pt + 68, x1 - x0 - 32, 22, 3, 'thin'),
      bar(x0, by, 70, 4),
      rect(x1 - 152, by - 13, 68, 26, 4, 'part'),
      bar(x1 - 138, by, 40, 4, 'bar dk'),
      rect(x1 - 74, by - 13, 74, 26, 4, 'part fw'),
      bar(x1 - 58, by, 42, 4, 'bar dk'),
    ],
    bals: [
      [1, x1 + 8, 280, 30],
      [2, x1, 46, 58],
      [3, cx[1] + step / 2 - 4, 88, 86],
      [4, cx[1] - 8, cy + r + 10, 114],
      [5, cx[1] + r - 2, cy - r + 2, 142],
      [6, cx[2] - r - 10, cy, 170],
      [7, x1, pt + ph - 10, 198],
      [8, x1 - 4, by + 8, 226],
    ],
  })
}
export function stepperCover() {
  const x0 = 50,
    x1 = 230,
    { out } = stepRow({ x0, x1, cy: 22, r: 7, size: 8, bar: 3, title: 20 })
  return cover('Stepper', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    ...out,
    rect(x0, 46, x1 - x0, 32, 4, 'part'),
    bar(x0 + 10, 56, 50, 3.5, 'bar dk'),
    bar(x0 + 10, 67, 110, 3),
    rect(x1 - 74, 84, 34, 12, 3, 'part'),
    rect(x1 - 36, 84, 36, 12, 3, 'part fw'),
  ])
}

const CRUMBS = [
  ['link', 38],
  ['sep', 5],
  ['ell', 24],
  ['sep', 5],
  ['page', 76],
]
function crumbLayout(x0, S) {
  let x = x0
  return CRUMBS.map(([kind, w]) => {
    const out = { kind, x, w: w * S, cx: x + (w * S) / 2 }
    x += (w + 6) * S
    return out
  })
}
const crumbGlyph = (c, cy, h, size, S) => {
  if (c.kind === 'link') return bar(c.x + 3 * S, cy, c.w - 6 * S, 5, 'bar dk')
  if (c.kind === 'page') return bar(c.x + 3 * S, cy, c.w - 6 * S, 5, 'bar fwb')
  if (c.kind === 'ell') return ellipsisDots(c.cx, cy, h / 7, h / 22)
  return text(c.cx, cy + size * 0.36, '/', 'glyph', size)
}

export function breadcrumbDrawing() {
  const S = 1.2,
    h = 24 * S,
    x0 = 112,
    cs = crumbLayout(x0, S),
    x1 = cs.at(-1).x + cs.at(-1).w,
    R = { link: 40, page: 80, sep: 120, ell: 160, item: 200, root: 252 },
    [link, sep, ell, , page] = cs
  const hatch = (c, cy, pad = 0) =>
    `<rect class="hatchbox" x="${f(c.x - pad)}" y="${f(cy - h / 2 + 4)}" width="${f(c.w + 2 * pad)}" height="${f(h - 8)}" rx="2"/>`
  return frame({
    name: 'Breadcrumb',
    total: 8,
    scale: S,
    rowH: 22,
    parts: [
      ['Link', 'a · href'],
      ['Page', 'span · aria-current'],
      ['Separator', 'li · aria-hidden'],
      ['Ellipsis', 'span · aria-hidden'],
      ['Item', 'li'],
      ['List', 'ol · no role'],
      ['Root', 'nav · "Breadcrumb"'],
    ],
    body: [
      HATCH,
      ...cs.map((c) => vline(c.cx, 20, R.root + 24, 'axis')),
      box(link.x, R.link, link.w, h, 3, 'part'),
      crumbGlyph(link, R.link, h, 14 * S, S),
      box(page.x, R.page, page.w, h, 3, 'part'),
      crumbGlyph(page, R.page, h, 14 * S, S),
      hatch(sep, R.sep, 3),
      crumbGlyph(sep, R.sep, h, 14 * S, S),
      box(ell.x, R.ell, ell.w, h, 4, 'thin dashed'),
      hatch(ell, R.ell, -4),
      crumbGlyph(ell, R.ell, h, 14 * S, S),
      ...cs
        .filter((c) => c.kind !== 'sep')
        .map((c) => box(c.x - 2, R.item, c.w + 4, h + 4, 2, 'thin dashed')),
      rect(x0 - 10, R.root - h / 2 - 10, x1 - x0 + 20, h + 20, 4, 'part'),
      rect(x0 - 4, R.root - h / 2 - 4, x1 - x0 + 8, h + 8, 2, 'thin dashed'),
      ...cs.map((c) => crumbGlyph(c, R.root, h, 14 * S, S)),
      box(ell.x, R.root, ell.w, h, 4, 'thin dashed'),
      dimV(x0 - 24, R.link - h / 2, R.link + h / 2, link.x - 2, '24'),
    ],
    bals: [
      [1, link.x + link.w, R.link],
      [2, x1, R.page],
      [3, sep.x + sep.w + 3, R.sep],
      [4, ell.x + ell.w - 4, R.ell],
      [5, x1 + 2, R.item],
      [6, x1 + 4, R.root - h / 2 - 4, R.root - 14],
      [7, x1 + 10, R.root + 6, R.root + 14],
    ],
  })
}
export function breadcrumbCover() {
  const S = 1,
    h = 24,
    cs = crumbLayout(0, S),
    w = cs.at(-1).x + cs.at(-1).w,
    x0 = (280 - w) / 2,
    y = 50,
    at = crumbLayout(x0, S)
  return cover('Breadcrumb', [
    `<g class="trace">${rect(x0 - 8, y - h / 2 - 8, w + 16, h + 16, 3, 'thin dashed')}</g>`,
    ...at.map((c) => crumbGlyph(c, y, h, 15, S)),
    box(at[2].x, y, at[2].w, h, 4, 'thin dashed'),
    path(`M${f(at[0].x + 3)} ${f(y + 8)}H${f(at[0].x + at[0].w - 3)}`, 'uline'),
  ])
}

const eye = (cx, cy, s, off, cls = 'tick ink') =>
  path(
    `M${f(cx - s)} ${f(cy)}Q${f(cx)} ${f(cy - s * 1.1)} ${f(cx + s)} ${f(cy)}Q${f(cx)} ${f(cy + s * 1.1)} ${f(cx - s)} ${f(cy)}Z` +
      `M${f(cx + s * 0.32)} ${f(cy)}A${f(s * 0.32)} ${f(s * 0.32)} 0 1 1 ${f(cx - s * 0.32)} ${f(cy)}A${f(s * 0.32)} ${f(s * 0.32)} 0 1 1 ${f(cx + s * 0.32)} ${f(cy)}` +
      (off
        ? `M${f(cx - s * 0.85)} ${f(cy - s * 0.85)}L${f(cx + s * 0.85)} ${f(cy + s * 0.85)}`
        : ''),
    cls,
  )
const secret = (x, cy, n, gap, r) =>
  Array.from({ length: n }, (_, i) => circle(x + i * gap, cy, r, 'dot')).join('')

export function passwordInputDrawing() {
  const S = 1.4,
    w = 220 * S,
    h = 36 * S,
    t = 24 * S,
    x0 = 104,
    x1 = x0 + w,
    tx = x1 - 8 * S - t,
    R = { ind: 40, tog: 94, inp: 156, root: 240 }
  return frame({
    name: 'Password Input',
    total: 4,
    scale: S,
    parts: [
      ['Indicator', 'span · aria-hidden'],
      ['Toggle', 'size-6 · aria-pressed'],
      ['Input', 'h-9 · pe-10 · type'],
      ['Root', 'relative · data-visible'],
    ],
    body: [
      HATCH,
      vline(tx + t / 2, 16, R.root + h / 2 + 8, 'axis'),
      `<rect class="hatchbox" x="${f(tx + 4)}" y="${f(R.ind - t / 2 + 4)}" width="${f(t - 8)}" height="${f(t - 8)}" rx="2"/>`,
      eye(tx + t / 2, R.ind, 8, false),
      box(tx, R.tog, t, t, 4, 'part tintp'),
      eye(tx + t / 2, R.tog, 8, true, 'tick'),
      box(x0, R.inp, w, h, 6, 'part'),
      secret(x0 + 10 * S + 4, R.inp, 8, 11, 3),
      vline(x1 - 40 * S, R.inp - h / 2, R.inp + h / 2, 'thin dashed'),
      rect(x0 - 8, R.root - h / 2 - 8, w + 16, h + 16, 4, 'part'),
      box(x0, R.root, w, h, 6, 'thin dashed'),
      secret(x0 + 10 * S + 4, R.root, 8, 11, 3),
      box(tx, R.root, t, t, 4, 'thin dashed'),
      eye(tx + t / 2, R.root, 8, false),
      dimV(x0 - 22, R.inp - h / 2, R.inp + h / 2, x0 - 4, '36'),
      dimV(tx - 10, R.tog - t / 2, R.tog + t / 2, tx - 2, '24'),
      dimH(x1 - 40 * S, x1, R.inp + h / 2 + 14, R.inp + h / 2, '40'),
    ],
    bals: [
      [1, tx + t - 4, R.ind],
      [2, tx + t, R.tog],
      [3, x1, R.inp],
      [4, x1 + 8, R.root],
    ],
  })
}
export function passwordInputCover() {
  const w = 180,
    h = 34,
    t = 22,
    x0 = 50,
    x1 = x0 + w,
    y = 50,
    tx = x1 - 6 - t
  return cover('Password Input', [
    `<g class="trace">${vline(x1 - 34, y - h / 2, y + h / 2, 'thin dashed')}</g>`,
    box(x0, y, w, h, 6, 'part'),
    secret(x0 + 16, y, 8, 10, 2.8),
    box(tx, y, t, t, 4, 'part tintp'),
    eye(tx + t / 2, y, 7, false, 'tick'),
  ])
}

const MASK_TYPED = '(555) 123',
  MASK_REMAINING = '-____'
export function maskedInputDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 36 * S,
    px = 10 * S,
    x0 = 60,
    x1 = x0 + w,
    size = 16,
    cw = size * 0.6,
    tx = x0 + px,
    rx = tx + MASK_TYPED.length * cw,
    R = { guide: 66, inp: 142, root: 226 }
  const typed = (y, cls = 'val st') => text(tx, y + 5.5, MASK_TYPED, cls, size)
  const remaining = (y) => text(rx, y + 5.5, MASK_REMAINING, 'dim start', size)
  return frame({
    name: 'Masked Input',
    total: 3,
    scale: S,
    parts: [
      ['Guide', 'span · aria-hidden'],
      ['Input', 'h-9 · peer · tabular-nums'],
      ['Root', 'relative · w-full'],
    ],
    body: [
      vline(tx, 22, R.root + h / 2 + 8, 'axis'),
      vline(rx, 22, R.root + h / 2 + 8, 'axis'),
      box(x0, R.guide, w, h, 6, 'thin dashed'),
      rect(tx, R.guide - 10, rx - tx, 20, 2, 'thin dashed'),
      remaining(R.guide),
      text((tx + rx) / 2, R.guide - h / 2 - 6, 'data-typed · hidden', 'dim'),
      text(rx, R.guide - h / 2 - 6, 'data-remaining · muted 4.5 : 1', 'dim start'),
      box(x0, R.inp, w, h, 6, 'part'),
      typed(R.inp),
      path(`M${f(rx + 2)} ${R.inp - 11}V${R.inp + 11}`, 'caret'),
      rect(x0 - 8, R.root - h / 2 - 8, w + 16, h + 16, 4, 'part'),
      box(x0, R.root, w, h, 6, 'part'),
      typed(R.root),
      remaining(R.root),
      path(`M${f(rx + 2)} ${R.root - 11}V${R.root + 11}`, 'caret'),
      dimV(x0 - 22, R.inp - h / 2, R.inp + h / 2, x0 - 4, '36'),
      dimH(x0, tx, R.inp + h / 2 + 14, R.inp + h / 2, '10'),
      dimH(x0, x1, 296, R.root + h / 2 + 8, '240'),
    ],
    bals: [
      [1, x1, R.guide],
      [2, x1, R.inp],
      [3, x1 + 8, R.root],
    ],
  })
}
export function maskedInputCover() {
  const w = 180,
    h = 34,
    x0 = 50,
    y = 50,
    size = 13,
    cw = size * 0.6,
    tx = x0 + 12,
    rx = tx + MASK_TYPED.length * cw
  return cover('Masked Input', [
    `<g class="trace">${vline(rx, y - h / 2 - 8, y + h / 2 + 8, 'axis')}</g>`,
    box(x0, y, w, h, 6, 'part'),
    text(tx, y + 4.5, MASK_TYPED, 'val st', size),
    text(rx, y + 4.5, MASK_REMAINING, 'dim start', size),
    path(`M${f(rx + 1.5)} ${y - 8}V${y + 8}`, 'caret'),
  ])
}

const CURRENCY_SYMBOL = '$',
  CURRENCY_AMOUNT = '1,234.50'
export function currencyInputDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 36 * S,
    px = 10 * S,
    x0 = 60,
    x1 = x0 + w,
    size = 16,
    cw = size * 0.6,
    sx = x0 + px + CURRENCY_SYMBOL.length * cw,
    ex = x1 - px,
    R = { symbol: 66, inp: 142, root: 226 }
  const symbol = (y) => text(x0 + px, y + 5.5, CURRENCY_SYMBOL, 'dim start', size)
  const amount = (y) => text(ex, y + 5.5, CURRENCY_AMOUNT, 'val', size)
  const caret = (y) => path(`M${f(ex + 3)} ${y - 11}V${y + 11}`, 'caret')
  return frame({
    name: 'Currency Input',
    total: 3,
    scale: S,
    parts: [
      ['Symbol', 'span · aria-hidden'],
      ['Input', 'text-end · tabular-nums'],
      ['Root', 'h-9 · border · ring'],
    ],
    body: [
      vline(sx, 22, R.root + h / 2 + 8, 'axis'),
      vline(ex, 22, R.root + h / 2 + 8, 'axis'),
      rect(x0, R.symbol - h / 2, sx - x0, h, 2, 'thin dashed'),
      symbol(R.symbol),
      text(x0, R.symbol - h / 2 - 6, 'data-side inline-start · order-first', 'dim start'),
      text(x0, R.symbol + h / 2 + 12, 'muted 4.5 : 1', 'dim start'),
      rect(sx, R.inp - h / 2, x1 - sx, h, 2, 'thin dashed'),
      amount(R.inp),
      caret(R.inp),
      box(x0, R.root, w, h, 6, 'part'),
      symbol(R.root),
      amount(R.root),
      caret(R.root),
      dimV(x0 - 22, R.root - h / 2, R.root + h / 2, x0 - 4, '36'),
      dimH(ex, x1, R.inp + h / 2 + 14, R.inp + h / 2, '10'),
      dimH(x0, x1, 296, R.root + h / 2 + 8, '240'),
    ],
    bals: [
      [1, sx, R.symbol],
      [2, x1, R.inp],
      [3, x1, R.root],
    ],
  })
}
export function currencyInputCover() {
  const w = 180,
    h = 34,
    x0 = 50,
    x1 = x0 + w,
    y = 50,
    size = 13,
    cw = size * 0.6,
    sx = x0 + 12 + CURRENCY_SYMBOL.length * cw,
    ex = x1 - 12
  return cover('Currency Input', [
    `<g class="trace">${vline(sx, y - h / 2 - 8, y + h / 2 + 8, 'axis')}</g>`,
    box(x0, y, w, h, 6, 'part'),
    text(x0 + 12, y + 4.5, CURRENCY_SYMBOL, 'dim start', size),
    text(ex, y + 4.5, CURRENCY_AMOUNT, 'val', size),
    path(`M${f(ex + 2.5)} ${y - 8}V${y + 8}`, 'caret'),
  ])
}

// ── Textarea Autosize: one part, textarea's box, its height in rows between minRows 2 and
// maxRows 6 (min-height and max-height in lh plus padding and border), two lines typed ────────
export function textareaAutosizeDrawing() {
  const S = 1.4,
    w = 240 * S,
    x0 = 84,
    x1 = x0 + w,
    px = 10 * S,
    extra = 9 * S,
    lh = 20 * S,
    top = 44,
    minH = 2 * lh + 2 * extra,
    maxH = 6 * lh + 2 * extra,
    rowY = (i) => top + extra + lh * i + lh / 2
  return frame({
    name: 'Textarea Autosize',
    total: 1,
    scale: S,
    parts: [['TextareaAutosize', 'textarea · resize-none']],
    body: [
      rect(x0, top, w, maxH, 8.4, 'thin dashed'),
      ...[1, 2, 3, 4, 5].map((i) =>
        line(x0, top + extra + lh * i, x1, top + extra + lh * i, 'axis'),
      ),
      rect(x0, top, w, minH, 8.4, 'part'),
      bar(x0 + px, rowY(0), 196, 8, 'bar dk'),
      bar(x0 + px, rowY(1), 118, 8, 'bar dk'),
      path(`M${f(x0 + px + 126)} ${f(rowY(1) - 12)}V${f(rowY(1) + 12)}`, 'caret'),
      text(x1, top - 10, 'resize-none · ring-3 · ring/50', 'dim end'),
      text(x0 + px, top + minH + 16, 'minRows 2 · min-height calc(2lh + 18px)', 'dim start'),
      text(x0 + px, top + maxH - 10, 'maxRows 6 · max-height calc(6lh + 18px)', 'dim start'),
      dimV(x0 - 18, top, top + minH, x0 - 4, '58'),
      dimV(x0 - 46, top, top + maxH, x0 - 4, '138'),
      dimH(x0, x1, 270, top + maxH + 4, '240'),
    ],
    bals: [[1, x1, top + minH / 2]],
  })
}
export function textareaAutosizeCover() {
  const w = 180,
    x0 = 50,
    x1 = x0 + w,
    lh = 13,
    extra = 6.5,
    top = 5,
    minH = 2 * lh + 2 * extra,
    maxH = 6 * lh + 2 * extra,
    rowY = (i) => top + extra + lh * i + lh / 2
  return cover('Textarea Autosize', [
    `<g class="trace">${rect(x0, top, w, maxH, 6, 'thin dashed')}${line(x1 + 4, top + minH, x1 + 18, top + minH, 'thin')}${line(x1 + 4, top + maxH, x1 + 18, top + maxH, 'thin')}${vline(x1 + 14, top + minH, top + maxH, 'thin')}</g>`,
    rect(x0, top, w, minH, 6, 'part'),
    bar(x0 + 12, rowY(0), 104, 5, 'bar dk'),
    bar(x0 + 12, rowY(1), 64, 5, 'bar dk'),
    path(`M${f(x0 + 82)} ${f(rowY(1) - 7)}V${f(rowY(1) + 7)}`, 'caret'),
  ])
}

// ── Sortable List: Root (div), List (ol), Items (li) each with a Handle grip and the optional
// MoveButtons; one Item lifted mid-move (shadow-md, ring-1) while the others make room ───────
const CHEVRON_UP = [
  [
    [6, 15],
    [12, 9],
    [18, 15],
  ],
]
const SORT_BARS = [92, 64, 110, 78]
function sortableItem({ x0, w, y, h, size, bh, k, moves, lifted }) {
  const cy = y + h / 2,
    out = [rect(x0, y, w, h, 5, 'part'), ...GRIP(x0 + h / 2 - 1, cy, size)]
  out.push(bar(x0 + h + 2, cy, SORT_BARS[k] * (size / 14), bh, 'bar dk'))
  if (moves) {
    const b = size * 1.5
    for (const [i, ic] of [CHEVRON_UP, CHEVRON].entries()) {
      const bx = x0 + w - 8 - b * (2 - i) - 4 * (1 - i)
      out.push(
        rect(bx, cy - b / 2, b, b, 4, 'thin'),
        icon(ic, bx + b / 2, cy, size * 0.8, 'tick ink'),
      )
    }
  }
  if (lifted) out.push(rect(x0 - 3, y - 3, w + 6, h + 6, 7, 'ring fwline'))
  return out
}
export function sortableListDrawing() {
  const x0 = 70,
    w = 260,
    x1 = x0 + w,
    top = 52,
    h = 34,
    rh = 42,
    ly = (i) => top + rh * i,
    bottom = top + rh * 4 - 8,
    out = []
  out.push(rect(x0 - 10, top - 18, w + 20, bottom - top + 28, 8, 'thin dashed'))
  out.push(rect(x0 - 4, top - 6, w + 8, bottom - top + 12, 6, 'thin dashed'))
  for (const k of [0, 1, 3])
    out.push(...sortableItem({ x0, w, y: ly(k), h, size: 14, bh: 6, k, moves: true }))
  out.push(rect(x0 + 3, ly(2) + 1, w, h, 5, 'thin'))
  out.push(
    ...sortableItem({
      x0: x0 + 3,
      w,
      y: ly(2) - 3,
      h,
      size: 14,
      bh: 6,
      k: 2,
      moves: true,
      lifted: true,
    }),
  )
  out.push(
    text(x0 + 3 + w, bottom + 22, 'data-dragging · shadow-md · ring-1 ring/30', 'dim end', 6.5),
    text(x1 + 10, top - 22, 'div', 'dim end', 6.5),
    text(x0 - 10, ly(0) - 22, 'ol · role="list" · gap-1', 'dim start', 6.5),
    dimV(x0 - 24, ly(0), ly(0) + h, x0 - 14, '34'),
    dimV(x0 - 24, ly(0) + h, ly(1), x0 - 14, '8'),
  )
  const cy0 = ly(0) + h / 2
  return frame({
    name: 'Sortable List',
    total: 5,
    scale: 1,
    parts: [
      ['Root', 'div'],
      ['List', 'ol · role list'],
      ['Item', 'li · role listitem'],
      ['Handle', 'button · aria-pressed'],
      ['MoveButton', 'to previous or next'],
    ],
    body: out,
    bals: [
      [1, x1 + 10, top - 12, 40],
      [2, x1 + 4, top - 3, 72],
      [3, x1, ly(1) + 6, 104],
      [4, x0 + h / 2 - 1, cy0, 136],
      [5, x1 - 12, ly(1) + h / 2, 168],
    ],
  })
}
export function sortableListCover() {
  const x0 = 78,
    w = 124,
    h = 22,
    rh = 28,
    top = 8,
    ly = (i) => top + rh * i
  return cover('Sortable List', [
    `<g class="trace">${vline(x0 - 8, 2, 98, 'axis')}${vline(x0 + w + 8, 2, 98, 'axis')}</g>`,
    ...[0, 2].flatMap((i, n) =>
      sortableItem({ x0, w, y: ly(i), h, size: 10, bh: 4, k: n ? 3 : 0 }),
    ),
    rect(x0 + 3, ly(1) + 5, w, h, 5, 'thin'),
    ...sortableItem({ x0: x0 + 2, w, y: ly(1) + 2, h, size: 10, bh: 4, k: 1, lifted: true }),
  ])
}

// ── JSON Tree View: Root (role tree) round Items, each with its row (ItemContent: ItemToggle, Key,
// Value, Count) and, for a container, a Group of its members one indent in ──────────────────
const JSON_ROWS = [
  [1, 'open', 40, 0, '3 keys'],
  [2, 'leaf', 34, 58],
  [2, 'open', 50, 0, '2 items'],
  [3, 'leaf', 12, 44],
  [3, 'leaf', 12, 36],
  [2, 'closed', 42, 0, '3 keys'],
  [1, 'closed', 56, 0, '4 keys'],
]
function jsonTreeRows({ x0, top, rh, indent, size, bar: bh, pad, label }) {
  const out = [],
    k = size / 14,
    lx = (level) => x0 + pad + (level - 1) * indent,
    y = (i) => top + rh * i + rh / 2,
    pos = []
  JSON_ROWS.forEach(([level, kind, kl, vl, count], i) => {
    let x = lx(level)
    const cy = y(i),
      toggle = x + size / 2
    if (kind === 'open') out.push(icon(CHEVRON, toggle, cy, size, 'tick ink'))
    if (kind === 'closed') out.push(icon(CHEVRON_R, toggle, cy, size, 'tick ink'))
    x += size * 1.4
    const keyX = x
    out.push(bar(x, cy, kl * k, bh, 'bar dk'))
    x += kl * k + 3 * k
    let valueX = null,
      countX = null
    if (vl) {
      out.push(text(x, cy + size * 0.28, ':', 'dim start', size * 0.7))
      x += 7 * k
      valueX = x
      out.push(bar(x, cy, vl * k, bh, 'bar'))
    } else if (count) {
      countX = x + 4 * k
      out.push(label(countX, cy + size * 0.28, count, 'dim start', size * 0.6))
    }
    pos.push({ toggle, keyX, keyW: kl * k, valueX, valueW: vl * k, countX })
  })
  return { out, lx, y, pos }
}
export function jsonTreeViewDrawing() {
  const x0 = 70,
    x1 = 330,
    top = 40,
    rh = 30,
    { out, lx, y, pos } = jsonTreeRows({
      x0,
      top,
      rh,
      indent: 22,
      size: 14,
      bar: 5,
      pad: 10,
      label: text,
    })
  const bottom = top + rh * JSON_ROWS.length + 6
  const rowTop = (i) => top + rh * i
  const dots = [
    [1, x1, top - 4],
    [2, x1 - 3, rowTop(1) + 8],
    [3, x1 - 12, rowTop(2) + 8],
    [4, pos[2].toggle + 6, y(2) + 6],
    [5, pos[3].keyX + pos[3].keyW / 2, y(3) + 3],
    [6, pos[4].valueX + pos[4].valueW, y(4)],
    [7, pos[5].countX + 28, y(5)],
    [8, x1 - 6, rowTop(1) + 1 + rh * 5 - 2],
  ]
  return frame({
    name: 'JSON Tree View',
    total: 8,
    scale: 1,
    rowH: 20,
    parts: [
      ['Root', 'role tree'],
      ['Item', 'treeitem · data-type'],
      ['ItemContent', 'the row'],
      ['ItemToggle', 'chevron · aria-hidden'],
      ['Key', 'bdi · name or index'],
      ['Value', 'bdi · data-type'],
      ['Count', '3 keys · 2 items'],
      ['Group', 'role group'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0, top - 6, x1 - x0, bottom - top + 6, 6, 'part'),
      rect(lx(2) - 6, rowTop(1) + 1, x1 - 6 - (lx(2) - 6), rh * 5 - 2, 3, 'thin dashed'),
      rect(lx(3) - 6, rowTop(3) + 3, x1 - 10 - (lx(3) - 6), rh * 2 - 6, 3, 'thin dashed'),
      ...out,
      rect(x0 + 4, rowTop(1) + 3, x1 - x0 - 8, rh - 6, 3, 'thin dashed'),
      rect(x0 + 4, rowTop(2) + 3, x1 - x0 - 8, rh - 6, 3, 'thin dashed'),
      dimV(x0 - 22, rowTop(3), rowTop(4), x0 - 4, '30'),
      dimH(lx(1), lx(2), bottom + 22, bottom + 2, '22'),
    ],
    bals: dots.map(([n, x, yy], k) => [n, x, yy, 40 + 32 * k]),
  })
}
export function jsonTreeViewCover() {
  const x0 = 82,
    x1 = 198,
    { out } = jsonTreeRows({
      x0,
      top: 9,
      rh: 12,
      indent: 12,
      size: 8,
      bar: 3,
      pad: 6,
      label: text,
    })
  return cover('JSON Tree View', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 5, x1 - x0, 92, 5, 'part'),
    ...out,
  ])
}

// ── Infinite Scroll: Root (div) round the Feed (role feed) of Articles and the end Sentinel with
// its Loading, Error and End states and the Trigger; the second Article holds the Tab stop ──────
function scrollArticle({ x0, w, y, h, size, k, ring }) {
  const out = [rect(x0, y, w, h, 5, 'part')],
    bw = [96, 70, 112][k % 3] * (size / 14)
  out.push(bar(x0 + 12, y + h * 0.27, bw, size * 0.36, 'bar dk'))
  out.push(bar(x0 + 12, y + h * 0.58, (w - 40) * 0.8, size * 0.28))
  out.push(bar(x0 + 12, y + h * 0.8, (w - 40) * 0.5, size * 0.28))
  if (ring) out.push(rect(x0 - 3, y - 3, w + 6, h + 6, 7, 'ring fwline'))
  return out
}
function scrollState({ x0, w, y, h, kind, size }) {
  const cy = y + h / 2,
    out = [rect(x0 + 8, y, w - 16, h, 4, 'thin')]
  if (kind === 'loading') out.push(circle(x0 + 22, cy, size * 0.3, 'thin'))
  if (kind === 'error') out.push(icon(XMARK, x0 + 22, cy, size * 0.8, 'tick ink'))
  if (kind === 'end') out.push(line(x0 + 16, cy, x0 + 44, cy, 'thin'))
  out.push(bar(x0 + 54, cy, (w - 90) * (kind === 'end' ? 0.5 : 0.6), size * 0.32))
  return out
}
export function infiniteScrollDrawing() {
  const x0 = 70,
    w = 260,
    x1 = x0 + w,
    ah = 42,
    ay = (i) => 44 + 48 * i,
    sy = 194,
    out = []
  out.push(rect(x0 - 10, 18, w + 20, 288, 8, 'thin dashed'))
  out.push(rect(x0 - 4, 38, w + 8, 150, 6, 'thin dashed'))
  for (const k of [0, 1, 2])
    out.push(...scrollArticle({ x0, w, y: ay(k), h: ah, size: 14, k, ring: k === 1 }))
  out.push(rect(x0 - 4, sy, w + 8, 102, 6, 'thin dashed'))
  out.push(...scrollState({ x0, w, y: 202, h: 18, kind: 'loading', size: 14 }))
  out.push(...scrollState({ x0, w, y: 224, h: 18, kind: 'error', size: 14 }))
  out.push(...scrollState({ x0, w, y: 246, h: 18, kind: 'end', size: 14 }))
  out.push(rect(x0 + 70, 268, 120, 22, 5, 'part'), bar(x0 + 130, 279, 60, 5, 'bar dk'))
  out.push(
    text(x1 + 10, 14, 'div', 'dim end', 6.5),
    text(x0 - 10, 14, 'role="feed" · aria-busy', 'dim start', 6.5),
    text(x0 - 4, sy + 114, 'data-status · data-side', 'dim start', 6.5),
  )
  const bals = [
    [1, x1 + 10, 50],
    [2, x1 + 4, 76],
    [3, x1, 108],
    [4, x1 + 4, sy + 6],
    [5, x1 - 8, 211],
    [6, x1 - 8, 233],
    [7, x1 - 8, 255],
    [8, x0 + 190, 279],
  ]
  return frame({
    name: 'Infinite Scroll',
    total: 8,
    scale: 1,
    rowH: 20,
    parts: [
      ['Root', 'div · status region'],
      ['Feed', 'role feed'],
      ['Article', 'posinset · setsize'],
      ['Sentinel', 'start or end edge'],
      ['Loading', 'only while loading'],
      ['Error', 'only after a failure'],
      ['End', 'only when no more'],
      ['Trigger', 'button · load more'],
    ],
    body: out,
    bals: bals.map(([n, x, y], k) => [n, x, y, 40 + 32 * k]),
  })
}
export function infiniteScrollCover() {
  const x0 = 78,
    w = 124,
    h = 22,
    rh = 27,
    top = 5
  return cover('Infinite Scroll', [
    `<g class="trace">${vline(x0 - 8, 2, 98, 'axis')}${vline(x0 + w + 8, 2, 98, 'axis')}</g>`,
    ...[0, 1, 2].flatMap((i) =>
      scrollArticle({ x0, w, y: top + rh * i, h, size: 10, k: i, ring: i === 1 }),
    ),
    circle(x0 + w / 2 - 14, 92, 3, 'thin'),
    bar(x0 + w / 2 - 6, 92, 34, 3.5),
  ])
}

// ── Overflow List: Root (div) holding a row of Items that fit, the Items that do not fit (hidden,
// dashed) and the Indicator with its trigger; the HiddenItems list in the app's popup below ─────
function overflowChip({ x, y, w, h, size, hidden }) {
  return [
    rect(x, y, w, h, 4, hidden ? 'thin dashed' : 'part'),
    bar(x + 8, y + h / 2, w - 16, size * 0.3, hidden ? 'bar' : 'bar dk'),
  ]
}
export function overflowListDrawing() {
  const x0 = 60,
    w = 280,
    x1 = x0 + w,
    cy = 70,
    h = 26,
    out = []
  out.push(rect(x0 - 10, 40, w + 20, 60, 6, 'thin dashed'))
  const shown = [54, 70, 46],
    hiddenW = [60, 50]
  let x = x0
  for (const cw of shown) {
    out.push(...overflowChip({ x, y: cy - h / 2, w: cw, h, size: 14 }))
    x += cw + 8
  }
  const ix = x
  out.push(rect(ix, cy - h / 2, 34, h, 4, 'part'), ...ELLIPSIS(ix + 17, cy, 14))
  x = ix + 34 + 24
  for (const cw of hiddenW) {
    out.push(...overflowChip({ x, y: cy - h / 2, w: cw, h, size: 14, hidden: true }))
    x += cw + 8
  }
  out.push(rect(ix - 4, 128, 110, 96, 5, 'thin dashed'))
  ;[0, 1].forEach((i) => {
    out.push(
      rect(ix + 2, 134 + i * 30, 98, 24, 3, 'part'),
      bar(ix + 12, 146 + i * 30, 56, 4, 'bar dk'),
    )
  })
  out.push(line(ix + 17, cy + h / 2, ix + 17, 128, 'thin'))
  out.push(
    text(x1 + 10, 36, 'div', 'dim end', 6.5),
    text(x0 - 10, 36, 'data-overflowing', 'dim start', 6.5),
    text(ix - 4, 238, 'popup · the app\u2019s own', 'dim start', 6.5),
  )
  return frame({
    name: 'Overflow List',
    total: 4,
    scale: 1,
    rowH: 20,
    parts: [
      ['Root', 'div · measures the row'],
      ['Item', 'hidden when it does not fit'],
      ['Indicator', 'data-hidden-count'],
      ['HiddenItems', 'one call per hidden Item'],
    ],
    body: out,
    bals: [
      [1, x1 + 10, 56, 40],
      [2, x0 + 25, cy, 72],
      [3, ix + 17, cy - h / 2, 104],
      [4, ix + 100, 146, 136],
    ],
  })
}
export function overflowListCover() {
  const x0 = 50,
    h = 22,
    y = 39
  const out = [
    `<g class="trace">${vline(x0 - 8, 28, 74, 'axis')}${vline(x0 + 132, 28, 74, 'axis')}</g>`,
  ]
  let x = x0
  for (const cw of [30, 38, 26]) {
    out.push(...overflowChip({ x, y, w: cw, h, size: 10 }))
    x += cw + 6
  }
  out.push(rect(x, y, 22, h, 4, 'part'), ...ELLIPSIS(x + 11, y + h / 2, 10))
  return cover('Overflow List', out)
}

// ── Tags Input and Tag Group: tags wrapped in rows, each a row with its text and a 24px
// remove button; Tags Input ends in the text Input, Tag Group's tags can be selected ──────────
const TAG_W = [58, 72, 46, 64, 52]
function tagRow({ x0, x1, top, th, gap, size, bar: bh, tags, selected = [], input }) {
  const out = []
  const pos = []
  let x = x0,
    y = top
  tags.forEach((w0, i) => {
    const w = w0 * (size / 14) + size * 2.6
    if (x + w > x1) {
      x = x0
      y += th + gap
    }
    const cy = y + th / 2,
      sel = selected.includes(i)
    out.push(rect(x, y, w, th, th / 2, sel ? 'part fw' : 'part'))
    out.push(bar(x + size * 0.8, cy, w0 * (size / 14), bh, sel ? 'bar w' : 'bar dk'))
    out.push(icon(XMARK, x + w - size * 1.05, cy, size * 0.75, sel ? 'tick w' : 'tick ink'))
    pos.push({ x, y, w, cy })
    x += w + gap
  })
  if (input) {
    const cy = y + th / 2
    out.push(line(x + 4, cy - th * 0.32, x + 4, cy + th * 0.32, 'tick ink'))
    out.push(bar(x + 10, cy, 30 * (size / 14), bh))
    pos.push({ x: x + 4, y, w: x1 - x - 4, cy })
  }
  return { out, pos, bottom: y + th }
}
export function tagsInputDrawing() {
  const x0 = 60,
    x1 = 330,
    { out, pos, bottom } = tagRow({
      x0: x0 + 10,
      x1: x1 - 40,
      top: 92,
      th: 28,
      gap: 8,
      size: 14,
      bar: 5,
      tags: TAG_W.slice(0, 4),
      input: true,
    })
  const fy0 = 82,
    fy1 = bottom + 10,
    t = pos[1],
    inp = pos[pos.length - 1]
  return frame({
    name: 'Tags Input',
    total: 9,
    scale: 1,
    rowH: 22,
    parts: [
      ['Root', 'div · hidden inputs'],
      ['List', 'role grid'],
      ['Tag', 'role row · aria-disabled'],
      ['TagText', 'names the row'],
      ['TagRemove', 'button · 24 × 24'],
      ['Input', 'adds on , and paste'],
      ['Clear', 'button · no default name'],
    ],
    body: [
      vline(x0, 24, 300, 'axis'),
      vline(x1, 24, 300, 'axis'),
      bar(x0, 62, 60, 5, 'bar dk'),
      rect(x0, fy0, x1 - x0, fy1 - fy0, 6, 'part'),
      rect(x0 + 5, fy0 + 5, inp.x - x0 - 14, fy1 - fy0 - 10, 4, 'thin dashed'),
      ...out,
      icon(XMARK, x1 - 18, (fy0 + fy1) / 2, 12, 'tick ink'),
      bar(x0, fy1 + 22, 150, 4),
      dimV(x0 - 22, t.y, t.y + 28, x0 - 4, '28'),
    ],
    bals: [
      [1, x1, fy1 - 4, 40],
      [2, x0 + 8, fy0 + 9, 72],
      [3, t.x + t.w - 2, t.y + 4, 104],
      [4, t.x + 20, t.cy, 136],
      [5, t.x + t.w - 15, t.cy + 4, 168],
      [6, inp.x + 30, inp.cy, 200],
      [7, x1 - 14, (fy0 + fy1) / 2 + 4, 232],
    ],
  })
}
export function tagsInputCover() {
  const x0 = 50,
    x1 = 230,
    { out, bottom } = tagRow({
      x0: x0 + 6,
      x1: x1 - 20,
      top: 26,
      th: 14,
      gap: 4,
      size: 7,
      bar: 3,
      tags: TAG_W.slice(0, 4),
      input: true,
    })
  return cover('Tags Input', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 20, x1 - x0, bottom - 14, 5, 'part'),
    ...out,
  ])
}
export function tagGroupDrawing() {
  const x0 = 60,
    x1 = 330,
    { out, pos, bottom } = tagRow({
      x0: x0 + 10,
      x1: x1 - 10,
      top: 96,
      th: 28,
      gap: 8,
      size: 14,
      bar: 5,
      tags: TAG_W,
      selected: [1, 3],
    })
  const gy0 = 86,
    gy1 = bottom + 10,
    t = pos[1],
    s = pos[1]
  return frame({
    name: 'Tag Group',
    total: 6,
    scale: 1,
    rowH: 24,
    parts: [
      ['Root', 'role grid · multiselectable'],
      ['Tag', 'role row · aria-selected'],
      ['TagContent', 'role gridcell'],
      ['TagText', 'names the row'],
      ['TagRemove', 'needs onRemove'],
      ['Empty', 'when no tags'],
    ],
    body: [
      vline(x0, 24, 300, 'axis'),
      vline(x1, 24, 300, 'axis'),
      rect(x0, gy0, x1 - x0, gy1 - gy0, 6, 'thin dashed'),
      rect(t.x + 3, t.y + 3, t.w - 6, 22, 11, 'thin dashed'),
      ...out,
      rect(x0, gy1 + 30, x1 - x0, 34, 6, 'thin dashed'),
      bar(x0 + 70, gy1 + 47, 130, 4),
    ],
    bals: [
      [1, x1, gy0 + 4, 40],
      [2, s.x + s.w - 2, s.y + 6, 80],
      [3, t.x + t.w - 6, t.y + 12, 120],
      [4, t.x + t.w - 40, t.cy, 160],
      [5, t.x + t.w - 15, t.cy + 4, 200],
      [6, x1 - 4, gy1 + 47, 240],
    ],
  })
}
export function tagGroupCover() {
  const x0 = 50,
    x1 = 230,
    { out } = tagRow({
      x0,
      x1,
      top: 28,
      th: 16,
      gap: 5,
      size: 8,
      bar: 3,
      tags: TAG_W,
      selected: [1, 3],
    })
  return cover('Tag Group', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    ...out,
  ])
}

// ── Tour: the Backdrop dims the page around a hole at the target, the Spotlight rings the hole,
// and the Popup hangs under it on its Arrow with the Title, Description, Progress and buttons ──
const holed = (x, y, w, h, hx, hy, hw, hh, r) =>
  `<path class="hatchbox" fill-rule="evenodd" d="M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z` +
  `M${f(hx + r)} ${f(hy)}H${f(hx + hw - r)}Q${f(hx + hw)} ${f(hy)} ${f(hx + hw)} ${f(hy + r)}V${f(hy + hh - r)}` +
  `Q${f(hx + hw)} ${f(hy + hh)} ${f(hx + hw - r)} ${f(hy + hh)}H${f(hx + r)}Q${f(hx)} ${f(hy + hh)} ${f(hx)} ${f(hy + hh - r)}` +
  `V${f(hy + r)}Q${f(hx)} ${f(hy)} ${f(hx + r)} ${f(hy)}Z"/>`
export function tourDrawing() {
  const tx = 120,
    ty = 52,
    tw = 92,
    th = 30,
    pad = 8,
    cx = tx + tw / 2,
    px0 = 70,
    px1 = 330,
    pt = ty + th + pad + 22,
    pb = pt + 150
  return frame({
    name: 'Tour',
    total: 15,
    scale: 1,
    rowH: 20,
    parts: [
      ['Backdrop', 'clip-path with a hole'],
      ['Spotlight', 'the hole · padding 8'],
      ['Arrow', 'none when centered'],
      ['Close', 'button · 28 × 28'],
      ['Title', 'names the Popup'],
      ['Description', 'describes the target'],
      ['Next', 'Done on the last step'],
      ['Popup', 'role dialog'],
    ],
    body: [
      HATCH,
      vline(cx, 24, pt + 2, 'axis'),
      holed(36, 30, 406, 268, tx - pad, ty - pad, tw + pad * 2, th + pad * 2, 8),
      box(tx, ty + th / 2, tw, th, 5, 'part'),
      bar(tx + 18, ty + th / 2, 56, 5, 'bar dk'),
      rect(tx - pad, ty - pad, tw + pad * 2, th + pad * 2, 8, 'ring fwline'),
      rect(px0, pt, px1 - px0, pb - pt, 4, 'part'),
      arrow(cx, pt, 'up'),
      bar(px0 + 16, pt + 20, 34, 4),
      icon(XMARK, px1 - 20, pt + 20, 12, 'tick ink'),
      bar(px0 + 16, pt + 46, 120, 7, 'bar dk'),
      bar(px0 + 16, pt + 70, 200, 5),
      bar(px0 + 16, pt + 84, 150, 5),
      bar(px0 + 16, pb - 25, 46, 4),
      box(px1 - 136, pb - 25, 62, 26, 3, 'part'),
      bar(px1 - 124, pb - 25, 38, 4),
      box(px1 - 66, pb - 25, 50, 26, 3, 'part fw'),
      bar(px1 - 54, pb - 25, 26, 4, 'bar w'),
      dimV(tx - pad - 14, ty - pad, ty, tx - pad - 2, '8'),
    ],
    bals: [
      [1, 442, 40, 40],
      [2, tx + tw + pad, ty + 4, 70],
      [3, cx + 4, pt - 4, 100],
      [4, px1 - 14, pt + 20, 130],
      [5, px0 + 136, pt + 46, 160],
      [6, px0 + 216, pt + 70, 190],
      [7, px1 - 16, pb - 25, 220],
      [8, px1, pb - 6, 250],
    ],
  })
}
export function tourCover() {
  const tx = 92,
    ty = 18,
    tw = 52,
    th = 16,
    pad = 4,
    cx = tx + tw / 2
  return cover('Tour', [
    HATCH,
    holed(14, 2, 252, 96, tx - pad, ty - pad, tw + pad * 2, th + pad * 2, 5),
    box(tx, ty + th / 2, tw, th, 4, 'part'),
    bar(tx + 9, ty + th / 2, 30, 3.5, 'bar dk'),
    rect(tx - pad, ty - pad, tw + pad * 2, th + pad * 2, 5, 'ring fwline'),
    rect(62, 46, 150, 46, 4, 'part'),
    arrow(cx, 46, 'up', 5),
    bar(72, 57, 60, 4.5, 'bar dk'),
    bar(72, 67, 110, 3),
    box(150, 81, 22, 12, 3, 'part'),
    box(176, 81, 26, 12, 3, 'part fw'),
  ])
}

// ── Editable: the Preview (a button named by the label and the value) in place, then the Input
// that replaces it while editing, with the Submit and Cancel triggers beside it ───────────────
function editableRow({ x0, x1, cy, h, size, bar: bh, editing }) {
  const out = []
  if (editing) {
    const ix1 = x1 - h * 2 - 8
    out.push(rect(x0, cy - h / 2, ix1 - x0, h, 5, 'part'))
    out.push(bar(x0 + size * 0.8, cy, 70 * (size / 14), bh, 'bar dk'))
    out.push(
      line(
        x0 + size * 0.8 + 70 * (size / 14) + 3,
        cy - h * 0.28,
        x0 + size * 0.8 + 70 * (size / 14) + 3,
        cy + h * 0.28,
        'tick ink',
      ),
    )
    out.push(rect(ix1 + 4, cy - h / 2, h, h, 5, 'part fw'))
    out.push(icon(CHECK, ix1 + 4 + h / 2, cy, h * 0.5, 'tick w'))
    out.push(rect(ix1 + 8 + h, cy - h / 2, h, h, 5, 'part'))
    out.push(icon(XMARK, ix1 + 8 + h * 1.5, cy, h * 0.45, 'tick ink'))
    return { out, ix1 }
  }
  out.push(rect(x0, cy - h / 2, x1 - x0, h, 5, 'thin dashed'))
  out.push(bar(x0 + size * 0.8, cy, 90 * (size / 14), bh, 'bar dk'))
  return { out }
}
export function editableDrawing() {
  const x0 = 70,
    x1 = 330,
    h = 34,
    py = 92,
    ey = 210,
    prev = editableRow({ x0, x1, cy: py, h, size: 14, bar: 5 }),
    edit = editableRow({ x0, x1, cy: ey, h, size: 14, bar: 5, editing: true })
  const ix1 = edit.ix1
  return frame({
    name: 'Editable',
    total: 6,
    scale: 1,
    rowH: 24,
    parts: [
      ['Root', 'div · status region'],
      ['Preview', 'role button · label + value'],
      ['EditTrigger', 'optional button'],
      ['Input', 'input or textarea'],
      ['SubmitTrigger', 'saves · submit-press'],
      ['CancelTrigger', 'cancels · cancel-press'],
    ],
    body: [
      vline(x0, 24, 300, 'axis'),
      vline(x1, 24, 300, 'axis'),
      bar(x0, py - h / 2 - 16, 60, 5, 'bar dk'),
      ...prev.out,
      rect(x1 - h, py - h / 2, h, h, 5, 'thin'),
      path(`M${f(x1 - h / 2 - 6)} ${f(py + 6)}L${f(x1 - h / 2 + 5)} ${f(py - 5)}`, 'tick ink'),
      `<g class="trace">${vline((x0 + x1) / 2, py + h / 2 + 8, ey - h / 2 - 8, 'thin dashed')}</g>`,
      ...edit.out,
      rect(x0 - 8, py - h / 2 - 28, x1 - x0 + 16, ey - py + h + 40, 6, 'thin dashed'),
      bar(x0, ey - h / 2 - 16, 60, 5, 'bar dk'),
      dimV(x0 - 22, ey - h / 2, ey + h / 2, x0 - 4, '34'),
    ],
    bals: [
      [1, x1 + 8, py - h / 2 - 24, 40],
      [2, x1 - h - 10, py + 6, 80],
      [3, x1 - 4, py - h / 2 + 4, 120],
      [4, ix1 - 10, ey - h / 2 + 4, 160],
      [5, ix1 + 4 + h - 4, ey + h / 2 - 4, 200],
      [6, x1 - 2, ey + 4, 240],
    ],
  })
}
export function editableCover() {
  const x0 = 50,
    x1 = 230,
    a = editableRow({ x0, x1, cy: 28, h: 18, size: 7, bar: 3.5 }),
    b = editableRow({ x0, x1, cy: 70, h: 18, size: 7, bar: 3.5, editing: true })
  return cover('Editable', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    ...a.out,
    ...b.out,
  ])
}

const magnifier = (cx, cy, s, cls = 'tick ink') =>
  path(
    `M${f(cx + s * 0.25)} ${f(cy - s * 0.15)}A${f(s * 0.55)} ${f(s * 0.55)} 0 1 1 ${f(cx - s * 0.85)} ${f(cy - s * 0.15)}A${f(s * 0.55)} ${f(s * 0.55)} 0 1 1 ${f(cx + s * 0.25)} ${f(cy - s * 0.15)}` +
      `M${f(cx + s * 0.1)} ${f(cy + s * 0.25)}L${f(cx + s * 0.75)} ${f(cy + s * 0.9)}`,
    cls,
  )
export function searchFieldDrawing() {
  const S = 1.4,
    w = 220 * S,
    h = 36 * S,
    t = 24 * S,
    x0 = 104,
    x1 = x0 + w,
    ix = x0 + 12 * S + 8,
    tx = x1 - 8 * S - t,
    R = { icon: 40, clear: 94, inp: 156, root: 240 }
  return frame({
    name: 'Search Field',
    total: 4,
    scale: S,
    parts: [
      ['Icon', 'span · aria-hidden'],
      ['Clear', 'size-6 · tabindex -1'],
      ['Input', 'h-9 · role searchbox'],
      ['Root', 'relative · data-filled'],
    ],
    body: [
      vline(ix, 16, R.root + h / 2 + 8, 'axis'),
      vline(tx + t / 2, 16, R.root + h / 2 + 8, 'axis'),
      magnifier(ix, R.icon, 9),
      box(tx, R.clear, t, t, 4, 'part tintp'),
      icon(XMARK, tx + t / 2, R.clear, t * 0.5, 'tick'),
      box(x0, R.inp, w, h, 6, 'part'),
      bar(x0 + 36 * S, R.inp, 70, 5, 'bar dk'),
      vline(x0 + 36 * S - 6, R.inp - h / 2, R.inp + h / 2, 'thin dashed'),
      vline(x1 - 36 * S, R.inp - h / 2, R.inp + h / 2, 'thin dashed'),
      rect(x0 - 8, R.root - h / 2 - 8, w + 16, h + 16, 4, 'part'),
      box(x0, R.root, w, h, 6, 'thin dashed'),
      magnifier(ix, R.root, 9),
      bar(x0 + 36 * S, R.root, 70, 5, 'bar dk'),
      box(tx, R.root, t, t, 4, 'thin dashed'),
      icon(XMARK, tx + t / 2, R.root, t * 0.5, 'tick ink'),
      dimV(x0 - 22, R.inp - h / 2, R.inp + h / 2, x0 - 4, '36'),
      dimV(tx - 10, R.clear - t / 2, R.clear + t / 2, tx - 2, '24'),
      dimH(x0, x0 + 36 * S - 6, R.inp + h / 2 + 14, R.inp + h / 2, '36'),
    ],
    bals: [
      [1, ix + 10, R.icon],
      [2, tx + t, R.clear],
      [3, x1, R.inp],
      [4, x1 + 8, R.root],
    ],
  })
}
export function searchFieldCover() {
  const w = 180,
    h = 34,
    t = 22,
    x0 = 50,
    x1 = x0 + w,
    y = 50,
    tx = x1 - 6 - t
  return cover('Search Field', [
    box(x0, y, w, h, 6, 'part'),
    magnifier(x0 + 17, y, 7),
    bar(x0 + 34, y, 64, 4, 'bar dk'),
    box(tx, y, t, t, 4, 'part tintp'),
    icon(XMARK, tx + t / 2, y, t * 0.5, 'tick'),
  ])
}

// ── Cascader: the Trigger shows the chosen path; the Popup holds the Columns side by side, the
// first column the top level and each next one the children of the open item to its left ──────
const CASCADE = [
  [
    [44, 0],
    [52, 1, 'path'],
    [38, 0],
    [48, 0],
  ],
  [
    [40, 0],
    [56, 1, 'path'],
    [34, 0],
  ],
  [
    [42, 0, 'hl'],
    [50, 0],
    [36, 0],
    [46, 1],
  ],
]
function cascaderColumns({ x0, top, cw, rh, gap, size, bh, sel }) {
  const out = []
  CASCADE.forEach((rows, c) => {
    const cx = x0 + c * (cw + gap)
    if (c > 0) out.push(vline(cx - gap / 2, top, top + rh * 4, 'thin'))
    rows.forEach(([len, parent, mark], i) => {
      const y = top + rh * i + rh / 2
      if (mark) out.push(box(cx + 2, y, cw - 4, rh - 3, 3, 'tint'))
      if (mark === 'hl' && sel) out.push(icon(CHECK, cx + 2 + size / 2 + 2, y, size, 'tick'))
      out.push(bar(cx + size + 8, y, len * (cw / 112), bh, mark ? 'bar dk' : 'bar'))
      if (parent) out.push(icon(CHEVRON_R, cx + cw - size / 2 - 4, y, size, 'tick ink'))
    })
  })
  return out
}
export function cascaderDrawing() {
  const x0 = 40,
    x1 = 400,
    T = { y: 44, h: 32 },
    P = { top: 86, bot: 262 },
    top = 104,
    rh = 32,
    cw = 108,
    gap = 12,
    cx0 = x0 + 12,
    ry = (i) => top + rh * i + rh / 2,
    colX = (c) => cx0 + c * (cw + gap)
  return frame({
    name: 'Cascader',
    total: 20,
    scale: 1,
    rowH: 18.5,
    parts: [
      ['Trigger', 'role combobox · tree'],
      ['Value', 'the path · separator /'],
      ['Icon', 'aria-hidden'],
      ['Popup', 'focus moves in'],
      ['Columns', 'role tree'],
      ['Column', 'role group · aria-owns'],
      ['Item', 'role treeitem · level'],
      ['ItemIndicator', 'the chosen leaf'],
      ['ItemIcon', 'chevron on a parent'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0, T.y - T.h / 2, x1 - x0, T.h, 6, 'part'),
      bar(x0 + 14, T.y, 48, 5, 'bar dk'),
      bar(x0 + 70, T.y, 4, 5, 'bar'),
      bar(x0 + 82, T.y, 56, 5, 'bar dk'),
      bar(x0 + 146, T.y, 4, 5, 'bar'),
      bar(x0 + 158, T.y, 44, 5, 'bar dk'),
      icon(CHEVRON, x1 - 18, T.y, 14, 'tick ink'),
      rect(x0, P.top, x1 - x0, P.bot - P.top, 6, 'part'),
      rect(cx0 - 4, top - 6, x1 - x0 - 16, rh * 4 + 12, 3, 'thin dashed'),
      ...cascaderColumns({ x0: cx0, top, cw, rh, gap, size: 14, bh: 5, sel: true }),
      rect(colX(2) + 1, ry(0) - rh / 2 + 1, cw - 2, rh - 2, 4, 'ring fwline'),
      dimV(x0 - 22, T.y - T.h / 2, T.y + T.h / 2, x0 - 4, '32'),
      dimH(colX(1), colX(1) + cw, P.bot + 18, P.bot + 4, String(cw)),
    ],
    bals: [
      [1, x1, T.y - T.h / 2 + 3, 30],
      [2, x0 + 120, T.y + 4, 56],
      [3, x1 - 11, T.y, 82],
      [4, x1, P.top + 8, 108],
      [5, x1 - 4, top + rh * 4, 134],
      [6, colX(2) - gap / 2, top + rh * 3, 160],
      [7, colX(2) + 70, ry(2), 186],
      [8, colX(2) + 11, ry(0) + 5, 212],
      [9, colX(2) + cw - 11, ry(3), 238],
    ],
  })
}
export function cascaderCover() {
  const x0 = 40,
    x1 = 240,
    cw = 60,
    gap = 6
  return cover('Cascader', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 8, x1 - x0, 20, 5, 'part'),
    bar(x0 + 9, 18, 30, 3.5, 'bar dk'),
    bar(x0 + 44, 18, 34, 3.5, 'bar dk'),
    bar(x0 + 83, 18, 26, 3.5, 'bar dk'),
    icon(CHEVRON, x1 - 11, 18, 9, 'tick ink'),
    rect(x0, 34, x1 - x0, 60, 5, 'part'),
    ...cascaderColumns({ x0: x0 + 5, top: 39, cw, rh: 12.5, gap, size: 7, bh: 3, sel: true }),
  ])
}

const cropHandles = (x0, y0, x1, y1, s, cls) => {
  const xm = (x0 + x1) / 2,
    ym = (y0 + y1) / 2
  return [
    [x0, y0],
    [xm, y0],
    [x1, y0],
    [x1, ym],
    [x1, y1],
    [xm, y1],
    [x0, y1],
    [x0, ym],
  ].map(([x, y]) => rect(x - s / 2, y - s / 2, s, s, 0.6, cls))
}
const ridge = (x0, x1, y, h, cls) =>
  path(
    `M${f(x0)} ${f(y)}L${f(x0 + (x1 - x0) * 0.22)} ${f(y - h * 0.7)}L${f(x0 + (x1 - x0) * 0.42)} ${f(y - h * 0.3)}L${f(x0 + (x1 - x0) * 0.64)} ${f(y - h)}L${f(x1)} ${f(y - h * 0.4)}`,
    cls,
  )
export function imageCropperDrawing() {
  const S = 0.75,
    vx = 50,
    vy = 34,
    vw = 400 * S,
    vh = 320 * S,
    pad = 12 * S,
    ix = vx + pad,
    iw = vw - 2 * pad,
    ih = iw / 1.5,
    iy = vy + (vh - ih) / 2,
    ax = ix + iw * 0.1,
    ay = iy + ih * 0.1,
    aw = iw * 0.8,
    ah = ih * 0.8,
    hs = 10 * S
  return frame({
    name: 'Image Cropper',
    total: 7,
    scale: S,
    parts: [
      ['Handle', '×8 · 4 edge sliders'],
      ['Grid', 'aria-hidden · 3 × 3'],
      ['Area', 'role slider · shade'],
      ['Image', 'img · transform'],
      ['Viewport', 'overflow hidden · p-3'],
      ['Status', 'role status · hidden'],
      ['Root', 'role group · input'],
    ],
    body: [
      rect(vx - 8, vy - 8, vw + 16, vh + 44, 4, 'thin dashed'),
      rect(vx, vy, vw, vh, 0, 'part muted'),
      rect(ix, iy, iw, ih, 0, 'part tintp'),
      ridge(ix, ix + iw, iy + ih * 0.78, ih * 0.38, 'ink'),
      circle(ix + iw * 0.62, iy + ih * 0.3, 7, 'ink'),
      rect(ax, ay, aw, ah, 0, 'ring fwline'),
      vline(ax + aw / 3, ay, ay + ah, 'thin dashed'),
      vline(ax + (2 * aw) / 3, ay, ay + ah, 'thin dashed'),
      path(
        `M${f(ax)} ${f(ay + ah / 3)}H${f(ax + aw)}M${f(ax)} ${f(ay + (2 * ah) / 3)}H${f(ax + aw)}`,
        'thin dashed',
      ),
      ...cropHandles(ax, ay, ax + aw, ay + ah, hs, 'part fw'),
      rect(vx, vy + vh + 10, 90, 18, 2, 'thin dashed'),
      bar(vx + 8, vy + vh + 19, 60, 4),
      dimV(vx - 18, vy, vy + vh, vx - 4, '320'),
      dimH(vx, ix, vy - 14, vy, '12'),
    ],
    bals: [
      [1, ax + aw + hs / 2, ay, 30],
      [2, ax + aw * 0.9, ay + ah / 3, 66],
      [3, ax + aw, ay + ah * 0.55, 102],
      [4, ix + iw, iy + ih * 0.88, 138],
      [5, vx + vw, vy + vh - 10, 174],
      [6, vx + 90, vy + vh + 19, 222],
      [7, vx + vw + 8, vy + vh + 30, 258],
    ],
  })
}
export function imageCropperCover() {
  const vx = 70,
    vy = 8,
    vw = 140,
    vh = 84,
    ax = vx + 26,
    ay = vy + 14,
    aw = vw - 52,
    ah = vh - 28
  return cover('Image Cropper', [
    rect(vx, vy, vw, vh, 3, 'part tintp'),
    ridge(vx, vx + vw, vy + vh * 0.82, vh * 0.42, 'ink'),
    circle(vx + vw * 0.62, vy + vh * 0.3, 6, 'ink'),
    rect(ax, ay, aw, ah, 0, 'ring fwline'),
    vline(ax + aw / 3, ay, ay + ah, 'thin dashed'),
    vline(ax + (2 * aw) / 3, ay, ay + ah, 'thin dashed'),
    ...cropHandles(ax, ay, ax + aw, ay + ah, 6, 'part fw'),
  ])
}

// ── Signature Pad: the Control is the drawing surface, the Strokes its svg of filled paths, the
// Guide a baseline under them; Undo, Redo and Clear sit below, focusable while unavailable ─────
const sigInk = (x, y, s) =>
  `M${f(x)} ${f(y + 10 * s)}C${f(x + 6 * s)} ${f(y - 22 * s)} ${f(x + 18 * s)} ${f(y - 26 * s)} ${f(x + 16 * s)} ${f(y + 4 * s)}` +
  `C${f(x + 14 * s)} ${f(y + 22 * s)} ${f(x + 8 * s)} ${f(y + 16 * s)} ${f(x + 22 * s)} ${f(y - 6 * s)}` +
  `C${f(x + 30 * s)} ${f(y - 18 * s)} ${f(x + 34 * s)} ${f(y + 8 * s)} ${f(x + 42 * s)} ${f(y - 2 * s)}` +
  `C${f(x + 50 * s)} ${f(y - 12 * s)} ${f(x + 54 * s)} ${f(y + 10 * s)} ${f(x + 64 * s)} ${f(y)}` +
  `C${f(x + 74 * s)} ${f(y - 10 * s)} ${f(x + 82 * s)} ${f(y + 6 * s)} ${f(x + 96 * s)} ${f(y + 6 * s)}`
const sigArrow = (cx, cy, s, flip, cls) => {
  const d = flip ? -1 : 1
  return path(
    `M${f(cx - 4 * s * d)} ${f(cy - 3 * s)}H${f(cx + 2 * s * d)}A${f(3 * s)} ${f(3 * s)} 0 0 ${flip ? 0 : 1} ${f(cx + 2 * s * d)} ${f(cy + 3 * s)}H${f(cx - 3 * s * d)}` +
      `M${f(cx - 2 * s * d)} ${f(cy - 5 * s)}L${f(cx - 4 * s * d)} ${f(cy - 3 * s)}L${f(cx - 2 * s * d)} ${f(cy - 1 * s)}`,
    cls,
  )
}
export function signaturePadDrawing() {
  const x0 = 60,
    cx1 = 330,
    bx = cx1 + 12,
    x1 = bx + 32,
    C = { top: 56, bot: 196 },
    base = 104,
    gy = 132,
    s = 1.6,
    sx = x0 + 40,
    bs = 32,
    btn = (y) => rect(bx, y - bs / 2, bs, bs, 5, 'part')
  return frame({
    name: 'Signature Pad',
    total: 7,
    scale: 1,
    rowH: 24,
    parts: [
      ['Root', 'div · hidden input'],
      ['Control', 'role application'],
      ['Strokes', 'svg · a path per stroke'],
      ['Guide', 'aria-hidden'],
      ['Undo', 'button · undo-press'],
      ['Redo', 'button · redo-press'],
      ['Clear', 'button · clear-press'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0 - 10, 28, x1 - x0 + 20, 256 - 28 + 12, 6, 'thin dashed'),
      bar(x0, 42, 58, 5, 'bar dk'),
      rect(x0, C.top, cx1 - x0, C.bot - C.top, 6, 'part'),
      line(x0 + 20, gy, cx1 - 20, gy, 'thin dashed'),
      icon(XMARK, x0 + 28, gy - 10, 10, 'tick ink'),
      path(sigInk(sx, base, s), 'tick'),
      btn(160),
      sigArrow(bx + bs / 2, 160, 1.6, false, 'tick ink'),
      btn(200),
      sigArrow(bx + bs / 2, 200, 1.6, true, 'tick ink'),
      btn(240),
      icon(XMARK, bx + bs / 2, 240, 14, 'tick ink'),
      dimV(x0 - 22, C.top, C.bot, x0 - 4, '140'),
      dimH(bx, x1, 272, 256 + 2, '32'),
    ],
    bals: [
      [1, x1 + 10, 34, 40],
      [2, cx1, 72, 80],
      [3, sx + 96 * s, base + 6 * s, 120],
      [4, cx1 - 20, gy, 160],
      [5, x1, 160, 200],
      [6, x1, 200, 240],
      [7, x1, 240, 280],
    ],
  })
}
export function signaturePadCover() {
  const x0 = 60,
    x1 = 220
  return cover('Signature Pad', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 8, x1 - x0, 64, 5, 'part'),
    line(x0 + 12, 58, x1 - 12, 58, 'thin dashed'),
    path(sigInk(x0 + 28, 46, 1.1), 'tick'),
    rect(x0, 78, 16, 16, 3, 'part'),
    sigArrow(x0 + 8, 86, 0.8, false, 'tick ink'),
    rect(x0 + 20, 78, 16, 16, 3, 'part'),
    sigArrow(x0 + 28, 86, 0.8, true, 'tick ink'),
    rect(x1 - 36, 78, 36, 16, 3, 'part'),
    bar(x1 - 28, 86, 20, 3.5, 'bar dk'),
  ])
}

// ── Composite: Root is one tab stop, the Items a roving tabindex; the arrows move the stop ─────
const rovingArrow = (x, y, w, cls) =>
  path(
    `M${f(x)} ${f(y)}H${f(x + w)}M${f(x + w - 4)} ${f(y - 4)}L${f(x + w)} ${f(y)}L${f(x + w - 4)} ${f(y + 4)}`,
    cls,
  )
export function compositeDrawing() {
  const x0 = 60,
    w = 76,
    h = 44,
    g = 12,
    R = { item: 70, root: 196 }
  const x1 = x0 + 4 * w + 5 * g
  const ix = (i) => x0 + g + i * (w + g)
  return frame({
    name: 'Composite',
    total: 2,
    scale: 1,
    parts: [
      ['Item', 'tabindex 0 or -1'],
      ['Root', 'one tab stop · no role'],
    ],
    body: [
      box(ix(0), R.item, w, h, 6, 'part tintp'),
      text(ix(0) + w / 2, R.item + 5, '0', 'val c fwt', 14),
      rect(x0, R.root - 34, x1 - x0, 68, 7, 'part'),
      ...[0, 1, 2, 3].map((i) => box(ix(i), R.root, w, h, 6, i === 0 ? 'part tintp' : 'part')),
      ...[0, 1, 2, 3].map((i) =>
        text(ix(i) + w / 2, R.root + 5, i === 0 ? '0' : '-1', i === 0 ? 'val c fwt' : 'val c', 14),
      ),
      ...[0, 1, 2].map((i) => rovingArrow(ix(i) + w + 1, R.root - 26, g - 2, 'thin')),
    ],
    bals: [
      [1, ix(0) + w, R.item],
      [2, x1, R.root],
    ],
  })
}
export function compositeCover() {
  const x0 = 40,
    w = 200,
    y = 50,
    s = 40
  return cover('Composite', [
    rect(x0, y - 26, w, 52, 7, 'part'),
    ...[0, 1, 2, 3].map((i) => box(x0 + 8 + i * (s + 8), y, s, s, 5, i === 1 ? 'tint' : 'part')),
    ...[0, 1, 2].map((i) => rovingArrow(x0 + 8 + s + i * (s + 8) + 1, y - 30, 6, 'tick ink')),
    text(x0 + 8 + (s + 8) + s / 2, y + 5, '0', 'val c fwt', 13),
  ])
}

// ── Focus Trap: one region; the page around it is inert while it is modal, two focus guards
// bracket its controls, and Tab from the last control wraps to the first ─────────────────────
const tabLoop = (xa, xb, top, low, cls) =>
  path(`M${f(xb)} ${f(top)}V${f(low)}H${f(xa)}V${f(top + 4)}`, cls) +
  path(`M${f(xa - 4)} ${f(top + 9)}L${f(xa)} ${f(top + 3)}L${f(xa + 4)} ${f(top + 9)}`, cls)
export function focusTrapDrawing() {
  const x0 = 96,
    x1 = 360,
    top = 92,
    bot = 236,
    cy = 150,
    g = 10
  return frame({
    name: 'Focus Trap',
    total: 1,
    scale: 1,
    parts: [['FocusTrap', 'div · tabindex -1 · data-active']],
    body: [
      `<rect class="hatchbox" x="24" y="28" width="410" height="262" rx="3"/>`,
      text(32, 44, 'inert', 'dim start'),
      rect(x0, top, x1 - x0, bot - top, 6, 'part'),
      rect(x0 + 8, cy - g / 2, g, g, 2, 'thin dashed'),
      rect(x1 - 8 - g, cy - g / 2, g, g, 2, 'thin dashed'),
      text(x0 + 4, cy + 22, 'guard', 'dim start'),
      rect(x0 + 32, cy - 15, 88, 30, 5, 'part'),
      bar(x0 + 44, cy, 42, 4),
      rect(x0 + 132, cy - 15, 50, 30, 5, 'part'),
      bar(x0 + 144, cy, 26, 5, 'bar dk'),
      rect(x0 + 194, cy - 15, 50, 30, 5, 'part fw'),
      bar(x0 + 206, cy, 26, 5, 'bar w'),
      tabLoop(x0 + 76, x0 + 219, cy + 15, cy + 50, 'tick'),
      text(x0 + 136, cy + 64, 'Tab', 'dim start'),
      dimV(x0 - 22, top, bot, x0 - 4, 'region'),
    ],
    bals: [[1, x1, top + 12]],
  })
}
export function focusTrapCover() {
  const x0 = 70,
    x1 = 210,
    cy = 46
  return cover('Focus Trap', [
    `<rect class="hatchbox" x="14" y="2" width="252" height="96" rx="3"/>`,
    rect(x0, 18, x1 - x0, 66, 5, 'part'),
    rect(x0 + 6, cy - 3, 6, 6, 1, 'thin dashed'),
    rect(x1 - 12, cy - 3, 6, 6, 1, 'thin dashed'),
    rect(x0 + 18, cy - 9, 48, 18, 3, 'part'),
    bar(x0 + 24, cy, 24, 3),
    rect(x0 + 72, cy - 9, 26, 18, 3, 'part'),
    rect(x0 + 102, cy - 9, 26, 18, 3, 'part fw'),
    tabLoop(x0 + 42, x0 + 115, cy + 9, cy + 28, 'tick'),
  ])
}

// ── Virtualizer: the scroller holds a spacer of the total size; only the window's rows render ──
export function virtualizerDrawing() {
  const x0 = 150,
    x1 = 370,
    top = 104,
    bot = 216,
    rh = 16,
    first = top - 2 * rh,
    rows = 11
  const row = (y, cls) => [
    rect(x0 + 8, y + 2, x1 - x0 - 16, rh - 4, 3, cls),
    bar(x0 + 16, y + rh / 2, 40 + ((y * 7) % 50), 4, cls === 'part tintp' ? 'bar dk' : 'bar'),
  ]
  return frame({
    name: 'Virtualizer',
    total: 1,
    scale: 1,
    parts: [['Virtualizer', 'scroller · --total-size']],
    body: [
      rect(x0, 28, x1 - x0, 264, 4, 'thin dashed'),
      text(x0 + 6, 42, 'spacer · not rendered', 'dim start'),
      text(x0 + 6, 284, 'not rendered', 'dim start'),
      rect(x0, top, x1 - x0, bot - top, 5, 'part'),
      ...Array.from({ length: rows }, (_, i) => first + i * rh).flatMap((y) =>
        row(y, y >= top && y + rh <= bot ? 'part' : 'thin dashed'),
      ),
      ...row(256, 'part tintp'),
      text(x1 + 6, 268, 'focused · kept', 'dim start'),
      dimV(x0 - 22, top, bot, x0 - 4, 'viewport'),
      dimV(x0 - 22, first, top, x0 - 4, 'overscan'),
      dimV(x0 - 22, bot, first + rows * rh, x0 - 4, 'overscan'),
    ],
    bals: [[1, x1, top + 12]],
  })
}
export function virtualizerCover() {
  const x0 = 80,
    x1 = 200,
    top = 30,
    rh = 10
  return cover('Virtualizer', [
    rect(x0, 4, x1 - x0, 92, 3, 'thin dashed'),
    rect(x0, top, x1 - x0, 40, 4, 'part'),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const y = top - rh + i * rh
      const inside = y >= top && y + rh <= top + 40
      return rect(x0 + 6, y + 2, x1 - x0 - 12, rh - 4, 2, inside ? 'tint' : 'thin dashed')
    }),
  ])
}

// ── Floating Panel: Popup w-[352px] absolute, title bar h-10 (DragHandle) with Title and three
// size-6 buttons, Body, ResizeHandle at the corner; the dashed outline is where it was dragged from
const upBalloon = (n, x, y, by) =>
  `${dot(x, y)}<path class="thin" d="M${f(x)} ${f(y)}V${f(by)}H${BX - 9}"/>` +
  `<circle class="ink" cx="${BX}" cy="${f(by)}" r="9"/><text class="num" x="${BX}" y="${f(by + 3.2)}">${n}</text>`
const MINUS = [
  [
    [6, 12],
    [18, 12],
  ],
]
const resizeMark = (x, y, s) =>
  path(
    `M${f(x - s)} ${f(y)}L${f(x)} ${f(y - s)}M${f(x - s / 2)} ${f(y)}L${f(x)} ${f(y - s / 2)}`,
    'tick ink',
  )
const moveArrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1),
    h = 6
  const p = (d) => `${f(x2 - h * Math.cos(a + d))} ${f(y2 - h * Math.sin(a + d))}`
  return path(
    `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}M${p(0.45)}L${f(x2)} ${f(y2)}L${p(-0.45)}`,
    'thin',
  )
}
export function floatingPanelDrawing() {
  const S = 0.75,
    x0 = 150,
    w = 352 * S,
    x1 = x0 + w,
    pt = 100,
    pb = 250,
    hb = 30,
    cy = pt + hb / 2,
    bs = 18,
    bClose = x1 - 8 - bs / 2,
    bMax = bClose - bs - 6,
    bMin = bMax - bs - 6,
    gx = 70,
    gy = 120
  const grip = [0, 1, 2]
    .flatMap((r) => [0, 1].map((c) => circle(x0 + 11 + c * 5, cy - 5 + r * 5, 1.1, 'dot')))
    .join('')
  return frame({
    name: 'Floating Panel',
    total: 12,
    scale: S,
    rowH: 20,
    parts: [
      ['Title', 'font-medium · text-sm'],
      ['Minimize', 'size-6 · stage toggle'],
      ['Maximize', 'size-6 · stage toggle'],
      ['Close', 'size-6 · icon button'],
      ['DragHandle', 'h-10 · moves the panel'],
      ['Body', 'p-4 · scrolls'],
      ['Popup', 'w-[352px] · absolute'],
      ['ResizeHandle', 'corner · resizes'],
    ],
    body: [
      `<rect class="thin dashed" x="${gx}" y="${gy}" width="${f(w)}" height="${pb - pt}" rx="${8 * S}"/>`,
      vline(x0, pt - 6, 296, 'axis'),
      vline(x1, pt - 6, 296, 'axis'),
      `<rect class="part" x="${x0}" y="${pt}" width="${f(w)}" height="${pb - pt}" rx="${8 * S}"/>`,
      line(x0, pt + hb, x1, pt + hb, 'thin'),
      grip,
      bar(x0 + 28, cy, 96, 6, 'bar dk'),
      box(bMin - bs / 2, cy, bs, bs, 3, 'part'),
      icon(MINUS, bMin, cy, 11, 'tick ink'),
      box(bMax - bs / 2, cy, bs, bs, 3, 'part'),
      box(bMax - 3.5, cy, 7, 7, 1, 'thin'),
      box(bClose - bs / 2, cy, bs, bs, 3, 'part'),
      icon(XMARK, bClose, cy, 11, 'tick ink'),
      bar(x0 + 12, pt + 50, 210, 6),
      bar(x0 + 12, pt + 62, 170, 6),
      bar(x0 + 12, pt + 74, 190, 6),
      box(x0 + 12, pt + 104, w - 24, 34, 3, 'thin dashed'),
      box(x1 - 16, pb - 8, 16, 16, 2, 'thin dashed'),
      resizeMark(x1 - 4, pb - 4, 8),
      moveArrow(gx + 16, gy + 15, x0 + 6, pt + 6),
      line(x0, 290, x1, 290, 'thin'),
      ticks(x0, x1, 290),
      `<text class="dim" x="${f((x0 + x1) / 2)}" y="286">352</text>`,
      upBalloon(1, x0 + 124, cy - 3, 24),
      upBalloon(2, bMin, cy - bs / 2, 46),
      upBalloon(3, bMax, cy - bs / 2, 68),
      upBalloon(4, bClose, cy - bs / 2, 90),
    ],
    bals: [
      [5, x0 + 6, pt + hb - 2, pt + hb + 2],
      [6, x0 + 222, pt + 50, 154],
      [7, x1, 200],
      [8, x1 - 5, pb - 5, 236],
    ],
  })
}
export function floatingPanelCover() {
  const x0 = 82,
    w = 150,
    x1 = x0 + w,
    t = 10,
    b = 92,
    cy = t + 9
  return cover('Floating Panel', [
    `<rect class="thin dashed" x="${x0 - 46}" y="${t + 8}" width="${w}" height="${b - t - 8}" rx="6"/>`,
    `<rect class="part" x="${x0}" y="${t}" width="${w}" height="${b - t}" rx="6"/>`,
    line(x0, t + 18, x1, t + 18, 'thin'),
    bar(x0 + 10, cy, 52, 5, 'bar dk'),
    icon(MINUS, x1 - 40, cy, 9, 'tick ink'),
    box(x1 - 27.5, cy, 7, 7, 1, 'thin'),
    icon(XMARK, x1 - 10, cy, 9, 'tick ink'),
    bar(x0 + 10, t + 32, 110, 4),
    bar(x0 + 10, t + 41, 86, 4),
    bar(x0 + 10, t + 50, 98, 4),
    resizeMark(x1 - 5, b - 5, 9),
    moveArrow(x0 - 34, t + 18, x0 + 4, t + 6),
  ])
}

// ── Media Player: the app's <video> w-[720px] aspect-video, Controls over its foot: the Seek
// slider (buffered and played ranges, thumb), then PlayButton, MuteButton, Volume, Time and, on the
// right, CaptionsButton and FullscreenButton
const downBalloon = (n, x, y, by) =>
  `${dot(x, y)}<path class="thin" d="M${f(x)} ${f(y)}V${f(by)}H${BX - 9}"/>` +
  `<circle class="ink" cx="${BX}" cy="${f(by)}" r="9"/><text class="num" x="${BX}" y="${f(by + 3.2)}">${n}</text>`
const playGlyph = (cx, cy, s) =>
  path(
    `M${f(cx - s * 0.35)} ${f(cy - s / 2)}L${f(cx + s * 0.55)} ${f(cy)}L${f(cx - s * 0.35)} ${f(cy + s / 2)}Z`,
    'tick ink',
  )
const speaker = (cx, cy, s) =>
  path(
    `M${f(cx - s / 2)} ${f(cy - s / 5)}H${f(cx - s / 5)}L${f(cx + s / 8)} ${f(cy - s / 2)}V${f(cy + s / 2)}L${f(cx - s / 5)} ${f(cy + s / 5)}H${f(cx - s / 2)}Z` +
      `M${f(cx + s / 3)} ${f(cy - s / 4)}Q${f(cx + s / 2)} ${f(cy)} ${f(cx + s / 3)} ${f(cy + s / 4)}`,
    'tick ink',
  )
const fullscreenGlyph = (cx, cy, s) => {
  const h = s / 2,
    k = s / 4
  return path(
    `M${f(cx - h)} ${f(cy - h + k)}V${f(cy - h)}H${f(cx - h + k)}M${f(cx + h - k)} ${f(cy - h)}H${f(cx + h)}V${f(cy - h + k)}` +
      `M${f(cx + h)} ${f(cy + h - k)}V${f(cy + h)}H${f(cx + h - k)}M${f(cx - h + k)} ${f(cy + h)}H${f(cx - h)}V${f(cy + h - k)}`,
    'tick ink',
  )
}
const captionsGlyph = (cx, cy, s) =>
  box(cx - s / 2, cy, s, s * 0.72, 2, 'thin') + text(cx, cy + 2.4, 'CC', 'dim', 6.5)
export function mediaPlayerDrawing() {
  const S = 0.5,
    x0 = 60,
    w = 720 * S,
    x1 = x0 + w,
    pt = 30,
    pb = pt + 405 * S,
    sy = pb - 34,
    by = pb - 13,
    played = x0 + 150,
    buffered = x0 + 230,
    vEnd = x0 + 124
  return frame({
    name: 'Media Player',
    total: 22,
    scale: S,
    rowH: 20,
    parts: [
      ['Media', "the app's &lt;video&gt;"],
      ['PlayButton', 'size-8 · Play / Pause'],
      ['Seek', 'Slider · seconds'],
      ['FullscreenButton', 'size-8 · icon button'],
      ['CaptionsButton', 'size-8 · icon button'],
      ['Time', 'tabular-nums'],
      ['Volume', 'Slider · 0 to 1'],
      ['MuteButton', 'size-8 · Mute / Unmute'],
    ],
    body: [
      vline(x0, 12, pt, 'thin'),
      vline(x1, 12, pt, 'thin'),
      line(x0, 18, x1, 18, 'thin'),
      ticks(x0, x1, 18),
      `<text class="dim" x="${f((x0 + x1) / 2)}" y="14">720</text>`,
      `<rect class="part" x="${x0}" y="${pt}" width="${w}" height="${f(pb - pt)}" rx="6"/>`,
      circle(x0 + w / 2, pt + 78, 20, 'thin'),
      playGlyph(x0 + w / 2 + 2, pt + 78, 16),
      box(x0 + 6, pb - 23, w - 12, 40, 4, 'thin dashed'),
      line(x0 + 12, sy, x1 - 12, sy, 'thin'),
      bar(x0 + 12, sy, buffered - x0 - 12, 4),
      bar(x0 + 12, sy, played - x0 - 12, 4, 'bar dk'),
      circle(played, sy, 5, 'part'),
      playGlyph(x0 + 20, by, 11),
      speaker(x0 + 68, by, 12),
      line(x0 + 84, by, vEnd, by, 'thin'),
      bar(x0 + 84, by, 26, 3.5, 'bar dk'),
      circle(x0 + 110, by, 3.5, 'part'),
      `<text class="dim" text-anchor="start" x="${x0 + 136}" y="${f(by + 3)}">1:24 / 4:05</text>`,
      captionsGlyph(x1 - 62, by, 14),
      fullscreenGlyph(x1 - 20, by, 11),
      upBalloon(2, x0 + 20, by - 6, 62),
      downBalloon(5, x1 - 62, by + 5, 244),
      downBalloon(6, x0 + 196, by + 4, 264),
      downBalloon(7, vEnd, by + 1, 284),
      downBalloon(8, x0 + 68, by + 6, 304),
    ],
    bals: [
      [1, x1 - 30, 44],
      [3, x1 - 12, sy],
      [4, x1 - 14, by],
    ],
  })
}
export function mediaPlayerCover() {
  const x0 = 40,
    w = 200,
    x1 = x0 + w,
    t = 6,
    b = 94,
    sy = b - 16,
    by = b - 7
  return cover('Media Player', [
    `<rect class="part" x="${x0}" y="${t}" width="${w}" height="${b - t}" rx="5"/>`,
    circle(x0 + w / 2, t + 32, 14, 'thin'),
    playGlyph(x0 + w / 2 + 1.5, t + 32, 11),
    line(x0 + 10, sy, x1 - 10, sy, 'thin'),
    bar(x0 + 10, sy, 120, 3.5),
    bar(x0 + 10, sy, 74, 3.5, 'bar dk'),
    circle(x0 + 84, sy, 4, 'part'),
    playGlyph(x0 + 15, by, 7),
    speaker(x0 + 34, by, 8),
    bar(x0 + 46, by, 24, 2.5, 'bar dk'),
    captionsGlyph(x1 - 36, by, 10),
    fullscreenGlyph(x1 - 15, by, 7),
  ])
}

// ── Mention Input: a textarea, a trigger, a Popup List at the trigger ───────────────────────
export function mentionInputDrawing() {
  const x0 = 80,
    x1 = 380,
    iy = 30,
    h = 92,
    l1 = iy + 22,
    l2 = l1 + 26,
    tx = x0 + 150,
    pt = l2 + 22,
    px = tx - 6,
    pw = 170,
    rh = 32
  return frame({
    name: 'Mention Input',
    total: 14,
    scale: 1.2,
    parts: [
      ['Item', 'matches the query'],
      ['List', 'role listbox'],
      ['Popup', 'placed at the trigger'],
      ['Input', "the app's &lt;textarea&gt;"],
    ],
    body: [
      vline(x0, 12, 300, 'axis'),
      vline(x1, 12, 300, 'axis'),
      box(x0, iy + h / 2, x1 - x0, h, 8, 'part'),
      bar(x0 + 14, l1, 200, 4),
      bar(x0 + 14, l2, tx - x0 - 22, 4),
      text(tx - 2, l2 + 6, '@al', 'val st', 17),
      path(`M${tx + 32} ${l2 - 11}V${l2 + 11}`, 'caret'),
      rect(px, pt, pw, 3 * rh + 8, 8, 'part'),
      rect(px + 2, pt + 2, pw - 4, 3 * rh + 4, 6, 'thin dashed'),
      ...[0, 1, 2].map((i) =>
        suggest(px, px + pw, pt + 4 + rh * i + rh / 2, rh, i === 0, 22, [70, 54, 82][i]),
      ),
    ],
    bals: [
      [1, px + pw - 4, pt + 4 + rh * 0.5],
      [2, px + pw - 2, pt + 3 * rh, pt + 3 * rh - 10],
      [3, px + pw, pt + 8, pt + 4],
      [4, x1, iy + 10],
    ],
  })
}
export function mentionInputCover() {
  const x0 = 50,
    x1 = 230,
    tx = x0 + 70
  return cover('Mention Input', [
    box(x0, 28, x1 - x0, 40, 5, 'part'),
    bar(x0 + 10, 18, 120, 3),
    bar(x0 + 10, 32, tx - x0 - 14, 3),
    text(tx - 2, 36, '@al', 'val st', 12),
    path(`M${tx + 22} 25V39`, 'caret'),
    rect(tx - 4, 44, 96, 50, 5, 'part'),
    ...[0, 1, 2].map((i) =>
      suggest(tx - 4, tx + 92, 52 + 15 * i + 3, 15, i === 0, 12, [40, 30, 46][i]),
    ),
  ])
}

// ── Visually Hidden: one span inside an icon button; its words clipped to one pixel and out of the
// flow, drawn dashed where they would sit ───────────────────────────────────────────────────────
export function visuallyHiddenDrawing() {
  return frame({
    name: 'Visually Hidden',
    total: 1,
    scale: 2,
    parts: [['VisuallyHidden', 'span · clipped to 1 px']],
    body: [
      text(110, 70, 'button · icon aria-hidden', 'dim start', 6.5),
      rect(110, 80, 64, 64, 8, 'part'),
      circle(139, 108, 11, 'thin'),
      line(147, 116, 158, 127, 'thin'),
      rect(140, 130, 4, 4, 1, 'part'),
      rect(214, 104, 150, 28, 3, 'thin dashed'),
      bar(224, 118, 70, 4.5, 'bar'),
      text(214, 98, 'the words, not painted', 'dim start', 6.5),
      line(144, 132, 214, 120, 'thin'),
    ],
    bals: [[1, 142, 132]],
  })
}
export function visuallyHiddenCover() {
  return cover('Visually Hidden', [
    rect(106, 30, 40, 40, 8, 'part'),
    circle(124, 49, 7, 'thin'),
    line(129, 54, 136, 61, 'thin'),
    rect(158, 44, 70, 12, 3, 'thin dashed'),
    bar(164, 50, 34, 3, 'bar'),
  ])
}

// ── Skip Nav Link: the link, first in the page and shown only on focus, above a header; a curved
// leader jumps the header to the main content where the focus lands ─────────────────────────────
export function skipNavLinkDrawing() {
  return frame({
    name: 'Skip Nav Link',
    total: 1,
    scale: 2,
    parts: [['SkipNavLink', 'a · shown on focus']],
    body: [
      rect(110, 60, 250, 196, 4, 'thin'),
      rect(120, 70, 96, 20, 3, 'part'),
      bar(130, 80, 62, 4.5, 'bar'),
      rect(110, 100, 250, 28, 0, 'thin'),
      bar(122, 114, 28, 4.5, 'bar'),
      bar(250, 114, 24, 4.5, 'bar'),
      bar(284, 114, 24, 4.5, 'bar'),
      bar(318, 114, 24, 4.5, 'bar'),
      rect(120, 148, 230, 98, 3, 'thin dashed'),
      text(128, 142, 'main#main-content', 'dim start', 6.5),
      bar(132, 166, 74, 6, 'bar'),
      bar(132, 188, 180, 4.5, 'bar'),
      bar(132, 204, 150, 4.5, 'bar'),
      path('M216 80H236Q246 80 246 90V148', 'thin'),
      path('M242 140L246 148L250 140', 'thin'),
    ],
    bals: [[1, 216, 80]],
  })
}
export function skipNavLinkCover() {
  return cover('Skip Nav Link', [
    rect(106, 22, 56, 14, 3, 'part'),
    bar(112, 29, 34, 3, 'bar'),
    rect(106, 42, 144, 8, 0, 'thin'),
    rect(116, 58, 124, 28, 2, 'thin dashed'),
    bar(122, 66, 36, 3.5, 'bar'),
    path('M162 29H180Q188 29 188 36V58', 'thin'),
  ])
}

// ── Live Announcer: one hidden container (dashed) holding the polite and the assertive region;
// a leader from a call into the regions, the app's page beside it ───────────────────────────────
export function liveAnnouncerDrawing() {
  return frame({
    name: 'Live Announcer',
    total: 1,
    scale: 2,
    parts: [['LiveAnnouncer', 'div · two live regions']],
    body: [
      rect(110, 60, 250, 196, 4, 'thin'),
      bar(122, 76, 60, 4.5, 'bar'),
      bar(122, 92, 100, 4.5, 'bar'),
      rect(122, 112, 70, 20, 3, 'thin'),
      bar(132, 122, 34, 4.5, 'bar'),
      rect(220, 150, 130, 96, 4, 'part dashed'),
      text(228, 144, 'visually hidden', 'dim start', 6.5),
      rect(230, 162, 110, 30, 3, 'thin'),
      bar(240, 177, 58, 4.5, 'bar'),
      rect(230, 202, 110, 30, 3, 'thin'),
      bar(240, 217, 74, 4.5, 'bar'),
      path('M192 122H206Q214 122 214 130V177H222', 'thin'),
      path('M218 171L226 177L218 183', 'thin'),
    ],
    bals: [[1, 340, 150]],
  })
}
export function liveAnnouncerCover() {
  return cover('Live Announcer', [
    rect(106, 22, 56, 14, 3, 'thin'),
    bar(112, 29, 34, 3, 'bar'),
    rect(180, 18, 70, 34, 3, 'part dashed'),
    rect(188, 24, 54, 10, 2, 'thin'),
    rect(188, 38, 54, 10, 2, 'thin'),
    path('M162 29H170Q174 29 174 33V35H186', 'thin'),
  ])
}

// ── Hotkeys: no part. Two key caps, an arrow to the control that carries aria-keyshortcuts (dashed
// ring), and the callback it reaches; the page around them is the thin frame ────────────────────
export function hotkeysDrawing() {
  return frame({
    name: 'Hotkeys',
    total: 0,
    scale: 2,
    parts: [],
    body: [
      rect(100, 56, 340, 190, 4, 'thin'),
      rect(120, 84, 44, 44, 6, 'part'),
      text(142, 111, 'Mod', 'dim', 7),
      rect(176, 84, 44, 44, 6, 'part'),
      text(198, 111, 'S', 'dim', 9),
      path('M220 106H272', 'thin'),
      path('M266 100L274 106L266 112', 'thin'),
      rect(284, 90, 132, 32, 6, 'part dashed'),
      bar(298, 106, 56, 4.5, 'bar'),
      text(350, 142, 'aria-keyshortcuts', 'dim', 6.5),
      path('M350 124V176', 'thin'),
      path('M344 170L350 178L356 170', 'thin'),
      rect(284, 186, 132, 38, 4, 'thin'),
      text(350, 208, 'callback(event)', 'dim', 7),
    ],
    bals: [],
  })
}
export function hotkeysCover() {
  return cover('Hotkeys', [
    rect(80, 30, 34, 34, 5, 'part'),
    rect(122, 30, 34, 34, 5, 'part'),
    path('M156 47H176', 'thin'),
    path('M171 42L177 47L171 52', 'thin'),
    rect(186, 34, 64, 26, 5, 'part dashed'),
    bar(194, 47, 34, 3, 'bar'),
  ])
}

// ── Color Mode: no parts; the choice goes through the store to the root element ────────────────
export function colorModeDrawing() {
  const sun = (x, y) => circle(x, y, 9, 'part')
  return frame({
    name: 'Color Mode',
    total: 0,
    scale: 2,
    parts: [],
    body: [
      rect(100, 56, 340, 190, 4, 'thin'),
      ...['light', 'dark', 'system'].map(
        (label, i) =>
          rect(116, 84 + i * 44, 84, 32, 6, i === 1 ? 'part tintp' : 'part') +
          text(158, 104 + i * 44, label, 'dim', 7),
      ),
      path('M200 144H232', 'thin'),
      path('M226 138L234 144L226 150', 'thin'),
      rect(236, 126, 76, 36, 6, 'part dashed'),
      text(274, 148, 'store', 'dim', 7),
      path('M312 144H336', 'thin'),
      path('M330 138L338 144L330 150', 'thin'),
      rect(340, 84, 86, 120, 6, 'part'),
      text(383, 102, '&lt;html&gt;', 'dim', 7),
      sun(383, 134),
      text(383, 170, 'color-scheme', 'dim', 6.5),
      text(383, 186, '.dark', 'dim', 6.5),
    ],
    bals: [],
  })
}
export function colorModeCover() {
  return cover('Color Mode', [
    rect(64, 30, 70, 40, 5, 'part'),
    circle(99, 50, 9, 'part tintp'),
    rect(146, 30, 70, 40, 5, 'part tintp'),
    path('M186 41a10 10 0 1 0 8 15a8 8 0 0 1 -8 -15z', 'tick'),
  ])
}

// ── Presence: one panel (part) on a page; two dashed ghosts of it, smaller and fainter, either side
// for the starting and ending styles, with arrows into and out of the solid one ──────────────────
export function presenceDrawing() {
  return frame({
    name: 'Presence',
    total: 1,
    scale: 2,
    parts: [['Presence', 'div · enters and exits']],
    body: [
      rect(100, 56, 340, 190, 4, 'thin'),
      rect(120, 76, 60, 22, 4, 'thin'),
      bar(132, 87, 36, 4.5, 'bar'),
      rect(124, 130, 56, 72, 6, 'part dashed'),
      text(152, 122, 'starting', 'dim', 6.5),
      rect(210, 120, 96, 92, 6, 'part'),
      bar(222, 140, 64, 4.5, 'bar'),
      bar(222, 156, 48, 4.5, 'bar'),
      bar(222, 172, 56, 4.5, 'bar'),
      rect(336, 130, 56, 72, 6, 'part dashed'),
      text(364, 122, 'ending', 'dim', 6.5),
      path('M182 166H202', 'thin'),
      path('M196 160L204 166L196 172', 'thin'),
      path('M308 166H328', 'thin'),
      path('M322 160L330 166L322 172', 'thin'),
    ],
    bals: [[1, 306, 120]],
  })
}
export function presenceCover() {
  return cover('Presence', [
    rect(100, 28, 34, 44, 4, 'part dashed'),
    path('M138 50H148', 'thin'),
    path('M144 45L150 50L144 55', 'thin'),
    rect(154, 22, 52, 56, 5, 'part'),
    bar(162, 38, 34, 3, 'bar'),
    bar(162, 50, 26, 3, 'bar'),
    path('M210 50H220', 'thin'),
    path('M216 45L222 50L216 55', 'thin'),
    rect(226, 28, 34, 44, 4, 'part dashed'),
  ])
}

// ── Popconfirm: Trigger, Popup below it with its Arrow, Title, text and the Cancel and Confirm buttons ──
export function popconfirmDrawing() {
  const tx = 240,
    x0 = 120,
    x1 = 360,
    pt = 120,
    pb = 236
  return frame({
    name: 'Popconfirm',
    total: 10,
    scale: 1,
    parts: [
      ['Arrow', 'follows data-side'],
      ['Title', 'font-medium'],
      ['Cancel', 'focused first'],
      ['Confirm', 'data-pending'],
      ['Popup', 'alertdialog · p-4'],
      ['Trigger', 'button'],
    ],
    body: [
      vline(tx, 30, 250, 'axis'),
      box(tx - 55, 60, 110, 40, 6, 'part tintp'),
      bar(tx - 32, 60, 64, 6, 'bar dk'),
      rect(x0 - 8, pt - 14, x1 - x0 + 16, pb - pt + 22, 3, 'thin dashed'),
      rect(x0, pt, x1 - x0, pb - pt, 8, 'part'),
      arrow(tx, pt, 'up'),
      bar(x0 + 18, 146, 110, 7, 'bar dk'),
      bar(x0 + 18, 168, 180, 5),
      bar(x0 + 18, 182, 130, 5),
      box(x1 - 18 - 128, 198, 60, 26, 6, 'part'),
      bar(x1 - 18 - 112, 211, 28, 4),
      box(x1 - 18 - 62, 198, 62, 26, 6, 'part fw'),
      bar(x1 - 18 - 46, 211, 30, 4, 'bar w'),
    ],
    bals: [
      [1, tx + 6, pt - 4, pt - 22],
      [2, x0 + 128, 146],
      [3, x1 - 18 - 68, 211, 198],
      [4, x1 - 18, 211, 226],
      [5, x1, 170],
      [6, tx + 55, 60],
    ],
  })
}
export function popconfirmCover() {
  return cover('Popconfirm', [
    vline(140, 2, 98, 'axis'),
    box(112, 16, 56, 22, 5, 'part tintp'),
    bar(124, 16, 32, 4, 'bar dk'),
    rect(70, 38, 140, 54, 6, 'part'),
    arrow(140, 38, 'up', 6),
    bar(82, 52, 56, 5, 'bar dk'),
    bar(82, 64, 90, 3.5),
    box(138, 72, 32, 14, 4, 'part'),
    box(174, 72, 30, 14, 4, 'part fw'),
  ])
}

// ── Spotlight: a Dialog Popup over a Backdrop holding the Title, the Input and the List ──
export function spotlightDrawing() {
  const x0 = 64,
    x1 = 400,
    pt = 40,
    pb = 290,
    iy = 104,
    lt = 132,
    rh = 28
  return frame({
    name: 'Spotlight',
    total: 18,
    scale: 1,
    parts: [
      ['Title', 'font-medium'],
      ['Input', 'role combobox'],
      ['GroupLabel', 'labels the Group'],
      ['Item', 'aria-selected'],
      ['List', 'role listbox'],
      ['Status', 'after the delay'],
      ['Popup', 'dialog · max-w-lg'],
      ['Backdrop', 'bg-black/10'],
    ],
    body: [
      HATCH,
      `<rect class="hatchbox" x="32" y="20" width="400" height="286" rx="3"/>`,
      vline(x0, 24, 302, 'axis'),
      vline(x1, 24, 302, 'axis'),
      rect(x0, pt, x1 - x0, pb - pt, 10, 'part'),
      bar(x0 + 18, 62, 130, 7, 'bar dk'),
      box(x0 + 16, iy - 14, x1 - x0 - 32, 32, 6, 'part'),
      text(x0 + 28, iy - 8, 'go', 'val st', 15),
      path(`M${x0 + 50} ${iy - 9}V${iy + 9}`, 'caret'),
      rect(x0 + 16, lt, x1 - x0 - 32, 5 * rh + 8, 6, 'thin dashed'),
      bar(x0 + 28, lt + 14, 60, 4, 'bar dk'),
      ...[0, 1, 2, 3].map((i) =>
        suggest(
          x0 + 16,
          x1 - 16,
          lt + 4 + rh * (i + 1) + rh / 2 - 6,
          rh,
          i === 0,
          30,
          [90, 110, 70, 100][i],
        ),
      ),
      bar(x0 + 18, pb - 16, 70, 4),
    ],
    bals: [
      [1, x0 + 148, 62],
      [2, x1 - 16, iy, iy - 6],
      [3, x0 + 88, lt + 14, lt + 10],
      [4, x1 - 20, lt + 4 + rh * 1.5 - 6, lt + 40],
      [5, x1 - 16, lt + 5 * rh, lt + 5 * rh - 4],
      [6, x0 + 88, pb - 16],
      [7, x1, pb - 4, pb - 30],
      [8, 432, 300, 296],
    ],
  })
}
export function spotlightCover() {
  const x0 = 70,
    x1 = 210
  return cover('Spotlight', [
    HATCH,
    `<rect class="hatchbox" x="14" y="2" width="252" height="96" rx="3"/>`,
    rect(x0, 8, x1 - x0, 86, 7, 'part'),
    bar(x0 + 10, 18, 50, 5, 'bar dk'),
    box(x0 + 8, 30, x1 - x0 - 16, 16, 4, 'part'),
    text(x0 + 14, 33, 'go', 'val st', 11),
    ...[0, 1, 2].map((i) =>
      suggest(x0 + 6, x1 - 6, 52 + 13 * i + 3, 13, i === 0, 12, [56, 70, 44][i]),
    ),
  ])
}

// ════ Emoji Picker ════════════════════════════════════════════════════════════════════════
// the Root holds the Search, the Viewport with the List of Groups, Rows and Items, and the SkinTone
const emojiGrid = (x, y, cols, rows, pitch, r, cls) =>
  Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) =>
      circle(x + pitch * col + pitch / 2, y + pitch * row + pitch / 2, r, cls),
    ),
  ).flat()

export function emojiPickerDrawing() {
  const x0 = 70,
    x1 = 330,
    top = 44,
    pitch = 28,
    gx = x0 + 22,
    gy = top + 66
  return frame({
    name: 'Emoji Picker',
    total: 17,
    scale: 1,
    rowH: 30,
    parts: [
      ['Root', 'loads the data'],
      ['Search', 'role searchbox'],
      ['List', 'role grid'],
      ['Group', 'role rowgroup'],
      ['Row', 'role row'],
      ['Item', 'role gridcell'],
      ['SkinTone', 'role radiogroup'],
    ],
    body: [
      vline(x0, 20, 300, 'axis'),
      vline(x1, 20, 300, 'axis'),
      rect(x0, top - 6, x1 - x0, 238, 8, 'part'),
      rect(x0 + 12, top + 6, x1 - x0 - 24, 22, 11, 'part'),
      bar(x0 + 28, top + 17, 90, 4),
      bar(gx, gy - 14, 60, 4, 'bar dk'),
      rect(gx - 8, gy - 4, 6 * pitch + 16, 2 * pitch + 8, 4, 'thin dashed'),
      rect(gx - 4, gy, 6 * pitch + 8, pitch, 3, 'thin dashed'),
      ...emojiGrid(gx, gy, 6, 2, pitch, 8, 'part'),
      ...emojiGrid(gx, top + 188, 6, 1, pitch, 6, 'part'),
      dimH(gx, gx + pitch, gy + 2 * pitch + 14, gy + 2 * pitch + 4, '28'),
    ],
    bals: [
      [1, x1, top - 6 + 4, 40],
      [2, x1 - 12, top + 17, 76],
      [3, x1 - 12, gy + 4, 112],
      [4, gx + 6 * pitch + 12, gy - 12, 148],
      [5, gx + 6 * pitch + 4, gy + pitch / 2, 184],
      [6, gx + 5 * pitch + pitch / 2, gy + pitch + pitch / 2, 220],
      [7, gx + 5 * pitch + pitch / 2, top + 188 + pitch / 2, 256],
    ],
  })
}
export function emojiPickerCover() {
  const x0 = 82,
    x1 = 198
  return cover('Emoji Picker', [
    `<g class="trace">${vline(x0, 2, 98, 'axis')}${vline(x1, 2, 98, 'axis')}</g>`,
    rect(x0, 4, x1 - x0, 92, 6, 'part'),
    rect(x0 + 8, 10, x1 - x0 - 16, 14, 7, 'part'),
    bar(x0 + 18, 17, 40, 3),
    ...emojiGrid(x0 + 11, 30, 5, 3, 19, 6, 'part'),
  ])
}

// ════ Calendar Heatmap ═══════════════════════════════════════════════════════════════════════
// a quarter of weeks as columns: month headers above, weekday headers on the left, each day a
// square shaded by its level, the focused day ringed under its tooltip, the ActiveDay's text and
// the Legend from Less to More under the grid
const HEAT = (week, day) => (week * 7 + day * 5 + ((week * day) % 4)) % 5
const heatClass = (level) => (level === 0 ? 'part' : level < 3 ? 'part tintp' : 'part fw')
export function calendarHeatmapDrawing() {
  const S = 0.5,
    x0 = 92,
    y0 = 78,
    cell = 14,
    pitch = 18,
    weeks = 18,
    gx = x0 + 28,
    cx = (w) => gx + w * pitch,
    cy = (d) => y0 + 22 + d * pitch,
    fw = 9,
    fd = 3,
    ly = cy(7) + 14
  const body = [
    rect(x0 - 6, y0 - 6, cx(weeks) - x0 + 12, ly + 30 - y0, 3, 'thin dashed'),
    ...[0, 5, 9, 14].map((w) => bar(cx(w) + 10, y0 + 6, 18, 4, 'bar dk')),
    ...[1, 3, 5].map((d) => bar(x0 + 10, cy(d) + cell / 2, 14, 4, 'bar dk')),
  ]
  for (let w = 0; w < weeks; w++)
    for (let d = 0; d < 7; d++) body.push(rect(cx(w), cy(d), cell, cell, 2, heatClass(HEAT(w, d))))
  body.push(
    rect(cx(fw) - 3, cy(fd) - 3, cell + 6, cell + 6, 3, 'ring fwline'),
    rect(cx(fw) - 52, cy(fd) - 50, 118, 30, 3, 'part'),
    text(cx(fw) - 44, cy(fd) - 31, '4 contributions on Mar 10', 'val st', 9),
    text(x0, ly + 12, '4 contributions on Tuesday, March 10', 'val st', 9),
    ...[0, 1, 2, 3, 4].map((l) => rect(cx(weeks) - 92 + l * 16, ly + 2, 12, 12, 2, heatClass(l))),
  )
  return frame({
    name: 'Heatmap',
    total: 14,
    scale: S,
    rowH: 21,
    parts: [
      ['MonthHeader', 'th scope col · colspan'],
      ['WeekdayHeader', 'th scope row · abbr'],
      ['Cell', 'gridcell · value + date'],
      ['Cell (focused)', 'one tab stop · roving'],
      ['Tooltip', 'composed · same text'],
      ['ActiveDay', 'aria-hidden · in place'],
      ['LegendItem', 'describes its cells'],
      ['Grid', 'table role grid'],
    ],
    body,
    bals: [
      [1, cx(5) + 28, y0 + 6, 40],
      [2, x0 + 24, cy(3) + cell / 2, 61],
      [3, cx(weeks - 1) + cell, cy(1) + cell / 2, 82],
      [4, cx(fw) + cell + 3, cy(fd) + cell / 2, 103],
      [5, cx(fw) + 66, cy(fd) - 35, 124],
      [6, x0 + 150, ly + 8, 145],
      [7, cx(weeks) - 28, ly + 8, 166],
      [8, cx(weeks) + 6, cy(6), 187],
    ],
  })
}
export function calendarHeatmapCover() {
  const x0 = 58,
    y0 = 24,
    pitch = 9,
    cell = 7,
    weeks = 18
  const body = [
    `<g class="trace">${rect(x0 - 4, y0 - 4, weeks * pitch + 6, 7 * pitch + 6, 2, 'thin dashed')}</g>`,
  ]
  for (let w = 0; w < weeks; w++)
    for (let d = 0; d < 7; d++)
      body.push(rect(x0 + w * pitch, y0 + d * pitch, cell, cell, 1, heatClass(HEAT(w, d))))
  body.push(
    rect(x0 + 9 * pitch - 2, y0 + 3 * pitch - 2, cell + 4, cell + 4, 2, 'ring fwline'),
    ...[0, 1, 2, 3, 4].map((l) =>
      rect(x0 + weeks * pitch - 50 + l * 10, y0 + 7 * pitch + 6, 7, 7, 1, heatClass(l)),
    ),
  )
  return cover('Calendar Heatmap', body)
}

// ════ Prompt Input ═══════════════════════════════════════════════════════════════════════════
// Root a form around the Input, a textarea grown to two rows, and the Submit at its end, shown
// as the send arrow and, below, as the stop square it turns into while the reply runs
const sendArrow = (cx, cy, s, cls = 'tick ink') =>
  path(
    `M${f(cx)} ${f(cy + s)}V${f(cy - s)}M${f(cx - s * 0.75)} ${f(cy - s * 0.2)}L${f(cx)} ${f(cy - s)}L${f(cx + s * 0.75)} ${f(cy - s * 0.2)}`,
    cls,
  )
export function promptInputDrawing() {
  const S = 1.4,
    w = 240 * S,
    x0 = 84,
    x1 = x0 + w,
    t = 28 * S,
    lh = 20 * S,
    inH = 2 * lh + 18,
    inW = w - t - 30,
    top = 70,
    sx = x1 - 10 - t,
    sy = top + 10 + inH - t / 2,
    stopY = top + inH + 74
  return frame({
    name: 'Prompt Input',
    total: 3,
    scale: S,
    parts: [
      ['Root', 'form · data-status'],
      ['Input', 'textarea · aria-describedby'],
      ['Submit', 'button · data-action'],
    ],
    body: [
      rect(x0, top, w, inH + 20, 6, 'part'),
      rect(x0 + 10, top + 10, inW, inH, 4, 'part tintp'),
      bar(x0 + 24, top + 10 + 9 + lh / 2, 180, 8, 'bar dk'),
      bar(x0 + 24, top + 10 + 9 + lh * 1.5, 96, 8, 'bar dk'),
      path(
        `M${f(x0 + 128)} ${f(top + 10 + 9 + lh * 1.5 - 12)}V${f(top + 10 + 9 + lh * 1.5 + 12)}`,
        'caret',
      ),
      box(sx, sy, t, t, 4, 'part fw'),
      sendArrow(sx + t / 2, sy, t * 0.22),
      text(x0, top - 12, 'Enter sends · Shift+Enter breaks the line', 'dim start'),
      box(sx, stopY, t, t, 4, 'part fw'),
      rect(sx + t / 2 - 7, stopY - 7, 14, 14, 1, 'tick ink'),
      text(sx - 12, stopY + 4, 'data-action stop · aria-label Stop response', 'dim end'),
      dimV(sx - 14, sy - t / 2, sy + t / 2, sx - 4, '40'),
      dimH(x0, x1, top + inH + 40, top + inH + 20, '336'),
    ],
    bals: [
      [1, x1, top + 6],
      [2, x0 + 10 + inW, top + 10 + inH / 2],
      [3, sx + t, sy],
    ],
  })
}
export function promptInputCover() {
  const w = 180,
    x0 = 50,
    x1 = x0 + w,
    top = 24,
    h = 52,
    t = 22,
    sx = x1 - 8 - t,
    sy = top + h - 8 - t / 2
  return cover('Prompt Input', [
    rect(x0, top, w, h, 6, 'part'),
    bar(x0 + 12, top + 14, 110, 5, 'bar dk'),
    bar(x0 + 12, top + 27, 64, 5, 'bar dk'),
    path(`M${f(x0 + 82)} ${f(top + 21)}V${f(top + 33)}`, 'caret'),
    box(sx, sy, t, t, 4, 'part fw'),
    sendArrow(sx + t / 2, sy, 5),
  ])
}

// ════ Image Compare ══════════════════════════════════════════════════════════════════════════
// Root a 3 : 2 frame, Before tinted from the start edge up to the position, After the rest,
// the Divider a line at the position and the Handle a round grip on it, its arrows on the axis
const compareArrows = (cx, cy, s) =>
  path(
    `M${f(cx - s * 0.4)} ${f(cy - s * 0.5)}L${f(cx - s)} ${f(cy)}L${f(cx - s * 0.4)} ${f(cy + s * 0.5)}M${f(cx + s * 0.4)} ${f(cy - s * 0.5)}L${f(cx + s)} ${f(cy)}L${f(cx + s * 0.4)} ${f(cy + s * 0.5)}`,
    'tick ink',
  )
export function imageCompareDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 140 * S,
    x0 = 84,
    x1 = x0 + w,
    top = 40,
    split = x0 + w * 0.4,
    cy = top + h / 2,
    r = 14 * S
  return frame({
    name: 'Image Compare',
    total: 5,
    scale: S,
    parts: [
      ['Root', 'grid · touch-action'],
      ['Before', 'clip-path · inline-start'],
      ['After', 'clip-path · inline-end'],
      ['Divider', 'aria-hidden · absolute'],
      ['Handle', 'input type=range'],
    ],
    body: [
      rect(x0, top, w, h, 4, 'part'),
      rect(x0, top, split - x0, h, 0, 'part tintp'),
      rect(split, top, x1 - split, h, 0, 'part muted'),
      path(`M${f(split)} ${f(top)}V${f(top + h)}`, 'ink'),
      circle(split, cy, r, 'part fw'),
      compareArrows(split, cy, r * 0.55),
      text(x0, top - 12, '--image-compare-position: 40%', 'dim start'),
      dimH(x0, split, top + h + 24, top + h + 4, '40%'),
      dimH(x0, x1, top + h + 48, top + h + 28, '336'),
    ],
    bals: [
      [1, x1, top + 8],
      [2, x0 + 30, top + 30],
      [3, x1 - 30, top + h - 30],
      [4, split, top + h - 20],
      [5, split + r, cy],
    ],
  })
}
export function imageCompareCover() {
  const w = 150,
    h = 76,
    x0 = 65,
    top = 12,
    split = x0 + w * 0.4,
    cy = top + h / 2
  return cover('Image Compare', [
    rect(x0, top, w, h, 4, 'part'),
    rect(x0, top, split - x0, h, 0, 'part tintp'),
    rect(split, top, x0 + w - split, h, 0, 'part muted'),
    path(`M${f(split)} ${f(top)}V${f(top + h)}`, 'ink'),
    circle(split, cy, 10, 'part fw'),
    compareArrows(split, cy, 5.5),
  ])
}

// ════ Phone Input ════════════════════════════════════════════════════════════════════════════
// Root a group: the Trigger (flag, calling code, chevron) beside the tel Input, and the Popup
// with its Search and list under the Trigger
export function phoneInputDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 36 * S,
    x0 = 60,
    x1 = x0 + w,
    tw = 84,
    R = 96,
    py = R + h / 2 + 18,
    ph = 76
  return frame({
    name: 'Phone Input',
    total: 4,
    scale: S,
    parts: [
      ['Root', 'role group · hidden inputs'],
      ['Trigger', 'role combobox · dialog'],
      ['Input', 'input type=tel'],
      ['Popup', 'role dialog · search'],
    ],
    body: [
      rect(x0 - 8, R - h / 2 - 8, w + 16, h + 16, 4, 'part'),
      box(x0, R, tw, h, 6, 'part'),
      text(x0 + 12, R + 5, 'TR', 'dim start', 13),
      text(x0 + 36, R + 5, '+90', 'val st', 13),
      icon(CHEVRON, x0 + tw - 14, R, 12, 'tick ink'),
      box(x0 + tw, R, w - tw, h, 6, 'part'),
      text(x0 + tw + 12, R + 5.5, '532 123 45 67', 'val st', 16),
      box(x0, py + ph / 2, 200, ph, 4, 'thin dashed'),
      box(x0 + 8, py + 14, 184, 20, 3, 'part'),
      bar(x0 + 18, py + 14, 70, 4),
      bar(x0 + 18, py + 40, 90, 4),
      bar(x0 + 18, py + 58, 70, 4),
      dimH(x0, x1, 296, py + ph + 4, '240'),
    ],
    bals: [
      [1, x1 + 8, R - h / 2 - 8],
      [2, x0 + tw - 4, R - h / 2 + 8],
      [3, x1, R],
      [4, x0 + 200, py + ph / 2],
    ],
  })
}
export function phoneInputCover() {
  const x0 = 44,
    y = 50,
    h = 34,
    tw = 58,
    w = 190
  return cover('Phone Input', [
    box(x0, y, tw, h, 6, 'part'),
    text(x0 + 10, y + 4.5, '+90', 'val st', 12),
    path(`M${x0 + tw - 16} ${y - 2}L${x0 + tw - 11} ${y + 3}L${x0 + tw - 6} ${y - 2}`, 'tick ink'),
    box(x0 + tw, y, w - tw, h, 6, 'part'),
    text(x0 + tw + 10, y + 4.5, '532 123 45', 'val st', 12),
    path(`M${x0 + tw + 82} ${y - 8}V${y + 8}`, 'caret'),
  ])
}

// ════ Bottom Navigation ══════════════════════════════════════════════════════════════════════
// Root a wide bar, the List inside it, four Items each holding a Link; the first is current
// (its Icon in a tinted pill), the third carries a Badge and every Link its Icon and Label
export function bottomNavigationDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 62 * S,
    x0 = 84,
    x1 = x0 + w,
    top = 110,
    inset = 5,
    iw = (w - inset * 2) / 4,
    cx = (k) => x0 + inset + iw * (k + 0.5),
    iy = top + h * 0.36,
    ly = top + h * 0.78
  const items = [0, 1, 2, 3].flatMap((k) => [
    rect(x0 + inset + iw * k + 3, top + inset + 3, iw - 6, h - inset * 2 - 6, 4, 'thin dashed'),
    k === 0 ? rect(cx(k) - 17, iy - 10, 34, 20, 10, 'part tintp') : '',
    circle(cx(k), iy, 5.5, k === 0 ? 'part fw' : 'ink'),
    bar(cx(k) - 12, ly, 24, 4),
  ])
  return frame({
    name: 'Bottom Navigation',
    total: 7,
    scale: S,
    parts: [
      ['Root', 'nav · fixed bottom'],
      ['List', 'ul · list'],
      ['Item', 'li · data-active'],
      ['Link', 'a · aria-current'],
      ['Icon', 'aria-hidden'],
      ['Label', 'names the Link'],
      ['Badge', 'describes the Link'],
    ],
    body: [
      rect(x0, top, w, h, 14, 'part'),
      rect(x0 + inset, top + inset, w - inset * 2, h - inset * 2, 10, 'thin dashed'),
      ...items,
      circle(cx(2) + 11, iy - 8, 5, 'part fw'),
      text(x0, top - 28, '--bottom-navigation-height', 'dim start'),
      text(x0, top - 14, '[data-collapsed] · [data-keyboard-open]', 'dim start'),
      dimH(x0, x1, top + h + 24, top + h + 4, '336'),
    ],
    bals: [
      [1, x1, top + h - 8, 216],
      [2, x1 - inset, top + 18, 96],
      [3, x0 + inset + iw * 3 + iw - 3, top + 26, 136],
      [4, x0 + inset + iw * 3 + iw - 6, top + h / 2 + 2, 176],
      [5, cx(3) + 5.5, iy, 156],
      [6, cx(3) + 12, ly, 196],
      [7, cx(2) + 16, iy - 8, 116],
    ],
  })
}
export function bottomNavigationCover() {
  const w = 190,
    h = 40,
    x0 = 45,
    top = 30,
    iw = w / 4,
    cx = (k) => x0 + iw * (k + 0.5)
  return cover('Bottom Navigation', [
    rect(x0, top, w, h, 12, 'part'),
    rect(cx(0) - 14, top + 7, 28, 16, 8, 'part tintp'),
    ...[0, 1, 2, 3].flatMap((k) => [
      circle(cx(k), top + 15, 4.5, k === 0 ? 'part fw' : 'ink'),
      bar(cx(k) - 9, top + 30, 18, 3),
    ]),
    circle(cx(2) + 8, top + 8, 3.5, 'part fw'),
  ])
}

export function voiceRecorderDrawing() {
  const x0 = 60,
    x1 = 420,
    top = 110,
    h = 64,
    cy = top + h / 2,
    bars = [8, 14, 26, 34, 20, 30, 40, 24, 16, 28, 36, 18, 10, 22],
    wx = 192
  return frame({
    name: 'Voice Recorder',
    total: 7,
    scale: 1.5,
    rowH: 20,
    parts: [
      ['Root', 'div · group'],
      ['Trigger', 'button · aria-pressed'],
      ['Pause', 'button'],
      ['Cancel', 'button'],
      ['Waveform', 'svg · aria-hidden'],
      ['Time', 'span · role timer'],
      ['Status', 'live region'],
    ],
    body: [
      rect(x0, top, x1 - x0, h, 8, 'part'),
      rect(x0 + 12, top + 8, 40, 48, 6, 'part tintp'),
      circle(x0 + 32, cy, 9, 'part fw'),
      rect(x0 + 60, top + 8, 32, 48, 6, 'part'),
      bar(x0 + 70, cy, 4, 18),
      bar(x0 + 78, cy, 4, 18),
      rect(x0 + 98, top + 8, 28, 48, 6, 'part'),
      icon(XMARK, x0 + 112, cy, 18, 'tick ink'),
      rect(wx - 2, top + 8, 164, 48, 3, 'thin dashed'),
      ...bars.map((size, index) => bar(wx + 4 + index * 11.5, cy, 5, size)),
      text(x1 - 30, cy + 4, '0:07', 'dim'),
      rect(x0 + 60, top + h + 18, 130, 24, 4, 'thin dashed'),
      text(x0 + 68, top + h + 34, 'Recording stopped', 'dim start'),
      text(x0, top - 24, '--voice-recorder-level', 'dim start'),
      text(x0, top - 10, '[data-status] · [data-holding]', 'dim start'),
    ],
    bals: [
      [1, x1, top + 4, 70],
      [2, x0 + 32, top + 8, 92],
      [3, x0 + 76, top + h - 8, 198],
      [4, x0 + 112, top + h - 8, 220],
      [5, wx + 150, top + h - 10, 176],
      [6, x1 - 16, cy, 140],
      [7, x0 + 190, top + h + 30, 252],
    ],
  })
}
export function voiceRecorderCover() {
  const bars = [6, 12, 22, 30, 18, 26, 34, 20, 14, 24, 10]
  return cover('Voice Recorder', [
    rect(40, 30, 200, 40, 8, 'part'),
    rect(46, 36, 28, 28, 6, 'part tintp'),
    circle(60, 50, 6, 'part fw'),
    ...bars.map((size, index) => bar(86 + index * 10, 50, 4, size)),
    text(218, 54, '0:07', 'dim'),
  ])
}

// ════ Stories ════════════════════════════════════════════════════════════════════════════════
// A 9:16 Root with the segments of Progress at its top, the AutoplayControl under them, the
// current Item filling the Viewport and the two zones over it
export function storiesDrawing() {
  const x0 = 170,
    w = 140,
    top = 22,
    h = 248,
    seg = (w - 16 - 8) / 3
  return frame({
    name: 'Stories',
    total: 8,
    scale: 1,
    parts: [
      ['Root', 'div · group'],
      ['Progress', 'aria-hidden'],
      ['ProgressSegment', '--stories-progress'],
      ['AutoplayControl', 'button'],
      ['Viewport', 'aria-live'],
      ['Item', 'group · 2 of 3'],
      ['Previous', 'button · zone'],
      ['Next', 'button · zone'],
    ],
    body: [
      rect(x0, top, w, h, 12, 'part'),
      ...[0, 1, 2].map((k) => bar(x0 + 8 + k * (seg + 4), top + 12, seg, 4, k ? 'bar' : 'bar fwb')),
      circle(x0 + w - 18, top + 32, 9, 'part fw'),
      rect(x0 + 6, top + 50, w - 12, h - 56, 6, 'thin dashed'),
      rect(x0 + 8, top + 52, (w - 16) * 0.3, h - 92, 4, 'thin'),
      rect(x0 + 8 + (w - 16) * 0.3, top + 52, (w - 16) * 0.7, h - 92, 4, 'thin'),
      bar(x0 + 16, top + h - 26, 84, 5),
      bar(x0 + 16, top + h - 14, 60, 4),
      dimH(x0, x0 + w, 296, top + h + 4, '9 : 16'),
    ],
    bals: [
      [1, x0 + w, top + 4],
      [2, x0 + w - 8, top + 12],
      [3, x0 + 8 + seg, top + 12],
      [4, x0 + w - 9, top + 32],
      [5, x0 + w - 6, top + 80],
      [6, x0 + 100, top + h - 26],
      [7, x0 + 30, top + 130],
      [8, x0 + 110, top + 160],
    ],
  })
}
export function storiesCover() {
  const x0 = 112,
    w = 56
  return cover('Stories', [
    rect(x0, 2, w, 96, 8, 'part'),
    bar(x0 + 5, 9, 14, 3, 'bar fwb'),
    bar(x0 + 21, 9, 14, 3),
    bar(x0 + 37, 9, 14, 3),
    circle(x0 + w - 10, 20, 5, 'part fw'),
    bar(x0 + 8, 78, 36, 4),
    bar(x0 + 8, 88, 24, 3),
  ])
}

// ════ Swipe Actions ══════════════════════════════════════════════════════════════════════════
// A row whose Content is pulled toward the start, with the two Actions of the end side beside it
export function swipeActionsDrawing() {
  const x0 = 100,
    w = 300,
    h = 60,
    top = 120,
    aw = 64,
    cw = w - aw * 2
  return frame({
    name: 'Swipe Actions',
    total: 5,
    scale: 1,
    parts: [
      ['Root', 'clips the row'],
      ['Content', 'slides · swipe'],
      ['Trigger', 'aria-expanded'],
      ['Actions', 'one box per side'],
      ['Action', 'button'],
    ],
    body: [
      rect(x0, top, w, h, 8, 'part'),
      rect(x0 + 4, top + 4, cw - 8, h - 8, 4, 'part tintp'),
      bar(x0 + 16, top + 22, 74, 5),
      bar(x0 + 16, top + 36, 50, 4),
      rect(x0 + cw - 44, top + 18, 30, 24, 4, 'ink'),
      rect(x0 + cw, top + 4, aw * 2 - 4, h - 8, 4, 'thin dashed'),
      rect(x0 + cw + 4, top + 8, aw - 8, h - 16, 3, 'ink'),
      rect(x0 + cw + aw, top + 8, aw - 8, h - 16, 3, 'part fw'),
      text(x0, top - 28, '--swipe-actions-offset', 'dim start'),
      text(x0, top - 14, '[data-open] · [data-swiping] · [data-full-swipe]', 'dim start'),
      dimH(x0 + cw, x0 + w, top + h + 24, top + h + 4, '128'),
    ],
    bals: [
      [1, x0 + 20, top, 72],
      [2, x0 + 60, top + h - 4, 232],
      [3, x0 + cw - 29, top + 18, 96],
      [4, x0 + w - 4, top + 4, 136],
      [5, x0 + w - 16, top + h - 14, 196],
    ],
  })
}

export function swipeActionsCover() {
  const x0 = 45,
    w = 190,
    h = 40,
    top = 30,
    cw = 110
  return cover('Swipe Actions', [
    rect(x0, top, w, h, 6, 'part'),
    rect(x0 + 3, top + 3, cw - 6, h - 6, 4, 'part tintp'),
    bar(x0 + 14, top + 13, 56, 4),
    bar(x0 + 14, top + 24, 38, 3),
    rect(x0 + cw + 3, top + 5, 34, h - 10, 3, 'ink'),
    rect(x0 + cw + 42, top + 5, 34, h - 10, 3, 'part fw'),
  ])
}

// ════ Sticky ═════════════════════════════════════════════════════════════════════════════════
// A scroll frame with two layers of one part stacked at its top edge, the second set off by
// --sticky-offset, and the content that scrolls under them
export function stickyDrawing() {
  const x0 = 130,
    w = 240,
    top = 76
  return frame({
    name: 'Sticky',
    total: 1,
    scale: 1,
    parts: [['Sticky', 'div · data-stuck']],
    body: [
      rect(x0, top, w, 190, 4, 'thin'),
      rect(x0, top, w, 26, 0, 'part'),
      bar(x0 + 70, top + 13, 100, 4.5),
      rect(x0, top + 26, w, 40, 0, 'part fw'),
      bar(x0 + 14, top + 46, 54, 5),
      bar(x0 + 150, top + 46, 30, 4),
      bar(x0 + 192, top + 46, 30, 4),
      ...[0, 1, 2, 3, 4].map((k) => bar(x0 + 14, top + 90 + k * 20, k % 2 ? 160 : 200, 4)),
      text(x0, top - 28, '--sticky-offset', 'dim start'),
      text(x0, top - 14, '[data-stuck] · [data-hidden]', 'dim start'),
      dimV(x0 - 22, top, top + 26, x0 - 4, '26'),
    ],
    bals: [[1, x0 + w, top + 46]],
  })
}
export function stickyCover() {
  return cover('Sticky', [
    rect(70, 14, 140, 72, 4, 'thin'),
    rect(70, 14, 140, 12, 0, 'part'),
    rect(70, 26, 140, 18, 0, 'part fw'),
    bar(80, 35, 34, 4),
    bar(172, 35, 26, 3),
    bar(80, 56, 110, 3),
    bar(80, 68, 84, 3),
  ])
}

// ════ SaveBar ════════════════════════════════════════════════════════════════════════════════
// A scroll frame with a form, and the Bar at its bottom edge holding a message, Discard and Save;
// the Status sits beside the Bar, visually hidden
export function saveBarDrawing() {
  const x0 = 130,
    w = 240,
    top = 76
  return frame({
    name: 'Save Bar',
    total: 4,
    scale: 1,
    parts: [
      ['Save', 'button · aria-disabled'],
      ['Discard', 'button · reset()'],
      ['Bar', 'region · inert'],
      ['Status', 'role status'],
    ],
    body: [
      rect(x0, top, w, 190, 4, 'thin'),
      ...[0, 1, 2].flatMap((k) => [
        bar(x0 + 14, top + 22 + k * 40, 50, 4),
        rect(x0 + 14, top + 30 + k * 40, w - 28, 20, 4, 'ink'),
      ]),
      rect(x0, top + 146, w, 44, 0, 'part'),
      bar(x0 + 14, top + 168, 80, 4),
      rect(x0 + 122, top + 156, 50, 24, 4, 'ink'),
      rect(x0 + 180, top + 156, 50, 24, 4, 'part fw'),
      rect(x0, top + 204, w, 16, 3, 'thin dashed'),
      text(x0, top - 28, '--sticky-offset', 'dim start'),
      text(x0, top - 14, '[data-dirty] · [data-hidden]', 'dim start'),
      dimV(x0 - 22, top + 146, top + 190, x0 - 4, '44'),
    ],
    bals: [
      [1, x0 + 230, top + 168, top + 120],
      [2, x0 + 160, top + 156, top + 92],
      [3, x0 + w, top + 184],
      [4, x0 + w, top + 212],
    ],
  })
}
export function saveBarCover() {
  return cover('Save Bar', [
    rect(70, 10, 140, 80, 4, 'thin'),
    rect(80, 22, 120, 12, 3, 'ink'),
    rect(80, 42, 120, 12, 3, 'ink'),
    rect(70, 66, 140, 24, 0, 'part'),
    bar(80, 78, 40, 3),
    rect(140, 71, 28, 14, 3, 'ink'),
    rect(172, 71, 30, 14, 3, 'part fw'),
  ])
}

// ════ Section Nav ════════════════════════════════════════════════════════════════════════════
// Root around the List, four Items each holding a Link; the first is current, with the Indicator
// under it on the List's line, and the second carries a counter
export function sectionNavDrawing() {
  const x0 = 84,
    w = 336,
    top = 112,
    h = 56,
    iw = 80,
    line = top + h - 10,
    ix = (k) => x0 + 8 + iw * k,
    cy = top + h / 2 - 3
  const items = [0, 1, 2, 3].flatMap((k) => [
    rect(ix(k) + 2, top + 10, iw - 4, h - 26, 4, 'thin dashed'),
    bar(ix(k) + 14, cy, k === 1 ? 34 : 46, 4),
  ])
  return frame({
    name: 'Section Nav',
    total: 5,
    scale: 1,
    parts: [
      ['Root', 'nav · named'],
      ['List', 'ul · scrolls'],
      ['Item', 'li · data-active'],
      ['Link', 'a · aria-current'],
      ['Indicator', 'li · --active-link-*'],
    ],
    body: [
      rect(x0, top, w, h, 6, 'part'),
      path(`M${x0 + 8} ${line}H${x0 + w - 8}`, 'thin'),
      ...items,
      circle(ix(1) + 62, cy, 7, 'part tintp'),
      rect(ix(0) + 2, line - 3, iw - 4, 3, 1.5, 'part fw'),
      text(x0, top - 28, '--active-link-left · --active-link-width', 'dim start'),
      text(x0, top - 14, '[data-overflow-x-start] · [data-overflow-x-end]', 'dim start'),
      dimH(ix(0) + 2, ix(1) - 2, top + h + 24, top + h + 4, '76'),
    ],
    bals: [
      [1, x0 + w, top + 6, 76],
      [2, x0 + w - 8, line, 196],
      [3, ix(3) + iw - 2, top + 16, 116],
      [4, ix(3) + 60, cy, 156],
      [5, ix(0) + iw - 2, line - 1.5, 236],
    ],
  })
}
export function sectionNavCover() {
  const x0 = 40,
    iw = 50,
    line = 62
  return cover('Section Nav', [
    path(`M${x0} ${line}H${x0 + iw * 4}`, 'thin'),
    ...[0, 1, 2, 3].map((k) => bar(x0 + iw * k + 10, 46, 30, 3)),
    rect(x0 + 2, line - 3, iw - 4, 3, 1.5, 'part fw'),
  ])
}

// ════ Header ═════════════════════════════════════════════════════════════════════════════════
// A scroll frame with the Root at its top edge holding three Rows: a thin one that scrolls away,
// the one that stays and one that hides
export function headerDrawing() {
  const x0 = 130,
    w = 240,
    top = 76
  return frame({
    name: 'Header',
    total: 2,
    scale: 1,
    parts: [
      ['Root', 'header · data-stuck'],
      ['Row', 'div · data-hidden'],
    ],
    body: [
      rect(x0, top, w, 190, 4, 'thin'),
      rect(x0, top, w, 18, 0, 'part'),
      bar(x0 + 14, top + 9, 90, 3),
      rect(x0, top + 18, w, 36, 0, 'part fw'),
      bar(x0 + 14, top + 36, 40, 5),
      rect(x0 + 70, top + 27, 110, 18, 4, 'ink'),
      bar(x0 + 196, top + 36, 30, 4),
      rect(x0, top + 54, w, 24, 0, 'part'),
      ...[0, 1, 2, 3].map((k) => bar(x0 + 14 + k * 50, top + 66, 30, 4)),
      ...[0, 1, 2, 3].map((k) => bar(x0 + 14, top + 104 + k * 22, k % 2 ? 160 : 200, 4)),
      text(x0, top - 28, '--header-row-shift', 'dim start'),
      text(x0, top - 14, '[data-stuck] · [data-compact]', 'dim start'),
      dimV(x0 - 22, top, top + 78, x0 - 4, '78'),
    ],
    bals: [
      [1, x0 + w, top + 9],
      [2, x0 + w, top + 66],
    ],
  })
}
export function headerCover() {
  return cover('Header', [
    rect(70, 14, 140, 72, 4, 'thin'),
    rect(70, 14, 140, 8, 0, 'part'),
    rect(70, 22, 140, 18, 0, 'part fw'),
    bar(80, 31, 30, 4),
    bar(172, 31, 26, 3),
    rect(70, 40, 140, 12, 0, 'part'),
    bar(80, 46, 24, 3),
    bar(112, 46, 24, 3),
    bar(80, 64, 110, 3),
    bar(80, 74, 84, 3),
  ])
}

// ════ Announcement Banner ════════════════════════════════════════════════════════════════════
// Root around a Region strip above a header: the Item shown, its text and Close, the queued ones
// hidden behind it, and the visually hidden Status outside the Region
export function announcementBannerDrawing() {
  const x0 = 84,
    w = 336,
    top = 112,
    h = 40,
    x1 = x0 + w,
    cx = x1 - 22,
    cy = top + h / 2
  return frame({
    name: 'Announcement Banner',
    total: 5,
    scale: 1,
    parts: [
      ['Root', 'div · the queue'],
      ['Status', 'role=status'],
      ['Region', 'section · landmark'],
      ['Item', 'group · one shown'],
      ['Close', 'button'],
    ],
    body: [
      rect(x0 - 6, top - 30, w + 12, h + 42, 6, 'thin dashed'),
      rect(x0, top - 24, 96, 14, 3, 'thin dashed'),
      rect(x0, top, w, h, 3, 'part'),
      rect(x0 + 8, top - 4, w - 16, 4, 0, 'thin dashed'),
      bar(x0 + 16, cy, 190, 5),
      rect(cx - 11, cy - 11, 22, 22, 4, 'part fw'),
      path(`M${f(cx - 4)} ${f(cy - 4)}L${f(cx + 4)} ${f(cy + 4)}M${f(cx + 4)} ${f(cy - 4)}L${f(cx - 4)} ${f(cy + 4)}`, 'tick ink'),
      rect(x0, top + h + 30, w, 56, 3, 'thin'),
      bar(x0 + 16, top + h + 58, 80, 6),
      text(x0, top - 56, 'items · priority · dismissed', 'dim start'),
      text(x0, top - 42, '[data-starting-style] · [data-ending-style]', 'dim start'),
    ],
    bals: [
      [1, x1 + 6, top - 30, 96],
      [2, x0 + 96, top - 17, 116],
      [3, x1, top + 4, 136],
      [4, x1, top + h - 4, 176],
      [5, cx + 11, cy, 156],
    ],
  })
}
export function announcementBannerCover() {
  const x0 = 45,
    w = 190,
    top = 30
  return cover('Announcement Banner', [
    rect(x0, top, w, 22, 3, 'part tintp'),
    bar(x0 + 12, top + 11, 110, 4),
    path(`M${f(x0 + w - 18)} ${f(top + 7)}l8 8M${f(x0 + w - 10)} ${f(top + 7)}l-8 8`, 'tick ink'),
    rect(x0, top + 26, w, 24, 3, 'part'),
    bar(x0 + 12, top + 38, 36, 5, 'bar dk'),
  ])
}

// ════ Drill-down Menu ════════════════════════════════════════════════════════════════════════
// Root around the Viewport, which clips the Levels side by side: the one behind to the left, the
// active one in the frame with its Back, Title and List of Items, each a Link or a Trigger
export function drillDownMenuDrawing() {
  const x0 = 170,
    w = 190,
    top = 66,
    h = 196,
    row = (k) => top + 76 + k * 28
  return frame({
    name: 'Drill Down Menu',
    total: 9,
    scale: 1,
    parts: [
      ['Root', 'nav · data-depth'],
      ['Viewport', 'clips · height'],
      ['Level', 'div · inert'],
      ['Back', 'button'],
      ['Title', 'h2 · focused'],
      ['List', 'ul · named by Title'],
      ['Item', 'li'],
      ['Link', 'a · aria-current'],
      ['Trigger', 'button · expanded'],
    ],
    rowH: 20,
    body: [
      rect(x0 - 8, top - 8, w + 16, h + 16, 6, 'thin'),
      rect(x0, top, w, h, 4, 'part'),
      rect(x0 - 96, top, 88, h, 4, 'thin dashed'),
      bar(x0 - 84, row(0), 56, 4),
      bar(x0 - 84, row(1), 44, 4),
      path(`M${x0 + 18} ${top + 13}L${x0 + 13} ${top + 18}L${x0 + 18} ${top + 23}`, 'ink'),
      bar(x0 + 28, top + 18, 60, 4),
      bar(x0 + 14, top + 46, 70, 7),
      rect(x0 + 6, top + 62, w - 12, 112, 2, 'thin dashed'),
      rect(x0 + 10, row(0) - 11, w - 20, 22, 2, 'thin dashed'),
      bar(x0 + 14, row(0), 92, 4),
      rect(x0 + 10, row(1) - 11, w - 20, 22, 2, 'part tintp'),
      bar(x0 + 14, row(1), 68, 4),
      bar(x0 + 14, row(2), 82, 4),
      path(
        `M${x0 + w - 22} ${row(2) - 5}L${x0 + w - 17} ${row(2)}L${x0 + w - 22} ${row(2) + 5}`,
        'ink',
      ),
      bar(x0 + 14, row(3), 56, 4),
      text(x0 - 96, top - 26, '--drill-down-menu-height', 'dim start'),
      text(x0 - 96, top - 12, '[data-active] · [data-behind]', 'dim start'),
    ],
    bals: [
      [1, x0 + w + 8, top - 4, 40],
      [2, x0 + w, top + 4, 62],
      [3, x0 + w - 4, top + 34, 84],
      [4, x0 + 90, top + 18, 106],
      [5, x0 + 86, top + 46, 128],
      [6, x0 + w - 6, top + 66, 150],
      [7, x0 + w - 10, row(0), 172],
      [8, x0 + 84, row(1), 196],
      [9, x0 + w - 17, row(2), 224],
    ],
  })
}
export function drillDownMenuCover() {
  const x0 = 95,
    w = 100,
    top = 10
  return cover('Drill Down Menu', [
    rect(x0 - 50, top, 44, 80, 4, 'thin dashed'),
    bar(x0 - 42, 34, 26, 3),
    bar(x0 - 42, 48, 20, 3),
    rect(x0, top, w, 80, 4, 'part'),
    path(`M${x0 + 12} 18L${x0 + 8} 22L${x0 + 12} 26`, 'ink'),
    bar(x0 + 8, 38, 40, 6),
    bar(x0 + 8, 54, 56, 3),
    bar(x0 + 8, 68, 44, 3),
    path(`M${x0 + w - 14} 64L${x0 + w - 10} 68L${x0 + w - 14} 72`, 'ink'),
  ])
}

// ════ Log ════════════════════════════════════════════════════════════════════════════════════
// Root around the Viewport, which holds the Content and its Items, the last one still pending;
// JumpToEnd floats over the end and the Status follows, out of sight
export function logDrawing() {
  const x0 = 70,
    w = 270,
    x1 = x0 + w,
    iy = (k) => 62 + 30 * k,
    lines = [190, 140, 214, 120, 168]
  const items = lines.flatMap((length, k) => [
    rect(x0 + 8, iy(k), w - 30, 24, 3, k === 4 ? 'thin dashed' : 'part'),
    bar(x0 + 18, iy(k) + 12, length, 5),
  ])
  return frame({
    name: 'Log',
    total: 6,
    scale: 1,
    parts: [
      ['Root', 'div · data-following'],
      ['Viewport', 'role log · scroller'],
      ['Content', 'div · grows'],
      ['Item', 'counted · announced'],
      ['JumpToEnd', 'button · data-count'],
      ['Status', 'polite, hidden'],
    ],
    body: [
      rect(x0 - 10, 30, w + 20, 262, 8, 'thin dashed'),
      rect(x0, 46, w, 206, 8, 'part'),
      rect(x0 + 4, 56, w - 22, 188, 5, 'thin dashed'),
      rect(x1 - 10, 150, 5, 90, 2.5, 'thin'),
      ...items,
      rect(x0 + 80, 214, 110, 26, 13, 'part tintp'),
      bar(x0 + 105, 227, 60, 5, 'bar dk'),
      rect(x0, 262, w, 22, 4, 'thin dashed'),
      text(x0 - 10, 22, 'data-unread', 'dim start', 6.5),
      text(x0, 304, 'aria-live="off" · tabindex 0', 'dim start', 6.5),
    ],
    bals: [
      [1, x1 + 10, 34, 40],
      [2, x1, 50, 72],
      [3, x1 - 18, 100, 104],
      [4, x1 - 22, 134, 136],
      [5, x0 + 190, 227, 168],
      [6, x1, 273, 200],
    ],
  })
}
export function logCover() {
  const x0 = 70,
    w = 140
  return cover('Log', [
    rect(x0, 8, w, 84, 6, 'part'),
    ...[110, 80, 120, 66].flatMap((length, k) => [bar(x0 + 10, 20 + 14 * k, length, 4)]),
    rect(x0 + 38, 70, 64, 15, 7.5, 'part tintp'),
    bar(x0 + 54, 77.5, 32, 3.5, 'bar dk'),
  ])
}

// ════ Link Card ══════════════════════════════════════════════════════════════════════════════
// Root a card whose whole surface follows the Link in its title; the text stays selectable and
// the button in its footer is its own target
export function linkCardDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 120 * S,
    x0 = 84,
    x1 = x0 + w,
    top = 72,
    pad = 16 * S,
    ly = top + pad + 8
  return frame({
    name: 'Link Card',
    total: 2,
    scale: S,
    parts: [
      ['Root', 'div · data-linked'],
      ['Link', 'a · one per Root'],
    ],
    body: [
      rect(x0, top, w, h, 0, 'part'),
      rect(x0 + 6, top + 6, w - 12, h - 12, 0, 'thin dashed'),
      rect(x0 + pad - 4, ly - 10, 150, 20, 2, 'part tintp'),
      bar(x0 + pad, ly, 136, 7, 'bar dk'),
      bar(x0 + pad, ly + 34, w - pad * 2, 5),
      bar(x0 + pad, ly + 50, w - pad * 2 - 60, 5),
      rect(x1 - pad - 70, top + h - pad - 30, 70, 30, 0, 'part'),
      bar(x1 - pad - 52, top + h - pad - 15, 34, 4),
      text(x0, top - 14, '[data-linked]', 'dim start'),
      dimH(x0, x1, top + h + 24, top + h + 4, '336'),
    ],
    bals: [
      [1, x1, top + 90, 150],
      [2, x0 + pad + 146, ly, 74],
    ],
  })
}
export function linkCardCover() {
  const x0 = 70,
    top = 14
  return cover('Link Card', [
    rect(x0, top, 140, 72, 0, 'part'),
    rect(x0 + 8, top + 8, 86, 14, 2, 'part tintp'),
    bar(x0 + 12, top + 15, 76, 5, 'bar dk'),
    bar(x0 + 12, top + 34, 116, 4),
    rect(x0 + 90, top + 48, 40, 16, 0, 'part'),
    bar(x0 + 100, top + 56, 20, 3),
  ])
}

// ════ Loading Overlay ════════════════════════════════════════════════════════════════════════
// Root the region, the Content's fields inside it, the Overlay lifted off above with its spinner
export function loadingOverlayDrawing() {
  const x0 = 110,
    w = 240,
    top = 164
  return frame({
    name: 'Loading Overlay',
    total: 3,
    scale: 1,
    parts: [
      ['Root', 'div · data-visible'],
      ['Content', 'inert · aria-busy'],
      ['Overlay', 'div · data-open'],
    ],
    body: [
      rect(x0, top, w, 110, 6, 'part'),
      rect(x0 + 10, top + 10, w - 20, 90, 4, 'thin dashed'),
      ...[0, 1].map((k) => rect(x0 + 22, top + 24 + k * 26, w - 44, 16, 3, 'ink')),
      bar(x0 + 22, top + 84, 60, 6),
      rect(x0, 44, w, 78, 6, 'part tintp'),
      circle(x0 + w / 2, 76, 11, 'part fw'),
      bar(x0 + w / 2 - 24, 102, 48, 4),
      vline(x0, 122, top, 'axis'),
      vline(x0 + w, 122, top, 'axis'),
      text(x0, 26, '[data-loading] · [data-visible]', 'dim start'),
    ],
    bals: [
      [1, x0 + w, top + 4],
      [2, x0 + w - 10, top + 56],
      [3, x0 + w, 70],
    ],
  })
}
export function loadingOverlayCover() {
  return cover('Loading Overlay', [
    rect(70, 16, 140, 68, 6, 'part'),
    bar(84, 32, 70, 4),
    bar(84, 46, 112, 4),
    bar(84, 60, 90, 4),
    rect(70, 16, 140, 68, 6, 'part tintp'),
    circle(140, 50, 10, 'part fw'),
  ])
}

// ════ Alphabet Index ═════════════════════════════════════════════════════════════════════════
// Root a frame, two Sections of rows, the List of letters at its edge with the second Item current,
// and the Bubble beside that letter
export function alphabetIndexDrawing() {
  const x0 = 84,
    w = 300,
    top = 40,
    h = 240,
    lx = x0 + w - 34,
    iy = (k) => top + 18 + k * 26
  const rows = [66, 92, 118, 196, 222, 248].map((y) => bar(x0 + 18, y, 130, 5))
  const letters = [...Array(8).keys()].flatMap((k) => [
    rect(lx, iy(k), 22, 22, 4, k === 1 ? 'part tintp' : 'thin dashed'),
    text(lx + 11, iy(k) + 15, 'ABCDEFGH'[k], 'glyph'),
  ])
  return frame({
    name: 'Alphabet Index',
    total: 5,
    scale: 1,
    parts: [
      ['Root', 'div · data-scrubbing'],
      ['Section', 'div · data-active'],
      ['List', 'toolbar · vertical'],
      ['Item', 'button · aria-current'],
      ['Bubble', 'aria-hidden'],
    ],
    body: [
      rect(x0, top, w, h, 10, 'part'),
      rect(x0 + 10, top + 8, 220, 104, 4, 'thin dashed'),
      rect(x0 + 10, top + 138, 220, 94, 4, 'thin dashed'),
      ...rows,
      rect(lx - 4, top + 12, 30, 216, 8, 'thin'),
      ...letters,
      circle(lx - 34, iy(1) + 11, 20, 'part'),
      text(lx - 34, iy(1) + 17, 'B', 'glyph'),
      text(x0, top - 14, '--alphabet-index-item-center', 'dim start'),
    ],
    bals: [
      [1, x0 + w, top + h - 8, 250],
      [2, x0 + 230, top + 170, 196],
      [3, lx + 26, top + 200, 216],
      [4, lx + 22, iy(3) + 11, 130],
      [5, lx - 34, iy(1) - 9, 56],
    ],
  })
}
export function alphabetIndexCover() {
  const x0 = 70,
    lx = 196
  return cover('Alphabet Index', [
    rect(x0, 8, 140, 84, 8, 'part'),
    ...[24, 40, 56, 72].map((y) => bar(x0 + 12, y, 62, 4)),
    ...[0, 1, 2, 3, 4].map((k) =>
      rect(lx, 14 + k * 15, 10, 12, 3, k === 1 ? 'part tintp' : 'thin dashed'),
    ),
    circle(lx - 22, 35, 12, 'part'),
  ])
}

// ════ Wheel Picker ═══════════════════════════════════════════════════════════════════════════
// Root two labelled columns of rows; the Indicator marks the middle row, whose Item is the value
export function wheelPickerDrawing() {
  const x0 = 100,
    w = 240,
    top = 92,
    row = 30,
    col = 104
  const columns = [x0 + 12, x0 + w - 12 - col]
  return frame({
    name: 'Wheel Picker',
    total: 5,
    scale: 1,
    parts: [
      ['Root', 'div · role=group'],
      ['ColumnLabel', 'div · names a column'],
      ['Column', 'div · role=listbox'],
      ['Item', 'div · role=option'],
      ['Indicator', 'aria-hidden'],
    ],
    body: [
      rect(x0, 44, w, top + row * 5 - 32, 6, 'part'),
      ...columns.flatMap((x) => [
        bar(x + col / 2 - 24, 62, 48, 5),
        rect(x, top, col, row * 5, 3, 'thin dashed'),
      ]),
      rect(x0 + 6, top + row * 2, w - 12, row, 0, 'part tintp'),
      ...columns.flatMap((x) =>
        [20, 30, 40, 30, 20].map((length, k) =>
          bar(x + col / 2 - length / 2, top + row * k + row / 2, length, 5, k === 2 ? 'bar dk' : 'bar'),
        ),
      ),
      dimH(x0, x0 + w, top + row * 5 + 40, top + row * 5 + 12, '240'),
    ],
    bals: [
      [1, x0 + w, 48],
      [2, columns[1] + col / 2 + 24, 62],
      [3, columns[1] + col, top + row],
      [4, columns[1] + col / 2 + 15, top + row * 3 + row / 2],
      [5, x0 + w - 6, top + row * 2 + row / 2],
    ],
  })
}
export function wheelPickerCover() {
  return cover('Wheel Picker', [
    rect(80, 8, 120, 84, 6, 'part'),
    rect(86, 42, 108, 16, 0, 'part tintp'),
    ...[0, 1].flatMap((column) =>
      [16, 24, 30, 24, 16].map((length, k) =>
        bar(110 + column * 60 - length / 2, 18 + 16 * k, length, 4, k === 2 ? 'bar dk' : 'bar'),
      ),
    ),
  ])
}

// ════ Repeater ═══════════════════════════════════════════════════════════════════════════════
// Root round the List of two rows, each an Item with its Handle, two fields, the MoveButtons and
// Remove; Add and Undo under the list
export function repeaterDrawing() {
  const x0 = 70,
    w = 270,
    x1 = x0 + w,
    top = 56,
    h = 58,
    rh = 66,
    ly = (i) => top + rh * i,
    bottom = top + rh * 2 - 8,
    by = bottom + 16
  const row = (k) => [
    rect(x0, ly(k), w, h, 6, 'part'),
    rect(x0 + 8, ly(k) + 20, 16, 18, 4, 'thin'),
    ...[0, 1].flatMap((i) => [
      bar(x0 + 34 + i * 84, ly(k) + 14, 30, 4),
      rect(x0 + 34 + i * 84, ly(k) + 24, 76, 20, 4, 'thin'),
    ]),
    rect(x1 - 62, ly(k) + 8, 22, 16, 3, 'thin'),
    rect(x1 - 36, ly(k) + 8, 22, 16, 3, 'thin'),
    rect(x1 - 62, ly(k) + 32, 48, 18, 4, 'part fw'),
  ]
  return frame({
    name: 'Repeater',
    total: 7,
    scale: 1,
    parts: [
      ['Root', 'div · status region'],
      ['List', 'ul · role list'],
      ['Item', 'li · role listitem'],
      ['Handle', 'button · aria-pressed'],
      ['MoveButton', 'to previous or next'],
      ['Remove', 'button'],
      ['Add, Undo', 'button'],
    ],
    body: [
      rect(x0 - 10, top - 18, w + 20, by + 26 - top + 24, 8, 'thin dashed'),
      rect(x0 - 4, top - 6, w + 8, bottom - top + 12, 6, 'thin dashed'),
      ...row(0),
      ...row(1),
      rect(x0, by, 64, 22, 4, 'part fw'),
      rect(x0 + 72, by, 64, 22, 4, 'thin'),
      text(x0, top - 24, 'name="lines" · lines.0.price', 'dim start', 6.5),
      text(x1 + 10, by + 40, '[data-removed] · [data-at-max]', 'dim end', 6.5),
    ],
    bals: [
      [1, x1 + 10, top - 14, 40],
      [2, x1 + 4, top - 3, 72],
      [3, x1, ly(1) + 6, 104],
      [4, x0 + 16, ly(0) + 29, 136],
      [5, x1 - 25, ly(0) + 16, 168],
      [6, x1 - 38, ly(1) + 41, 196],
      [7, x0 + 104, by + 11, 224],
    ],
  })
}
export function repeaterCover() {
  const x0 = 70,
    w = 140,
    h = 24
  return cover('Repeater', [
    ...[0, 1].flatMap((k) => [
      rect(x0, 8 + k * 30, w, h, 5, 'part'),
      bar(x0 + 10, 20 + k * 30, 40, 4),
      bar(x0 + 60, 20 + k * 30, 40, 4),
      rect(x0 + w - 24, 13 + k * 30, 16, 14, 3, 'thin'),
    ]),
    rect(x0, 70, 46, 18, 4, 'part fw'),
  ])
}

// ════ Availability Grid ══════════════════════════════════════════════════════════════════════
// Root around the Grid: a Caption, a header row of DayHeaders, rows of a TimeHeader and Cells with a
// painted rectangle, then the ActiveCell text and a Legend of five levels
export function availabilityGridDrawing() {
  const x0 = 84,
    top = 64,
    side = 52,
    cw = 58,
    ch = 24,
    days = 5,
    rows = 6,
    x1 = x0 + side + cw * days,
    by = top + 24,
    bottom = by + ch * rows
  const heads = [...Array(days).keys()].map((d) => bar(x0 + side + cw * d + 17, top + 12, 24, 4))
  const times = [...Array(rows).keys()].map((r) => bar(x0 + 14, by + ch * r + 12, 24, 4))
  const slots = [...Array(days * rows).keys()].map((i) => {
    const d = i % days,
      r = Math.floor(i / days)
    const painted = d >= 1 && d <= 2 && r >= 1 && r <= 3
    return rect(
      x0 + side + cw * d + 2,
      by + ch * r + 2,
      cw - 4,
      ch - 4,
      3,
      painted ? 'part tintp' : 'thin dashed',
    )
  })
  return frame({
    name: 'Availability Grid',
    total: 12,
    scale: 1,
    rowH: 13,
    parts: [
      ['Root', 'div · form'],
      ['Caption', 'names the grid'],
      ['Grid', 'table · grid'],
      ['GridHeader', 'thead'],
      ['GridBody', 'tbody'],
      ['GridRow', 'tr'],
      ['DayHeader', 'th · button'],
      ['TimeHeader', 'th · button'],
      ['Cell', 'td · gridcell'],
      ['ActiveCell', 'aria-hidden'],
      ['Legend', 'div'],
      ['LegendItem', 'data-level'],
    ],
    body: [
      rect(x0 - 8, 30, x1 - x0 + 16, bottom + 56 - 30, 8, 'thin dashed'),
      bar(x0, 46, 96, 5),
      rect(x0, top, x1 - x0, bottom - top, 4, 'part'),
      line(x0, by, x1, by),
      ...heads,
      ...times,
      ...slots,
      bar(x0, bottom + 32, 120, 4),
      ...[0, 1, 2, 3, 4].map((k) => rect(x1 - 92 + k * 19, bottom + 25, 14, 14, 3, 'part')),
    ],
    bals: [
      [x1 + 8, 34],
      [x0 + 96, 46],
      [x1, top + 2],
      [x0 + side + cw * 4 + 4, top + 6],
      [x1 - 6, by + ch * 1 + 4],
      [x1 - 8, by + ch * 2 + 12],
      [x0 + side + cw * 4 + 41, top + 12],
      [x0 + 26, by + ch * 3 + 12],
      [x0 + side + cw * 3 - 6, by + ch * 3 + 14],
      [x0 + 120, bottom + 32],
      [x1 - 92, bottom + 25],
      [x1 - 2, bottom + 32],
    ].map(([x, y], i) => [i + 1, x, y, 28 + i * 23]),
  })
}
export function availabilityGridCover() {
  const x0 = 80,
    top = 18,
    cw = 24,
    ch = 14
  return cover(
    'Availability Grid',
    [...Array(20).keys()].map((i) => {
      const d = i % 5,
        r = Math.floor(i / 5)
      const painted = d >= 1 && d <= 3 && r >= 1 && r <= 2
      return rect(x0 + cw * d + 1, top + ch * r + 4, cw - 2, ch - 2, 2, painted ? 'part tintp' : 'ink')
    }),
  )
}

export function searchHighlightDrawing() {
  const x0 = 60,
    w = 340,
    top = 112
  return frame({
    name: 'Search Highlight',
    total: 6,
    scale: 1,
    parts: [
      ['Root', 'div · data-searching'],
      ['Search', 'Search Field Root'],
      ['Count', 'div · aria-hidden'],
      ['Previous', 'button'],
      ['Next', 'button'],
      ['Content', 'div · ::highlight()'],
    ],
    body: [
      rect(x0, 40, 190, 30, 6, 'part'),
      bar(x0 + 14, 55, 60, 6),
      text(x0 + 228, 59, '2/3', 'val'),
      rect(x0 + 270, 42, 28, 26, 5, 'part'),
      rect(x0 + 306, 42, 28, 26, 5, 'part'),
      rect(x0, top, w, 150, 6, 'part'),
      bar(x0 + 16, top + 26, 200, 6),
      rect(x0 + 96, top + 20, 44, 12, 2, 'part tintp'),
      bar(x0 + 16, top + 56, 260, 6),
      bar(x0 + 16, top + 86, 170, 6),
      rect(x0 + 40, top + 78, 44, 16, 2, 'part fw'),
      bar(x0 + 16, top + 116, 230, 6),
      rect(x0 + 150, top + 110, 44, 12, 2, 'part tintp'),
      text(x0, 24, '[data-searching] · [data-no-results]', 'dim start'),
    ],
    bals: [
      [1, x0 + w, 30],
      [2, x0 + 190, 48],
      [3, x0 + 228, 68],
      [4, x0 + 284, 68],
      [5, x0 + 320, 68],
      [6, x0 + w, top + 40],
    ],
  })
}
export function searchHighlightCover() {
  return cover('Search Highlight', [
    rect(52, 12, 176, 76, 6, 'part'),
    bar(66, 28, 130, 4),
    rect(94, 22, 30, 12, 2, 'part tintp'),
    bar(66, 50, 148, 4),
    rect(130, 44, 30, 12, 2, 'part fw'),
    bar(66, 72, 112, 4),
    rect(72, 66, 30, 12, 2, 'part tintp'),
  ])
}

// ════ Inline Completion ══════════════════════════════════════════════════════════════════════
// Root around the Input, whose typed line ends at the caret; the Ghost continues it in the muted
// color and the Accept sits under the field
export function inlineCompletionDrawing() {
  const x0 = 90,
    w = 320,
    x1 = x0 + w,
    top = 90,
    y = top + 30,
    cx = x0 + 150
  return frame({
    name: 'Inline Completion',
    total: 4,
    scale: 1,
    parts: [
      ['Root', 'div · data-suggestion'],
      ['Input', 'textarea'],
      ['Ghost', 'div · aria-hidden'],
      ['Accept', 'button · touch'],
    ],
    body: [
      rect(x0 - 12, top - 12, w + 24, 148, 8, 'thin dashed'),
      rect(x0, top, w, 84, 6, 'part'),
      bar(x0 + 14, y, 130, 6, 'bar dk'),
      path(`M${f(cx)} ${f(y - 10)}V${f(y + 10)}`, 'caret'),
      rect(cx + 4, y - 11, 148, 22, 3, 'thin dashed'),
      bar(cx + 8, y, 136, 5),
      bar(x0 + 14, y + 24, 90, 5),
      rect(x1 - 74, top + 96, 74, 26, 6, 'part tintp'),
      bar(x1 - 57, top + 109, 40, 4),
      text(x0 - 12, top - 40, '--inline-completion-caret-x', 'dim start'),
      text(x0 - 12, top - 26, '[data-suggestion] · [data-pending]', 'dim start'),
      dimH(x0, x1, 268, top + 140, '320'),
    ],
    bals: [
      [1, x1 + 12, top - 6, 56],
      [2, x1, top + 66, 110],
      [3, cx + 152, y, 140],
      [4, x1, top + 109, 190],
    ],
  })
}
export function inlineCompletionCover() {
  return cover('Inline Completion', [
    rect(50, 24, 180, 52, 6, 'part'),
    bar(62, 42, 66, 5, 'bar dk'),
    path('M133 34V50', 'caret'),
    bar(138, 42, 76, 4),
    bar(62, 60, 52, 4),
  ])
}

// ════ Reasoning Disclosure ═══════════════════════════════════════════════════════════════════
// Root around the Trigger, which holds the Time, and the Panel with its scrolling Viewport; the
// Status follows, out of sight
export function reasoningDisclosureDrawing() {
  const x0 = 70,
    w = 270,
    x1 = x0 + w
  return frame({
    name: 'Reasoning Disclosure',
    total: 6,
    scale: 1,
    parts: [
      ['Root', 'div · data-status'],
      ['Trigger', 'button · aria-expanded'],
      ['Time', 'span · elapsed'],
      ['Panel', 'div · data-open'],
      ['Viewport', 'follows the end'],
      ['Status', 'polite, hidden'],
    ],
    body: [
      rect(x0 - 10, 34, w + 20, 258, 8, 'thin dashed'),
      rect(x0, 48, w, 36, 6, 'part'),
      bar(x0 + 14, 66, 70, 6, 'bar dk'),
      rect(x0 + 96, 58, 62, 16, 3, 'part tintp'),
      rect(x0, 92, w, 158, 6, 'part'),
      rect(x0 + 6, 98, w - 12, 146, 4, 'thin dashed'),
      rect(x1 - 16, 170, 5, 68, 2.5, 'thin'),
      ...[190, 140, 214, 168].map((length, k) => bar(x0 + 18, 124 + 32 * k, length, 5)),
      rect(x0, 260, w, 22, 4, 'thin dashed'),
      text(x0 - 10, 24, 'data-status="running"', 'dim start', 6.5),
    ],
    bals: [
      [1, x1 + 10, 38, 44],
      [2, x1, 56, 76],
      [3, x0 + 158, 66, 108],
      [4, x1, 100, 140],
      [5, x1 - 6, 190, 172],
      [6, x1, 271, 204],
    ],
  })
}
export function reasoningDisclosureCover() {
  const x0 = 70,
    w = 140
  return cover('Reasoning Disclosure', [
    rect(x0, 8, w, 22, 5, 'part'),
    bar(x0 + 10, 19, 46, 4, 'bar dk'),
    bar(x0 + 62, 19, 24, 4),
    rect(x0, 36, w, 56, 5, 'part'),
    ...[110, 80, 120].flatMap((length, k) => [bar(x0 + 10, 50 + 14 * k, length, 4)]),
  ])
}

// ── Token Field: one box of text with two tokens inside it, the caret after the second one and the
// list that opens at it ────────────────────────────────────────────────────────────────────────
export function tokenFieldDrawing() {
  return frame({
    name: 'Token Field',
    total: 6,
    scale: 2,
    parts: [
      ['Input', 'div · plaintext editing'],
      ['token', 'span · data-token'],
      ['Positioner', 'at the caret'],
      ['Popup', 'div'],
      ['List', 'role listbox'],
      ['Item', 'role option'],
    ],
    body: [
      rect(40, 56, 380, 72, 4, 'part'),
      bar(54, 80, 44, 5, 'bar'),
      rect(106, 70, 70, 20, 3, 'part tintp'),
      bar(116, 80, 50, 5, 'bar'),
      bar(184, 80, 60, 5, 'bar'),
      rect(252, 70, 90, 20, 3, 'part tintp'),
      bar(262, 80, 70, 5, 'bar'),
      line(348, 70, 348, 90, 'thin'),
      bar(54, 108, 120, 5, 'bar'),
      rect(264, 144, 150, 96, 4, 'part'),
      rect(270, 150, 138, 84, 3, 'thin dashed'),
      rect(276, 156, 126, 22, 2, 'part tintp'),
      bar(284, 167, 70, 5, 'bar'),
      bar(284, 193, 58, 5, 'bar'),
      bar(284, 217, 80, 5, 'bar'),
      line(348, 92, 348, 144, 'thin dashed'),
      text(40, 46, '[data-empty] · [data-trigger]', 'dim start', 6.5),
      dimH(40, 420, 270, 248, '380'),
    ],
    bals: [
      [1, 400, 62],
      [2, 328, 74],
      [3, 414, 144],
      [4, 414, 190],
      [5, 408, 212],
      [6, 402, 167],
    ],
  })
}
export function tokenFieldCover() {
  return cover('Token Field', [
    rect(50, 28, 180, 44, 3, 'part'),
    bar(60, 50, 24, 4, 'bar'),
    rect(90, 42, 44, 16, 3, 'part tintp'),
    bar(98, 50, 28, 4, 'bar'),
    bar(140, 50, 26, 4, 'bar'),
    rect(172, 42, 38, 16, 3, 'part tintp'),
    bar(179, 50, 24, 4, 'bar'),
    line(215, 41, 215, 59, 'thin'),
  ])
}

// ════ Rolling Number ═════════════════════════════════════════════════════════════════════════
// Root one line: a currency sign, then digit boxes of the run; the last box is rolling, its old
// glyph leaving upwards and the new one entering from below
export function rollingNumberDrawing() {
  const x0 = 100,
    w = 46,
    gap = 6,
    top = 120,
    h = 76,
    x = (k) => x0 + k * (w + gap),
    mid = top + h / 2,
    glyph = (cx, cy, t, cls = 'glyph') =>
      `<text class="${cls}" x="${f(cx)}" y="${f(cy + 11)}" style="font-size:32px">${t}</text>`
  return frame({
    name: 'Rolling Number',
    total: 7,
    scale: 1,
    parts: [
      ['Root', 'span · data-changing'],
      ['Value', 'the text · hidden'],
      ['Display', 'aria-hidden · ltr'],
      ['Number', 'bdi · digit run'],
      ['Digit', 'clips its glyphs'],
      ['Glyph', 'data-ending-style'],
      ['Status', 'only with announce'],
    ],
    body: [
      rect(x0 - 12, 56, x(5) - x0 + 18, 28, 4, 'thin dashed'),
      text(x0, 74, '$1,285', 'dim start'),
      rect(x0 - 12, top - 14, x(5) - x0 + 18, h + 28, 6, 'part'),
      rect(x(1) - 3, top - 6, x(5) - x(1), h + 12, 4, 'thin dashed'),
      glyph(x(0) + w / 2, mid, '$'),
      ...[1, 2, 3].map((k) => rect(x(k), top, w, h, 4, 'ink')),
      ...['1', '2', '8'].map((t, k) => glyph(x(k + 1) + w / 2, mid, t)),
      rect(x(4), top, w, h, 4, 'part tintp'),
      glyph(x(4) + w / 2, top + 20, '4'),
      glyph(x(4) + w / 2, top + h - 20, '5'),
      rect(x0 - 12, 232, x(5) - x0 + 18, 28, 4, 'thin dashed'),
      text(x0, 250, 'role="status"', 'dim start'),
    ],
    bals: [
      [1, x(5) + 6, top - 8, 46],
      [2, x(5) + 6, 70],
      [3, x(5) + 6, top + 8, 106],
      [4, x(5) - 3, top + h + 6, 196],
      [5, x(4) + w, mid - 10, 136],
      [6, x(4) + w / 2 + 9, top + h - 20, 166],
      [7, x(5) + 6, 246],
    ],
  })
}
export function rollingNumberCover() {
  const box = (k) => 68 + k * 38
  return cover('Rolling Number', [
    ...[0, 1, 2].map((k) => rect(box(k), 22, 32, 56, 4, 'part')),
    rect(box(3), 22, 32, 56, 4, 'part tintp'),
    ...['1', '2', '8'].map(
      (t, k) =>
        `<text class="glyph" x="${box(k) + 16}" y="59" style="font-size:26px">${t}</text>`,
    ),
    `<text class="glyph" x="${box(3) + 16}" y="42" style="font-size:22px">4</text>`,
    `<text class="glyph" x="${box(3) + 16}" y="74" style="font-size:22px">5</text>`,
  ])
}

// ════ Message Thread ═════════════════════════════════════════════════════════════════════════
// The Viewport of a conversation: a day heading, a message with its author, time and body, the
// UnreadMarker, a reply with its Branches, and JumpToEnd and the Status after it
export function messageThreadDrawing() {
  const x0 = 70,
    w = 270,
    x1 = x0 + w
  return frame({
    name: 'Message Thread',
    total: 8,
    scale: 1,
    parts: [
      ['Root', 'div · data-following'],
      ['Viewport', 'role log · scroller'],
      ['DateSeparator', 'h3'],
      ['Message', 'article · tab stop'],
      ['UnreadMarker', 'opens here'],
      ['Branches', 'role group'],
      ['JumpToEnd', 'button · data-count'],
      ['Status', 'polite, hidden'],
    ],
    body: [
      rect(x0 - 10, 30, w + 20, 262, 8, 'thin dashed'),
      rect(x0, 46, w, 206, 8, 'part'),
      bar(x0 + 105, 60, 60, 4),
      rect(x0 + 8, 72, 190, 48, 5, 'part'),
      bar(x0 + 18, 84, 40, 4, 'bar dk'),
      bar(x0 + 66, 84, 26, 3),
      bar(x0 + 18, 104, 150, 5),
      rect(x0 + 8, 134, w - 16, 1, 0, 'thin'),
      bar(x0 + 105, 143, 60, 3),
      rect(x0 + 8, 154, 220, 76, 5, 'part'),
      bar(x0 + 18, 166, 40, 4, 'bar dk'),
      bar(x0 + 18, 186, 180, 5),
      rect(x0 + 18, 200, 80, 20, 4, 'thin'),
      text(x0 + 40, 213, '‹ 2 / 3 ›', 'dim start', 7),
      rect(x0 + 80, 236, 110, 26, 13, 'part tintp'),
      bar(x0 + 105, 249, 60, 5, 'bar dk'),
      rect(x0, 268, w, 18, 4, 'thin dashed'),
      text(x0 - 10, 22, 'data-unread', 'dim start', 6.5),
      text(x0, 304, 'aria-live="off" · tabindex 0', 'dim start', 6.5),
    ],
    bals: [
      [1, x1 + 10, 34, 40],
      [2, x1, 50, 68],
      [3, x0 + 170, 60, 96],
      [4, x0 + 198, 90, 124],
      [5, x1 - 8, 134, 152],
      [6, x0 + 98, 210, 180],
      [7, x0 + 190, 249, 208],
      [8, x1, 277, 236],
    ],
  })
}
export function messageThreadCover() {
  const x0 = 70,
    w = 140
  return cover('Message Thread', [
    rect(x0, 8, w, 84, 6, 'part'),
    bar(x0 + 50, 18, 40, 3),
    rect(x0 + 8, 26, 90, 18, 4, 'part'),
    bar(x0 + 16, 35, 66, 4),
    rect(x0 + 8, 50, w - 16, 1, 0, 'thin'),
    rect(x0 + 42, 58, 90, 18, 4, 'part tintp'),
    bar(x0 + 50, 67, 60, 4, 'bar dk'),
    bar(x0 + 10, 84, 30, 3),
  ])
}

// ════ Payment Card ═══════════════════════════════════════════════════════════════════════════
// Root holding the Number with its Brand under it, then the Expiry and the Cvc side by side
export function paymentCardDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 36 * S,
    x0 = 72,
    x1 = x0 + w,
    size = 15,
    half = (w - 12) / 2,
    ex = x0 + half + 12,
    top = 76,
    row = top + 104
  const field = (x, y, width, value) => [
    box(x, y, width, h, 6, 'part'),
    text(x + 12, y + 5.5, value, 'val st', size),
  ]
  return frame({
    name: 'Payment Card',
    total: 5,
    scale: S,
    parts: [
      ['Root', 'div · data-brand'],
      ['Number', 'input · cc-number'],
      ['Brand', 'span · brand name'],
      ['Expiry', 'input · cc-exp'],
      ['Cvc', 'input · cc-csc'],
    ],
    body: [
      rect(x0 - 10, top - h / 2 - 12, w + 20, row - top + h + 24, 6, 'thin dashed'),
      ...field(x0, top, w, '4111 1111 1111 1111'),
      text(x0, top + h / 2 + 18, 'Visa', 'dim start'),
      ...field(x0, row, half, '12/29'),
      ...field(ex, row, half, '123'),
      dimH(x0, x1, row + h / 2 + 34, row + h / 2 + 12, '240'),
    ],
    bals: [
      [1, x1 + 10, top - h / 2],
      [2, x1, top],
      [3, x0 + 34, top + h / 2 + 14],
      [4, x0 + half, row],
      [5, x1, row],
    ],
  })
}
export function paymentCardCover() {
  const h = 26,
    x0 = 50,
    w = 180,
    half = (w - 8) / 2
  return cover('Payment Card', [
    box(x0, 33, w, h, 6, 'part'),
    text(x0 + 10, 37.5, '4111 1111 1111 1111', 'val st', 12),
    box(x0, 69, half, h, 6, 'part'),
    text(x0 + 10, 73.5, '12/29', 'val st', 12),
    box(x0 + half + 8, 69, half, h, 6, 'part'),
    text(x0 + half + 18, 73.5, '123', 'val st', 12),
  ])
}

// ════ Camera Capture ═════════════════════════════════════════════════════════════════════════
// Root a column: the picture (Video, the Preview over it, the ErrorMessage inside), then a row of
// triggers and the DeviceSelect
export function cameraCaptureDrawing() {
  const S = 1.4,
    w = 220 * S,
    x0 = 90,
    x1 = x0 + w,
    top = 52,
    h = 150,
    by = top + h + 14,
    bw = 62
  return frame({
    name: 'Camera Capture',
    rowH: 16,
    total: 10,
    scale: S,
    parts: [
      ['Root', 'group'],
      ['Video', 'video · muted'],
      ['Preview', 'img · the photo'],
      ['ErrorMessage', 'why and what next'],
      ['StartTrigger', 'button'],
      ['CaptureTrigger', 'button'],
      ['RetakeTrigger', 'button'],
      ['ConfirmTrigger', 'button'],
      ['StopTrigger', 'button'],
      ['DeviceSelect', 'select'],
    ],
    body: [
      rect(x0 - 8, top - 8, w + 16, h + 96, 6, 'thin dashed'),
      rect(x0, top, w, h, 4, 'part'),
      rect(x0 + 10, top + 10, w - 20, h - 20, 3, 'thin dashed'),
      circle(x0 + w / 2, top + 58, 18, 'ink'),
      rect(x0 + w / 2 - 38, top + 84, 76, 36, 18, 'ink'),
      bar(x0 + 24, top + h - 24, 90, 4),
      ...[0, 1, 2].map((k) => rect(x0 + k * (bw + 8), by, bw, 24, 3, k === 0 ? 'part tintp' : 'part')),
      ...[0, 1].map((k) => rect(x0 + k * (bw + 8), by + 32, bw, 24, 3, 'part')),
      rect(x0 + 2 * (bw + 8), by + 32, x1 - x0 - 2 * (bw + 8), 24, 3, 'part'),
      text(x0, top - 22, '--camera-capture-aspect-ratio', 'dim start'),
      dimH(x0, x1, by + 88, by + 60, '308'),
    ],
    bals: [
      [1, x1 + 8, top - 2, 40],
      [2, x1, top + 24, 72],
      [3, x1 - 10, top + 56, 104],
      [4, x0 + 114, top + h - 22, 136],
      [5, x0 + bw / 2, by + 12, 168],
      [6, x0 + bw + 8 + bw / 2, by + 12, 188],
      [7, x0 + 2 * (bw + 8) + bw, by + 12, 208],
      [8, x0 + bw / 2, by + 44, 228],
      [9, x0 + bw + 8 + bw / 2, by + 44, 248],
      [10, x1, by + 44, 268],
    ],
  })
}
export function cameraCaptureCover() {
  const x0 = 60,
    top = 10,
    w = 160,
    h = 60
  return cover('Camera Capture', [
    rect(x0, top, w, h, 6, 'part'),
    circle(x0 + w / 2, top + 24, 10, 'ink'),
    rect(x0 + w / 2 - 22, top + 38, 44, 20, 10, 'ink'),
    circle(x0 + w / 2, top + h + 14, 8, 'part fw'),
  ])
}

// ════ Animated Image ═════════════════════════════════════════════════════════════════════════
// Root a box: the img, the canvas of its first frame over it and the PlayControl on the corner
export function animatedImageDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 120 * S,
    x0 = 70,
    x1 = x0 + w,
    top = 80,
    cx = x1 - 30,
    cy = top + h - 30
  return frame({
    name: 'Animated Image',
    total: 4,
    scale: S,
    parts: [
      ['Root', 'div · data-playing'],
      ['PlayControl', 'button · before'],
      ['Image', 'img · your alt'],
      ['Still', 'canvas · aria-hidden'],
    ],
    body: [
      rect(x0, top, w, h, 8, 'part'),
      rect(x0 + 8, top + 8, w - 16, h - 16, 4, 'thin dashed'),
      circle(x0 + 90, top + 76, 26, 'part tintp'),
      circle(x0 + 150, top + 58, 26, 'thin dashed'),
      circle(cx, cy, 18, 'part fw'),
      path(`M${f(cx - 6)} ${f(cy - 8)}V${f(cy + 8)}M${f(cx + 6)} ${f(cy - 8)}V${f(cy + 8)}`, 'ink'),
      text(x0, top - 14, '[data-playing] · [data-reduced-motion]', 'dim start'),
      dimH(x0, x1, top + h + 24, top + h + 4, '336'),
    ],
    bals: [
      [1, x1, top + 12],
      [2, cx + 18, cy],
      [3, x0 + 116, top + 76],
      [4, x0 + 176, top + 58],
    ],
  })
}
export function animatedImageCover() {
  return cover('Animated Image', [
    rect(70, 14, 140, 72, 8, 'part'),
    circle(120, 54, 16, 'part tintp'),
    circle(156, 44, 16, 'thin dashed'),
    circle(192, 68, 11, 'part fw'),
    path('M188 63V73M196 63V73', 'ink'),
  ])
}

// ════ List Detail ════════════════════════════════════════════════════════════════════════════
// Root the pair side by side: the List with its Items, the second one open, and the Detail with
// Back, Title and Empty
export function listDetailDrawing() {
  const x0 = 84,
    w = 336,
    x1 = x0 + w,
    top = 80,
    h = 160,
    split = x0 + 120,
    iy = (k) => top + 14 + k * 36
  return frame({
    name: 'List Detail',
    total: 7,
    scale: 1,
    parts: [
      ['Root', 'div · data-view'],
      ['List', 'div'],
      ['Item', 'button · aria-current'],
      ['Detail', 'div · aria-labelledby'],
      ['Back', 'button · hidden when wide'],
      ['Title', 'h2 · focus target'],
      ['Empty', 'div · while null'],
    ],
    body: [
      rect(x0, top, w, h, 6, 'part'),
      rect(x0 + 8, top + 8, 104, h - 16, 4, 'thin dashed'),
      ...[0, 1, 2].flatMap((k) => [
        rect(x0 + 14, iy(k), 92, 28, 3, k === 1 ? 'part tintp' : 'ink'),
        bar(x0 + 22, iy(k) + 8, 44, 4),
        bar(x0 + 22, iy(k) + 17, 68, 3),
      ]),
      rect(split, top + 8, x1 - split - 8, h - 16, 4, 'thin dashed'),
      rect(split + 12, top + 18, 44, 18, 3, 'thin dashed'),
      bar(split + 12, top + 50, 110, 8),
      bar(split + 12, top + 72, 168, 4),
      bar(split + 12, top + 86, 140, 4),
      rect(split + 12, top + 106, 180, 34, 3, 'thin dashed'),
      text(x0, top - 14, '[data-view] · [data-stacked]', 'dim start'),
      dimH(x0, x1, top + h + 24, top + h + 4, '336'),
    ],
    bals: [
      [1, x1, top + 4],
      [2, x0 + 108, top + h - 14],
      [3, x0 + 106, iy(1) + 14],
      [4, x1 - 8, top + h - 14],
      [5, split + 56, top + 24],
      [6, split + 122, top + 54],
      [7, split + 192, top + 122],
    ],
  })
}
export function listDetailCover() {
  return cover('List Detail', [
    rect(50, 16, 180, 68, 6, 'part'),
    bar(62, 28, 40, 4),
    rect(58, 40, 52, 14, 3, 'part tintp'),
    bar(62, 64, 36, 4),
    path('M118 16V84', 'thin'),
    bar(132, 32, 56, 6),
    bar(132, 50, 84, 4),
    bar(132, 62, 66, 4),
  ])
}

// ════ Zoomable View ══════════════════════════════════════════════════════════════════════════
// the Viewport clipping a zoomed Content, with the buttons and the Value in a row under it
export function zoomableViewDrawing() {
  const S = 1.4,
    w = 240 * S,
    h = 120 * S,
    x0 = 70,
    x1 = x0 + w,
    top = 40,
    row = top + h + 30,
    b = 30,
    at = (i) => x0 + i * (b + 8)
  return frame({
    name: 'Zoomable View',
    total: 8,
    scale: S,
    parts: [
      ['Root', 'status · instructions'],
      ['Viewport', 'role group · clips'],
      ['Content', 'transform from vars'],
      ['ZoomIn', 'button'],
      ['ZoomOut', 'button'],
      ['Reset', 'button'],
      ['Pan', 'button · direction'],
      ['Value', 'span · 200%'],
    ],
    body: [
      rect(x0 - 8, top - 8, w + 16, h + 66, 6, 'thin dashed'),
      rect(x0 - 2, top + 8, w + 30, h + 2, 4, 'thin dashed'),
      rect(x0, top, w, h, 6, 'part'),
      rect(x0 + 40, top + 24, 110, 66, 4, 'part tintp'),
      circle(x0 + 196, top + 78, 26, 'part muted'),
      rect(at(0), row - b / 2, b, b, 6, 'part'),
      minus(at(0) + b / 2, row, 6, 'ink'),
      text(at(1) + b / 2, row + 4, '200%', 'val', 12),
      rect(at(2), row - b / 2, b, b, 6, 'part'),
      plus(at(2) + b / 2, row, 6, 'ink'),
      rect(at(3), row - b / 2, b, b, 6, 'part'),
      text(at(3) + b / 2, row + 4, 'Fit', 'val', 11),
      rect(at(4), row - b / 2, b, b, 6, 'part'),
      text(at(4) + b / 2, row + 5, '→', 'val', 14),
      text(x0, top - 14, '--zoomable-view-zoom · pan-x · pan-y', 'dim start'),
    ],
    bals: [
      [1, x1 + 8, top - 8],
      [2, x1, top + 40],
      [3, x0 + 196, top + 78],
      [4, at(2) + b - 4, row - b / 2 + 4, row - 64],
      [5, at(0) + 4, row + b / 2 - 4, row + 44],
      [6, at(3) + b - 4, row + b / 2 - 4, row + 22],
      [7, at(4) + b, row],
      [8, at(1) + b / 2, row - 10, row - 36],
    ],
  })
}
export function zoomableViewCover() {
  const x0 = 70,
    top = 12,
    w = 140,
    h = 76
  return cover('Zoomable View', [
    rect(x0, top, w, h, 6, 'part'),
    rect(x0 + 24, top + 16, 56, 34, 4, 'part tintp'),
    circle(x0 + 106, top + 50, 14, 'part muted'),
    rect(x0 + w - 22, top + h - 40, 16, 16, 4, 'part'),
    plus(x0 + w - 14, top + h - 32, 4, 'ink'),
    rect(x0 + w - 22, top + h - 22, 16, 16, 4, 'part'),
    minus(x0 + w - 14, top + h - 14, 4, 'ink'),
  ])
}

// ════ Table of Contents ══════════════════════════════════════════════════════════════════════
// The Root beside the page it follows: a List of four Items, the second holding a nested List, each
// with a Link; the second is current, its bar in the accent
export function tableOfContentsDrawing() {
  const x0 = 100,
    w = 150,
    top = 76,
    rows = [0, 0, 1, 1, 0]
  const y = (k) => top + 22 + k * 34
  return frame({
    name: 'Table of Contents',
    total: 4,
    scale: 1,
    parts: [
      ['Root', 'nav · named'],
      ['List', 'ul · nests'],
      ['Item', 'li · data-active'],
      ['Link', 'a · aria-current'],
    ],
    body: [
      rect(x0, top, w, 180, 6, 'part'),
      rect(x0 + 8, top + 8, w - 16, 164, 4, 'thin dashed'),
      ...rows.flatMap((depth, k) => [
        rect(x0 + 16 + depth * 16, y(k) - 11, w - 32 - depth * 16, 22, 3, 'thin dashed'),
        rect(x0 + 16 + depth * 16, y(k) - 11, 2.5, 22, 1, k === 1 ? 'part fw' : 'bar'),
        bar(x0 + 26 + depth * 16, y(k), 72 - depth * 14, k === 1 ? 5 : 4, k === 1 ? 'bar dk' : 'bar'),
      ]),
      rect(x0 + w + 30, top, 120, 180, 4, 'thin'),
      ...[0, 1, 2, 3, 4, 5, 6].map((k) => bar(x0 + w + 44, top + 24 + k * 22, k % 3 ? 92 : 56, 4)),
      text(x0, top - 14, '[data-active] · aria-current="location"', 'dim start'),
      dimH(x0, x0 + w, top + 204, top + 184, '150'),
    ],
    bals: [
      [1, x0 + w, top + 10],
      [2, x0 + w - 8, y(0) + 17],
      [3, x0 + w - 16, y(1)],
      [4, x0 + 98, y(2)],
    ],
  })
}
export function tableOfContentsCover() {
  const rows = [0, 0, 1, 0]
  return cover('Table of Contents', [
    rect(52, 14, 80, 72, 4, 'part'),
    ...rows.flatMap((depth, k) => [
      rect(60 + depth * 10, 22 + k * 15, 2, 11, 1, k === 1 ? 'part fw' : 'bar'),
      bar(68 + depth * 10, 27.5 + k * 15, 46 - depth * 10, k === 1 ? 4 : 3, k === 1 ? 'bar dk' : 'bar'),
    ]),
    rect(146, 14, 82, 72, 4, 'thin'),
    ...[0, 1, 2, 3].map((k) => bar(156, 27 + k * 16, k % 2 ? 62 : 44, 3)),
  ])
}

// ════ Truncated Text ═════════════════════════════════════════════════════════════════════════
// Text a single line cut at the end in its box, the Popup above it with the whole string
export function truncatedTextDrawing() {
  const x0 = 120,
    x1 = 310,
    ty = 214,
    h = 34,
    pt = 92,
    pb = 140,
    cx = (x0 + x1) / 2
  return frame({
    name: 'Truncated Text',
    total: 6,
    scale: 1,
    parts: [
      ['Arrow', 'points at the text'],
      ['Popup', 'aria-hidden'],
      ['Positioner', 'sideOffset 8'],
      ['Portal', 'document.body'],
      ['Text', 'span · data-truncated'],
      ['Root', 'no element'],
    ],
    body: [
      vline(cx, 56, 272, 'axis'),
      rect(x0 - 34, pt - 30, x1 - x0 + 68, pb - pt + 40, 3, 'thin dashed'),
      rect(x0 - 24, pt - 8, x1 - x0 + 48, pb - pt + 16, 3, 'thin dashed'),
      rect(x0 - 16, pt, x1 - x0 + 32, pb - pt, 8, 'part fw'),
      bar(x0 - 2, pt + 17, x1 - x0 + 4, 6, 'bar w'),
      bar(x0 + 30, pt + 32, x1 - x0 - 60, 6, 'bar w'),
      arrow(cx, pb, 'down', 7, true),
      rect(x0, ty, x1 - x0, h, 3, 'part'),
      bar(x0 + 10, ty + h / 2, x1 - x0 - 48, 6, 'bar dk'),
      text(x1 - 20, ty + h / 2 + 4, '…', 'glyph', 16),
      dimH(x0, x1, ty + h + 30, ty + h + 4, '190'),
    ],
    bals: [
      [1, cx + 4, pb + 4, pb + 18],
      [2, x1 + 16, pt + 24],
      [3, x1 + 24, pt - 6, pt - 4],
      [4, x1 + 34, pt - 28, pt - 36],
      [5, x1, ty + h / 2],
      [6, x1 + 2, ty + h + 30, 270],
    ],
  })
}
export function truncatedTextCover() {
  return cover('Truncated Text', [
    rect(62, 10, 156, 34, 6, 'part fw'),
    bar(74, 22, 132, 4.5, 'bar w'),
    bar(96, 33, 88, 4.5, 'bar w'),
    arrow(140, 44, 'down', 6, true),
    rect(80, 62, 120, 24, 3, 'part'),
    bar(88, 74, 86, 5, 'bar dk'),
    text(188, 78, '…', 'glyph', 14),
  ])
}

// ════ Citation ═══════════════════════════════════════════════════════════════════════════════
// A line of text with a marker, the popup of the marker above it with a title, a page and the
// pager, and the ordered list under the text with an entry and its back link
export function citationDrawing() {
  const x0 = 110,
    x1 = 370,
    pt = 44,
    pb = 150,
    y = 188,
    mx = 280,
    ly = 242
  return frame({
    name: 'Citation',
    total: 18,
    scale: 1,
    parts: [
      ['Trigger', 'button · data-count'],
      ['Popup', 'role="dialog"'],
      ['Page', 'div · data-active'],
      ['Previous', 'aria-disabled at an end'],
      ['Status', 'role="status"'],
      ['ListItem', 'li · value'],
      ['BackLink', 'a'],
    ],
    body: [
      rect(x0, pt, x1 - x0, pb - pt, 8, 'part'),
      bar(x0 + 16, pt + 16, 90, 7, 'bar dk'),
      rect(x0 + 10, pt + 32, x1 - x0 - 20, 36, 4, 'thin dashed'),
      bar(x0 + 18, pt + 40, 180, 5),
      bar(x0 + 18, pt + 54, 140, 5),
      rect(x0 + 16, pb - 28, 20, 18, 4, 'ink'),
      rect(x0 + 40, pb - 28, 20, 18, 4, 'ink'),
      bar(x0 + 72, pb - 21, 36, 5),
      arrow(mx, pb, 'down'),
      bar(x0, y, mx - x0 - 18, 6),
      box(mx - 11, y - 12, 22, 18, 4, 'part tintp'),
      bar(mx + 18, y, x1 - mx - 18, 6),
      line(x0, ly - 18, x1, ly - 18, 'thin'),
      circle(x0 + 6, ly + 3, 3, 'ink'),
      bar(x0 + 20, ly, 150, 6),
      text(x0 + 190, ly + 7, '↩', 'dim'),
    ],
    bals: [
      [1, mx + 11, y - 8, y - 22],
      [2, x1, pt + 14],
      [3, x1 - 10, pt + 52],
      [4, x0 + 26, pb - 19],
      [5, x0 + 108, pb - 19],
      [6, x0 + 20, ly + 3, ly + 20],
      [7, x0 + 194, ly + 4],
    ],
  })
}
export function citationCover() {
  return cover('Citation', [
    rect(70, 12, 140, 44, 6, 'part'),
    bar(82, 22, 50, 5, 'bar dk'),
    bar(82, 34, 110, 3.5),
    bar(82, 43, 84, 3.5),
    arrow(166, 56, 'down', 6),
    bar(60, 76, 94, 4),
    box(158, 68, 16, 14, 3, 'part tintp'),
    bar(178, 76, 40, 4),
    bar(60, 90, 120, 3.5),
  ])
}
