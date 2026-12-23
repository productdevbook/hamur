// The share cards (og:image, 1200 x 630) in the look of the site: the area's wall, the page's title and
// a case of keys that says what the page is about. A drawing holds no text: Takumi sets text in HTML
// only, so it lies over the drawing.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { measure, render } from 'takumi-js'
import { SwitchDrawing } from '../../app/components/SwitchDrawing'
import { Icon, type IconName } from '../../app/components/icons'
import { MAIN, SIDE, type Key } from '../../app/home/board'
import { en } from '../../app/home/copy.en'
import type { Lang } from '../../app/home/lang'
import { longDate, readingTime, type PostMeta } from '../../app/lib/blog'
import { LOGO, brandSvg } from '../../app/lib/brand'
import {
  KEYS,
  drawnKeys,
  exampleKeys,
  keyRowsOf,
  linkedKeys,
  type KeyRow,
} from '../../app/lib/keys'
import { COMPONENT_HEADINGS, parseFile } from '../../app/lib/md'
import { WALLS, type Area, type Wall } from '../../app/lib/nav'
import { pageOf, type DocPage } from '../../app/lib/pages'
import { frameworks } from '../../../ui-showcase/src/site'
import { ROOT, esc, mix } from './drawing'
import { hasWeb, withWeb } from './web'

const W = 1200
const H = 630
const PAD = 64
const INK = '#17181c'
/** The light theme of app/tokens.css. */
const COLORS: Record<Wall, string> = {
  pink: '#ff9fb8',
  green: '#4fc58a',
  blue: '#7db4ff',
  orange: '#ff7a4d',
  grey: '#c9cfda',
}

const require = createRequire(import.meta.url)
const face = (name: string, path: string) => ({ name, data: readFileSync(path) })
const onest = (set: string) =>
  require.resolve(`@fontsource-variable/onest/files/onest-${set}-wght-normal.woff2`)

/** One family per script: a text falls through them. */
const FACES = [
  face('Onest', onest('latin')),
  face('Onest Ext', onest('latin-ext')),
  face('Onest Cyrillic', onest('cyrillic')),
  ...['ko', 'ja', 'zh'].map((lang) =>
    face(`Title ${lang}`, join(ROOT, `app/assets/display-${lang}.woff2`)),
  ),
]
const FAMILY = FACES.map(({ name }) => `'${name}'`).join(',')
const TITLE = 'font-weight:700;letter-spacing:-.035em;white-space:nowrap'

const CSS = `*{box-sizing:border-box;margin:0}
.card{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:${FAMILY};color:${INK}}
.at{position:absolute}
.title{${TITLE}}
.case{position:absolute;left:${PAD}px;right:${PAD}px;bottom:0;border-radius:20px 20px 0 0;background:${INK};color:#fff}
.keys{display:flex;flex-wrap:wrap}
.cap{position:relative;flex:none}
.top{position:absolute;display:flex;align-items:center;justify-content:center;font-weight:600;letter-spacing:-.01em;white-space:nowrap}`

const LOOKS = {
  plain: ['#ffffff', '#bcc3d0', INK],
  off: ['#30333d', '#08090b', '#8d95a5'],
}

interface Look {
  /** The wall's color for a key that answers; a plain or an off cap without one. */
  lit?: string
  off?: boolean
  /** The legend in the corner, as on the home page's board. */
  corner?: boolean
}

const ARROWS: Record<string, IconName> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}
/** Onest has no ⌘. */
const COMMAND =
  'M9 9h6v6H9zM9 9V6.5A2.5 2.5 0 1 0 6.5 9zM15 9h2.5A2.5 2.5 0 1 0 15 6.5zM15 15v2.5a2.5 2.5 0 1 0 2.5-2.5zM9 15H6.5A2.5 2.5 0 1 0 9 17.5z'

