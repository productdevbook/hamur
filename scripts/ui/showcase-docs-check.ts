/**
 * `bun scripts/ui/showcase-check.ts --docs [--only dialog] [--shots <dir>]`: the docs site (07 ·
 * Checks), against its built, prerendered pages (`apps/ui`, built with `hamur build --preset bun`
 * and served with `hamur preview` by `showcase-check.ts --docs`). Every page is in the site's shell (`components/Shell.tsx`):
 * the header, the sidebar and the rail beside the text from 1121px, and under that a menu button that opens the
 * navigation as a dialog.
 *
 * The shell, on every page checked (`shellProblems`): the sidebar, the rail and the menu button for the width;
 * the theme on `html[data-theme]`; the search (⌘K) and the framework menu in reach; the
 * footer's Privacy link; nothing scrolls sideways; under 1121px the navigation
 * dialog lists every component and Esc closes it.
 *
 * Each component page, for each framework, at 1440 dark and 390 light (`--all`: 1440, 1024 and 390 in both themes): the preview
 * mounts (or says why not), the status card, then Installation, Anatomy, Examples, API reference
 * and Keyboard and accessibility, in that order; the preview's framework tabs mark the framework;
 * axe-core finds no serious or critical violation. Once per framework (1440, dark):
 *
 * - the API reference's part and prop counts and each part's table rows against
 *   `scripts/ui/reports/docs/<id>.json` (no `className`, `style` or `render` row);
 * - one `h2` per section; the rail's "On this page" lists the sections, the examples and the
 *   parts, in the page's order, and marks the one in view; the head's title and framework; every
 *   example's code starts clamped;
 * - Previous and Next are the A to Z neighbours of the sidebar's components;
 * - the preview's state readout names the data's state props in the framework's syntax, and a
 *   popup's `open` follows the trigger;
 * - every number of the status card has a measurement behind it and every measurement shows
 *   (`scripts/ui/reports/size-baseline.json`, `perf.json`, `tests-by-component.json`); the card names no
 *   upstream and no other component;
 * - no date follows "release" on the page or in View as Markdown; every control is reached with
 *   Tab.
 *
 * Once per component, without a browser: the content file's headings, the keyboard rows' tests
 * (found in `tests/ui-upstream/react`), the parts the tables name, the cards' components, and the
 * backticked names in the prose; and that every part tag in its React, Vue, Svelte and Solid
 * examples carries a `play('<Part>')` mark. A component with no content file fails.
 *
 * The home page, once per run: `/` and its other languages at the same widths and themes (the blocks in order, the
 * language, nothing sideways, axe); the theme kept from `/docs/dialog` and back; the keyboard whose lit
 * keys follow each live part, the key that moves six packages, the caps and the list; the switch
 * between the languages; the prompt that moves an app and its copy button (`homeProblems`).
 *
 * Apply, once per run (`takePartProblems`): the page at 1440 and 390 in both themes (the shell,
 * axe, the form's own messages and focus); and, with the worker behind the URL (`bun run serve` in
 * apps/ui, `--url http://localhost:8788`), apply end to end.
 *
 * Components, Privacy and the not-found page, once per run (`infoProblems`): the card count equals
 * the pages, a filter gives the expected count, each card's parts equal the data, "Coming" lists
 * the locked components; Privacy's four sections; a missing address answers 404 with its path and
 * a match for `/docs/dialgo` (when the host answers 404); the showcase's old address forms.
 *
 * Brand, once per run (`brandProblems`): `/brand` at 1440, 1024 and 390 in both themes (the shell,
 * its seven sections in order, every image loaded, axe); the kit's files and images answer; the
 * logo's context menu copies the logo in the theme's colors and its last item opens `/brand`.
 * `--only brand` runs the site-wide checks and this, and no component page.
 *
 * The popup demos in the preview, in Chromium (`showcase-popups-check.ts`, BN-286): each opened as
 * a reader would, inside the viewport and next to its trigger.
 *
 * Once per run: `/sitemap.xml`, the sidebar's components and the search list every page (every
 * component of `index.json` but the locked ones); the search marks `newComponents` "new" and opens
 * a match with ↓ Enter; a showcase entry that is not a component of its own
 * (`/docs/filterable-menu/`) redirects to the example on its component's page, keeping
 * `?framework=`.
 */
import type { Browser, Page } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { ELEMENT_PREFIX } from '../../packages/ui-web/src/internals/prefix'
import { inLang, LANGS } from '../../apps/ui/app/home/lang.ts'
import { sitemapPaths } from './docs/sitemap.ts'
import { docsCombos } from './lib/docs-combos.ts'
import { yieldIfWanted } from './lib/lock.ts'
import { POPUP_DEMOS, runPopups } from './showcase-popups-check.ts'

type Fw = 'react' | 'vue' | 'svelte' | 'angular' | 'solid'
interface Prop {
  name: string
  type: string
  default: string | null
  kind: 'prop' | 'event'
  frameworks: Partial<Record<Fw | 'web', { name: string; via: string } | null>>
}
interface Part {
  name: string
  element?: string
  props: Prop[]
  dataAttributes: { name: string }[]
  cssVariables: { name: string }[]
}
interface Data {
  component: string
  parts: Part[]
  otherExports?: { name: string }[]
}

const SHARED = ['className', 'style', 'render']
/** The component page's sections (routes/docs.tsx), in order. */
const SECTIONS = ['installation', 'anatomy', 'examples', 'api', 'keyboard']
/** The home page's blocks (app/home/Home.tsx), in order, in each of its languages. */
const HOME_SECTIONS = ['lanes', 'caps', 'find', 'dressed', 'fresh', 'server', 'ask', 'sponsors']
const HOME_PAGES = Object.fromEntries(LANGS.map(({ code, tag }) => [tag, inLang(code, '/')]))
/** The hero's live parts, and keys their closed or resting example answers. */
const HOME_DEMOS: Record<string, string[]> = {
  menu: ['Enter', 'Space', 'ArrowDown', 'ArrowUp'],
  slider: ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'],
  switch: ['Enter', 'Space'],
  select: ['Enter', 'Space', 'ArrowDown'],
  tabs: ['Enter', 'Space', 'ArrowLeft', 'ArrowRight', 'Home', 'End'],
  dialog: ['Enter', 'Space'],
}
const HEADINGS = [
  'Intro',
  'Pattern',
  'Keyboard',
  'Accessibility',
  'Focus order',
  'Or something else',
  'Examples',
  'Animation',
]
const COMING = 'Coming from @base-ui/react'
const COMPOSITES =
  '[role=grid], [role=treegrid], [role=listbox], [role=tree], [role=toolbar], [role=tablist], [role=menu], [role=menubar], [role=radiogroup]'
const COVERED_TRIGGER = new Set(['tour', 'spotlight'])
const WIDTHS = [1440, 1024, 390]
const THEMES = ['dark', 'light'] as const
const combos = (widths: number[]) => docsCombos(widths, process.argv.includes('--all'))
/** The shell's breakpoint (shell.css): the sidebar and the rail from 1121px. */
const SIDE_FROM = 1121
const FRAMEWORKS: Fw[] = ['react', 'vue', 'svelte', 'angular', 'solid']
const EXT: Record<Fw, string> = {
  react: 'tsx',
  vue: 'vue',
  svelte: 'svelte',
  angular: 'ts',
  solid: 'tsx',
}
const LABEL: Record<Fw, string> = {
  react: 'React',
  vue: 'Vue',
  svelte: 'Svelte',
  angular: 'Angular',
  solid: 'Solid',
}
const RELEASE_DATE =
  /release[^.\n]{0,60}?\b(?:20\d\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|q[1-4]\b)/i
const KEYS = new Set([
  'Escape',
  'Enter',
  'Space',
  'Tab',
  'Shift',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Backspace',
  'Delete',
  'Alt',
  'Control',
  'Meta',
  'Mod',
  'Plus',
  'Ctrl',
  'Cmd',
])

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)
const has = (p: Prop, fw: Fw) => fw === 'react' || !!p.frameworks[fw]
function eventName(p: Prop, fw: Fw) {
  const c = p.frameworks[fw]
  if (!c) return p.name
  if (c.via === 'emit') return `@${kebab(c.name)}`
  if (c.via === 'output') return `(${c.name})`
  return c.name
}
function suiteFramework(suite: string): Fw | 'shared' | null {
  const [project, env] = suite.split('/')
  if (env === 'build' || env === 'check') return null
  if (project === 'react-next-upstream' || project === 'react-next') return 'react'
  if (project === 'core' || project === 'dom') return 'shared'
  const fw = project.replace(/^neutral-/, '') as Fw
  return fw in LABEL ? fw : null
}
const nf = (n: number) => n.toLocaleString('en-US')
const firstLine = (e: unknown) => (e as Error).message.split('\n')[0]

/** A page at a width, the stored theme set before any script runs, its errors collected. */
async function openPage(browser: Browser, width: number, theme?: (typeof THEMES)[number]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    ...(theme ? { colorScheme: theme } : {}),
  })
  if (theme)
    await context.addInitScript((t) => {
      try {
        localStorage.setItem('docs-theme', t)
      } catch {}
    }, theme)
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  return { context, page, errors }
}

const themeOf = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute('data-theme') ?? '')

