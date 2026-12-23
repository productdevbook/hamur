/**
 * The shapes that stand on hamur.dev while a part of a page loads (`apps/ui/app/components/Wait.tsx`),
 * measured on the built site: each part where the site shows it, at 1440 and at 390 pixels.
 *
 *   bun scripts/ui/docs/shapes.ts            writes apps/ui/app/lib/shapes/*.ts
 *   bun scripts/ui/docs/shapes.ts --check    fails when a part has no shape, or one whose height is
 *                                            more than a pixel away from the part's
 *     [--only peek,styled,hero,examples,compare,home,start,…]
 *
 * Build the site first (`bun run build` in apps/ui). Leaves no server and no browser open.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium, type Browser, type Locator, type Page } from '@playwright/test'
import { serveSite } from '../serve-site.ts'
import { shapeOf } from './shape-of.ts'

const ROOT = resolve(import.meta.dirname, '../../..')
const OUT = join(ROOT, 'apps/ui/app/lib/shapes')
const SITE = join(ROOT, 'apps/ui/.output/public')
const WINDOWS = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]

type Shapes = Record<string, string[]>

/** A part that is on its page once the page has loaded. */
interface Place {
  path: string
  part: string
  /** Only its first ones: every page that is live from the start carries this shape. */
  parts?: number
  /** What the reader does before it shows. */
  first?: (page: Page, phone: boolean) => Promise<void>
}

const press = (selector: string) => (page: Page) => page.locator(selector).first().click()

/** What a `Wait` holds once it is there: not its anchor, nor its shape. */
const PART = '> :not([hidden], .down)'
const rest = async (page: Page, phone: boolean) => {
  const row = page.locator('a[data-component]').first()
  await (phone ? row.tap() : row.hover())
}
const kitKey = press('.ui-story-keys button:nth-child(2)')
const demo = (id: string): Place => ({
  path: '/ui',
  part: `[data-ui-landing-demo="${id}"] .cp-mount`,
  first: kitKey,
})

/** By the file they are written to: a page takes only its own. */
const PLACES: Record<string, Record<string, Place>> = {
  themes: {
    themeCards: { path: '/ui/themes', part: `.ui-theme-stage ${PART}` },
    themeParts: { path: '/ui/themes', part: '.ui-theme-more' },
  },
  create: {
    creator: { path: '/ui/create', part: '.uc-frame' },
    creatorKeys: { path: '/ui/create', part: '.uc-keys' },
  },
  start: {
    styledStart: { path: '/ui', part: `.ui-screen ${PART}`, first: kitKey },
    invite: { path: '/ui', part: `.ui-invite ${PART}` },
    startSwitch: demo('switch'),
    startSlider: demo('slider'),
    startMenu: demo('dropdown-menu'),
    startButtons: demo('button-variants'),
  },
  home: {
    looks: { path: '/', part: '.hm-set' },
    kit: { path: '/', part: '.hm-kit', first: press('.hm-tray [data-look="kit"]') },
    dressed: { path: '/', part: '.hm-stage .cp-mount', first: press('.hm-term .u-cap') },
    move: { path: '/', part: `.ma-case ${PART}` },
    lane: { path: '/', part: '.hm-lane .cp-mount' },
  },
  ci: {
    ci: { path: '/changelog', part: '.ci-case', parts: 4 },
  },
  search: {
    search: { path: '/', part: '.ds-pick-list', first: press('.ds-search') },
  },
  first: {
    firstLook: { path: '/components', part: '[data-peek] .cp-mount', first: rest },
    firstStyled: { path: '/ui/components', part: '[data-peek] .cp-mount', first: rest },
  },
}

/** The part once it holds still: its fonts, its sheet and its pictures are there. */
async function settled(page: Page, part: Locator): Promise<string> {
  await part.waitFor({ timeout: 20_000 })
  await page.evaluate('document.fonts.ready')
  let last = ''
  for (let i = 0; i < 40; i++) {
    // A shape in it leaves for good, so the part is measured only after that.
    const now = (await part.locator('.down').count()) ? '' : await part.evaluate(shapeOf)
    if (now && now === last && !/^(0,|\d+,0)/.test(now)) return now
    last = now
    await page.waitForTimeout(120)
  }
  return last
}