function legendOf(name: string, size: number, color: string) {
  const px = Math.round(size)
  if (name === 'Meta')
    return `<svg width="${px}" height="${px}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"><path d="${COMMAND}"/></svg>`
  if (ARROWS[name])
    return renderToStaticMarkup(createElement(Icon, { name: ARROWS[name], size: px })).replace(
      'currentColor',
      color,
    )
  return esc(KEYS[name]?.label ?? name)
}

/** A key's cap, `u` high and `width` heights wide, as `.u-cap` of app/ui.css draws it. */
function cap(legend: string, u: number, width: number, { lit, off, corner }: Look = {}) {
  const [top, side, ink] = lit ? [lit, mix(lit, 68, INK), INK] : off ? LOOKS.off : LOOKS.plain
  const small = ['Home', 'End', 'PageUp', 'PageDown', 'Delete'].includes(legend)
  const place = corner
    ? `align-items:flex-start;justify-content:flex-start;padding:${u * 0.09}px ${u * 0.12}px;line-height:1.1;`
    : ''
  return `<div class="cap" style="width:${u * width}px;height:${u}px;border-radius:${u * 0.17}px;background:${side}"><div class="top" style="left:${u * 0.09}px;right:${u * 0.09}px;top:${u * 0.045}px;bottom:${u * 0.17}px;border-radius:${u * 0.12}px;background:${top};color:${ink};${place}font-size:${u * (small ? 0.235 : 0.29)}px">${legendOf(legend, u * 0.38, ink)}</div></div>`
}

const wordWidth = (text: string) => KEYS[text]?.width ?? Math.max(1, text.length * 0.17 + 0.62)

const widths = new Map<string, number>()
/** A text's width as a title of 100 pixels. */
async function widthOf(text: string) {
  if (!widths.has(text)) {
    const { runs } = await measure(
      `<div style="font-size:100px;font-family:${FAMILY};${TITLE}">${esc(text)}</div>`,
      { fonts: FACES },
    )
    widths.set(
      text,
      runs.reduce((sum, run) => sum + run.width, 0),
    )
  }
  return widths.get(text)!
}

/** The lines of a text in a width given in hundredths of its size, or null when a word is wider. */
async function linesOf(text: string, width: number) {
  const lines: string[] = []
  for (const part of text.split('\n')) {
    let line = ''
    for (const word of part.split(' ')) {
      const longer = line ? `${line} ${word}` : word
      if ((await widthOf(longer)) <= width) line = longer
      else if (line && (await widthOf(word)) <= width) {
        lines.push(line)
        line = word
      } else return null
    }
    lines.push(line)
  }
  return lines
}

/** A title at the largest size whose lines fit the box, the lines as even as they can be. */
async function title(text: string, box: { width: number; height: number; max: number }, tight = 1) {
  for (let size = box.max; size > 30; size -= 2) {
    let width = (box.width / size) * 100
    let lines = await linesOf(text, width)
    if (!lines || lines.length * size * tight > box.height) continue
    for (let next = lines; next?.length === lines.length; next = await linesOf(text, width)) {
      lines = next
      width -= 10
    }
    return `<div class="title" style="font-size:${size}px;line-height:${tight}">${lines.map(esc).join('<br/>')}</div>`
  }
  throw new Error(`og: the title "${text}" does not fit its card`)
}

const LOGO_HEIGHT = 40
const LOGO_ART = brandSvg('logo', { ink: INK, fill: 'none' }, LOGO_HEIGHT / LOGO.height)

const card = (area: Area, address: string, body: string) =>
  render(
    `<div class="card" style="background:${COLORS[WALLS[area]]}"><div class="at" style="left:${PAD}px;top:44px">${LOGO_ART}</div><div class="at" style="right:${PAD}px;top:47px;font-size:26px;font-weight:600">${esc(address)}</div>${body}</div>`,
    { width: W, height: H, css: CSS, fonts: FACES },
  )

