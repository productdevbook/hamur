// The share cards (og:image, 1200 x 630), in the bakery of the home page: the night counter with
// the flour sack, the order slip of a component, the sliced loaf of a post, the till roll of the
// changelog, the oven of the benchmarks. A drawing holds no text: Takumi sets text in HTML only, so it lies over the drawing.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { render } from 'takumi-js'
import { anatomy } from '../../app/lib/anatomy.generated'
import { longDate, readingTime, type PostMeta } from '../../app/lib/blog'
import { MARK } from '../../app/lib/brand'
import type { DocPage } from '../../app/lib/pages'
import type { Lang } from '../../app/home/lang'
import { cutsPath, doughPath } from '../../app/home/loaf'
import { frameworks } from '../../../ui-showcase/src/site'
import { hasWeb, withWeb } from './web'
import { FONTS, LIGHT, ROOT, drawingCss, esc, styled } from './drawing'

const W = 1200
const H = 630
const NAVY = '#14213d'
const INK = '#0c1529'
const RED = '#b8321a'
const CREAM = '#fbe9c6'

const require = createRequire(import.meta.url)
const face = (name: string, path: string) => ({ name, data: readFileSync(path) })
const rounded = (set: string) =>
  require.resolve(`@fontsource/m-plus-rounded-1c/files/m-plus-rounded-1c-${set}-900-normal.woff2`)

/** The display face, one family per script: a title falls through them. */
const FACES = [
  face('Title', rounded('latin')),
  face('Title Ext', rounded('latin-ext')),
  face('Title Cyrillic', rounded('cyrillic')),
  ...['ko', 'ja', 'zh'].map((lang) =>
    face(`Title ${lang}`, join(ROOT, `app/assets/display-${lang}.woff2`)),
  ),
]

const CSS = `*{box-sizing:border-box;margin:0}
.card{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:'Inter Variable';color:${NAVY}}
.at{position:absolute}
.title{font-family:${FACES.map(({ name }) => `'${name}'`).join(',')};font-weight:900;letter-spacing:-.02em}
.mono{font:500 26px 'Paper Mono'}
.logo{position:absolute;left:72px;top:48px;display:flex;align-items:center;gap:14px;font:500 36px 'Paper Mono';letter-spacing:-.03em}
.row{position:absolute;left:72px;display:flex;align-items:center;gap:12px}
.tag{display:flex;align-items:center;height:56px;padding:0 24px;border-radius:28px;font-size:25px;font-weight:700}
.chip{display:flex;align-items:center;gap:10px;height:46px;padding:0 18px;border-radius:23px;font-size:21px;font-weight:650;background:#fff}
.chip i{width:11px;height:11px;border-radius:50%}
.label{position:absolute;left:824px;width:272px;text-align:center;line-height:1}`

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const each = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('')

const drawing = (body: string) =>
  `<svg class="at" style="left:0;top:0" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`
const tiles = (color: string) =>
  each(Math.ceil(W / 72), (i) => rect(i * 72, 0, 2, H, color)) +
  each(Math.ceil(H / 72), (i) => rect(0, i * 72, W, 2, color))
const belt = (y: number) =>
  rect(0, y, W, H - y, '#5c6f8f') +
  each(W / 60, (i) => rect(i * 60, y, 7, H - y, INK)) +
  rect(0, y, W, 13, '#c8d3e6')
const bread = (x: number, y: number, w: number) =>
  `<g transform="translate(${x} ${y})"><path d="${doughPath(w, w * 0.82)}" fill="#c9772a"/><path d="${cutsPath(w, w * 0.82)}" fill="none" stroke="#f7d79b" stroke-linecap="round" stroke-width="${w * 0.09}"/></g>`

const logo = (fill: string, outline = NAVY) =>
  `<div class="logo"><svg width="52" height="38" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK.width} ${MARK.height}"><path d="${MARK.body}" fill="${fill}" stroke="${outline}" stroke-width="${MARK.bodyStroke}" stroke-linejoin="round"/><path d="${MARK.fold}" fill="none" stroke="${NAVY}" stroke-width="1.6" stroke-linecap="round"/></svg><span>hamur</span></div>`