async function open(browser: Browser, url: string, phone: boolean) {
  const context = await browser.newContext({
    viewport: WINDOWS[phone ? 1 : 0],
    hasTouch: phone,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto(url, { waitUntil: 'networkidle' })
  return { page, close: () => context.close() }
}

/** Every row of a list, in the look beside it, or under it on a phone. */
async function looks(browser: Browser, url: string, part: string): Promise<Shapes> {
  const shapes: Shapes = {}
  for (const phone of [false, true]) {
    const { page, close } = await open(browser, url, phone)
    const rows: string[] = await page
      .locator('a[data-component]')
      .evaluateAll((links) =>
        links.map(
          (link) => (link as unknown as { dataset: Record<string, string> }).dataset.component,
        ),
      )
    for (const id of new Set(rows)) {
      const row = page.locator(`a[data-component="${id}"]`).first()
      await row.scrollIntoViewIfNeeded()
      if (phone) await row.tap()
      else await row.hover()
      const look = page.locator(`[data-peek="${id}"]`)
      await look.waitFor()
      if (await look.locator('p.u-muted, .cp-stage-note').count()) {
        if (!(await look.locator(part).count())) continue
      }
      await look
        .locator(part)
        .scrollIntoViewIfNeeded()
        .catch(() => {})
      ;(shapes[id] ??= []).push(await settled(page, look.locator(part)))
    }
    await close()
  }
  return shapes
}

async function hero(browser: Browser, url: string): Promise<Shapes> {
  const shapes: Shapes = {}
  for (const phone of [false, true]) {
    const { page, close } = await open(browser, url, phone)
    for (const tab of await page.locator('[data-demo]').all()) {
      const id = (await tab.getAttribute('data-demo'))!
      await tab.click()
      const part = page.locator(`[data-hm-stage="${id}"] > .cp-mount`)
      ;(shapes[id] ??= []).push(await settled(page, part))
    }
    await close()
  }
  return shapes
}

async function places(browser: Browser, url: string, set: Record<string, Place>): Promise<Shapes> {
  const shapes: Shapes = {}
  for (const [name, { path, part, parts, first }] of Object.entries(set))
    for (const phone of [false, true]) {
      const { page, close } = await open(browser, url + path, phone)
      if (first) await first(page, phone)
      const target = page.locator(part).first()
      for (let i = 0; i < 40 && !(await target.count()); i++) {
        await page.mouse.wheel(0, 500)
        await page.waitForTimeout(250)
      }
      await target.scrollIntoViewIfNeeded().catch(() => {})
      ;(shapes[name] ??= []).push(
        (await settled(page, target))
          .split(';')
          .slice(0, parts && parts + 1)
          .join(';'),
      )
      await close()
    }
  return shapes
}

/** The parts of every page below `path` in the built site, four pages at a time. */
async function pages(
  browser: Browser,
  url: string,
  path: string,
  part: string,
  nameOf: (page: string, part: Locator) => Promise<string>,
): Promise<Shapes> {
  const shapes: Shapes = {}
  const names = readdirSync(join(SITE, path), { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(join(SITE, path, entry.name, 'index.html')),
    )
    .map((entry) => entry.name)
    .sort()
  for (const phone of [false, true]) {
    const queue = [...names]
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
          const { page, close } = await open(browser, `${url}/${path}/${name}`, phone)
          for (const target of await page.locator(part).all()) {
            const id = await nameOf(name, target)
            if (shapes[id]?.length === (phone ? 2 : 1)) continue
            await target.scrollIntoViewIfNeeded().catch(() => {})
            ;(shapes[id] ??= []).push(await settled(page, target))
          }
          await close()
        }
      }),
    )
  }
  return Object.fromEntries(Object.entries(shapes).sort(([a], [b]) => (a < b ? -1 : 1)))
}

const exampleOf = (_: string, part: Locator) =>
  part.evaluate((element) => {
    const example = (
      element as unknown as { closest(selector: string): { dataset: Record<string, string> } }
    ).closest('[data-ui-example]')
    return example.dataset.uiExample
  })