/** The words between the logo and the case. */
const words = (height: number, body: string, width = W - 2 * PAD) =>
  `<div class="at" style="left:${PAD}px;top:104px;width:${width}px;height:${H - 118 - height}px;display:flex;flex-direction:column;justify-content:center">${body}</div>`

const CASE_PAD = 32
const ROOM = W - 2 * PAD - 2 * CASE_PAD
const GAP = 10

/** How many rows the caps take at a height. */
function rowsOf(keys: string[], u: number) {
  let rows = 1
  let x = 0
  for (const key of keys) {
    const width = u * wordWidth(key)
    if (x > 0 && x + width > ROOM) {
      rows++
      x = 0
    }
    x += width + GAP
  }
  return rows
}

/** A case with one line of text and the keys: in one row unless that makes them small, then in two. */
function caseOf(keys: string[], [left, right]: [string, string], look?: (key: string) => Look) {
  let u = 112
  while (u > 76 && rowsOf(keys, u) > 1) u -= 2
  while (u > 48 && rowsOf(keys, u) > 2) u -= 2
  const height = 24 + 32 + 18 + rowsOf(keys, u) * (u + GAP) - GAP + 34
  const caps = keys.map((key) => cap(key, u, wordWidth(key), look?.(key))).join('')
  return {
    height,
    html: `<div class="case" style="height:${height}px;padding:24px ${CASE_PAD}px 0"><div style="display:flex;justify-content:space-between;height:32px;margin-bottom:18px;font-size:24px;font-weight:500;line-height:32px"><span>${esc(left)}</span><span style="color:#a9b0be">${esc(right)}</span></div><div class="keys" style="gap:${GAP}px">${caps}</div></div>`,
  }
}

const contentOf = (id: string) => {
  const name = `${id}.md`
  const path = join(ROOT, '../ui-showcase/src/content', name)
  return parseFile(`content/${name}`, readFileSync(path, 'utf8'), COMPONENT_HEADINGS)
}

/** The rows of a component's page: its own table's and those of the ones it names. */
function keysOf(id: string): KeyRow[] {
  const content = contentOf(id)
  return [
    content,
    ...linkedKeys(content)
      .filter((other) => other !== id && pageOf(other))
      .map(contentOf),
  ].flatMap((one) => keyRowsOf(one))
}

/** The site's card: the home page's title over its keyboard, with the keys a Menu answers lit. */
export async function homeCard(lang: Lang, text: string) {
  const lit = new Set(drawnKeys(keysOf('menu')))
  const u = 57
  const key = (one: Key) => {
    if (!one) return `<div style="flex:none;width:${u}px"></div>`
    const [name, width = 1, legend] = one
    const look = lit.has(name) ? { lit: COLORS.pink } : { off: true }
    return cap(legend ?? name, u, width, { ...look, corner: true })
  }
  const row = (keys: Key[]) =>
    `<div style="display:flex;height:${u}px">${keys.map(key).join('')}</div>`
  const height = 5 * u + 2 * 18
  const tall = ['ko', 'ja', 'zh'].includes(lang)
  const line = await title(text, { width: W - 2 * PAD, height: 190, max: 96 }, tall ? 1.12 : 0.98)
  return card(
    'home',
    'hamur.dev',
    `${words(height, line)}<div class="case" style="height:${height}px;padding-top:18px;display:flex;justify-content:center;gap:${u * 0.3}px"><div>${MAIN.map(row).join('')}</div><div>${SIDE.map(row).join('')}</div></div>`,
  )
}

/** A component's card: the keys it answers; one that answers none shows what it comes for. */
export async function docCard(page: DocPage) {
  const comesFor = (hasWeb(page.file) ? withWeb(frameworks) : frameworks).map((f) => f.label)
  const keys = exampleKeys(keysOf(page.id))
  const box = keys.length
    ? caseOf(keys, ['The keys it answers', comesFor.join(', ')], () => ({ lit: COLORS.pink }))
    : caseOf(comesFor, ['The same parts in each', page.group])
  const name = await title(page.label, { width: W - 2 * PAD, height: 116, max: 116 })
  const blurb = page.blurb
    ? `<div style="font-size:32px;line-height:1.3;margin-top:18px;font-weight:500;width:940px">${esc(page.blurb)}</div>`
    : ''
  return card('components', `hamur.dev/docs/${page.id}`, words(box.height, name + blurb) + box.html)
}