export async function runDocs(o: {
  browser: Browser
  base: string
  root: string
  only: string[]
  shots: string
}) {
  const { browser, base, root, only, shots } = o
  const json = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'))
  const index: { id: string; component: string; parts: number; props: number }[] = json(
    'scripts/ui/reports/docs/index.json',
  ).components
  const sizes = json('scripts/ui/reports/size-baseline.json')
  const perf = json('scripts/ui/reports/perf.json')
  const tbc = json('scripts/ui/reports/tests-by-component.json').components
  const history: History = json('scripts/ui/reports/docs/history.json')
  const fwLabels = new Set(Object.values(LABEL))
  const siteTs = readFileSync(resolve(root, 'apps/ui-showcase/src/site.ts'), 'utf8')
  const siteLabels = [...siteTs.matchAll(/label: '([^']+)'/g)]
    .map((m) => m[1])
    .filter((l) => !fwLabels.has(l))
  // The showcase's registry: an id's example file is its label without spaces.
  const fileOf = new Map(
    [...siteTs.matchAll(/id: '([\w-]+)',\s*label: '([^']+)',\s*group:/g)].map((m) => [
      m[1],
      m[2].replace(/\s+/g, ''),
    ]),
  )
  const labelOf = new Map(
    [...siteTs.matchAll(/id: '([\w-]+)',\s*label: '([^']+)',\s*group:/g)].map((m) => [m[1], m[2]]),
  )
  const locked = new Set(
    [...(siteTs.match(/lockedComponents = \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map(
      (m) => m[1].replace(/\s+/g, ''),
    ),
  )
  const isPage = (r: { component: string }) => !locked.has(r.component)
  const pages = index.filter(isPage)
  const axePath = createRequire(resolve(root, 'scripts/ui/showcase-ssr/package.json')).resolve(
    'axe-core/axe.min.js',
  )
  const ids = only.length
    ? only.map((s) =>
        /[A-Z]/.test(s)
          ? s === 'OTPField'
            ? 'otp-field'
            : s.replace(/(.)([A-Z])/g, '$1-$2').toLowerCase()
          : s,
      )
    : index.map((r) => r.id)
  const brandOnly = ids.includes('brand')
  if (brandOnly) ids.splice(ids.indexOf('brand'), 1)
  let failed = 0
  const fail = (what: string, why: string) => {
    failed++
    console.log(`FAIL docs ${what}: ${why}`)
  }
  const ok = (what: string, why: string) => console.log(`ok   docs ${what}: ${why}`)
  const report = (prefix: string, results: [string, string[]][], why: (what: string) => string) => {
    for (const [what, notes] of results) {
      if (notes.length) fail(`${prefix} ${what}`, notes.slice(0, 6).join('; '))
      else ok(`${prefix} ${what}`, why(what))
    }
  }

  // Each page, and each of the site-wide checks below, is a unit of work of the browser lock:
  // `yieldIfWanted` gives the slot to a waiter of a higher priority first (BN-365).
  // The site as a whole: sitemap, the sidebar and the search, and the redirect.
  await yieldIfWanted()
  {
    const newComponents = [
      ...(siteTs.match(/newComponents = new Set\(\[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g),
    ].map((m) => m[1])
    const notes = await siteProblems(
      browser,
      base,
      pages,
      [...locked],
      fileOf,
      newComponents,
    ).catch((e: Error) => [firstLine(e)])
    if (notes.length) fail('site', notes.slice(0, 6).join('; '))
    else
      ok(
        'site',
        'sitemap, the sidebar and the search list every page; the search finds each, marks the new ones and opens one with ↓ Enter; the redirect lands',
      )
  }

  // The home page (`/`).
  await yieldIfWanted()
  report(
    'home',
    await homeProblems(browser, base, axePath, shots),
    (what) => HOME_OK[what] ?? 'the language, the blocks in order, no sideways scroll, axe',
  )

  // Apply, as a page.
  await yieldIfWanted()
  report('take part', await takePartProblems(browser, base, axePath, shots, pages.length), (what) =>
    what === 'api'
      ? 'against the worker: a wrong GitHub username is refused, an application is received'
      : 'the shell, axe; the form says what is wrong before sending and focuses the field',
  )

  // Components, Privacy, the not-found page and the old address forms.
  await yieldIfWanted()
  report(
    'info',
    await infoProblems(browser, base, axePath, pages, [...locked]),
    (what) => INFO_OK[what] ?? 'the shell and axe',
  )

  // Brand, its files and the logo's context menu.
  await yieldIfWanted()
  report('brand', await brandProblems(browser, base, axePath, pages.length), (what) =>
    what === 'menu'
      ? 'the logo menu copies the logo in the theme colors and opens /brand'
      : what === 'files'
        ? 'the kit SVG and PNG files and the images answer'
        : 'the shell, seven sections in order, every image loaded, axe',
  )
  if (brandOnly && !ids.length) return failed

  for (const id of ids) {
    const row = index.find((r) => r.id === id)
    const dataPath = resolve(root, `scripts/ui/reports/docs/${id}.json`)
    const data: Data | null = existsSync(dataPath)
      ? json(`scripts/ui/reports/docs/${id}.json`)
      : null
    if (!row || !data) {
      fail(id, 'no scripts/ui/reports/docs data for this component')
      continue
    }
    // A component the showcase does not register (a provider) is named by its words, as
    // `app/lib/pages.ts` names it: `CSPProvider` -> `CSP Provider`.
    const label =
      labelOf.get(id) ??
      siteLabels.find((l) => l.replace(/\s+/g, '') === data.component) ??
      data.component.replace(/([a-z])([A-Z])|([A-Z])([A-Z][a-z])/g, '$1$3 $2$4')

    // The content file, without a browser.
    const problems = contentProblems(
      root,
      id,
      data,
      index.map((r) => r.id),
    )
    if (problems.length) fail(`${id} content`, problems.slice(0, 5).join('; '))
    else ok(`${id} content`, 'headings, keyboard tests, parts, cards and names match the data')
    // A locked component has its content file but no page yet (BN-265 question 1).
    if (!isPage(row)) {
      ok(id, 'locked: listed under "Coming", no page')
      continue
    }
    const file = fileOf.get(id) ?? null
    const sources = Object.fromEntries(
      FRAMEWORKS.map((fw) => {
        const path = resolve(root, `apps/ui-examples/app/islands/${fw}/${file}.${EXT[fw]}`)
        return [fw, file && existsSync(path) ? readFileSync(path, 'utf8') : null]
      }),
    ) as Record<Fw, string | null>
    // BN-658: a component with a web example has a sixth tab and a Web page (lib/web.ts).
    const webPath = resolve(root, `apps/ui-examples/app/islands/html/${file}.html`)
    const webSource = file && existsSync(webPath) ? readFileSync(webPath, 'utf8') : null
    const unmarked = FRAMEWORKS.flatMap((fw) =>
      fw === 'angular' || !sources[fw]
        ? []
        : unmarkedParts(sources[fw]!, data).map((p) => `${fw} ${p}`),
    )
    if (unmarked.length) fail(`${id} marks`, `no play() mark on ${unmarked.join(', ')}`)
    else if (file) ok(`${id} marks`, 'every part tag of the examples carries play()')

    // What each part's table must hold, per framework.
    const expectedRows = (fw: Fw) =>
      Object.fromEntries(
        data.parts.map((p) => [
          p.name,
          p.props.filter((x) => !SHARED.includes(x.name) && has(x, fw)).length,
        ]),
      )
    const sizeKey = (fw: Fw) => (fw === 'react' ? 'next-react' : fw)
    const runKey = (fw: Fw) => (fw === 'react' ? 'react-next' : fw)
    const testsOf = (fw: Fw) => {
      const suites = tbc[id] as Record<string, { passed: number }> | undefined
      if (!suites) return null
      let sum: number | null = null
      for (const [suite, c] of Object.entries(suites))
        if (suiteFramework(suite) === fw) sum = (sum ?? 0) + c.passed
      return sum
    }
    /**
     * The value a status card metric must show for a framework (`components/StatusCard.tsx`):
     * `'present'` when only its presence is known, `'absent'` for a metric no framework measures
     * (the card shows no cell for it), `undefined` for a metric this check does not know.
     */
    const expected = (metric: string, fw: Fw): number | null | undefined | 'present' | 'absent' => {
      const timing = perf.runtime.timing?.[runKey(fw)]?.[id] as Record<string, number>[] | undefined
      switch (metric) {
        case 'size':
          return sizes[sizeKey(fw)]?.[id]?.gzip ?? null
        case 'tests':
          return testsOf(fw)
        case 'memory':
          if (!FRAMEWORKS.some((f) => perf.runtime.memory?.[runKey(f)]?.[id]?.length))
            return 'absent'
          return perf.runtime.memory?.[runKey(fw)]?.[id]?.length ? 'present' : null
        // The card has no Speed cell: a timing it shows is Open or Close.
        case 'speed':
          return 'absent'
      }
      // A timing (`open`, `close`): measured when the loads hold it.
      const anyTiming = Object.values(perf.runtime.timing ?? {}).some((byId) =>
        ((byId as Record<string, Record<string, number>[]>)[id] ?? []).some((l) => metric in l),
      )
      if (!anyTiming) return undefined
      return timing?.some((l) => metric in l) ? 'present' : null
    }

    for (const fw of FRAMEWORKS) {
      {
        for (const [width, theme] of combos(WIDTHS)) {
          const what = `${id} ${fw} ${width} ${theme}`
          await yieldIfWanted()
          const { context, page, errors } = await openPage(browser, width, theme)
          await context
            .grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
            .catch(() => {})
          try {
            // The prerendered page is `docs/<id>/index.html`; the slash finds it on any static host.
            await page.goto(`${base}/docs/${id}/?framework=${fw}`)
            await page.waitForFunction(
              (f) => {
                if (document.querySelector<HTMLElement>('.cp-page')?.dataset.fw !== f) return false
                const stage = document.querySelector('.cp-preview [data-stage]')
                if (stage?.querySelector('.cp-stage-note')) return true
                return !!stage?.querySelector('.u-rendered')?.textContent?.includes('mounted in')
              },
              fw,
              { timeout: 30000 },
            )
            const notes: string[] = []
            if ((await themeOf(page)) !== theme) notes.push('theme not applied')
            notes.push(...(await layout(page, fw, webSource != null)))
            notes.push(...(await shellProblems(page, width, pages.length)))
            const axe = await runAxe(page, axePath)
            if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
            if (width === 1440 && theme === 'dark') {
              notes.push(...(await counts(page, row, expectedRows(fw))))
              notes.push(
                ...(await structure(page, data, label, [
                  ...(hasSection(root, id, 'Or something else') ? ['other'] : []),
                  ...(hasSection(root, id, COMING) ? ['coming'] : []),
                ])),
              )
              notes.push(...(await neighbours(page, id)))
              if (file) notes.push(...(await readout(page, data, fw, id)))
              notes.push(...(await metrics(page, expected, label, siteLabels, history)))
              notes.push(...(await releaseDates(page)))
              notes.push(...(await tabReach(page)))
            }
            if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
            if (notes.length) fail(what, notes.join('; '))
            else
              ok(
                what,
                width === 1440 && theme === 'dark'
                  ? 'the shell, sections, axe, counts, section heads and On this page, prev/next, the readout, the status card, no release date, Tab reaches every control'
                  : 'the shell, sections and axe',
              )
            if (shots && fw === 'react' && width !== 1024) {
              mkdirSync(shots, { recursive: true })
              await page.evaluate(() => scrollTo(0, 0))
              await page.screenshot({
                path: `${shots}/docs-${id}-${width}-${theme}.png`,
                fullPage: true,
              })
            }
          } catch (e) {
            fail(what, firstLine(e))
          }
          await context.close()
        }
      }
    }

    if (webSource) {
      {
        for (const [width, theme] of combos(WIDTHS)) {
          const what = `${id} web ${width} ${theme}`
          await yieldIfWanted()
          const { context, page, errors } = await openPage(browser, width, theme)
          try {
            await page.goto(`${base}/docs/${id}/?framework=web`)
            await page.waitForFunction(
              () =>
                document.querySelector<HTMLElement>('.cp-page')?.dataset.fw === 'web' &&
                !!document
                  .querySelector('.cp-preview [data-stage] .u-rendered')
                  ?.textContent?.includes('mounted in'),
              undefined,
              { timeout: 30000 },
            )
            // An example with two entries mounts before the second one has defined its elements.
            await page
              .waitForFunction(
                () => !document.querySelector('.cp-preview .cp-mount :not(:defined)'),
                undefined,
                { timeout: 10000 },
              )
              .catch(() => {})
            const notes = await webProblems(page, webSource, data)
            notes.push(...(await shellProblems(page, width, pages.length)))
            const axe = await runAxe(page, axePath)
            if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
            if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
            if (notes.length) fail(what, notes.join('; '))
            else ok(what, 'the Web tab, the example mounted, its HTML shown, the shell and axe')
          } catch (e) {
            fail(what, firstLine(e))
          }
          await context.close()
        }
      }
    }
  }
  // The popup demos in the preview (BN-286): in the viewport and next to their trigger.
  const popupIds = ids.filter((id) => id in POPUP_DEMOS)
  if (popupIds.length) failed += await runPopups({ browser, base, only: popupIds })
  return failed
}

/* The shell (components/Shell.tsx). */

/**
 * The shell at a width: the header with the search, the framework menu (it lists the five
 * frameworks and Web, Esc closes it) and every control inside the window; from `SIDE_FROM` the
 * sidebar, on the areas that have one, and the rail beside the text, under it on a narrower window;
 * the footer's Privacy link; no sideways scroll. Under `SIDE_FROM` the menu button opens a dialog
 * named Navigation, which lists every component of an area with a sidebar, and Esc closes it.
 */
async function shellProblems(
  page: Page,
  width: number,
  pageCount: number,
  menuCount = FRAMEWORKS.length + 1,
) {
  const notes: string[] = []
  const wide = width >= SIDE_FROM
  const seen = await page.evaluate(() => {
    const shown = (sel: string) =>
      [...document.querySelectorAll(sel)].some((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
      })
    const text = document.querySelector('.u-prose')?.getBoundingClientRect()
    const rail = document.querySelector('.ds-rail')?.getBoundingClientRect()
    const cut = [...document.querySelector('.ds-head')!.children]
      .filter((c) => {
        const b = c.getBoundingClientRect()
        return b.width > 0 && b.right > innerWidth + 1
      })
      .map((c) => (c.textContent ?? '').trim().slice(0, 20) || c.tagName.toLowerCase())
    return {
      hasSide: !!document.querySelector('.ds-frame[data-side]'),
      side: shown('.ds-side'),
      rail:
        text && rail
          ? rail.left >= text.right
            ? 'beside'
            : rail.top >= text.bottom
              ? 'under'
              : 'over'
          : null,
      menu: shown('[data-k="menu"]'),
      main: !!document.querySelector('.ds main#main'),
      search: shown('[data-picker]'),
      framework: shown('.ds-fw'),
      privacy: !!document.querySelector('.ds-foot a[href="/privacy"]'),
      cut: cut.join(', '),
      scroll: document.documentElement.scrollWidth - innerWidth,
    }
  })
  if (seen.side !== (wide && seen.hasSide))
    notes.push(`the sidebar ${seen.side ? 'shows' : 'is hidden'} at ${width}px`)
  if (seen.rail && seen.rail !== (wide ? 'beside' : 'under'))
    notes.push(`the rail is ${seen.rail} the text at ${width}px`)
  if (seen.menu !== !wide)
    notes.push(`the menu button ${seen.menu ? 'shows' : 'is hidden'} at ${width}px`)
  if (!seen.main) notes.push('no main')
  if (!seen.search) notes.push('no search button in view')
  if (!seen.framework) notes.push('no framework menu in view')
  if (!seen.privacy) notes.push('the footer does not link /privacy')
  if (seen.cut) notes.push(`the controls run past the window: ${seen.cut}`)
  if (seen.scroll > 0) notes.push(`scrolls sideways by ${seen.scroll}px`)

  if (seen.framework) {
    await page.locator('.ds-fw:visible').first().click()
    const items = page.getByRole('menuitemradio')
    await items
      .first()
      .waitFor({ timeout: 3000 })
      .catch(() => {})
    if ((await items.count()) !== menuCount)
      notes.push(`the framework menu lists ${await items.count()} frameworks, want ${menuCount}`)
    await page.keyboard.press('Escape')
    await page
      .locator('.ds-menu')
      .waitFor({ state: 'detached', timeout: 3000 })
      .catch(() => notes.push('Escape does not close the framework menu'))
  }

  if (!wide) {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const dialog = page.getByRole('dialog', { name: 'Navigation' })
    await dialog
      .waitFor({ timeout: 3000 })
      .catch(() => notes.push('the menu button opens no Navigation dialog'))
    const listed = await dialog.locator('.ds-nav a[href^="/docs/"]').count()
    if (seen.hasSide && listed !== pageCount)
      notes.push(`the navigation dialog lists ${listed} components, the site has ${pageCount}`)
    await page.keyboard.press('Escape')
    await dialog
      .waitFor({ state: 'detached', timeout: 3000 })
      .catch(() => notes.push('Escape does not close the navigation dialog'))
  }
  return notes
}

/** The rail's "On this page", or the keys on the wall: exactly `ids`, in order, each with its target. */
async function tocProblems(page: Page, ids: string[], links = '.ds-rail .ds-toc a') {
  const listed = await page
    .locator(links)
    .evaluateAll((els) => els.map((e) => (e.getAttribute('href') ?? '').replace(/^#/, '')))
  const notes: string[] = []
  if (listed.join() !== ids.join())
    notes.push(`On this page lists ${listed.join(', ')}; the page has ${ids.join(', ')}`)
  const missing = await page.evaluate(
    (list) => list.filter((id) => !document.getElementById(id)),
    listed,
  )
  if (missing.length) notes.push(`On this page links to no ${missing.join(', ')}`)
  return notes
}

/** The rail marks the section scrolled to where its link lands. */
async function tocFollows(page: Page, ids: string[]) {
  const notes: string[] = []
  for (const id of ids) {
    let reaches = true
    // Examples mounting below the section shift it, so it is placed again once they settled.
    for (let pass = 0; pass < 3; pass++) {
      reaches = await page.evaluate((s) => {
        const el = document.getElementById(s)!
        const px = (value: string) => Number.parseFloat(value) || 0
        const margin =
          px(getComputedStyle(el).scrollMarginTop) +
          px(getComputedStyle(document.documentElement).scrollPaddingTop)
        const to = el.getBoundingClientRect().top + scrollY - margin
        scrollTo(0, to)
        return to <= document.documentElement.scrollHeight - innerHeight
      }, id)
      await page.waitForTimeout(400)
    }
    if (!reaches) continue
    const marked = await page
      .waitForFunction(
        (s) =>
          document
            .querySelector('.ds-rail .ds-toc a[aria-current="location"]')
            ?.getAttribute('href') === `#${s}`,
        id,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false)
    if (!marked) notes.push(`On this page does not mark #${id} in view`)
  }
  await page.evaluate(() => scrollTo(0, 0))
  return notes
}

/* The home page (app/home/Home.tsx). */

const HOME_OK: Record<string, string> = {
  site: 'the theme holds between / and /docs/dialog; its links into the site resolve; no upstream, no release date',
  keyboard:
    'each live part lights the keys it answers; the drawn Enter opens the menu, which lights Escape',
  lanes: 'one key, drawn or real, moves the six packages, each with its event',
  caps: 'each cap changes the drawing and the four parts; the filter finds a part and shows it',
  languages:
    'every language links the others, as hreflang too; the menu changes the page and its lang',
  blog: 'the newest note and its post open in a language, with the English post as the canonical one; a number key goes to its section',
  changelog:
    'every release of both products is there; the filter and its hash keep one product, or the releases with breaking changes',
  benchmarks:
    'each app and each measurement has its bars and its chart, with the p99 beside the rates, in a language too; the menu of a narrow header leads to the page',
  snow: 'it snows once the footer switch is on, on the next page too, until it is off',
  prompt:
    'the prompt loads near the window and follows the framework, and the copy button copies it',
}
interface History {
  points: {
    id: string
    label: string
    kind: string
    failed: number
    tests: Partial<Record<Fw | 'shared', { passed: number } | null>>
  }[]
}

const litKeys = (page: Page, board: string) =>
  page
    .locator(`${board} [data-lit][data-key]`)
    .evaluateAll((els) => [...new Set(els.map((el) => (el as HTMLElement).dataset.key!))])

async function homeProblems(browser: Browser, base: string, axePath: string, shots: string) {
  const results: [string, string[]][] = []
  for (const [lang, path] of Object.entries(HOME_PAGES))
    for (const [width, theme] of combos(WIDTHS)) {
      const notes: string[] = []
      const { context, page, errors } = await openPage(browser, width, theme)
      try {
        await page.goto(`${base}${path}`)
        await page.waitForLoadState('networkidle')
        if ((await themeOf(page)) !== theme) notes.push('theme not applied')
        notes.push(...(await sectionOrder(page, HOME_SECTIONS)))
        const seen = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          titles: document.querySelectorAll('h1').length,
          scroll: document.documentElement.scrollWidth - innerWidth,
        }))
        if (seen.lang !== lang) notes.push(`html lang is ${seen.lang}`)
        if (seen.titles !== 1) notes.push(`${seen.titles} h1`)
        if (seen.scroll > 0) notes.push(`scrolls sideways by ${seen.scroll}px`)
        const axe = await runAxe(page, axePath)
        if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
        if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
        if (shots && width !== 1024) {
          mkdirSync(shots, { recursive: true })
          await page.evaluate(() => scrollTo(0, 0))
          await page.screenshot({
            path: `${shots}/home-${lang}-${width}-${theme}.png`,
            fullPage: true,
          })
        }
      } catch (e) {
        notes.push(firstLine(e))
      }
      results.push([`${path} ${width} ${theme}`, notes])
      await context.close()
    }

  const { context, page, errors } = await openPage(browser, 1440)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const check = async (what: string, run: (notes: string[]) => Promise<void>) => {
    const notes: string[] = []
    try {
      await run(notes)
    } catch (e) {
      notes.push(firstLine(e))
    }
    if (errors.length) notes.push(`console errors: ${errors.splice(0).slice(0, 2).join(' | ')}`)
    results.push([what, notes])
  }

  await check('site', async (notes) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto(`${base}/docs/dialog/`)
    await page.locator('.cp-page').waitFor()
    await page.waitForLoadState('networkidle')
    if ((await themeOf(page)) !== 'light') notes.push('dark before the toggle (no stored theme)')
    await page.locator('.ds-head [aria-label="Dark mode"]').click()
    if ((await page.evaluate(() => localStorage.getItem('docs-theme'))) !== 'dark')
      notes.push('the docs toggle does not store dark')
    await page.goto(`${base}/`)
    await page.waitForLoadState('networkidle')
    if ((await themeOf(page)) !== 'dark') notes.push('dark theme lost going to /')
    const inside = await page
      .locator('.hm a[href^="/"]')
      .evaluateAll((els) => [...new Set(els.map((el) => (el as HTMLAnchorElement).pathname))])
    if (!inside.includes('/docs/dialog')) notes.push('/ does not link /docs/dialog')
    for (const path of inside) {
      const res = await fetch(`${base}${path}`).catch(() => null)
      if (!res?.ok) notes.push(`${path} answers ${res?.status ?? 'nothing'}`)
    }
    const dialog = page.locator('#find a[href^="/docs/"]:visible').first()
    await dialog.focus()
    await dialog.click()
    await page.locator('.cp-page').waitFor()
    if ((await themeOf(page)) !== 'dark') notes.push('dark theme lost going to /docs/dialog')
    await page.goto(`${base}/`)
    const text = await page.locator('.hm').innerText()
    if (/upstream|@base-ui\/react|Base UI today/i.test(text)) notes.push('the page names upstream')
    if (RELEASE_DATE.test(text)) notes.push(`release date: "${text.match(RELEASE_DATE)![0]}"`)
  })

  await check('keyboard', async (notes) => {
    await page.goto(`${base}/`)
    await page.waitForLoadState('networkidle')
    const board = '.hm-board'
    for (const [demo, keys] of Object.entries(HOME_DEMOS)) {
      await page.locator(`[data-demo="${demo}"]`).click()
      const example = page
        .locator('[data-hm-stage] .cp-mount')
        .locator('button, input, [role="switch"]')
        .first()
      await example.waitFor()
      await example.focus()
      await page.waitForTimeout(300)
      const lit = await litKeys(page, board)
      const dark = keys.filter((key) => !lit.includes(key))
      if (dark.length) notes.push(`${demo}: ${dark.join(', ')} not lit (${lit.join(', ')})`)
    }
    await page.locator('[data-demo="menu"]').click()
    const item = page.getByRole('menuitem').first()
    await page.locator('[data-hm-stage] .cp-mount button').first().focus()
    await page.locator(`${board} [data-key="Enter"]`).first().click()
    await item.waitFor()
    if (!(await litKeys(page, board)).includes('Escape'))
      notes.push('Escape is dark on an open menu')
    await page.keyboard.press('Escape')
    await item.waitFor({ state: 'detached' })
  })

  await check('lanes', async (notes) => {
    const lanes = page.locator('[data-lane]')
    await lanes.first().scrollIntoViewIfNeeded()
    await page.waitForFunction(() => {
      const all = [...document.querySelectorAll('[data-lane]')]
      return all.length === 6 && all.every((lane) => lane.querySelector('[aria-valuenow]'))
    })
    const values = () =>
      lanes.evaluateAll((els) =>
        els.map((el) => Number(el.querySelector('[aria-valuenow]')!.getAttribute('aria-valuenow'))),
      )
    const [before] = await values()
    await page.locator('.hm-lane-keys [data-key="ArrowRight"]').click()
    await page.waitForTimeout(400)
    if ((await values()).some((value) => value !== before + 1))
      notes.push(`the drawn key leaves them at ${(await values()).join(', ')}`)
    await lanes.nth(2).locator('[aria-valuenow]').first().focus()
    await page.keyboard.press('End')
    await page.waitForTimeout(400)
    if ((await values()).some((value) => value !== 100))
      notes.push(`the real key leaves them at ${(await values()).join(', ')}`)
  })

  await check('caps', async (notes) => {
    const caps = page.locator('button[data-look]')
    for (let i = 0; i < (await caps.count()); i++) {
      const look = await caps.nth(i).getAttribute('data-look')
      await caps.nth(i).click()
      await page.locator(`.hm-looks[data-look="${look}"] > *`).first().waitFor()
      if ((await caps.nth(i).getAttribute('aria-pressed')) !== 'true')
        notes.push(`the cap ${look} is not chosen`)
    }
    await page.locator('[data-hm-filter]').fill('date pick')
    const found = page.locator('#find a[data-component]:visible')
    await page.locator('#find a[data-component="date-picker"]').waitFor()
    if (await page.locator('#find a[data-component="dialog"]:visible').count())
      notes.push('the filter keeps Dialog for "date pick"')
    await page.locator('[data-hm-filter]').press('ArrowDown')
    await page
      .locator(`[data-peek="${await found.first().getAttribute('data-component')}"]`)
      .waitFor()
  })

  await check('languages', async (notes) => {
    for (const path of Object.values(HOME_PAGES)) {
      const html = await (await fetch(`${base}${path}`)).text()
      for (const tag of [...LANGS.map((lang) => lang.tag), 'x-default'])
        if (!new RegExp(`<link[^>]*hreflang="${tag}"`).test(html))
          notes.push(`${path} has no hreflang ${tag}`)
    }
    await page.goto(`${base}/`)
    await page.waitForLoadState('networkidle')
    const title = await page.locator('h1').innerText()
    const trigger = page.locator('[data-k="languages"]')
    const items = page.getByRole('menuitem')
    await trigger.click()
    await items.first().waitFor()
    const names = await items.allInnerTexts()
    if (names.join() !== LANGS.map(({ name }) => name).join())
      notes.push(`the menu lists ${names.join()}`)
    await page.keyboard.press('Escape')
    await items.first().waitFor({ state: 'detached' })
    for (const width of [1440, 900, 640, 360]) {
      await page.setViewportSize({ width, height: 900 })
      if (!(await trigger.isVisible())) {
        await page.locator('[data-k="menu"]').click()
        const sheet = page.locator('.ds-sheet a[hreflang]')
        await sheet.first().waitFor()
        if ((await sheet.count()) !== LANGS.length)
          notes.push(`the phone menu does not list the languages at ${width}px`)
        await page.keyboard.press('Escape')
        await sheet.first().waitFor({ state: 'detached' })
        continue
      }
      await trigger.click()
      await items.first().waitFor()
      const box = (await page.getByRole('menu').boundingBox())!
      if (box.x < 0 || box.x + box.width > width)
        notes.push(`the menu leaves the window at ${width}px`)
      await page.keyboard.press('Escape')
      await items.first().waitFor({ state: 'detached' })
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    await trigger.click()
    await page.getByRole('menuitem', { name: 'Türkçe' }).click()
    await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/tr', { timeout: 10000 })
    await page.locator('html[lang="tr"]').waitFor()
    if ((await page.locator('h1').innerText()) === title) notes.push('the title is not translated')
    if (await items.count()) notes.push('the menu stays open')
  })

  await check('blog', async (notes) => {
    await page.goto(`${base}/de/blog`)
    await page.waitForLoadState('networkidle')
    await page.locator('.bl-newest').click()
    await page.waitForURL((u) => u.pathname.startsWith('/de/blog/'), { timeout: 10000 })
    await page.locator('.bl-prose').waitFor()
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href')
    const slug = new URL(page.url()).pathname.replace('/de', '').replace(/\/$/, '')
    if (canonical !== `https://hamur.dev${slug}`)
      notes.push(`the canonical address is ${canonical}`)
    const keys = page.locator('.u-toc-case a')
    const want = await keys.nth(1).getAttribute('href')
    await page.keyboard.press('2')
    await page.waitForURL((u) => u.hash === want, { timeout: 5000 }).catch(() => {})
    if (new URL(page.url()).hash !== want)
      notes.push(`the key 2 goes to ${new URL(page.url()).hash}, not ${want}`)
    if ((await keys.count()) !== (await page.locator('.bl-prose h2[id]').count()))
      notes.push('a section has no key')
    if ((await page.locator('[data-k="end"] > *').count()) !== 2)
      notes.push('the end does not name an older and a newer post')
    const axe = await runAxe(page, axePath)
    if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
  })

  await check('changelog', async (notes) => {
    await page.goto(`${base}/changelog`)
    await page.waitForLoadState('networkidle')
    const shown = () =>
      page.locator('[data-release]:visible').evaluateAll((els) => els.map((el) => el.id))
    const all = await shown()
    const ui = all.filter((id) => id.startsWith('ui-'))
    if (!ui.length || ui.length === all.length) notes.push(`the page holds ${all.join()}`)
    const pick = (name: RegExp) =>
      page.locator('[data-k="pick"]').getByRole('button', { name }).click()
    await pick(/^UI \d+$/)
    if ((await shown()).join() !== ui.join()) notes.push('the UI filter keeps other releases')
    await pick(/^Breaking \d+$/)
    const breaking = await shown()
    const marked = await page
      .locator('[data-release]:visible:has(.cl-badge, .cl-breaking)')
      .evaluateAll((els) => els.map((el) => el.id))
    if (!breaking.length || breaking.join() !== marked.join())
      notes.push(`the breaking filter shows ${breaking.join()}, marked are ${marked.join()}`)
    await page.goto(`${base}/tr/changelog#server`)
    await page
      .locator('[data-k="pick"] [aria-pressed="true"]', { hasText: 'Server' })
      .waitFor({ timeout: 5000 })
    if ((await shown()).some((id) => id.startsWith('ui-'))) notes.push('#server shows UI releases')
    const axe = await runAxe(page, axePath)
    if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
  })

  await check('benchmarks', async (notes) => {
    await page.goto(`${base}/benchmarks`)
    await page.waitForLoadState('networkidle')
    const main = page.locator('main')
    for (const [app, framework, other] of [
      ['React', 'Next.js', 'Nuxt'],
      ['Vue', 'Nuxt', 'Next.js'],
    ]) {
      await page.locator('[data-k="app"]').getByRole('button', { name: app, exact: true }).click()
      const names = (await main.locator('.bm-bars').allInnerTexts()).join()
      if (!names.includes(framework) || names.includes(other))
        notes.push(`the ${app} bars are ${names}`)
    }
    const charts = new Set<string>()
    const bars = new Set<string>()
    const picks = page.locator('[data-k="metric"] button')
    let p99 = 0
    for (const pick of await picks.all()) {
      await pick.click()
      charts.add(await main.locator('svg[role="img"]').innerHTML())
      bars.add(await main.locator('.bm-bars').innerText())
      p99 += await main.locator('.bm-bars small', { hasText: /^p99 / }).count()
    }
    const measured = await picks.count()
    if (!measured || charts.size !== measured || bars.size !== measured)
      notes.push(`${measured} measurements, ${charts.size} charts and ${bars.size} sets of bars`)
    if (!p99) notes.push('no p99 beside the rates')
    const axe = await runAxe(page, axePath)
    if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
    await page.setViewportSize({ width: 340, height: 800 })
    await page.goto(`${base}/benchmarks`)
    await page.waitForLoadState('networkidle')
    const narrow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (narrow > 0) notes.push(`scrolls sideways by ${narrow}px at 340px`)
    await page.setViewportSize({ width: 390, height: 900 })
    await page.goto(`${base}/de`)
    await page.waitForLoadState('networkidle')
    await page.locator('[data-k="menu"]').click()
    await page.getByRole('dialog').getByRole('link', { name: 'Benchmarks' }).click()
    await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/de/benchmarks', {
      timeout: 10000,
    })
    await page.locator('[data-k="past"]').waitFor()
    if (await page.getByRole('dialog').count()) notes.push('the menu stays open')
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) notes.push(`scrolls sideways by ${wide}px`)
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  await check('snow', async (notes) => {
    const snow = page.locator('[data-k="snow"]')
    const sky = page.locator('.ds-snow-sky')
    const reads = async (want: string) => {
      await page.goto(`${base}/`)
      await page.waitForLoadState('networkidle')
      if ((await snow.getAttribute('aria-pressed')) !== want)
        notes.push(`the snow is not ${want} on load`)
      if ((await sky.count()) !== (want === 'true' ? 1 : 0))
        notes.push(`${await sky.count()} skies`)
    }
    await reads('false')
    await snow.click()
    await reads('true')
    await snow.click()
    await reads('false')
  })

  await check('prompt', async (notes) => {
    await page.goto(`${base}/`)
    await page.waitForLoadState('networkidle')
    const prompt = page.locator('#server pre')
    if (await prompt.count()) notes.push('it loads before the window is near')
    await page.locator('#server').scrollIntoViewIfNeeded()
    const cap = (name: string) => page.locator('#server').getByRole('button', { name, exact: true })
    await cap('Nuxt').click()
    const text = (await prompt.textContent())!
    if (!text.startsWith('Move this app from Nuxt')) notes.push(`it reads "${text.slice(0, 60)}"`)
    if (!text.includes('/migrating-from-nuxt.md')) notes.push("it does not name Nuxt's guide")
    await cap('Copy the prompt').click()
    if ((await page.evaluate('navigator.clipboard.readText()')) !== text)
      notes.push('the copy button copies something else')
    await cap('Another one').click()
    if (!(await prompt.textContent())!.includes('There is no guide for this framework'))
      notes.push('Another one does not say that it has no guide')
  })
  await context.close()
  return results
}

/** The sections by id, all there and in this order. */
async function sectionOrder(page: Page, ids: string[]) {
  const order = await page.evaluate((list) => {
    const els = list.map((id) => document.getElementById(id))
    const missing = list.filter((_, i) => !els[i])
    const wrong = els.findIndex(
      (el, i) =>
        i > 0 &&
        el &&
        els[i - 1] &&
        !(els[i - 1]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    )
    return { missing, wrong: wrong > 0 ? list[wrong] : '' }
  }, ids)
  const notes: string[] = []
  if (order.missing.length) notes.push(`missing sections ${order.missing.join(', ')}`)
  if (order.wrong) notes.push(`section ${order.wrong} out of order`)
  return notes
}

/* The component page (routes/docs.tsx). */

/**
 * A component's Web page (BN-658, `?framework=web`): the sixth tab marks Web, the preview says
 * custom elements rendered it and holds `hamur-*` elements that are all defined, the code bar shows
 * the example's HTML, Installation gives the npm command, and the sections that are
 * the five frameworks' (Anatomy, the status card) are absent.
 */
async function webProblems(page: Page, source: string, data: Data) {
  const notes: string[] = []
  // The example loads its entries one after another once it is mounted.
  await page
    .waitForFunction(
      (prefix) =>
        [...document.querySelectorAll('.cp-preview .cp-mount *')].every(
          (e) => !e.localName.startsWith(prefix) || customElements.get(e.localName),
        ),
      `${ELEMENT_PREFIX}-`,
      { timeout: 10000 },
    )
    .catch(() => {})
  const seen = await page.evaluate((prefix) => {
    const tabs = [...document.querySelectorAll('.cp-code .u-tabs [role=tab]')].map((e) => [
      e.getAttribute('data-framework'),
      e.getAttribute('aria-selected'),
    ])
    const names = [
      ...new Set(
        [...document.querySelectorAll('.cp-preview .cp-mount *')]
          .map((e) => e.localName)
          .filter((n) => n.startsWith(prefix)),
      ),
    ]
    return {
      tabs,
      names,
      undefinedNames: names.filter((n) => !customElements.get(n)),
      line: document.querySelector('.cp-preview .u-rendered')?.textContent ?? '',
      code: document.querySelector('.cp-code')?.textContent ?? '',
      install: document.querySelector('#installation')?.parentElement?.textContent ?? '',
      anatomy: !!document.querySelector('#anatomy'),
      status: !!document.querySelector('#status'),
    }
  }, `${ELEMENT_PREFIX}-`)
  if (seen.tabs.length !== FRAMEWORKS.length + 1)
    notes.push(`${seen.tabs.length} framework tabs, want ${FRAMEWORKS.length + 1}`)
  const selected = seen.tabs.filter(([, s]) => s === 'true').map(([f]) => f)
  if (selected.join() !== 'web')
    notes.push(`the preview's tabs mark ${selected.join(', ') || 'none'}`)
  if (!seen.tabs.some(([f]) => f === 'web')) notes.push('no Web tab')
  if (!seen.line.toLowerCase().includes('custom elements'))
    notes.push(`the preview line reads "${seen.line}"`)
  // An entry with no elements (`@hamur/ui-web/hotkeys`) has an example with none.
  if (!seen.names.length && source.includes(`<${ELEMENT_PREFIX}-`))
    notes.push(`the preview holds no ${ELEMENT_PREFIX}-* element`)
  if (seen.undefinedNames.length) notes.push(`not defined: ${seen.undefinedNames.join(', ')}`)
  const compact = (t: string) => t.replace(/\s+/g, '')
  const lines = source.split('\n').filter((l) => l.trim())
  for (const line of [lines[0], lines.at(-1)!])
    if (!compact(seen.code).includes(compact(line)))
      notes.push(`the code bar lacks "${line.trim()}"`)
  if (!seen.install.includes('npm i @hamur/ui-web'))
    notes.push('Installation does not give npm i @hamur/ui-web')
  if (seen.anatomy) notes.push('Anatomy shows on a Web page')
  if (seen.status) notes.push('the status card shows on a Web page')
  notes.push(...(await webApiProblems(page, data)))
  return notes
}

/**
 * The API tables on a Web page: each part is titled by its custom element, and its rows are the
 * props that have a web name, written as the web has them (`force-render`, `.value`).
 */
async function webApiProblems(page: Page, data: Data) {
  const notes: string[] = []
  const shown = await page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('[data-api-part]')].map((part) => [
        part.getAttribute('data-api-part'),
        {
          title: part.querySelector('h3 code')?.textContent ?? '',
          names: [
            ...part.querySelectorAll('[data-api-table] [data-prop] td:first-child > code'),
          ].map((code) => code.textContent ?? ''),
        },
      ]),
    ),
  )
  for (const part of data.parts) {
    const row = shown[part.name]
    if (!row) {
      notes.push(`API: no block for ${part.name}`)
      continue
    }
    if (part.element && row.title !== `<${part.element}>`)
      notes.push(`API ${part.name} is titled "${row.title}", want <${part.element}>`)
    const want = part.props
      .filter((p) => !SHARED.includes(p.name) && p.frameworks.web)
      .map((p) =>
        p.frameworks.web!.via === 'property'
          ? `.${p.frameworks.web!.name}`
          : p.frameworks.web!.name,
      )
    if (row.names.join() !== want.join())
      notes.push(
        `API ${part.name} names ${row.names.slice(0, 3).join(', ')}, want ${want.slice(0, 3).join(', ')}`,
      )
  }
  return notes
}

/**
 * The page's order: the head, the preview, the status card, then the sections; the preview's
 * framework tabs mark the page's framework.
 */
async function layout(page: Page, fw: Fw, web: boolean) {
  const notes = await sectionOrder(page, SECTIONS)
  const head = await page.evaluate(() => {
    const order = ['.cp-head', '.cp-preview', '#status', '#installation'].map((s) =>
      document.querySelector(s),
    )
    const missing = order.filter((el) => !el).length
    const inOrder = order.every(
      (el, i) =>
        i === 0 ||
        !el ||
        !order[i - 1] ||
        !!(order[i - 1]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    )
    return { missing, inOrder }
  })
  if (head.missing) notes.push('no head, preview or status card')
  else if (!head.inOrder)
    notes.push('the head, preview and status card are not before Installation')
  const tabs = await page
    .locator('.cp-code .u-tabs [role=tab]')
    .evaluateAll((els) =>
      els.map((e) => [e.getAttribute('data-framework'), e.getAttribute('aria-selected')]),
    )
  const tabCount = FRAMEWORKS.length + (web ? 1 : 0)
  if (tabs.length !== tabCount) notes.push(`${tabs.length} framework tabs, want ${tabCount}`)
  const selected = tabs.filter(([, s]) => s === 'true').map(([f]) => f)
  if (selected.join() !== fw) notes.push(`the preview's tabs mark ${selected.join(', ') || 'none'}`)
  notes.push(...(await previewContent(page)))
  return notes
}

const CONTROL = 'button, input, select, textarea, a[href], [role=button], [tabindex]'

/**
 * The preview's example has rendered: its mount shows an element, and its first control is in the
 * server's page and in the hydrated one.
 */
async function previewContent(page: Page) {
  if (await page.locator('.cp-stage-note', { hasText: 'nothing to look at' }).count()) return []
  const live = await page.evaluate((control) => {
    const mount = document.querySelector('.cp-preview .cp-mount')
    return {
      found: !!mount,
      visible: [...(mount?.querySelectorAll('*') ?? [])].some((el) => {
        const box = el.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && el.checkVisibility()
      }),
      control: !!mount?.querySelector(control),
    }
  }, CONTROL)
  if (!live.found) return ['the preview has no mount']
  const notes: string[] = []
  if (!live.visible) notes.push('the preview shows no element')
  const html = await (await page.request.get(page.url())).text()
  const served = await page.evaluate(
    ([text, control]) => {
      const mount = new DOMParser()
        .parseFromString(text, 'text/html')
        .querySelector('.cp-preview .cp-mount')
      return {
        found: !!mount && mount.children.length > 0,
        control: !!mount?.querySelector(control),
      }
    },
    [html, CONTROL],
  )
  if (!served.found) notes.push('the server rendered an empty preview')
  else if (served.control !== live.control)
    notes.push(
      `the preview's first control is ${served.control ? 'on the server only' : 'in the browser only'}`,
    )
  return notes
}

async function runAxe(
  page: Page,
  path: string,
  o: { include?: string; exclude?: string[]; disable?: string[] } = {},
) {
  await page.addScriptTag({ path })
  // Wait for 300ms without a change to the page (at most 5s): a node replaced during the run (the
  // code highlighted late under load) is reported as `:root`.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let timer = setTimeout(finish, 300)
        const cap = setTimeout(finish, 5000)
        const observer = new MutationObserver(() => {
          clearTimeout(timer)
          timer = setTimeout(finish, 300)
        })
        observer.observe(document.body, { subtree: true, childList: true, characterData: true })
        function finish() {
          observer.disconnect()
          clearTimeout(timer)
          clearTimeout(cap)
          done()
        }
      }),
  )
  const found = await page.evaluate(async ({ include = 'body', exclude = [], disable = [] }) => {
    const context = exclude.length
      ? { include: [include], exclude }
      : document.querySelector(include)
    // @ts-expect-error axe is a global from the script tag.
    const r = await axe.run(context, {
      resultTypes: ['violations'],
      elementRef: true,
      rules: Object.fromEntries(disable.map((id) => [id, { enabled: false }])),
    })
    const spaces = /\s+/g
    const text = (el: Element) => (el.textContent ?? '').replace(spaces, ' ').trim().toLowerCase()
    // WCAG 2.5.3 is about the label of a control: what its nested widgets, groups, descriptions and
    // aria-hidden decoration show is not part of it, which axe's rule counts.
    const labelHolds = (el: Element) => {
      const own = el.cloneNode(true) as Element
      for (const nested of own.querySelectorAll(
        '[aria-hidden=true], [role=group], [role=treeitem], [role=button], button, a[href], input',
      ))
        nested.remove()
      const visible = text(own)
      for (const id of (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean))
        own.querySelector(`#${CSS.escape(id)}`)?.remove()
      // A description that is all the control shows is its visible label.
      const shown = text(own) || visible
      const ids = el.getAttribute('aria-labelledby')
      const name = ids
        ? ids
            .split(/\s+/)
            .map((id) => text(document.getElementById(id) ?? el))
            .join(' ')
        : (el.getAttribute('aria-label') ?? '').toLowerCase()
      return !shown || name.includes(shown)
    }
    return (
      r.violations as {
        id: string
        impact: string
        nodes: { target: string[]; element: Element }[]
      }[]
    )
      .map((v) => ({
        ...v,
        nodes:
          v.id === 'label-content-name-mismatch'
            ? v.nodes.filter((n) => !labelHolds(n.element))
            : v.nodes,
      }))
      .filter((v) => v.nodes.length && (v.impact === 'serious' || v.impact === 'critical'))
      .map(
        (v) =>
          `${v.id} (${v.nodes.length}: ${v.nodes
            .slice(0, 2)
            .map((n) => n.target.join(' '))
            .join(', ')})`,
      )
  }, o)
  return found
}