const MEASURES: Record<string, (browser: Browser, url: string) => Promise<Shapes>> = {
  peek: (browser, url) => looks(browser, `${url}/components`, '.cp-mount'),
  styled: (browser, url) => looks(browser, `${url}/ui/components`, '.cp-mount'),
  hero,
  ...Object.fromEntries(
    Object.entries(PLACES).map(([name, set]) => [
      name,
      (browser: Browser, url: string) => places(browser, url, set),
    ]),
  ),
  examples: (browser, url) =>
    pages(browser, url, 'ui/components', '[data-ui-example] .cp-mount', exampleOf),
  compare: (browser, url) =>
    pages(browser, url, 'compare', '[data-cmp-stage] > .cp-mount', (name) => Promise.resolve(name)),
}

const fileOf = (name: string) => join(OUT, `${name}.ts`)

const HEAD = '/* Measured by scripts/ui/docs/shapes.ts. */\n'
/** As the formatter writes a list after `start`. */
const line = (start: string, shapes: string[], end: string) => {
  const items = [...new Set(shapes)].map((shape) => `'${shape}'`)
  const short = `${start}[${items.join(', ')}]${end}`
  const pad = /^ */.exec(start)![0]
  return short.length <= 100
    ? short
    : `${start}[\n${items.map((item) => `${pad}  ${item},\n`).join('')}${pad}]${end}`
}
const keyOf = (id: string) => (/^[a-z]\w*$/i.test(id) ? id : `'${id}'`)

const written = (name: string, shapes: Shapes) =>
  name in PLACES
    ? HEAD +
      Object.entries(shapes)
        .map(([id, all]) => `${line(`export const ${id} = `, all, '')}\n`)
        .join('')
    : `${HEAD}export const shapes: Record<string, string[]> = {\n${Object.entries(shapes)
        .map(([id, all]) => `${line(`  ${keyOf(id)}: `, all, ',')}\n`)
        .join('')}}\n`

async function read(name: string): Promise<Shapes> {
  if (!existsSync(fileOf(name))) return {}
  const module = (await import(fileOf(name))) as Record<string, unknown>
  return (name in PLACES ? { ...module } : module.shapes) as Shapes
}

const heightOf = (shape: string) => Number(shape.split(';')[0].split(',')[1])

/** What is wrong with `have`, the shapes in the repository, against `now`, the ones on the site. */
export function wrong(name: string, have: Shapes, now: Shapes): string[] {
  return Object.entries(now).flatMap(([id, shapes]) => {
    if (!have[id]) return [`${name}: ${id} has no shape`]
    return shapes.flatMap((shape, i) => {
      const height = heightOf(have[id][i] ?? have[id].at(-1)!)
      return Math.abs(height - heightOf(shape)) > 1
        ? [
            `${name}: ${id} is ${heightOf(shape)} px high at ${WINDOWS[i].width}, its shape ${height}`,
          ]
        : []
    })
  })
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const only = args.includes('--only')
    ? args[args.indexOf('--only') + 1].split(',')
    : Object.keys(MEASURES)
  if (!existsSync(join(SITE, 'index.html'))) {
    console.error('apps/ui/.output/public holds no site; build it first')
    process.exit(2)
  }
  const site = serveSite(SITE)
  const browser = await chromium.launch()
  try {
    await Promise.all(
      only.map(async (name) => {
        const now = await MEASURES[name](browser, site.url)
        const count = Object.keys(now).length
        if (!args.includes('--check')) {
          const text = written(name, now)
          if (!existsSync(fileOf(name)) || readFileSync(fileOf(name), 'utf8') !== text)
            writeFileSync(fileOf(name), text)
          return console.log(`shapes: wrote ${count} of ${name}`)
        }
        const problems = wrong(name, await read(name), now)
        for (const problem of problems) console.error(problem)
        if (problems.length) process.exitCode = 1
        else console.log(`shapes: ${count} of ${name} stand`)
      }),
    )
  } finally {
    await browser.close()
    await site.stop()
  }
}