/** A post's card: its title, and its tags as keys. */
export async function postCard(post: PostMeta) {
  const box = caseOf(post.tags, [
    `${longDate(post.date)}, ${readingTime(post.minutes)}`,
    `by ${post.author}`,
  ])
  const room = { width: W - 2 * PAD, height: H - 134 - box.height, max: 96 }
  return card(
    'blog',
    'hamur.dev/blog',
    words(box.height, await title(post.title, room, 1.02)) + box.html,
  )
}

/** The changelog's card. It names no version, so a release does not age it. */
export async function changelogCard() {
  const { title: text, groups } = en.changelog
  const box = caseOf(
    [
      'UI',
      'Server',
      groups.Features,
      groups.Improvements,
      groups.Fixes,
      groups['Breaking Changes'],
    ],
    ['Every release, newest first', ''],
    (key) => (key === groups['Breaking Changes'] ? { lit: COLORS.orange } : {}),
  )
  const room = { width: W - 2 * PAD, height: H - 134 - box.height, max: 120 }
  return card(
    'changelog',
    'hamur.dev/changelog',
    words(box.height, await title(text, room, 0.98)) + box.html,
  )
}

/** The benchmarks' card: what is measured. It holds no numbers, so a run does not age it. */
export async function benchmarksCard() {
  const { title: text, metrics } = en.benchmarks
  const box = caseOf(
    [metrics.build, metrics.cold, metrics.install, metrics.home, metrics.posts].map(
      ([name]) => name,
    ),
    ['What we measure', ''],
  )
  const room = { width: W - 2 * PAD, height: H - 134 - box.height, max: 120 }
  return card(
    'benchmarks',
    'hamur.dev/benchmarks',
    words(box.height, await title(text, room, 0.98)) + box.html,
  )
}

/** The styled layer's card: the key taken apart, its cap the styled layer. */
export async function styledCard() {
  const scale = 0.86
  const drawing = renderToStaticMarkup(createElement(SwitchDrawing, { cap: 'kit' }))
    .replace(/<text[\s\S]*?<\/text>/g, '')
    .replace(
      '<svg ',
      `<svg xmlns="http://www.w3.org/2000/svg" width="${520 * scale}" height="${640 * scale}" `,
    )
    .replace('class="sw-cap"', 'transform="translate(0 50)"')
    .replaceAll('class="sw-low"', `fill="${INK}"`)
    .replaceAll('class="sw-stem"', `fill="${COLORS.pink}"`)
    .replaceAll('class="sw-low-stem"', `fill="${mix(COLORS.pink, 88, INK)}"`)
  const left = W - PAD - 520 * scale
  const top = 90
  const on = (x: number, y: number, size: number, text: string) =>
    `<div class="at" style="left:${left + x * scale}px;top:${top + y * scale}px;color:#fff;font-size:${size * scale}px;font-weight:700;line-height:1">${text}</div>`
  const line = await title('Copy it,\nthen own it', { width: 560, height: 260, max: 120 }, 0.98)
  const text =
    '<div style="font-size:32px;line-height:1.3;margin-top:24px;font-weight:500">Styled components on the same headless parts, as files in your app.</div>'
  return card(
    'styled',
    'hamur.dev/ui',
    `${words(40, line + text, 560)}<div class="at" style="left:${left}px;top:${top}px">${drawing}</div>${on(132, 104, 40, 'Styled layer')}${on(140, 490, 30, 'npm package')}${on(140, 528, 19, 'keys, focus, ARIA, state')}`,
  )
}