/* Apply (routes/apply.tsx), and the worker behind it. */

const EMAIL_RULE = 'Enter an email address like name@example.com.'
const GITHUB_RULE = 'Use a GitHub username: letters, numbers and single dashes, up to 39.'
const APPLY = 'Apply'
const APPLY_TITLE = 'Apply for early access · hamur'

const alerts = (page: Page) =>
  page
    .locator('#main [role=alert]')
    .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()))
const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? '')

/**
 * `/apply` at 1440 and 390 in both themes: the title, the shell, axe; an empty form names the
 * problem and focuses the field. With the worker behind `base` (`bun run serve`), once more end to
 * end.
 */
async function takePartProblems(
  browser: Browser,
  base: string,
  axePath: string,
  shots: string,
  pageCount: number,
) {
  const results: [string, string[]][] = []
  {
    for (const [width, theme] of combos([1440, 390])) {
      const notes: string[] = []
      const { context, page, errors } = await openPage(browser, width, theme)
      try {
        // The trailing slash.
        await page.goto(`${base}/apply/`)
        await page.waitForLoadState('networkidle')
        if ((await page.title()) !== APPLY_TITLE)
          notes.push(`/apply: title ${JSON.stringify(await page.title())}`)
        notes.push(...(await shellProblems(page, width, pageCount)).map((n) => `/apply: ${n}`))
        const axeApply = await runAxe(page, axePath)
        if (axeApply.length) notes.push(`/apply axe: ${axeApply.join(', ')}`)
        if (RELEASE_DATE.test(await page.locator('.ds').innerText()))
          notes.push('/apply names a release date')
        await page.locator('#main').getByRole('button', { name: APPLY }).click()
        const told = await alerts(page)
        for (const want of [EMAIL_RULE, 'Pick at least one framework.'])
          if (!told.includes(want)) notes.push(`/apply: the empty form does not say "${want}"`)
        if ((await focusedId(page)) !== 'tp-email') notes.push('/apply: the email is not focused')
        if (shots) await page.screenshot({ path: `${shots}/apply-${width}-${theme}.png` })
      } catch (e) {
        notes.push(firstLine(e))
      }
      if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
      results.push([`${width} ${theme}`, notes])
      await context.close()
    }
  }

  // End to end, when the worker answers (`bun run serve`), never on the live site's database.
  const live = ['hamur.dev', 'ui.productdevbook.com'].includes(new URL(base).hostname)
  // The worker's names API, unused by the site, only tells that a worker answers.
  const board = live
    ? null
    : await fetch(`${base}/api/names`)
        .then((r) => (r.headers.get('content-type')?.includes('json') ? r.json() : null))
        .catch(() => null)
  if (!board || !Array.isArray(board.names)) {
    console.log(`skip docs take part api: ${live ? 'the live site' : `no worker behind ${base}`}`)
    return results
  }
  const notes: string[] = []
  const { context, page, errors } = await openPage(browser, 1440)
  const email = `check-${Date.now().toString(36)}@example.com`
  try {
    await page.goto(`${base}/apply/`)
    await page.waitForLoadState('networkidle')
    await page.locator('#tp-email').fill(email)
    await page.locator('[data-fw="react"]').click()
    await page.locator('[data-fw="vue"]').click()
    await page.locator('#tp-gh').fill('-bad-')
    await page.locator('#main').getByRole('button', { name: APPLY }).click()
    if (!(await alerts(page)).includes(GITHUB_RULE))
      notes.push('a wrong GitHub username says nothing')
    await page.locator('#tp-gh').fill('octocat')
    await page.locator('#main').getByRole('button', { name: APPLY }).click()
    const done = page.locator('[data-done]')
    await done.waitFor({ timeout: 10000 })
    const text = (await done.textContent()) ?? ''
    for (const want of ['You are in line.', email, 'React and Vue'])
      if (!text.includes(want)) notes.push(`the answer misses "${want}"`)
    if (!(await done.evaluate((e) => e === document.activeElement)))
      notes.push('the answer is not focused')
  } catch (e) {
    notes.push(firstLine(e))
  }
  if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
  results.push(['api', notes])
  await context.close()
  return results
}