const card = (background: string, body: string, color = NAVY) =>
  render(`<div class="card" style="background:${background};color:${color}">${body}</div>`, {
    width: W,
    height: H,
    css: CSS,
    fonts: [...FONTS, ...FACES],
  })

const SACK = `<g transform="translate(700 20)"><path d="M96 520 L78 150 Q92 112 130 106 H390 Q428 112 442 150 L424 520 Q260 540 96 520Z" fill="#f4ead2"/><path d="M120 108 Q260 146 400 108 L416 48 Q260 84 104 48Z" fill="#e2d2ae"/><path d="M118 106 Q260 140 402 106" fill="none" stroke="${RED}" stroke-width="12" stroke-linecap="round"/>${rect(124, 176, 272, 262, '#1c2f57', 10)}<rect x="134" y="186" width="252" height="242" rx="5" fill="none" stroke="#fff" stroke-width="3"/>${bread(376, 530, 98)}</g>`

/** The longest line of these is wider at the size of the others. */
const HOME_SIZE: Partial<Record<Lang, number>> = { pt: 106, ko: 108, ja: 96 }
const TALL = new Set<Lang>(['ko', 'ja', 'zh'])

/** The site's card, with the home page's title. */
export const homeCard = (lang: Lang, title: string) =>
  card(
    NAVY,
    `${drawing(tiles('rgb(255 255 255 / .06)') + belt(538) + SACK)}${logo(CREAM, CREAM)}
<div class="at" style="left:72px;top:112px;width:720px;height:318px;display:flex;align-items:center"><div class="title" style="font-size:${HOME_SIZE[lang] ?? 122}px;line-height:${TALL.has(lang) ? 1.14 : 0.96}">${title.split('\n').map(esc).join('<br/>')}</div></div>
<div class="row" style="top:442px"><div class="tag" style="background:#ffd166;color:${NAVY}">Hamur UI</div><div class="tag" style="border:2px solid #fff">Hamur Server</div><span class="mono" style="margin-left:14px">hamur.dev</span></div>
<div class="label title" style="top:214px;font-size:54px;letter-spacing:0">hamur</div><div class="label title" style="top:270px;font-size:128px;color:#ffd166">0</div><div class="label" style="top:407px;font-size:27px;font-weight:700">dependencies</div>`,
    '#fff',
  )

const SLIP_CSS = drawingCss({
  ...LIGHT,
  fg: NAVY,
  fg2: NAVY,
  accent: RED,
  line: '#cfe6f5',
  'line-strong': '#9fb4d0',
})
/** The longest word fits beside the slip; a letter is about 0.61 of the size. */
const nameSize = (label: string) =>
  Math.min(
    label.length > 10 ? 76 : 108,
    Math.floor(520 / (0.61 * Math.max(...label.split(' ').map((word) => word.length)))),
  )
const SLIP = `<path d="M632 88 H1144 V444${' l-10 10 l-10 -10'.repeat(25)} l-12 0 Z" fill="#fff"/>`

/** A component's card: its drawing on an order slip. */
export const docCard = (page: DocPage) => {
  const chips = (hasWeb(page.file) ? withWeb(frameworks) : frameworks)
    .map((f) => `<div class="chip"><i style="background:${f.color}"></i>${esc(f.label)}</div>`)
    .join('')
  return card(
    '#cfe6f5',
    `${drawing(
      tiles('rgb(20 33 61 / .07)') +
        rect(610, 72, 620, 16, NAVY, 8) +
        rect(700, 60, 18, 46, RED, 5) +
        rect(1058, 60, 18, 46, RED, 5) +
        SLIP +
        belt(566) +
        bread(1064, 572, 62),
    )}${logo('#ffd166')}
<div class="at" style="left:72px;top:118px;width:520px;height:350px;display:flex;flex-direction:column;justify-content:center"><div class="title" style="font-size:${nameSize(page.label)}px;line-height:1">${esc(page.label)}</div>${page.blurb ? `<div style="font-size:28px;line-height:1.35;margin-top:20px;font-weight:500">${esc(page.blurb)}</div>` : ''}</div>
<div class="at" style="left:648px;top:148px;width:480px">${styled(anatomy[page.id].cover, SLIP_CSS)}</div>
<div class="at mono" style="left:652px;top:392px;width:472px;display:flex;justify-content:space-between;border-top:2px dashed ${NAVY};padding-top:12px;font-size:18px"><span>${esc(page.group)}</span><span>hamur.dev</span></div>
<div class="row" style="top:488px;gap:10px">${chips}</div>`,
  )
}

