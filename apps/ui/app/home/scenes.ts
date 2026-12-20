import type { Copy } from './copy'
import { cutsPath, doughPath, LOAVES } from './loaf'

/** The twelve stations' drawings, SVG of 1200 by 420 with the belt's top at 360. A `data-a` group is moved by shift.ts. */

const NAVY = '#14213d'
const BLUE = '#1c2f57'
const INK = '#0c1529'
const GOLD = '#d88a2d'
const RED = '#b8321a'
const CRUST = '#8a4614'
const CRUMB = '#fbe9c6'
const STEEL = '#c8d3e6'
const WHITE = '#fff'

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0, more = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const line = (d: string, stroke: string, width = 6) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`
const text = (x: number, y: number, value: string, fill: string, size = 22, more = '') =>
  `<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="700" ${more}>${value}</text>`
const group = (id: string, body: string) => `<g data-a="${id}">${body}</g>`
const each = <T>(items: readonly T[], draw: (item: T, i: number) => string) =>
  items.map(draw).join('')
const times = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('')
const around = (x: number, y: number, r: number, turn: number) => [
  Math.round((x + r * Math.cos(turn)) * 10) / 10,
  Math.round((y + r * Math.sin(turn)) * 10) / 10,
]

const bread = (x: number, y: number, w: number, fill = '#c9772a') =>
  `<g transform="translate(${x} ${y})">${shape(doughPath(w, w * 0.82), fill)}${line(cutsPath(w, w * 0.82), '#f7d79b', Math.round(w * 0.9) / 10)}</g>`
const plate = (x: number, y: number, w: number, label: string) =>
  rect(x - w / 2, y - 22, w, 34, WHITE, 5) +
  rect(x - w / 2 + 3, y - 19, w - 6, 28, BLUE, 3) +
  text(x, y + 3, label, WHITE, 24)

const SKY = [
  '#070d1d',
  '#0b1530',
  '#122046',
  '#20305f',
  '#454a82',
  '#8a5f86',
  '#d98a72',
  '#f2b56f',
  '#f5cf8c',
  '#bfe0f2',
  '#a9d8f2',
  '#8fccef',
]

const sky = (i: number) =>
  i < 5
    ? circle(160 + i * 14, 100 - i * 4, 16, '#f4efdc') + circle(168 + i * 14, 95 - i * 4, 14, SKY[i])
    : `<clipPath id="bk-window-${i}"><rect x="120" y="50" width="130" height="160"/></clipPath><g clip-path="url(#bk-window-${i})">${circle(185, 215 - (i - 5) * 20, 26, i < 9 ? '#ffd166' : '#fff3c4')}</g>`

const wallWindow = (i: number) =>
  rect(110, 40, 150, 180, WHITE, 8) +
  rect(120, 50, 130, 160, SKY[i], 3) +
  sky(i) +
  line('M185 50 V210 M120 130 H250', WHITE)

function clock(time: string) {
  const [h, m] = time.split(':').map(Number)
  const hand = (degrees: number, length: number) =>
    `M1030 120 L${around(1030, 120, length, ((degrees - 90) * Math.PI) / 180).join(' ')}`
  return (
    circle(1030, 120, 66, INK) +
    circle(1030, 120, 58, WHITE) +
    times(4, (i) => {
      const [x, y] = around(1030, 120, 46, (i * Math.PI) / 2)
      return circle(x, y, 4, INK)
    }) +
    line(hand((h % 12) * 30 + m / 2, 28), INK, 8) +
    line(hand(m * 6, 42), INK, 5) +
    circle(1030, 120, 6, RED)
  )
}

type Labels = Copy['scenes']

const DUST = [
  [548, 170],
  [574, 210],
  [601, 160],
  [628, 196],
  [655, 176],
  [560, 256],
  [590, 240],
  [612, 280],
  [640, 250],
  [579, 296],
  [664, 228],
  [536, 212],
  [622, 226],
  [650, 292],
]

const BREADS: [string, (x: number) => string][] = [
  [
    'React',
    (x) =>
      circle(x, 150, 28, GOLD) +
      circle(x, 150, 11, NAVY) +
      times(6, (i) => {
        const [a, b] = around(x, 150, 20, i)
        return circle(a, b, 2.4, CRUMB)
      }),
  ],
  [
    'Vue',
    (x) =>
      shape(`M${x - 32} 150 Q${x} 118 ${x + 32} 150 Q${x} 182 ${x - 32} 150Z`, GOLD) +
      shape(`M${x - 18} 150 Q${x} 134 ${x + 18} 150 Q${x} 166 ${x - 18} 150Z`, '#f4c04e'),
  ],
  ['Svelte', (x) => bread(x, 178, 30)],
  [
    'Solid',
    (x) =>
      `<g transform="rotate(-50 ${x} 150)">${rect(x - 34, 138, 68, 24, GOLD, 12)}${line(`M${x - 16} 144 l8 12 M${x} 144 l8 12 M${x + 14} 144 l6 10`, '#f7d79b', 4)}</g>`,
  ],
  [
    'Preact',
    (x) =>
      shape(
        `M${x - 32} 170 Q${x - 34} 126 ${x} 126 Q${x + 34} 126 ${x + 32} 170 L${x + 16} 164 Q${x} 148 ${x - 16} 164Z`,
        GOLD,
      ) + line(`M${x - 14} 130 L${x - 18} 158 M${x + 14} 130 L${x + 18} 158`, '#a65f1b', 4),
  ],
  [
    'Angular',
    (x) =>
      `<ellipse cx="${x}" cy="152" rx="32" ry="24" fill="${GOLD}"/>` +
      line(`M${x - 18} 142 l36 20 M${x - 18} 162 l36 -20`, '#f7d79b', 4),
  ],
  ['HTML', (x) => rect(x - 28, 126, 56, 50, GOLD, 12) + rect(x - 20, 134, 40, 36, CRUMB, 6)],
]

const STATIONS: ((t: Labels) => string)[] = [
  (t) =>
    shape('M330 360 L322 170 Q330 150 350 146 H486 Q506 150 514 170 L506 360Z', '#f4ead2') +
    shape('M350 146 Q418 168 486 146 L492 120 Q418 138 344 120Z', '#e2d2ae') +
    rect(346, 186, 144, 142, BLUE, 6) +
    text(418, 222, 'hamur', WHITE, 30) +
    text(418, 274, '0', GOLD, 56) +
    text(418, 306, t.dependencies, WHITE, 20) +
    rect(700, 250, 160, 110, WHITE, 8) +
    rect(690, 232, 180, 20, STEEL, 6) +
    rect(722, 276, 116, 50, INK, 5) +
    text(780, 311, '0.00', '#ffd166', 32) +
    group('dust', each(DUST, ([x, y], i) => circle(x, y, 3 + (i % 3), '#f7efdf'))),
  (t) =>
    rect(760, 120, 84, 240, '#e24a2b', 16) +
    rect(500, 96, 344, 86, '#e24a2b', 40) +
    rect(716, 330, 172, 30, RED, 8) +
    circle(802, 232, 22, WHITE) +
    line('M802 232 L802 218', NAVY, 5) +
    group(
      'hook',
      rect(588, 178, 24, 30, STEEL) +
        line('M600 206 V226 Q570 236 580 256 Q600 274 622 252', STEEL, 12),
    ) +
    text(664, 148, t.saved, WHITE, 26) +
    rect(330, 196, 130, 164, WHITE, 8) +
    each(t.steps, (step, i) => text(395, 232 + i * 40, step, NAVY, 24)) +
    group('ticks', line('M346 340 H444', GOLD, 10)),
  () =>
    rect(316, 186, 568, 12, '#e2d2ae', 3) +
    each(BREADS, ([name, draw], i) => draw(357 + i * 81) + text(357 + i * 81, 222, name, WHITE, 20)),
  () =>
    rect(322, 60, 556, 190, '#6b3a17', 8) +
    each(['/', '/about', '/book'], (path, i) => {
      const x = 414 + i * 186
      return (
        rect(x - 82, 74, 164, 126, '#3d200c', 4) +
        bread(x, 188, 48, i === 2 ? '#f0dfb8' : undefined) +
        plate(x, 222, 164, path)
      )
    }) +
    rect(704, 74, 164, 126, 'none', 4, 'stroke="#ffd166" stroke-width="8"'),
  () =>
    each(
      [
        [392, 'users', 0.45],
        [808, 'bookings', 0.7],
      ] as const,
      ([x, table, full], jar) =>
        rect(x - 66, 96, 132, 30, STEEL, 6) +
        rect(x - 74, 122, 148, 238, '#e8f2fa', 22) +
        group(
          `feed${jar}`,
          rect(x - 64, 350 - 200 * full, 128, 200 * full, '#f0dfb8', 14) +
            times(4, (i) =>
              circle(x - 36 + i * 24, 386 - 200 * full + ((i * 31) % 60), 5 + (i % 3), '#d9bf85'),
            ),
        ) +
        plate(x, 330, 124, table),
    ),
  () =>
    shape('M316 360 V96 Q316 70 342 70 H858 Q884 70 884 96 V360Z', '#7c2413') +
    times(5, (row) => line(`M316 ${126 + row * 52} H884`, '#5f180b', 4)) +
    shape('M412 360 V250 Q412 130 600 130 Q788 130 788 250 V360Z', '#3d0d05') +
    group(
      'fire',
      shape('M432 360 V262 Q436 156 600 154 Q764 156 768 262 V360Z', '#ff9a2e') +
        shape('M470 360 V286 Q476 196 600 194 Q724 196 730 286 V360Z', '#ffd166'),
    ) +
    rect(330, 40, 540, 44, WHITE, 6) +
    rect(334, 44, 532, 36, NAVY, 4) +
    text(
      600,
      70,
      'Cloudflare   Bun   Node   Vercel   Netlify',
      WHITE,
      24,
      'xml:space="preserve"',
    ),
  (t) =>
    line('M330 60 V360 M870 60 V360', '#5c6f8f', 10) +
    each(
      [150, 236],
      (y) =>
        line(`M330 ${y} H870`, '#5c6f8f', 8) + times(5, (i) => bread(386 + i * 107, y - 5, 42)),
    ) +
    rect(526, 50, 148, 42, WHITE, 6) +
    text(600, 79, t.cached, NAVY, 23),
  (t) =>
    line('M320 70 H880', NAVY, 10) +
    each(t.orders, ([what, when], i) => {
      const x = 414 + i * 186
      const right = i === 0
      return (
        rect(x - 80, 64, 160, 164, WHITE, 2) +
        text(x, 110, what, NAVY, 26) +
        text(x, 142, when, right ? NAVY : RED, 23) +
        (right
          ? circle(x, 186, 24, '#1e7a46') + line(`M${x - 11} 186 l8 9 l15 -18`, WHITE)
          : circle(x, 186, 24, RED) + line(`M${x - 9} 177 l18 18 M${x + 9} 177 l-18 18`, WHITE))
      )
    }),
  (t) =>
    rect(560, 28, 80, 24, RED, 8) +
    circle(600, 130, 88, RED) +
    circle(600, 130, 68, WHITE) +
    times(12, (i) => {
      const [x, y] = around(600, 130, 56, (i * Math.PI) / 6)
      return circle(x, y, 4, NAVY)
    }) +
    group('hand', line('M600 130 V86', NAVY, 8)) +
    circle(600, 130, 9, NAVY) +
    rect(340, 130, 150, 100, WHITE, 6) +
    line('M342 134 L415 188 L488 134', NAVY) +
    text(415, 112, t.letter, NAVY, 22) +
    rect(712, 130, 160, 100, WHITE, 6) +
    text(792, 170, t.chore[0], NAVY, 24) +
    text(792, 206, t.chore[1], NAVY, 24),
  (t) =>
    line('M600 20 V60', NAVY, 8) +
    group(
      'bell',
      shape('M530 196 Q544 180 546 130 Q550 60 600 60 Q650 60 654 130 Q656 180 670 196Z', GOLD) +
        circle(600, 206, 14, CRUST),
    ) +
    line('M500 90 Q474 130 500 170 M700 90 Q726 130 700 170', NAVY, 7) +
    each(
      [396, 804],
      (x) =>
        rect(x - 74, 80, 148, 84, WHITE, 14) +
        shape(`M${x - 14} 162 h28 l-14 22Z`, WHITE) +
        text(x, 118, t.news[0], NAVY, 25) +
        text(x, 146, t.news[1], NAVY, 25) +
        circle(x, 232, 28, NAVY) +
        shape(
          `M${x - 48} 330 Q${x - 46} 270 ${x} 270 Q${x + 46} 270 ${x + 48} 330 V360 H${x - 48}Z`,
          NAVY,
        ),
    ),
  () =>
    line('M320 40 H880', NAVY, 10) +
    each(
      [
        [430, 'Bakery', '/en', BLUE],
        [770, 'Fırın', '/tr', RED],
      ] as const,
      ([x, name, path, fill], i) =>
        line(`M${x - 60} 40 V76 M${x + 60} 40 V76`, NAVY) +
        group(
          `sign${i}`,
          rect(x - 112, 74, 224, 130, fill, 18) +
            rect(x - 102, 84, 204, 110, 'none', 12, 'stroke="#fff" stroke-width="4"') +
            text(x, 146, name, WHITE, 48, 'class="bk-sign"') +
            text(x, 178, path, WHITE, 22),
        ),
    ),
  (t) =>
    times(8, (i) =>
      shape(`M${312 + i * 72} 30 h72 v60 a36 30 0 0 1 -72 0Z`, i % 2 ? WHITE : RED),
    ) +
    rect(330, 134, 164, 52, WHITE, 8) +
    text(390, 168, t.slices, NAVY, 24) +
    line('M462 156 l9 9 l9 -9', NAVY, 5) +
    rect(518, 134, 164, 52, WHITE, 8) +
    text(600, 168, '−   2   +', NAVY, 26, 'xml:space="preserve"') +
    group('buy', rect(706, 134, 164, 52, NAVY, 8) + text(788, 168, t.buy, WHITE, 24)) +
    line('M748 222 l0 34 l9 -8 l7 15 l8 -4 l-7 -14 l12 -1Z', NAVY, 4),
]

export const TIMES = [
  '04:00',
  '04:25',
  '04:50',
  '05:10',
  '05:30',
  '05:55',
  '06:20',
  '06:40',
  '07:00',
  '07:20',
  '07:40',
  '08:00',
]

export const sceneOf = (i: number, labels: Labels) =>
  wallWindow(i) + clock(TIMES[i]) + STATIONS[i](labels)

export function loafOf(i: number) {
  const [w, h, fill, cuts] = LOAVES[Math.min(LOAVES.length - 1, i)]
  return `<g transform="translate(600 360)">${shape(doughPath(w, h), `#${fill}`)}<g opacity="${cuts}">${line(cutsPath(w, h), '#f7d79b', 11)}</g></g>`
}

export const sackOf = (packages: string, dependencies: string) =>
  shape(
    'M96 520 L78 150 Q92 112 130 106 H390 Q428 112 442 150 L424 520 Q260 540 96 520Z',
    '#f4ead2',
  ) +
  shape('M120 108 Q260 146 400 108 L416 48 Q260 84 104 48Z', '#e2d2ae') +
  line('M118 106 Q260 140 402 106', RED, 12) +
  rect(124, 176, 272, 262, BLUE, 10) +
  rect(134, 186, 252, 242, 'none', 5, 'stroke="#fff" stroke-width="3"') +
  text(260, 238, 'hamur', WHITE, 54, 'class="bk-sign"') +
  text(260, 270, packages, WHITE, 22) +
  text(260, 376, '0', '#ffd166', 118, 'class="bk-sign"') +
  text(260, 412, dependencies, WHITE, 25) +
  bread(396, 534, 104)