/* Components, Privacy, the not-found page (routes/components.tsx, privacy.tsx, not-found.tsx). */

const INFO_OK: Record<string, string> = {
  privacy: 'the head and the four sections, axe',
  'not found':
    'a missing address answers 404 with its path; /docs/dialgo offers Dialog; noindex; axe',
  addresses: '/?component= and /compare?component= move to the docs and Compare pages',
}

/**
 * `/components` at 1440 and 390 in both themes: the shell, axe, a card per page with the data's
 * parts, the shown count, a filter's count and the empty message, "Coming" with the locked
 * components. Once: `/privacy`, the not-found page (on a host that answers 404) and the
 * showcase's old address forms.
 */
async function infoProblems(
  browser: Browser,
  base: string,
  axePath: string,
  pages: { id: string; component: string; parts: number }[],
  locked: string[],
) {
  const results: [string, string[]][] = []
  {
    for (const [width, theme] of combos([1440, 390])) {
      const notes: string[] = []
      const { context, page, errors } = await openPage(browser, width, theme)
      try {
        await page.goto(`${base}/components/`)
        await page.waitForLoadState('networkidle')
        if ((await themeOf(page)) !== theme) notes.push('theme not applied')
        notes.push(...(await shellProblems(page, width, pages.length)))
        const axe = await runAxe(page, axePath)
        if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
        const cards = await page.locator('.ip-part[data-component]').evaluateAll((els) =>
          els.map((e) => ({
            id: e.getAttribute('data-component')!,
            label: e.querySelector('b')?.textContent ?? '',
            parts: e.querySelector('[data-parts]')?.getAttribute('data-parts') ?? null,
          })),
        )
        const shown = () => page.locator('[data-ip-shown]').getAttribute('data-ip-shown')
        if (cards.length !== pages.length)
          notes.push(`${cards.length} cards, the site has ${pages.length} pages`)
        if ((await shown()) !== String(pages.length)) notes.push(`the count says ${await shown()}`)
        for (const p of pages) {
          const card = cards.find((c) => c.id === p.id)
          if (!card) notes.push(`no card for ${p.id}`)
          else if (card.parts !== String(p.parts))
            notes.push(`${p.id} shows ${card.parts} parts, the data ${p.parts}`)
        }
        // A filter: the cards whose name holds it, case-insensitively.
        const query = 'menu'
        const want = cards.filter((c) => c.label.toLowerCase().includes(query)).length
        await page.locator('[data-ip-filter]').fill(query)
        if ((await shown()) !== String(want))
          notes.push(`"${query}" shows ${await shown()}, ${want} names hold it`)
        await page.locator('[data-ip-filter]').fill('zzzz')
        if (!(await page.locator('[data-ip-none]').count()) || (await shown()) !== '0')
          notes.push('a query nothing matches shows no empty message')
        await page.locator('[data-ip-filter]').fill('')
        const coming = ((await page.locator('[data-ip-coming]').textContent()) ?? '').replace(
          /\s+/g,
          '',
        )
        for (const l of locked) if (!coming.includes(l)) notes.push(`"Coming" misses ${l}`)
      } catch (e) {
        notes.push(firstLine(e))
      }
      if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
      results.push([`components ${width} ${theme}`, notes])
      await context.close()
    }
  }

  const { context, page } = await openPage(browser, 1440)
  // Privacy: the head and the four sections.
  {
    const notes: string[] = []
    try {
      await page.goto(`${base}/privacy/`)
      await page.waitForLoadState('networkidle')
      const h = await page
        .locator('#main h1, [data-section-id] h2')
        .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()))
      const want = [
        'What we keep',
        'What we store',
        'How we use it',
        'Changing or deleting it',
        'Terms',
      ]
      if (JSON.stringify(h) !== JSON.stringify(want)) notes.push(`headings ${JSON.stringify(h)}`)
      const sections = await page
        .locator('[data-section-id]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('data-section-id')))
      if (sections.join() !== 'stored,use,delete,terms')
        notes.push(`sections ${sections.join(', ')}`)
      notes.push(...(await tocProblems(page, ['stored', 'use', 'delete', 'terms'])))
      const axe = await runAxe(page, axePath)
      if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
    } catch (e) {
      notes.push(firstLine(e))
    }
    results.push(['privacy', notes])
  }

  // The not-found page: only a host that answers a missing path with 404 shows it.
  {
    const notes: string[] = []
    const missing = '/docs/dialgo'
    const status = await fetch(`${base}${missing}`)
      .then((r) => r.status)
      .catch(() => 0)
    if (status !== 404) console.log(`skip docs info not found: ${base} answers ${status}`)
    else
      try {
        await page.goto(`${base}${missing}`)
        await page.waitForLoadState('networkidle')
        const h1 = (await page.locator('#main h1').first().textContent())?.trim()
        if (h1 !== 'No key here') notes.push(`${missing} shows ${JSON.stringify(h1)}`)
        const path = await page.locator('[data-ip-path]').getAttribute('data-ip-path')
        if (path !== missing) notes.push(`You asked for says ${JSON.stringify(path)}`)
        if (!(await page.locator('[data-ip-matches] a[data-component="dialog"]').count()))
          notes.push(`Did you mean does not offer Dialog for ${missing}`)
        if ((await page.locator('meta[name=robots]').getAttribute('content')) !== 'noindex')
          notes.push('the page is not noindex')
        const axe = await runAxe(page, axePath)
        if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
      } catch (e) {
        notes.push(firstLine(e))
      }
    if (status === 404) results.push(['not found', notes])
  }

  // The showcase's old address forms.
  {
    const notes: string[] = []
    try {
      for (const [from, to] of [
        ['/?framework=vue&component=dialog', '/docs/dialog?framework=vue'],
        // With the slash; the host redirects it away, keeping the query.
        ['/compare/?component=switch', '/docs/switch'],
        ['/compare/?component=popover', '/compare/popover'],
      ]) {
        await page.goto(`${base}${from}`)
        await page
          .waitForURL((u) => `${u.pathname}${u.search}` === to, { timeout: 10000 })
          .catch(() => {})
        const at = new URL(page.url())
        if (`${at.pathname}${at.search}` !== to)
          notes.push(`${from} lands on ${at.pathname}${at.search}`)
      }
    } catch (e) {
      notes.push(firstLine(e))
    }
    results.push(['addresses', notes])
  }
  await context.close()
  return results
}