/** A post's card: a slice for each of its sections, as many as fit. */
export const postCard = (post: PostMeta, sections: number) => {
  const slices = Math.max(2, Math.min(6, sections))
  const left = 1086 - slices * 66
  const loaf = each(slices, (i) => {
    const x = left + i * 66
    const last = i === slices - 1 ? ` transform="rotate(11 ${x + 30} 544) translate(16 -4)"` : ''
    return `<path d="M${x} 544 v-62 q0 -34 30 -34 q30 0 30 34 v62 z" fill="${CREAM}" stroke="#a65a1e" stroke-width="8" stroke-linejoin="round"${last}/>`
  })
  return card(
    '#fff',
    `${drawing(rect(72, 548, 1056, 8, NAVY) + loaf)}${logo('#ffd58a')}
<div class="at" style="left:72px;top:130px;width:1056px"><div style="font-size:25px;font-weight:600">${esc(longDate(post.date))} · ${esc(readingTime(post.minutes))}</div><div class="title" style="font-size:${post.title.length > 60 ? 58 : 72}px;line-height:1.04;margin-top:18px;text-wrap:balance">${esc(post.title)}</div></div>
<div class="at mono" style="left:72px;top:500px">hamur.dev/blog</div>`,
  )
}

/** The changelog's card: the till roll. Its lines are blank, so a release does not age it. */
export const changelogCard = () => {
  const line = (y: number, width: number) =>
    rect(712, y, width, 13, '#b9c6da', 6) + rect(1064, y, 24, 13, NAVY, 6)
  return card(
    '#ffd58a',
    `${drawing(
      rect(660, 98, 468, H, '#fff') +
        rect(624, 72, 540, 50, NAVY, 25) +
        rect(646, 92, 496, 10, '#070d1d', 5) +
        line(252, 320) +
        line(284, 250) +
        line(316, 300) +
        `<path d="M700 372 H1088" stroke="${NAVY}" stroke-width="3" stroke-dasharray="10 8"/>` +
        line(502, 290) +
        line(534, 320) +
        line(566, 240),
    )}${logo('#fff')}
<div class="at title" style="left:72px;top:170px;width:540px;font-size:92px;line-height:.98">What came<br/>out of<br/>the oven</div>
<div class="at mono" style="left:72px;top:520px">hamur.dev/changelog</div>
<div class="at title" style="left:708px;top:170px;font-size:44px">Hamur UI</div><div class="at title" style="left:708px;top:420px;font-size:44px">Hamur Server</div>`,
  )
}

/** The benchmarks' card: the oven. It holds no numbers, so a run does not age it. */
export const benchmarksCard = () =>
  card(
    '#cfe6f5',
    `${drawing(
      '<path d="M668 566V360Q668 120 892 120Q1116 120 1116 360V566Z" fill="#b8321a"/>' +
        '<path d="M728 566V372Q730 182 892 180Q1054 182 1056 372V566Z" fill="#2a0a04"/>' +
        '<path d="M754 566V382Q758 208 892 206Q1026 208 1030 382V566Z" fill="#ff9a2e"/>' +
        '<path d="M800 566V410Q806 268 892 266Q978 268 984 410V566Z" fill="#ffd166"/>' +
        bread(892, 558, 80) +
        rect(630, 560, 524, 26, NAVY, 10),
    )}${logo('#fff')}
<div class="at title" style="left:72px;top:190px;width:560px;font-size:100px;line-height:.96">Same app,<br/>same oven</div>
<div class="at mono" style="left:72px;top:520px">hamur.dev/benchmarks</div>`,
  )