/* Brand (routes/brand.tsx, lib/brand.ts, scripts/ui/og/brand.ts). */

const BRAND_SECTIONS = ['logo', 'space', 'downloads', 'images', 'colors', 'type', 'usage']

async function brandProblems(browser: Browser, base: string, axePath: string, pageCount: number) {
  const results: [string, string[]][] = []
  {
    for (const [width, theme] of combos(WIDTHS)) {
      const notes: string[] = []
      const { context, page, errors } = await openPage(browser, width, theme)
      try {
        await page.goto(`${base}/brand/`)
        await page.waitForLoadState('networkidle')
        if ((await themeOf(page)) !== theme) notes.push('theme not applied')
        notes.push(...(await shellProblems(page, width, pageCount)))
        const sections = await Promise.all(
          (await page.locator('[data-section-id]').all()).map((l) =>
            l.getAttribute('data-section-id'),
          ),
        )
        if (sections.join() !== BRAND_SECTIONS.join()) notes.push(`sections ${sections.join(', ')}`)
        notes.push(...(await tocProblems(page, BRAND_SECTIONS, '.u-toc-case a')))
        if ((await page.locator('[data-brand-tile]').count()) !== 6)
          notes.push('not six logo tiles')
        const broken: string[] = await page.evaluate(`(async () => {
          const images = [...document.querySelectorAll('#main img')]
          for (const img of images) img.loading = 'eager'
          await Promise.all(images.map((img) => img.decode().catch(() => {})))
          return images.filter((img) => !img.naturalWidth).map((img) => img.src.slice(0, 60))
        })()`)
        if (broken.length) notes.push(`images not loaded: ${broken.join(', ')}`)
        const axe = await runAxe(page, axePath)
        if (axe.length) notes.push(`axe: ${axe.join(', ')}`)
      } catch (e) {
        notes.push(firstLine(e))
      }
      if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
      results.push([`${width} ${theme}`, notes])
      await context.close()
    }
  }

  {
    const notes: string[] = []
    const files = ['logo', 'mark'].flatMap((asset) =>
      ['dark', 'light', 'yellow'].flatMap((ground) =>
        ['svg', 'png'].map((ext) => `/brand/hamur-${asset}-${ground}.${ext}`),
      ),
    )
    for (const file of [
      ...files,
      '/brand/readme-dark.png',
      '/brand/github.png',
      '/og.png',
      '/og/home-tr.png',
      '/og/changelog.png',
      '/og/benchmarks.png',
      '/og/dialog.png',
    ]) {
      const res = await fetch(`${base}${file}`).catch(() => null)
      const type = res?.headers.get('content-type') ?? ''
      const want = file.endsWith('.svg') ? 'image/svg+xml' : 'image/png'
      if (!res?.ok || !type.startsWith(want)) notes.push(`${file} answers ${res?.status} ${type}`)
      else if (file.endsWith('.svg') && !(await res.text()).includes('<path'))
        notes.push(`${file} has no paths`)
    }
    results.push(['files', notes])
  }

  {
    const notes: string[] = []
    const { context, page, errors } = await openPage(browser, 1440, 'dark')
    try {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
      await page.goto(`${base}/docs/dialog/`)
      await page.waitForLoadState('networkidle')
      const logo = page.locator('.ds-head .ds-logo')
      const open = async () => {
        await logo.click({ button: 'right' })
        await page.getByRole('menu').waitFor({ timeout: 3000 })
      }
      await open()
      const items = (await page.getByRole('menu').getByRole('menuitem').allTextContents()).map(
        (t) => t.trim(),
      )
      const want = ['Copy logo as SVG', 'Copy logo as PNG', 'Copy mark as SVG', 'Brand assets']
      if (items.join() !== want.join()) notes.push(`the menu lists ${items.join(', ')}`)
      if (!(await page.getByRole('menu').getByRole('separator').count()))
        notes.push('no separator before Brand assets')
      await page.getByRole('menuitem', { name: 'Copy logo as SVG' }).click()
      await page
        .locator('.ds-head .ds-logo-status')
        .filter({ hasText: /copied/i })
        .waitFor({ timeout: 3000 })
        .catch(() => notes.push('no copied status after Copy logo as SVG'))
      const text: string = await page.evaluate('navigator.clipboard.readText()')
      if (!text.startsWith('<svg') || !text.includes('fill="#e6e6e2"'))
        notes.push(`the copied logo is not the dark-theme SVG: ${text.slice(0, 60)}`)
      await open()
      await page.getByRole('menuitem', { name: 'Copy logo as PNG' }).click()
      const status = page.locator('.ds-head .ds-logo-status')
      await status
        .filter({ hasText: /as PNG|could not/i })
        .waitFor({ timeout: 5000 })
        .catch(() => {})
      if (!/as PNG/.test((await status.textContent()) ?? ''))
        notes.push(`Copy logo as PNG says ${JSON.stringify(await status.textContent())}`)
      const png: string = await page.evaluate(
        `navigator.clipboard.read().then((items) => items.map((i) => i.types.join()).join())`,
      )
      if (!png.includes('image/png')) notes.push(`Copy logo as PNG put ${png || 'nothing'}`)
      await open()
      await page.getByRole('menuitem', { name: 'Brand assets' }).click()
      await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/brand', { timeout: 5000 })
      await page
        .locator('#main h1', { hasText: 'Take the logo' })
        .waitFor({ timeout: 5000 })
        .catch(() => notes.push('Brand assets does not open the brand page'))
      await page.goto(`${base}/docs/dialog/`)
      await page.waitForLoadState('networkidle')
      await logo.click()
      await page.waitForURL((u) => u.pathname === '/', { timeout: 5000 })
    } catch (e) {
      notes.push(firstLine(e))
    }
    if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
    results.push(['menu', notes])
    await context.close()
  }
  return results
}

/* The component page's structure. */

/**
 * One `h2` per section, the head's title and framework, On this page in the page's order and
 * following the scroll, every example's code clamped on load.
 */
/** Whether the component's content file has this section, which the page then shows. */
const hasSection = (root: string, id: string, section: string) => {
  const path = resolve(root, `apps/ui-showcase/src/content/${id}.md`)
  return existsSync(path) && readFileSync(path, 'utf8').split('\n').includes(`## ${section}`)
}

async function structure(page: Page, data: Data, label: string, last: string[]) {
  const notes: string[] = []
  const heads = await page.evaluate((ids) => {
    const out: string[] = []
    for (const id of ids) {
      const h2 = document.getElementById(id)
      if (!h2?.matches('h2.u-h2')) out.push(`#${id} is not a section head`)
      const section = h2?.closest('section')
      if (section && section.querySelectorAll('h2').length !== 1)
        out.push(`#${id}'s section has ${section.querySelectorAll('h2').length} h2`)
    }
    return out
  }, SECTIONS)
  notes.push(...heads)
  const fw = new URL(page.url()).searchParams.get('framework') as Fw
  const head = await page.evaluate(() => ({
    h1: document.querySelector('.cp-head h1')?.textContent?.trim() ?? '',
    eyebrow: document.querySelector('.cp-head .u-crumb b')?.textContent?.trim() ?? '',
  }))
  if (head.h1 !== label) notes.push(`the head says "${head.h1}", not "${label}"`)
  if (head.eyebrow !== LABEL[fw]) notes.push(`the eyebrow names ${head.eyebrow}, not ${LABEL[fw]}`)
  // On this page: the sections, each example under Examples and each part under API reference.
  const examples = await page
    .locator('#main h3[id^="ex-"]')
    .evaluateAll((els) => els.map((e) => e.id))
  const toc = [
    'installation',
    'anatomy',
    'examples',
    ...examples,
    'api',
    ...data.parts.map((p) => `api-${p.name}`),
    'keyboard',
    ...last,
  ]
  notes.push(...(await tocProblems(page, toc)))
  notes.push(...(await tocFollows(page, ['examples', 'api'])))
  const open = await page.locator('#main .cp-clamp[data-expanded]').count()
  if (open) notes.push(`${open} examples show their full code on load`)
  return notes
}

async function counts(page: Page, row: { parts: number }, rows: Record<string, number>) {
  const notes: string[] = []
  const api = await page.evaluate(() => {
    const s = document.querySelector('[data-api-parts]')
    return { parts: s?.getAttribute('data-api-parts'), props: s?.getAttribute('data-api-props') }
  })
  const props = Object.values(rows).reduce((n, x) => n + x, 0)
  if (api.parts !== String(row.parts)) notes.push(`API parts ${api.parts} vs ${row.parts}`)
  if (api.props !== String(props)) notes.push(`API props ${api.props} vs ${props}`)
  const tables = await page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('[data-api-table]')].map((t) => [
        t.getAttribute('data-api-table'),
        [...t.querySelectorAll('[data-prop]')].map((r) => r.getAttribute('data-prop')),
      ]),
    ),
  )
  for (const [part, n] of Object.entries(rows)) {
    const shown = tables[part] ?? []
    if (shown.length !== n) notes.push(`${part} table has ${shown.length} rows, data ${n}`)
    const shared = shown.filter((p) => SHARED.includes(p!))
    if (shared.length) notes.push(`${part} table lists ${shared.join(', ')}`)
  }
  return notes
}

/**
 * The preview's state readout (`open = false`): each name is a state prop of the data (a prop
 * with a `default…` twin) in the framework's syntax; for a popup, opening it sets `open` to true
 * and Escape back to false; for a disclosure, a click on the trigger and a second one.
 */
async function readout(page: Page, data: Data, fw: Fw, id: string) {
  // Only a component with a state prop shows one.
  const box = page.locator('.cp-preview .cp-readout')
  if (!(await box.count())) return []
  const text = ((await box.textContent()) ?? '').trim()
  const cap = (n: string) => n[0].toUpperCase() + n.slice(1)
  const stateNames = new Set(
    data.parts.flatMap((p) =>
      p.props
        .filter((x) => x.kind === 'prop' && p.props.some((y) => y.name === `default${cap(x.name)}`))
        .map((x) => x.frameworks[fw]?.name ?? x.name),
    ),
  )
  const notes: string[] = []
  const pairs = text.split(' · ').map((pair) => pair.split(' = '))
  for (const [name] of pairs)
    if (!stateNames.has(name)) notes.push(`the readout names ${name}, not a state prop of the data`)
  const root = data.parts.find((p) => p.name === 'Root')
  const open = root?.props.find((p) => p.name === 'open' && p.kind === 'prop')
  const openName = open ? (open.frameworks[fw]?.name ?? 'open') : ''
  if (!openName || !pairs.some(([n]) => n === openName)) return notes
  const trigger = page
    .locator('.cp-preview .cp-mount :is([aria-haspopup], [aria-expanded])')
    .first()
  if (!(await trigger.count())) return notes
  const reads = (value: string) =>
    page
      .waitForFunction(
        (want) => document.querySelector('.cp-preview .cp-readout')?.textContent?.includes(want),
        `${openName} = ${value}`,
        { timeout: 10000 },
      )
      .then(() => true)
      .catch(() => false)
  // A popup opens the way a reader opens it (typing for Autocomplete, a hover for Tooltip) and
  // Escape closes it; a disclosure (Collapsible) has no Escape, so a second click closes it;
  // a tour's or a palette's backdrop covers its Trigger, so Escape closes those.
  const popup = POPUP_DEMOS[id]
  if (popup) await popup.open(page).catch(() => {})
  else await trigger.click().catch(() => {})
  if (!(await reads('true')))
    notes.push(`the trigger does not set the readout's ${openName} to true`)
  if (popup || COVERED_TRIGGER.has(id)) {
    await page.keyboard.press('Escape')
    await page.mouse.move(0, 0)
    if (!(await reads('false')))
      notes.push(`Escape does not set the readout's ${openName} to false`)
  } else {
    await trigger.click().catch(() => {})
    if (!(await reads('false')))
      notes.push(`a second click does not set the readout's ${openName} to false`)
  }
  return notes
}

/* Previous and next: the pages before and after this one, A to Z. */
async function neighbours(page: Page, id: string) {
  // The pages A to Z, from the sidebar's components, by the label text before the `new` badge.
  const order = await page.locator('.ds-side .ds-nav a[href^="/docs/"]').evaluateAll((els) =>
    els
      .map((e) => [
        new URL((e as HTMLAnchorElement).href).pathname.split('/')[2],
        (e.firstChild?.textContent ?? '').trim(),
      ])
      .toSorted((a, b) => a[1].localeCompare(b[1], 'en'))
      .map(([v]) => v),
  )
  const i = order.indexOf(id)
  if (i < 0) return [`the sidebar does not list ${id}`]
  const want = [order[(i - 1 + order.length) % order.length], order[(i + 1) % order.length]]
  const got = await page.evaluate(() =>
    ['.u-pager a[rel=prev]', '.u-pager a[rel=next]'].map(
      (s) => document.querySelector<HTMLAnchorElement>(s)?.pathname.split('/')[2] ?? '',
    ),
  )
  return got[0] === want[0] && got[1] === want[1]
    ? []
    : [`prev/next go to ${got.join(', ')}; the A to Z neighbours are ${want.join(', ')}`]
}

/* The site: sitemap, the sidebar and the search, and the redirect, against the pages. */
async function siteProblems(
  browser: Browser,
  base: string,
  pages: { id: string; component: string }[],
  locked: string[],
  fileOf: Map<string, string>,
  newComponents: string[],
) {
  const notes: string[] = []
  const ids = pages.map((p) => p.id)
  const sitemap = await fetch(`${base}/sitemap.xml`)
    .then((r) => (r.ok ? r.text() : ''))
    .catch(() => '')
  const listed = [...sitemap.matchAll(/<loc>https?:\/\/[^/<]+(\/[^<]*)<\/loc>/g)].map((m) => m[1])
  // Every docs page from the check's own list; the other addresses as the sitemap script lists them.
  const want = [
    ...sitemapPaths().filter((p) => !p.startsWith('/docs/')),
    ...ids.map((id) => `/docs/${id}`),
  ]
  const missing = want.filter((p) => !listed.includes(p))
  const extra = listed.filter((p) => !want.includes(p))
  if (!sitemap) notes.push('no /sitemap.xml')
  else if (missing.length || extra.length)
    notes.push(
      `sitemap.xml misses ${missing.join(', ') || 'nothing'} and adds ${extra.join(', ') || 'nothing'}`,
    )
  const { context, page } = await openPage(browser, 1440)
  await page.goto(`${base}/docs/${ids[0]}/`)
  await page.locator('.cp-page').waitFor({ timeout: 30000 })
  // The sidebar's Components group lists every page.
  const side = await page.locator('.ds-side .ds-nav a[href^="/docs/"]').evaluateAll((els) =>
    els.map((e) => [
      new URL((e as HTMLAnchorElement).href).pathname.split('/')[2],
      [...e.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join('')
        .trim(),
    ]),
  )
  const sideIds = side.map(([id]) => id)
  const absent = ids.filter((id) => !sideIds.includes(id))
  if (absent.length) notes.push(`the sidebar misses ${absent.join(', ')}`)
  const strays = sideIds.filter((id) => !ids.includes(id))
  if (strays.length) notes.push(`the sidebar lists ${strays.join(', ')}, which have no page`)
  // The search (⌘K) finds every page by its label and marks the new ones.
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('ControlOrMeta+k')
  const input = page.locator('.ds-pick input')
  await input.waitFor({ timeout: 5000 })
  const groupOf = new Map<string, string>()
  for (const [id, label] of side) {
    await input.fill(label)
    const option = page.locator(`.ds-pick [role=option][data-component="${id}"]`)
    const found = await option
      .waitFor({ timeout: 3000 })
      .then(() => true)
      .catch(() => false)
    if (!found) notes.push(`the search does not find ${label} (${id})`)
    else
      groupOf.set(
        id,
        (await option.evaluate(
          (e) => e.closest('[role=group]')?.querySelector('.ds-pick-label span')?.textContent,
        )) ?? '',
      )
  }
  await input.fill('')
  const tagged = await page
    .locator('.ds-pick [role=option]:has(.u-tag)')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-component')!))
  const newIds = newComponents.filter((id) => ids.includes(id))
  if (tagged.toSorted().join() !== newIds.toSorted().join())
    notes.push(`"new" on ${tagged.join(', ')}; newComponents has ${newIds.join(', ')}`)
  // The first match is highlighted as one types; ↓ moves to the next, Enter opens it.
  const query = side[1][1]
  const matches = side.filter(([id, label]) =>
    [label, groupOf.get(id) ?? ''].some((t) => t.toLowerCase().includes(query.toLowerCase())),
  )
  const target = (matches[1] ?? matches[0])[0]
  await input.fill(query)
  // The `/ui` results follow the docs ones: a single docs match has no next one to move to.
  if (matches.length > 1) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  const opened = await page
    .waitForURL((u) => u.pathname.replace(/\/$/, '') === `/docs/${target}`, { timeout: 10000 })
    .then(() => true)
    .catch(() => false)
  if (!opened) notes.push(`↓ and Enter in the search for "${query}" do not open ${target}`)
  // A registered entry that is not a component of the data redirects to its example.
  const lockedIds = new Set(
    [...fileOf].filter(([, file]) => locked.includes(file)).map(([id]) => id),
  )
  for (const id of [...fileOf.keys()].filter((k) => !ids.includes(k) && !lockedIds.has(k))) {
    await page.goto(`${base}/docs/${id}/?framework=vue`)
    const landed = await page
      .waitForURL((u) => u.pathname !== `/docs/${id}/` && u.hash === `#ex-${id}`, {
        timeout: 10000,
      })
      .then(() => new URL(page.url()))
      .catch(() => null)
    if (!landed) {
      notes.push(`/docs/${id}/ does not redirect to its example`)
      continue
    }
    if (landed.searchParams.get('framework') !== 'vue')
      notes.push(`/docs/${id}/ drops ?framework= on the redirect`)
    // Not a `<style>`: Scroll Area's viewport puts one first, and it is never visible.
    const live = await page
      .locator(`[data-ex-stage="${id}"] .cp-mount *:not(style)`)
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false)
    if (!live) notes.push(`the ${id} example does not mount on ${landed.pathname}`)
    // The showcase's address form lands on the same example.
    await page.goto(`${base}/docs?component=${id}&framework=svelte`)
    const again = await page
      .waitForURL((u) => u.hash === `#ex-${id}` && u.searchParams.get('framework') === 'svelte', {
        timeout: 10000,
      })
      .then(() => true)
      .catch(() => false)
    if (!again) notes.push(`/docs?component=${id} does not land on its example`)
  }
  await context.close()
  return notes
}

/* The part tags of a React, Vue, Svelte or Solid example that carry no `play()` mark. */
function unmarkedParts(src: string, data: Data) {
  const c = data.component
  const parts = new Set(data.parts.map((p) => p.name))
  const out = new Set<string>()
  const body = src.includes('</script>') ? src.slice(src.indexOf('</script>')) : src
  for (const m of body.matchAll(new RegExp(`<${c}(?:\\.(\\w+))?(?=[\\s/>])`, 'g'))) {
    const part = m[1] ?? c
    if (!parts.has(part)) continue
    // The opening tag, to its `>` outside braces and quotes.
    let depth = 0
    let quote = ''
    let i = m.index + m[0].length
    for (; i < body.length; i++) {
      const ch = body[i]
      if (quote) {
        if (ch === quote) quote = ''
      } else if (ch === '"' || ch === "'" || ch === '`') quote = ch
      else if (ch === '{') depth++
      else if (ch === '}') depth--
      else if (ch === '>' && depth === 0) break
    }
    if (!body.slice(m.index, i).includes(`play('${part}'`)) out.add(part)
  }
  return [...out]
}

/*
 * The status card: a number only with a measurement, "Not measured yet" only without one in a
 * framework while another measures it, and no Memory or Speed for a component none measures.
 */
async function metrics(
  page: Page,
  expected: (metric: string, fw: Fw) => number | null | undefined | 'present' | 'absent',
  label: string,
  labels: string[],
  history: History,
) {
  const notes: string[] = []
  const fw = (await page.evaluate(() =>
    new URLSearchParams(location.search).get('framework'),
  )) as Fw
  const rows = await page.locator('#status [data-metric]').evaluateAll((els) =>
    els
      .filter((e) => e.hasAttribute('data-value'))
      .map((e) => ({
        metric: e.getAttribute('data-metric')!,
        fw: e.getAttribute('data-fw'),
        value: e.getAttribute('data-value')!,
        text: e.textContent ?? '',
      })),
  )
  if (!rows.some((r) => r.metric === 'tests' && r.fw === fw))
    notes.push('the status card shows no tests for the framework')
  for (const r of rows) {
    const f = (r.fw ?? fw) as Fw
    const shownNone = r.value === ''
    if (shownNone && !/Not measured yet/.test(r.text))
      notes.push(`${r.metric} ${f} has no value and no "Not measured yet"`)
    const want = expected(r.metric, f)
    if (want === undefined) continue
    if (want === 'absent') {
      notes.push(`${r.metric} ${f} is shown, but no framework measures it`)
      continue
    }
    if (want === null && !shownNone)
      notes.push(`${r.metric} ${f} shows ${r.value} with no measurement`)
    else if (want !== null && shownNone)
      notes.push(`${r.metric} ${f} reads "Not measured yet" but is measured`)
    else if (
      typeof want === 'number' &&
      Math.abs(Number(r.value) - want) > 1e-6 * Math.max(1, want)
    )
      notes.push(`${r.metric} ${f} shows ${r.value}, report ${want}`)
  }
  if (
    FRAMEWORKS.some((f) => expected('memory', f) === 'present') &&
    !rows.some((r) => r.metric === 'memory')
  )
    notes.push('memory is measured but the status card has no Memory')
  // The card's own text: not the commit subjects or who worked on it, which may name anything.
  let text = await page.evaluate(() => {
    const card = document.querySelector('#status')!.cloneNode(true) as HTMLElement
    for (const el of card.querySelectorAll('[data-disclose="commits"], [data-history]')) el.remove()
    return card.textContent ?? ''
  })
  // Milestone names ("M3 · Form controls") may name components; they are not another's numbers.
  for (const p of history.points) text = text.replaceAll(p.label, '')
  for (const word of ['upstream', '@base-ui/react', 'Base UI today'])
    if (text.toLowerCase().includes(word.toLowerCase())) notes.push(`#status says "${word}"`)
  for (const other of labels) {
    if (other === label || label.includes(other)) continue
    if (new RegExp(`\\b${other}\\b`).test(text)) notes.push(`#status names ${other}`)
  }
  return notes
}

/* No date follows "release", on the page or in View as Markdown. */
async function releaseDates(page: Page) {
  const notes: string[] = []
  const text = await page.locator('.ds').innerText()
  if (RELEASE_DATE.test(text)) notes.push(`page: "${text.match(RELEASE_DATE)![0]}"`)
  // View as Markdown opens the page's Markdown as text in a new tab.
  const [tab] = await Promise.all([
    page.context().waitForEvent('page', { timeout: 5000 }),
    (async () => {
      await page.getByRole('button', { name: 'More page actions' }).click()
      await page.getByRole('menuitem', { name: 'View as Markdown' }).click()
    })(),
  ]).catch(() => [null])
  const md = tab
    ? await tab
        .waitForLoadState()
        .then(() => tab.locator('body').innerText())
        .catch(() => '')
    : ''
  await tab?.close()
  if (!md) notes.push('View as Markdown opened no text')
  else if (RELEASE_DATE.test(md)) notes.push(`markdown: "${md.match(RELEASE_DATE)![0]}"`)
  return notes
}

/* Every control is reached with Tab. */
async function tabReach(page: Page) {
  const total = await page.evaluate(() => {
    const sel = 'a[href], button, input, select, textarea, [tabindex]'
    let n = 0
    for (const el of document.querySelectorAll<HTMLElement>(`.ds ${sel}`)) {
      el.removeAttribute('data-tab-id')
      if (
        el.tabIndex < 0 ||
        (el as HTMLButtonElement).disabled ||
        el.closest('dialog:not([open]), [inert], [hidden]')
      )
        continue
      if (!el.getClientRects().length || !el.checkVisibility({ visibilityProperty: true })) continue
      el.dataset.tabId = String(n++)
    }
    // Start the sequential focus at the top of the page, not after the last control used.
    const shell = document.querySelector<HTMLElement>('.ds')!
    shell.tabIndex = -1
    shell.focus()
    shell.removeAttribute('tabindex')
    scrollTo(0, 0)
    return n
  })
  const seen = new Set<string>()
  for (let i = 0; i < total * 2 + 20; i++) {
    await page.keyboard.press('Tab')
    const id = await page.evaluate(
      () => (document.activeElement as HTMLElement | null)?.dataset.tabId ?? '',
    )
    if (id) seen.add(id)
    if (seen.size === total) break
  }
  if (seen.size === total) return []
  // A control that left the page while Tab moved (a popup closing) is not a missed one; nor is one
  // inside a composite widget that took a Tab stop: its other controls are reached by the arrow keys.
  const missed = await page.evaluate(
    ({ got, composite }) => {
      const reached = new Set(got)
      const stops = new Set(
        [...document.querySelectorAll<HTMLElement>('[data-tab-id]')]
          .filter((el) => reached.has(el.dataset.tabId!))
          .map((el) => el.closest(composite)),
      )
      stops.delete(null)
      return [...document.querySelectorAll<HTMLElement>('[data-tab-id]')]
        .filter((el) => {
          if (reached.has(el.dataset.tabId!)) return false
          const owner = el.closest(composite)
          return !owner || !stops.has(owner)
        })
        .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}"`)
    },
    { got: [...seen], composite: COMPOSITES },
  )
  if (!missed.length) return []
  return [`Tab reaches ${seen.size} of ${total} controls; missed ${missed.slice(0, 4).join(', ')}`]
}

/* The content file (07 · Content files). */
function contentProblems(root: string, id: string, data: Data, ids: string[]) {
  const out: string[] = []
  const path = resolve(root, `apps/ui-showcase/src/content/${id}.md`)
  if (!existsSync(path)) return [`no content/${id}.md`]
  const text = readFileSync(path, 'utf8')
  const lines = text.split('\n')
  let fence = false
  const heads: string[] = []
  const sections = new Map<string, string[]>()
  let current = ''
  for (const line of lines) {
    if (line.startsWith('```')) fence = !fence
    if (fence) {
      if (current) sections.get(current)!.push(line)
      continue
    }
    if (line.startsWith('###')) out.push(`heading "${line}" is deeper than ##`)
    if (line.startsWith('# ') && line.slice(2) !== data.component)
      out.push(`title "${line.slice(2)}" is not ${data.component}`)
    if (line.startsWith('## ')) {
      current = line.slice(3)
      heads.push(current)
      sections.set(current, [])
    } else if (current) sections.get(current)!.push(line)
  }
  const own = heads.filter((h) => h !== COMING)
  if (own.join('|') !== HEADINGS.join('|')) out.push(`headings ${heads.join(', ')}`)
  const rows = (name: string) =>
    (sections.get(name) ?? [])
      .filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l))
      .slice(1)
      .map((l) =>
        l
          .slice(1, -1)
          .split(/(?<!\\)\|/)
          .map((c) => c.trim()),
      )
  // A component with no parts names its functions where the tables name a part.
  const parts = new Set(
    data.parts.length
      ? data.parts.map((p) => p.name)
      : (data.otherExports ?? []).map((o) => o.name),
  )
  for (const r of rows('Keyboard')) {
    const m = r[3]?.match(/`([^`]+)`\s+"(.+)"$/)
    if (!m) out.push(`keyboard row "${r[1]}" names no test`)
    else {
      const file = resolve(root, 'tests/ui-upstream/react', m[1])
      if (!existsSync(file) || !readFileSync(file, 'utf8').includes(m[2]))
        out.push(`test "${m[2]}" not in ${m[1]}`)
    }
    if (!parts.has(r[2])) out.push(`keyboard part ${r[2]} is not in the data`)
  }
  for (const r of rows('Accessibility'))
    if (!parts.has(r[0])) out.push(`accessibility part ${r[0]} is not in the data`)
  for (const r of rows('Or something else')) {
    const link = r[0].match(/\]\(([^)]+)\)/)?.[1]
    if (!link || !ids.includes(link)) out.push(`card ${r[0]} names no component of index.json`)
  }
  // Backticked names in the prose: identifiers must be the data's.
  const names = new Set<string>([data.component, ...parts, ...KEYS])
  for (const p of data.parts) {
    for (const x of p.props) names.add(x.name)
    for (const a of [...p.dataAttributes, ...p.cssVariables]) names.add(a.name)
  }
  for (const r of rows('Examples')) names.add(r[0].replace(/`/g, ''))
  // The data's other exports (`useDirection`) are its names too.
  for (const o of data.otherExports ?? []) names.add(o.name)
  // The options of a component with no parts are the members its core module declares (`preventDefault`).
  const options = resolve(root, `packages/ui-core/src/${id}.ts`)
  if (!data.parts.length && existsSync(options))
    for (const [, key] of readFileSync(options, 'utf8').matchAll(/^\s+(\w+)\??:/gm)) names.add(key)
  const prose = [...sections.entries()]
    .filter(([h]) => h !== 'Animation')
    .flatMap(([h, ls]) =>
      h === 'Keyboard'
        ? rows(h).map((r) => r.slice(0, 3).join(' '))
        : h === COMING
          ? ls.filter(
              (l, i) =>
                !l.startsWith('```') &&
                ls.slice(0, i).filter((x) => x.startsWith('```')).length % 2 === 0,
            )
          : ls,
    )
    .join('\n')
  for (const [, raw] of prose.matchAll(/`([^`]+)`/g)) {
    for (const token of raw.split(/,\s*|\+/)) {
      const t = token.trim().replace(/=.*$/, '')
      const camel = /^[a-z]+[A-Z]\w*$/.test(t)
      const pascal = /^[A-Z][a-z]+(?:[A-Z][a-z]+)*$/.test(t)
      const hook = /^data-[\w-]+$/.test(t) || /^--[\w-]+$/.test(t)
      if ((camel || pascal || hook) && !names.has(t)) out.push(`\`${t}\` is not in the data`)
    }
  }
  return [...new Set(out)]
}

/* Compare (`--docs --compare`). */

const COMPARE_WIDTHS = [1440, 390]
type Locator = ReturnType<Page['locator']>
/** How a reader opens each example: a press on its first button, unless the component says otherwise. */
const OPENERS: Record<string, (tile: Locator) => Promise<void>> = {
  combobox: (t) => t.locator('.cp-mount [aria-label="Open popup"]').first().click(),
  autocomplete: async (t) => {
    await t.locator('.cp-mount input').first().click()
    await t.locator('.cp-mount input').first().pressSequentially('e')
  },
  'context-menu': (t) => t.getByText('Right click here').first().click({ button: 'right' }),
  tooltip: (t) => t.locator('.cp-mount button').first().hover(),
  'truncated-text': async (t) => {
    await t.page().locator('[data-cmp-tile]:has([data-truncated])').nth(4).waitFor()
    await t.locator('.cp-mount [data-truncated]').first().hover()
  },
  'preview-card': (t) => t.locator('.cp-mount a').first().hover(),
}
const openTile = (id: string, tile: Locator) =>
  (OPENERS[id] ?? ((t: Locator) => t.locator('.cp-mount button').first().click()))(tile)

/** The `open` prop as the page writes it for a frame it moves with the others. */
const openAttr = (fw: Fw, open: boolean) =>
  fw === 'vue' ? `:open="${open}"` : fw === 'angular' ? `[open]="${open}"` : `open={${open}}`
const POPUP_ATTRS = ['role', 'aria-modal', 'aria-labelledby', 'data-open']
/** An event's arguments as a tile writes them: `(true, { reason: '…' })`, or `true · reason`. */
const EVENT_ARGS = /reason: '[a-z-]+'|^(?:true|false) · [a-z-]+$/

/**
 * For each component with a popup, at 1440 and 390 in both themes: the five tiles load and wrap
 * in rows of equal tiles at least 170px wide,
 * the popup table has a cell per framework and attribute, nothing scrolls sideways, and axe finds
 * no serious or critical violation (closed, and with the popups open). Each tile is opened and
 * closed moving together and alone: the tiles' states, the events row (each framework's event name from
 * the data with its reason, `(true, { reason: '…' })` or Vue's and Angular's `true · reason`, the
 * `open` the page set, or no change), and the popup table, which reads every open popup and says
 * "Same in all five" only when the five agree.
 */
export async function runCompare(o: {
  browser: Browser
  base: string
  root: string
  only: string[]
  shots: string
}) {
  const { browser, base, root, only, shots } = o
  const { isComparable } = await import('../../apps/ui/app/lib/comparable.ts')
  const json = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'))
  const index: { id: string }[] = json('scripts/ui/reports/docs/index.json').components
  const axePath = createRequire(resolve(root, 'scripts/ui/showcase-ssr/package.json')).resolve(
    'axe-core/axe.min.js',
  )
  const ids = index
    .map((r) => r.id)
    .filter(
      (id) =>
        (!only.length || only.includes(id)) &&
        isComparable(json(`scripts/ui/reports/docs/${id}.json`)),
    )
  let failed = 0
  const fail = (what: string, why: string) => {
    failed++
    console.log(`FAIL compare ${what}: ${why}`)
  }
  const ok = (what: string, why: string) => console.log(`ok   compare ${what}: ${why}`)
  if (!ids.length) fail(only.join(',') || 'all', 'no component with a popup to compare')

  for (const id of ids) {
    const data: Data = json(`scripts/ui/reports/docs/${id}.json`)
    const event = data.parts
      .find((p) => p.name === 'Root')!
      .props.find((p) => p.name === 'onOpenChange')!
    for (const width of COMPARE_WIDTHS) {
      for (const theme of THEMES) {
        const what = `${id} ${width} ${theme}`
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          colorScheme: theme,
        })
        await context.addInitScript((t) => {
          try {
            localStorage.setItem('docs-theme', t)
          } catch {}
        }, theme)
        const page = await context.newPage()
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
        const notes: string[] = []
        try {
          await page.goto(`${base}/compare/${id}/`)
          await page.waitForFunction(
            () => {
              const states = [...document.querySelectorAll('[data-tile-state]')]
              return states.length === 5 && states.every((s) => s.textContent !== 'Loading')
            },
            undefined,
            { timeout: 30000 },
          )
          // An island hydrates once its tile shows, and the last tiles start below the fold at 390.
          for (const tile of await page.locator('[data-cmp-tile]').all()) {
            await tile.scrollIntoViewIfNeeded()
            await page.evaluate(
              () =>
                new Promise((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(resolve)),
                ),
            )
          }
          await page.evaluate(() => scrollTo(0, 0))
          const broken = await page.locator('[data-cmp-tile] [role=alert]').count()
          if (broken) notes.push(`${broken} tile(s) did not render`)
          if ((await themeOf(page)) !== theme) notes.push('theme not applied')
          notes.push(...(await compareLayout(page)))
          const axeClosed = await runAxe(page, axePath)
          if (axeClosed.length) notes.push(`axe (closed): ${axeClosed.join(', ')}`)
          const controlled = (await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>('[data-cmp-tile]')]
              .filter((t) => !t.querySelector('[data-cmp-unsynced]'))
              .map((t) => t.dataset.cmpTile),
          )) as Fw[]
          const notSynced = FRAMEWORKS.filter((f) => !controlled.includes(f))
          if (notSynced.length)
            notes.push(`not synced, no play marks: ${notSynced.map((f) => LABEL[f]).join(', ')}`)
          for (const sync of [true, false]) {
            await page.click('[data-cmp-reset]')
            const on = await page.isChecked('[data-cmp-sync]')
            if (on !== sync) await page.click('[data-cmp-sync]')
            for (const fw of controlled) {
              notes.push(...(await driveTile(page, id, fw, sync, controlled, eventName(event, fw))))
              if (sync && fw === controlled[0]) {
                // The examples were checked closed, above. Open, the page's own sections are:
                // the stages are left out, and so is aria-hidden-focus, which a modal popup's
                // hidden page and Base UI's focus guards (aria-hidden, focusable) both raise.
                const axeOpen = await runAxe(page, axePath, {
                  exclude: ['[data-cmp-stage]'],
                  disable: ['aria-hidden-focus'],
                })
                if (axeOpen.length) notes.push(`axe (open): ${axeOpen.join(', ')}`)
                if (shots && !(width === 390 && theme === 'light')) {
                  mkdirSync(shots, { recursive: true })
                  await page.evaluate(() => scrollTo(0, 0))
                  await page.screenshot({
                    path: `${shots}/compare-${id}-${width}-${theme}.png`,
                    fullPage: true,
                  })
                }
              }
              notes.push(...(await closeTile(page, fw, sync)))
            }
          }
          if (errors.length) notes.push(`console errors: ${errors.slice(0, 2).join(' | ')}`)
          if (notes.length) fail(what, notes.join('; '))
          else
            ok(
              what,
              `tiles in rows, axe, ${controlled.length} tiles opened and closed together and alone, events rows and popups`,
            )
        } catch (e) {
          fail(what, [...notes, (e as Error).message.split('\n')[0]].join('; '))
        }
        await context.close()
      }
    }
  }
  return failed
}

/**
 * Each row's tiles are equal and at least 170px wide; the popup table has a cell per framework
 * and attribute; no sideways scroll.
 */
async function compareLayout(page: Page) {
  const notes: string[] = []
  const boxes = await page.evaluate(() => {
    const box = (sel: string) =>
      [...document.querySelectorAll(sel)].map((el) => {
        const r = el.getBoundingClientRect()
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }
      })
    return {
      tiles: box('[data-cmp-tile]'),
      cells: document.querySelectorAll('td[data-pop][data-attr]').length,
      scroll: document.documentElement.scrollWidth - innerWidth,
    }
  })
  const { tiles } = boxes
  if (tiles.length !== 5) return [`${tiles.length} tiles`]
  const rows = new Map<number, number[]>()
  for (const t of tiles) rows.set(t.y, [...(rows.get(t.y) ?? []), t.w])
  for (const widths of rows.values()) {
    if (widths.some((w) => Math.abs(w - widths[0]) > 2)) notes.push('tiles of a row not equal')
    if (widths.some((w) => w < 170)) notes.push(`a tile narrower than 170px (${widths.join(', ')})`)
  }
  if (boxes.cells !== 5 * POPUP_ATTRS.length)
    notes.push(`the popup table has ${boxes.cells} cells, not ${5 * POPUP_ATTRS.length}`)
  if (boxes.scroll > 0) notes.push(`scrolls sideways by ${boxes.scroll}px`)
  return notes
}

async function topRow(page: Page) {
  return page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('[data-ev-row]')
    const cells: Record<string, { kind: string; name: string; args: string }> = {}
    for (const c of row?.querySelectorAll<HTMLElement>('[data-ev-cell]') ?? [])
      cells[c.dataset.evCell!] = {
        kind: c.dataset.kind!,
        name: c.querySelector('[data-ev-name]')?.textContent ?? '',
        args: c.querySelector('[data-ev-args]')?.textContent ?? '',
      }
    return {
      kind: row?.dataset.evRow ?? '',
      head: row?.querySelector('.evrow-head')?.textContent ?? '',
      count: document.querySelectorAll('[data-ev-row]').length,
      cells,
    }
  })
}

const tilesOpen = (page: Page, open: string[]) =>
  page
    .waitForFunction(
      (want) =>
        [...document.querySelectorAll<HTMLElement>('[data-cmp-tile]')].every(
          (t) =>
            (t.querySelector('[data-tile-state]')?.getAttribute('data-tile-state') === 'open') ===
            want.includes(t.dataset.cmpTile!),
        ),
      open,
      { timeout: 4000 },
    )
    .then(() => true)
    .catch(() => false)
const tileStates = (page: Page) =>
  page
    .locator('[data-tile-state]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-tile-state')).join(' '))

/** Opens one tile and checks the tiles' states, the events row and the rendered popups. */
async function driveTile(
  page: Page,
  id: string,
  fw: Fw,
  sync: boolean,
  controlled: Fw[],
  name: string,
) {
  const notes: string[] = []
  const where = `${LABEL[fw]}, ${sync ? 'together' : 'alone'}`
  const key = await page.evaluate(() => document.querySelector('[data-ev-row]')?.outerHTML ?? '')
  // A hover opens only when the pointer comes in.
  await page.mouse.move(0, 0)
  await openTile(id, page.locator(`[data-cmp-tile=${fw}]`))
  const expectOpen = sync ? controlled : [fw]
  if (!(await tilesOpen(page, expectOpen)))
    return [`${where}: tiles ${await tileStates(page)}, expected open: ${expectOpen.join(', ')}`]
  // The page sets the others two frames after the tile you used; let the row take them.
  await page.waitForTimeout(250)
  const top = await topRow(page)
  const fresh = await page.evaluate(
    (k) => (document.querySelector('[data-ev-row]')?.outerHTML ?? '') !== k,
    key,
  )
  if (!fresh) notes.push(`${where}: no new events row`)
  if (top.kind !== 'open') notes.push(`${where}: top row is "${top.head}"`)
  if (!top.head.includes(`from ${LABEL[fw]}`) || top.head.includes('all together') !== sync)
    notes.push(`${where}: row head "${top.head}"`)
  const own = top.cells[fw]
  if (own?.kind !== 'event' || own.name !== name || !EVENT_ARGS.test(own.args.trim()))
    notes.push(`${where}: ${LABEL[fw]} cell ${own?.kind} ${own?.name} ${own?.args} (data: ${name})`)
  for (const other of FRAMEWORKS) {
    if (other === fw) continue
    const cell = top.cells[other]
    if (sync && controlled.includes(other)) {
      const set = cell?.kind === 'prop' && cell.name === openAttr(other, true)
      if (!set && cell?.kind !== 'event')
        notes.push(`${where}: ${LABEL[other]} cell ${cell?.kind} ${cell?.name}`)
    } else if (cell?.kind !== 'none') {
      notes.push(`${where}: ${LABEL[other]} cell ${cell?.kind}, expected No change`)
    }
  }
  // The popup table: a cell per framework and attribute, "Closed" when no popup is open.
  const pops: Record<string, Record<string, string>> = await page.evaluate(() => {
    const out: Record<string, Record<string, string>> = {}
    for (const td of document.querySelectorAll<HTMLElement>('td[data-pop][data-attr]'))
      (out[td.dataset.pop!] ??= {})[td.dataset.attr!] = td.textContent ?? ''
    return out
  })
  for (const f of expectOpen) {
    const a = pops[f] ?? {}
    if (a['data-open'] !== 'present')
      notes.push(`${where}: ${LABEL[f]} popup read ${JSON.stringify(a)}`)
  }
  const match = (await page.textContent('[data-cmp-match]')) ?? ''
  if (sync && expectOpen.length === 5) {
    const agree = POPUP_ATTRS.every((k) => FRAMEWORKS.every((f) => pops[f]?.[k] === pops[fw]?.[k]))
    if (agree !== match.startsWith('✓ Same in all five'))
      notes.push(`${where}: 03 says "${match}" for ${JSON.stringify(pops)}`)
    if (!agree) notes.push(`${where}: the five popups differ: ${JSON.stringify(pops)}`)
  } else if (match.startsWith('✓')) {
    notes.push(`${where}: 03 says "${match}" with ${expectOpen.length} open`)
  }
  return notes
}

/** Escape closes what the tile opened, and the row says so. */
async function closeTile(page: Page, fw: Fw, sync: boolean) {
  const where = `${LABEL[fw]}, ${sync ? 'together' : 'alone'}`
  await page.keyboard.press('Escape')
  if (!(await tilesOpen(page, []))) {
    const states = await tileStates(page)
    await page.click('[data-cmp-reset]')
    await tilesOpen(page, [])
    return [`${where}: Escape left ${states}`]
  }
  const top = await topRow(page)
  // Let the popups finish closing before the next tile opens (a hover card ignores a quick return).
  await page.waitForTimeout(300)
  return top.kind === 'close' && Object.values(top.cells).some((c) => c.kind === 'event')
    ? []
    : [`${where}: no close row after Escape ("${top.head}")`]
}
