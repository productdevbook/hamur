/**
 * Checks the docs site's `/ui` section (BN-313, docs/design/10-ui.md, Docs) in Chromium against a
 * running server that has it (`vite dev`, or a `UI_PREVIEW=1` build served by `vite preview`):
 *
 * - `/r/<fw>/<name>.json` and `/r/shadcn-svelte/<name>.json` are served, and their registry
 *   dependencies name the server's origin (dev) or `--origin` (a build);
 * - `/ui/components` lists every `registry:ui` item of `packages/ui/registry.ts`;
 * - in each framework, the preview of each of `--items` renders styled parts and says which
 *   runtime rendered it;
 * - the Dialog preview opens (`data-open`, the theme's popover background) and Escape closes it;
 * - the framework chosen in the header's menu is kept across in-app navigation and a reload;
 * - the By hand tab shows each file of the item's registry JSON, as the JSON has it;
 * - `/ui/components/typography` is a page of class examples, listed by `/ui/components` and the sidebar;
 * - the search (⌘K) lists the `/ui` pages beside the docs pages, each result marked Docs or UI, and Enter
 *   on one opens it (BN-369);
 * - `/docs/button` links its `/ui` page;
 * - `/ui/installation` has a tab per app of `packages/ui/docs/installation.ts`; a proven app's tab
 *   shows its steps' commands and files as that file has them, an unproven one says so with its
 *   reason, and a tab of another framework switches the framework (BN-317);
 * - `/ui/theming` lists every token `packages/ui/tokens/base.css` maps and its radius scale;
 *   `/ui/dark-mode` shows its `dark` variant; `/ui/cli` shows each framework's add command and the
 *   registry's address patterns; the sidebar lists every guide page.
 * - `/ui/themes` (BN-318): a preset chosen with its key restyles the previews, an edited token
 *   reaches a preview's computed style (a portalled Dialog, the chart and dark mode too), and the
 *   exported CSS and command are the preset's with the edits.
 * - `/ui/create`: the theme in the address colors the previews and a portalled menu and draws their
 *   icons from its library, Shuffle writes a new code to the address and Undo brings the first back,
 *   the command names the theme's item, and that item has the preview's colors.
 * - every page of the sitemap, and the page of an address that does not exist, has the CI strip once,
 *   and links Namespace only by the two addresses of `lib/urls.ts`, with the referrer; a press of the
 *   strip's key counts up to the run's full count and announces it once.
 * - what shows while a page or a part of one is on its way, and when it did not come (`wait-check.ts`).
 *
 *   bun scripts/ui/docs/ui-check.ts --url http://localhost:5231 [--origin <registry origin>]
 *     [--items button,dialog,card,badge]
 *
 * Exits 1 on a failure. Starts no server and leaves no browser open.
 */
import { chromium, type Locator, type Page } from '@playwright/test'
import {
  apps,
  CREATE_VITE,
  SHADCN,
  SHADCN_SVELTE_PKG,
} from '../../../packages/ui/docs/installation.ts'
import { registry, frameworks } from '../../../packages/ui/registry.ts'
import { inLang } from '../../../apps/ui/app/home/lang.ts'
import { TEST_RUN } from '../../../apps/ui/app/home/test-run.ts'
import { CI_ACTIONS_URL, CI_URL } from '../../../apps/ui/app/lib/urls.ts'
import { soonOf } from '../../../apps/ui/app/lib/ui-plan.ts'
import { baseTokens, registryLayout } from '../../../apps/ui/app/lib/ui-registry.server.ts'
import { checkWaits } from './wait-check.ts'

const args = process.argv.slice(2)
const arg = (name: string) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? undefined : args[at + 1]
}
const BASE = (arg('url') ?? 'http://localhost:5231').replace(/\/+$/, '')
const ORIGIN = arg('origin') ?? BASE
const ITEMS = (arg('items') ?? 'button,dialog,card,badge').split(',')
const LABEL: Record<string, string> = {
  react: 'React',
  vue: 'Vue',
  svelte: 'Svelte',
  angular: 'Angular',
  solid: 'Solid',
}
/** The site writes the npm scope as `@hamur` and the working name as `hamur` (`app/lib/live.ts`). */
const named = (text: string) => text.replaceAll('@hamur/', '@hamur/').replaceAll('hamur', 'hamur')

/**
 * A page's address with a trailing slash: `vite preview` serves the SPA fallback without one
 * (README), and the dev server takes both.
 */
const at = (path: string) => `${BASE}${path}/`

/** A theme with a Cyan accent, Phosphor icons and an inverted menu (`codeOf` in `lib/ui-create.ts`). */
const CREATED = 'a17995221100'

const failures: string[] = []
let passed = 0
function check(ok: boolean, what: string, detail = '') {
  if (ok) passed += 1
  else failures.push(detail ? `${what}: ${detail}` : what)
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${!ok && detail ? ` (${detail})` : ''}`)
}

/** A registry item's JSON, as far as the checks read it. */
interface ItemJson {
  registryDependencies?: string[]
  files?: { target: string; content: string }[]
}

async function json<T = ItemJson>(path: string) {
  const res = await fetch(`${BASE}${path}`)
  return { status: res.status, body: res.ok ? ((await res.json()) as T) : null }
}

/** Each element's attribute `name`, in the page. */
const attrs = (locator: Locator, name: string) =>
  locator.evaluateAll(
    (els, n) => els.map((el) => (el as unknown as PageGlobals).getAttribute(n) as string | null),
    name,
  )

/** Each element's text, in the page. */
const texts = (locator: Locator) =>
  locator.evaluateAll((els) =>
    els.map((el) => ((el as unknown as PageGlobals).textContent ?? '') as string),
  )

/**
 * Opens the Installation's By hand tab and waits for its panel's code. On a cold server a click can
 * land before hydration (the prerendered tab does nothing) or before Vite's reload for newly
 * optimized dependencies, so it clicks again until the code shows, for up to 30 seconds.
 */
async function openByHand(page: Page) {
  const tab = page.getByRole('tab', { name: 'By hand' })
  const code = page.locator('[data-ui-manual] [data-ui-file] pre', { hasText: /\S/ }).first()
  const end = Date.now() + 30_000
  while (Date.now() < end) {
    await tab.click({ timeout: 5_000 }).catch(() => {})
    const open = await code
      .waitFor({ timeout: 3_000 })
      .then(() => true)
      .catch(() => false)
    if (open) return
  }
}

/**
 * The element's text once it is `want`, or what it shows when `timeout` runs out: a file view
 * renders its code after the tab opens, later on a cold server.
 */
async function settledText(locator: Locator, want: string, timeout: number) {
  const end = Date.now() + timeout
  let shown = ''
  for (;;) {
    shown =
      (await locator.textContent({ timeout: Math.max(end - Date.now(), 1) }).catch(() => null)) ??
      ''
    if (shown.trim() === want.trim() || Date.now() >= end) return shown
    await new Promise((done) => setTimeout(done, 100))
  }
}

/** The page's first preview, the default example (Examples points to it, not mounting it again). */
const main = (p: Page) => p.locator('[data-ui-main]')

const uiItems = registry.filter((e) => e.type === 'registry:ui' && e.ready.length > 0)

// The registry.
for (const fw of frameworks) {
  const { status, body } = await json(`/r/${fw}/dialog.json`)
  const deps: string[] = body?.registryDependencies ?? []
  check(
    status === 200 && deps.length > 0 && deps.every((d) => d.startsWith(`${ORIGIN}/r/${fw}/`)),
    `/r/${fw}/dialog.json is served with its dependencies under ${ORIGIN}`,
    `status ${status}, ${deps.join(' ')}`,
  )
}
const svelte = await json('/r/shadcn-svelte/dialog.json')
check(svelte.status === 200, '/r/shadcn-svelte/dialog.json is served', `status ${svelte.status}`)

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  const choose = async (fw: string) => {
    await page.evaluate((id) => localStorage.setItem('ui-framework', id), fw)
  }

  // The index.
  await page.goto(at(`/ui/components`))
  const listed = await attrs(page.locator('[data-ui-item]'), 'data-ui-item')
  const missing = uiItems.map((e) => e.name).filter((n) => !listed.includes(n))
  check(
    missing.length === 0,
    `/ui/components lists all ${uiItems.length} items`,
    missing.join(', '),
  )
  const soon = soonOf(new Set(uiItems.map((e) => e.name))).length
  check(
    (await page.locator('[data-ui-soon]').count()) === soon,
    `/ui/components lists the ${soon} components not built yet as coming soon`,
    `${await page.locator('[data-ui-soon]').count()} listed`,
  )

  check(
    (await page.locator('[data-ui-docs-only="typography"]').count()) === 1 &&
      (await page.locator('[data-ui-soon="typography"]').count()) === 0,
    '/ui/components links the Typography docs page and no longer lists it as coming soon',
  )

  // Typography: a page of class examples, no registry item.
  const typography = await page.goto(at('/ui/components/typography'))
  check(
    typography?.status() === 200,
    '/ui/components/typography is served',
    `status ${typography?.status()}`,
  )
  const samples = await attrs(page.locator('[data-ui-typography]'), 'data-ui-typography')
  const wantSamples = [
    'h1',
    'h2',
    'h3',
    'h4',
    'p',
    'blockquote',
    'inline-code',
    'lead',
    'large',
    'small',
    'muted',
    'list',
    'table',
  ]
  check(
    wantSamples.every((id) => samples.includes(id)),
    '/ui/components/typography shows its class examples',
    samples.join(', '),
  )
  const styled = await page
    .locator('[data-ui-typography="h1"] h1')
    .evaluate((el) =>
      Number.parseFloat((globalThis as unknown as PageGlobals).getComputedStyle(el).fontSize),
    )
    .catch(() => 0)
  check(
    styled >= 32,
    '/ui/components/typography: the h1 example is styled by its classes',
    `${styled}px`,
  )
  check(
    (await page.locator('.ds-side a[href="/ui/components/typography"]').count()) > 0,
    'the UI sidebar links /ui/components/typography',
  )
  check(
    (await page.locator('[data-ui-typography="inline-code"] code').count()) === 1 &&
      (await page.locator('[data-ui-typography="table"] th').count()) === 2,
    '/ui/components/typography renders its inline code and table',
  )

  // The landing: every item linked by group, and its preview's examples live.
  await page.goto(at('/ui'))
  const landing = await Promise.all(
    (await page.locator('[data-ui-item]').all()).map((el) => el.getAttribute('data-ui-item')),
  )
  const unlinked = uiItems.map((e) => e.name).filter((n) => !landing.includes(n))
  check(unlinked.length === 0, `/ui links all ${uiItems.length} items`, unlinked.join(', '))
  // The prerendered key does nothing until hydration, so it is pressed until the step changes.
  const kit = page.locator('[data-ui-landing-step="kit"]')
  for (let i = 0; i < 20 && (await kit.count()) === 0; i++) {
    await page.locator('[data-ui-landing-key="kit"]').click()
    await kit.waitFor({ timeout: 1_000 }).catch(() => {})
  }
  await page
    .locator('[data-ui-landing-demo] .cp-mount [data-slot]')
    .first()
    .waitFor({ timeout: 30_000 })
    .catch(() => {})
  const demos = await Promise.all(
    (await page.locator('[data-ui-landing-demo] .cp-mount').all()).map((el) =>
      el.locator('[data-slot]').count(),
    ),
  )
  check(
    demos.length > 0 && demos.every((n) => n > 0),
    "/ui's preview renders its examples styled",
    demos.join(', '),
  )

  await checkSearch(page)

  // Previews in each framework.
  for (const fw of frameworks) {
    await choose(fw)
    for (const name of ITEMS) {
      await page.goto(at(`/ui/components/${name}`))
      const stage = main(page).locator('[data-ui-stage]')
      const rendered = await stage
        .locator('[data-slot]')
        .first()
        .waitFor({ timeout: 15_000 })
        .then(() => true)
        .catch(() => false)
      const status =
        (await stage
          .locator('[role=status]', { hasText: 'Rendered by' })
          .textContent({ timeout: 5_000 })
          .catch(() => null)) ?? ''
      check(
        rendered && status.includes(`Rendered by ${LABEL[fw]}`),
        `${fw}: /ui/components/${name} renders its preview`,
        `status "${status.trim()}"`,
      )
    }

    // The Dialog opens and closes.
    await page.goto(at(`/ui/components/dialog`))
    const trigger = main(page).locator('[data-slot=dialog-trigger]')
    await trigger.waitFor({ timeout: 15_000 })
    await trigger.click()
    const content = page.locator('[data-slot=dialog-content][data-open]')
    const opened = await content
      .waitFor({ timeout: 5_000 })
      .then(() => true)
      .catch(() => false)
    const background = opened
      ? await content.evaluate(
          (el) =>
            (globalThis as unknown as PageGlobals).getComputedStyle(el).backgroundColor as string,
        )
      : ''
    check(
      opened && /^(oklch\(1 0 0\)|rgb\(255, 255, 255\))$/.test(background),
      `${fw}: the Dialog preview opens with the theme's popover background`,
      `open ${opened}, background ${background}`,
    )
    await page.keyboard.press('Escape')
    const closed = await page
      .locator('[data-slot=dialog-content]')
      .waitFor({ state: 'detached', timeout: 5_000 })
      .then(() => true)
      .catch(() => false)
    check(closed, `${fw}: Escape closes the Dialog preview`)

    // The By hand tab shows the emitted files.
    await page.goto(at(`/ui/components/dialog`))
    await openByHand(page)
    const { body } = await json(`/r/${fw}/dialog.json`)
    for (const file of body?.files ?? []) {
      const box = page.locator(`[data-ui-file="${file.target}"] pre`)
      const shown = await settledText(box, named(file.content), 5_000)
      check(
        shown.trim() === named(file.content).trim(),
        `${fw}: By hand shows ${file.target} as /r/${fw}/dialog.json has it`,
        `${shown.length} characters shown, ${file.content.length} in the JSON`,
      )
    }
  }

  // The framework menu is remembered across navigation and a reload.
  await choose('react')
  await page.goto(at(`/ui/components/button`))
  await page.locator('.ds-head [aria-label^="Framework:"]').click()
  await page.getByRole('menuitemradio', { name: 'Svelte' }).click()
  await main(page).getByText('Rendered by Svelte').waitFor({ timeout: 15_000 })
  await page.locator('.ds-side a[href="/ui/components"]').first().click()
  await page.locator('a[data-ui-item="dialog"]').click()
  await page.waitForURL('**/ui/components/dialog')
  const after = await page.locator('[data-ui-framework]').getAttribute('data-ui-framework')
  const status = await main(page)
    .getByText('Rendered by Svelte')
    .waitFor({ timeout: 15_000 })
    .then(() => true)
    .catch(() => false)
  check(
    after === 'svelte' && status,
    'the chosen framework stays after navigating in the app',
    `eyebrow ${after}, Svelte preview ${status}`,
  )
  // A fresh load of the page (with its slash, see `at`), not a navigation in the app.
  await page.goto(at('/ui/components/dialog'))
  const reloaded = await main(page)
    .getByText('Rendered by Svelte')
    .waitFor({ timeout: 15_000 })
    .then(() => true)
    .catch(() => false)
  check(reloaded, 'the chosen framework stays after a reload')

  await checkCi(page)
  await checkThemes(page)
  await checkCreate(page)
  await checkWaits(browser, BASE, check)

  // The headless page links its styled page.
  await page.goto(at(`/docs/button`))
  check(
    (await page.locator('a[href="/ui/components/button"]').count()) > 0,
    '/docs/button links /ui/components/button',
  )

  // Installation: one tab per app, each proven tab's steps as docs/installation.ts has them.
  const typed = (command: { cmd: string; args: string[] }) =>
    named([command.cmd, ...command.args].join(' '))
  await choose('react')
  await page.goto(at('/ui/installation'))
  await page.locator('[data-ui-framework="react"]').waitFor({ timeout: 15_000 })
  const tabs = await attrs(page.locator('[data-ui-app]'), 'data-ui-app')
  check(
    tabs.join() ===
      apps()
        .map((a) => a.id)
        .join(),
    '/ui/installation has a tab per app, in order',
    tabs.join(', '),
  )
  for (const app of apps()) {
    await page.locator(`[data-ui-app="${app.id}"]`).click()
    const panel = page.locator(`[data-ui-install="${app.id}"]`)
    await panel.waitFor({ timeout: 5_000 })
    const eyebrow = await page.locator('[data-ui-framework]').getAttribute('data-ui-framework')
    if (!app.proven) {
      const text = (await panel.textContent()) ?? ''
      check(
        text.includes('Not proven yet') && text.includes(app.reason) && eyebrow === app.framework,
        `/ui/installation ${app.id}: not proven yet, with its reason, in ${app.framework}`,
        `eyebrow ${eyebrow}`,
      )
      continue
    }
    const commands = await texts(panel.locator('[data-ui-command] code'))
    const files = (await texts(panel.locator('.ui-file pre'))).map((text) => text.trim())
    const wantCommands = app.steps.flatMap((step) =>
      step.kind === 'run'
        ? step.commands.map(typed)
        : step.kind === 'adapter'
          ? [named(`npm install @hamur/ui-${app.framework}`)]
          : [],
    )
    const wantFiles = app.steps.flatMap((step) =>
      step.kind === 'write'
        ? [step.content.trim()]
        : step.kind === 'json'
          ? [JSON.stringify(step.merge, null, 2)]
          : step.kind === 'replace'
            ? [step.to]
            : [],
    )
    const cli = app.cli === 'shadcn-svelte' ? SHADCN_SVELTE_PKG : SHADCN
    const dir = app.items
    check(
      commands.slice(0, wantCommands.length).join('\n') === wantCommands.join('\n') &&
        commands[wantCommands.length] === `npx ${cli} add ${ORIGIN}/r/${dir}/theme-neutral.json`,
      `/ui/installation ${app.id}: the commands of docs/installation.ts, then the theme`,
      commands.join(' | '),
    )
    check(
      files.join('\n--\n') === wantFiles.join('\n--\n'),
      `/ui/installation ${app.id}: the files of docs/installation.ts`,
      `${files.length} shown, ${wantFiles.length} expected`,
    )
    check(
      eyebrow === app.framework,
      `/ui/installation ${app.id}: the framework is ${app.framework}`,
    )
  }

  // Theming: the tokens base.css maps, and its radius scale.
  const base = baseTokens()
  await page.goto(at('/ui/theming'))
  const rows = await attrs(page.locator('[data-ui-token]'), 'data-ui-token')
  const unlisted = base.colors.map((c) => c.token).filter((t) => !rows.includes(t))
  check(
    unlisted.length === 0 && rows.length >= base.colors.length,
    `/ui/theming lists the ${base.colors.length} tokens base.css maps`,
    unlisted.join(', '),
  )
  check(
    (await page.locator('[data-ui-radii] tbody tr').count()) === base.radii.length,
    `/ui/theming lists the ${base.radii.length} radius steps of base.css`,
  )

  // Dark mode: the variant line of base.css, the toggle in the reader's framework.
  await page.goto(at('/ui/dark-mode'))
  const variant = ((await page.locator('[data-ui-variant] pre').textContent()) ?? '').trim()
  check(variant === base.variant, '/ui/dark-mode shows the dark variant of base.css', variant)

  // CLI: the add command per framework, the address patterns of the build.
  for (const fw of frameworks) {
    await choose(fw)
    await page.goto(at('/ui/cli'))
    // The prerendered page is React's until hydration reads the stored framework.
    await page.locator(`[data-ui-framework="${fw}"]`).waitFor({ timeout: 15_000 })
    const shown =
      (await page.locator('[data-section-id="add"] [data-ui-command] code').textContent()) ?? ''
    const cli = fw === 'svelte' ? SHADCN_SVELTE_PKG : SHADCN
    const dir = fw === 'svelte' ? 'shadcn-svelte' : fw
    check(
      shown === `npx ${cli} add ${ORIGIN}/r/${dir}/<name>.json`,
      `${fw}: /ui/cli shows the add command`,
      shown,
    )
  }
  const patterns = await attrs(page.locator('[data-ui-pattern]'), 'data-ui-pattern')
  const want = registryLayout(ORIGIN).map((row) => row.pattern)
  check(
    patterns.join() === want.join(),
    `/ui/cli lists the registry's ${want.length} address patterns`,
    patterns.join(', '),
  )

  // The sidebar lists every guide page.
  const side = await attrs(page.locator('.ds-side a[href^="/ui"]'), 'href')
  const guides = [
    '/ui',
    '/ui/installation',
    '/ui/theming',
    '/ui/dark-mode',
    '/ui/cli',
    '/ui/create',
  ]
  const absent = guides.filter((href) => !side.includes(href))
  check(absent.length === 0, 'the sidebar lists every /ui guide page', absent.join(', '))

  check(errors.length === 0, 'no page error', errors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

/**
 * The shell's search (BN-369): the `/ui` pages are listed beside the docs pages, each result marked
 * Docs or UI; "dialog" lists `/docs/dialog` and `/ui/components/dialog`, Enter on the UI result
 * opens it and Escape closes the search.
 */
async function checkCi(page: Page) {
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text()
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url).pathname,
  )
  check(paths.length > 100, 'the sitemap lists the pages', String(paths.length))
  const strips: string[] = []
  const links: string[] = []
  for (const path of [...paths, '/ui/create', '/no-such-page']) {
    const html = await (await fetch(`${BASE}${path}`)).text()
    const count = html.split('data-ci-strip=').length - 1
    if (count !== 1) strips.push(`${path} (${count})`)
    for (const [tag] of html.matchAll(/<a\s[^>]*namespace\.so[^>]*>/g)) {
      const href = /href="([^"]*)"/.exec(tag)?.[1].replaceAll('&amp;', '&') ?? ''
      if (![CI_URL, CI_ACTIONS_URL].includes(href) || tag.includes('noreferrer'))
        links.push(`${path}: ${tag}`)
    }
  }
  check(strips.length === 0, 'every page has the CI strip once', strips.slice(0, 5).join(', '))
  check(
    links.length === 0,
    'every link to Namespace is one of ours and sends the referrer',
    links.slice(0, 5).join(', '),
  )

  const total = Object.values(TEST_RUN.passed).reduce((sum, count) => sum + count, 0)
  for (const [path, tag] of [
    ['/', 'en'],
    [inLang('de', '/'), 'de'],
    ['/docs/button', 'en'],
    ['/ui/components/button', 'en'],
    ['/blog', 'en'],
  ]) {
    await page.goto(at(path === '/' ? '' : path))
    const strip = page.locator('[data-ci-strip]')
    await strip.scrollIntoViewIfNeeded()
    const full = total.toLocaleString(tag)
    const count = strip.locator('[data-ci-count]')
    const before = await count.textContent()
    // The key does nothing until its script is there, so it is pressed until the run plays.
    let played = false
    for (let i = 0; i < 20 && !played; i++) {
      await strip.getByRole('button').click()
      played = await page
        .locator('[data-ci-strip="play"]')
        .waitFor({ timeout: 1_000 })
        .then(() => true)
        .catch(() => false)
    }
    const during = await strip.getByRole('status').textContent()
    await page
      .locator('[data-ci-strip="idle"]')
      .waitFor({ timeout: 10_000 })
      .catch(() => {})
    const after = await count.textContent()
    const said = (await strip.getByRole('status').textContent()) ?? ''
    check(
      played && before === full && after === full && during === '' && said.startsWith(full),
      `${path}: a press plays the CI run up to ${full}`,
      `played ${played}, before ${before}, after ${after}, said "${during}" then "${said}"`,
    )
  }
}

async function checkSearch(page: Page) {
  await page.goto(at('/docs/button'))
  await page.locator('[data-ui-framework], .ds-search').first().waitFor({ timeout: 15_000 })
  const popup = page.locator('.ds-pick')
  const input = popup.getByPlaceholder('Search components')
  const open = async () => {
    for (let i = 0; i < 20 && !(await popup.isVisible()); i++) {
      await page.keyboard.press('Control+K')
      await popup.waitFor({ timeout: 1_000 }).catch(() => {})
    }
    await input.waitFor({ timeout: 5_000 })
  }
  await open()
  await input.fill('dialog')
  const docsResult = popup.locator('[data-section=Docs][data-component=dialog]')
  const uiResult = popup.locator('[data-section=UI][data-href="/ui/components/dialog"]')
  check(
    (await docsResult.count()) === 1 && (await uiResult.count()) === 1,
    'the search for "dialog" lists the docs page and the UI page',
    `${await docsResult.count()} docs, ${await uiResult.count()} UI`,
  )
  const marks = [
    ((await docsResult.locator('[data-search-mark]').textContent()) ?? '').trim(),
    ((await uiResult.locator('[data-search-mark]').textContent()) ?? '').trim(),
  ]
  check(marks.join() === 'Docs,UI', 'the search marks each result Docs or UI', marks.join())
  await input.fill('install')
  check(
    (await popup.locator('[data-section=UI][data-href="/ui/installation"]').count()) === 1,
    'the search lists the UI guide pages',
  )
  await input.fill('typography')
  check(
    (await popup.locator('[data-section=UI][data-href="/ui/components/typography"]').count()) === 1,
    'the search lists the Typography page',
  )
  await input.fill('dialog')
  for (let i = 0; i < 8; i++) {
    if (
      (await popup.locator('[data-highlighted]').getAttribute('data-href')) ===
      '/ui/components/dialog'
    )
      break
    await page.keyboard.press('ArrowDown')
  }
  await page.keyboard.press('Enter')
  const opened = await page
    .waitForURL('**/ui/components/dialog', { timeout: 10_000 })
    .then(() => true)
    .catch(() => false)
  check(opened, 'Enter on the UI result opens /ui/components/dialog', page.url())
  await open()
  await page.keyboard.press('Escape')
  const closed = await popup
    .waitFor({ state: 'detached', timeout: 5_000 })
    .then(() => true)
    .catch(() => false)
  check(closed, 'Escape closes the search')
}

/**
 * `/ui/themes` (BN-318): a preset chosen with its key restyles the previews, an edited
 * token reaches a preview's computed style (portalled popups and dark mode too), and the exported
 * CSS block and command are the chosen preset's with the edits.
 */
async function checkThemes(page: Page) {
  await page.evaluate(() => {
    localStorage.setItem('ui-framework', 'react')
    localStorage.setItem('docs-theme', 'light')
  })
  await page.goto(at('/ui/themes'))
  const preview = page.locator('[data-ui-theme-preview]')
  const cards = await preview
    .locator('[data-slot=card]')
    .first()
    .waitFor({ timeout: 15_000 })
    .then(() => preview.locator('[data-slot=card]').count())
    .catch(() => 0)
  check(cards >= 4, '/ui/themes previews the components on cards', `${cards} cards`)
  check(
    (await page.locator('.ds-side a[href="/ui/themes"]').count()) > 0,
    'the UI sidebar links /ui/themes',
  )

  /** The computed colour the browser gives `value`, to compare with an element's. */
  const colour = (value: string) =>
    page.evaluate((want) => {
      const w = globalThis as unknown as PageGlobals
      const probe = w.document.createElement('div')
      probe.style.backgroundColor = want
      w.document.body.append(probe)
      const out: string = w.getComputedStyle(probe).backgroundColor
      probe.remove()
      return out
    }, value)
  const background = (selector: string) =>
    page.evaluate(async (sel) => {
      const w = globalThis as unknown as PageGlobals
      // The styled parts have `transition: all`: let a change settle.
      await Promise.allSettled(
        w.document.getAnimations().map((a: { finished: unknown }) => a.finished),
      )
      await new Promise((done) => setTimeout(done, 250))
      const el = w.document.querySelector(sel)
      return el ? (w.getComputedStyle(el).backgroundColor as string) : ''
    }, selector)
  const primary = '[data-ui-theme-preview] [data-ui-theme-primary]'

  // The preset, chosen with its key.
  await page.locator('[data-ui-theme-preset="stone"]').click()
  await page.locator('[data-ui-themes="stone"]').waitFor({ timeout: 5_000 })
  const stone = (
    await json<{ cssVars: { light: Record<string, string>; dark: Record<string, string> } }>(
      '/r/react/theme-stone.json',
    )
  ).body!
  const light: Record<string, string> = { ...stone.cssVars.light }
  const dark: Record<string, string> = { ...stone.cssVars.dark }
  check(
    (await background(primary)) === (await colour(light.primary)),
    "/ui/themes: the Stone preset gives the preview's button Stone's --primary",
    `${await background(primary)} vs ${light.primary}`,
  )

  // An edited token reaches the preview, in light.
  light.primary = 'oklch(0.55 0.2 30)'
  await page.locator('[data-ui-token="primary"]').fill(light.primary)
  const edited = await background(primary)
  check(
    edited === (await colour(light.primary)),
    "/ui/themes: an edited --primary is the preview's button background",
    edited,
  )

  // A portalled popup reads the edit too.
  light.popover = 'oklch(0.92 0.06 200)'
  await page.locator('[data-ui-token="popover"]').fill(light.popover)
  await page.locator('[data-ui-theme-dialog]').click()
  await page.locator('[data-slot=dialog-content][data-open]').waitFor({ timeout: 5_000 })
  const popup = await background('[data-slot=dialog-content]')
  check(
    popup === (await colour(light.popover)),
    "/ui/themes: an edited --popover is the Dialog popup's background",
    popup,
  )
  await page.keyboard.press('Escape')
  await page.locator('[data-slot=dialog-content]').waitFor({ state: 'detached', timeout: 5_000 })

  // Chart's colours follow (`--chart-N` on the surface reads `--ui-chart-N`).
  light['chart-1'] = 'oklch(0.6 0.2 140)'
  await page.locator('[data-ui-token="chart-1"]').fill(light['chart-1'])
  const chart = await page
    .locator('[data-ui-theme-preview] [data-slot=chart]')
    .evaluate((el) =>
      (globalThis as unknown as PageGlobals)
        .getComputedStyle(el)
        .getPropertyValue('--chart-1')
        .trim(),
    )
    .catch(() => '')
  check(chart === light['chart-1'], '/ui/themes: an edited --chart-1 reaches the chart', chart)

  // A value that is no colour is marked and left out.
  await page.locator('[data-ui-token="ring"]').fill('not a colour')
  check(
    (await page.locator('[data-ui-token="ring"][aria-invalid=true]').count()) === 1,
    '/ui/themes: a value that is no colour is marked invalid',
  )

  // The radius, with the page's slider (0.625rem, one step of 0.125rem up).
  await page.locator('[data-ui-theme-radius] input[type=range]').focus()
  await page.keyboard.press('ArrowRight')
  light.radius = '0.75rem'

  // Dark: the mode's key switches the site's theme; the edit lands in `.dark`.
  await page.locator('[data-ui-theme-mode="dark"]').click()
  await page.locator('[data-ui-theme-tokens="dark"]').waitFor({ timeout: 5_000 })
  const theme = await page.evaluate(
    () => (globalThis as unknown as PageGlobals).document.documentElement.dataset.theme,
  )
  dark.primary = 'oklch(0.8 0.15 90)'
  await page.locator('[data-ui-token="primary"]').fill(dark.primary)
  const inDark = await background(primary)
  check(
    theme === 'dark' && inDark === (await colour(dark.primary)),
    "/ui/themes: in Dark an edited --primary is the preview's button background",
    `theme ${theme}, ${inDark}`,
  )

  // The export: the preset with the edits, as `:root` and `.dark`, and the preset's command.
  const expected = `${block(':root', light)}\n\n${block('.dark', dark)}\n`
  const exported =
    (await page.locator('[data-ui-theme-css]').getAttribute('data-ui-theme-css')) ?? ''
  check(
    exported === expected,
    '/ui/themes: the exported CSS is the preset with every edit',
    exported === '' ? 'none' : firstLine(expected, exported),
  )
  const shown = await page
    .locator('[data-ui-theme-css] .u-code')
    .textContent({ timeout: 5_000 })
    .catch(() => '')
  check(shown?.trim() === expected.trim(), '/ui/themes: the CSS block shows the exported CSS')
  const command = (await page.locator('[data-ui-command] code').first().textContent()) ?? ''
  check(
    /^npx shadcn@[\d.]+ add /.test(command) &&
      command.endsWith(`${ORIGIN}/r/react/theme-stone.json`),
    "/ui/themes: the command adds the chosen preset's item",
    command,
  )
  await page.evaluate(() => localStorage.setItem('docs-theme', 'light'))
}

async function checkCreate(page: Page) {
  await page.evaluate(() => {
    localStorage.setItem('ui-framework', 'react')
    localStorage.setItem('docs-theme', 'light')
  })
  await page.goto(`${at('/ui/create')}?c=${CREATED}`)
  const root = page.locator('[data-ui-create]')
  await page
    .locator('[data-ui-create-preview] [data-slot=card]')
    .first()
    .waitFor({ timeout: 15_000 })
  check(
    (await root.getAttribute('data-ui-create')) === CREATED,
    '/ui/create opens the theme in the address',
  )

  const item = (
    await json<{ cssVars: { light: Record<string, string> } }>(`/r/react/create/${CREATED}.json`)
  ).body
  /** The computed background of the first `selector`, and of `value` in the same page. */
  const colours = (selector: string, value = '') =>
    page.evaluate(
      async ([sel, want]) => {
        const w = globalThis as unknown as PageGlobals
        await new Promise((done) => setTimeout(done, 300))
        const probe = w.document.createElement('div')
        probe.style.backgroundColor = want
        w.document.body.append(probe)
        const wanted: string = w.getComputedStyle(probe).backgroundColor
        probe.remove()
        const el = w.document.querySelector(sel)
        return [el ? (w.getComputedStyle(el).backgroundColor as string) : '', wanted]
      },
      [selector, value],
    )
  const [button, primary] = await colours(
    '[data-ui-create-preview] [data-slot=button]',
    item?.cssVars.light.primary,
  )
  check(
    item !== null && button === primary,
    "/ui/create: the preview's button has the --primary of the theme's item",
    `${button} vs ${primary}`,
  )
  check(
    (await page.locator('[data-ui-create-preview] [data-uc-icon]').count()) > 0,
    "/ui/create: the previews' icons come from the chosen library",
  )

  await page.getByRole('button', { name: 'Open the menu' }).click()
  await page.locator('[data-slot=dropdown-menu-content][data-open]').waitFor({ timeout: 5_000 })
  const [menu, popover] = await colours(
    '[data-slot=dropdown-menu-content][data-open]',
    item?.cssVars.light.popover,
  )
  check(menu !== popover, '/ui/create: the inverted menu surface reaches a portalled menu', menu)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Shuffle', exact: true }).click()
  await page.waitForFunction(
    (code) => !(globalThis as unknown as PageGlobals).location.search.includes(code),
    CREATED,
    { timeout: 5_000 },
  )
  const shuffled = (await root.getAttribute('data-ui-create')) ?? ''
  check(
    shuffled !== CREATED && page.url().endsWith(`?c=${shuffled}`),
    '/ui/create: Shuffle writes the new theme to the address',
    page.url(),
  )
  await page.locator('.uc-keys').getByRole('button', { name: 'Undo', exact: true }).click()
  check(
    (await root.getAttribute('data-ui-create')) === CREATED,
    '/ui/create: Undo brings the theme back',
  )

  const take = page.locator('[data-ui-create-take]')
  const lines = () => texts(take.locator('[role=tabpanel] .uc-line code'))
  await take.getByRole('button', { name: 'Database' }).click()
  await take.getByLabel('Project name').fill('My Shop')
  const [create] = await lines()
  check(
    create ===
      `bun create hamur my-shop --framework react --modules db --theme ${CREATED} --install`,
    '/ui/create: one command creates a Hamur app with the modules and the theme',
    create,
  )
  await take.getByRole('button', { name: /^Vite/ }).click()
  const [start, command] = await lines()
  check(
    start === `bunx ${CREATE_VITE} my-shop --template react-ts` &&
      command?.endsWith(`/r/react/create/${CREATED}.json`),
    "/ui/create: with another tool, its command and the theme's item",
    `${start} | ${command}`,
  )
  await take.getByRole('button', { name: 'Vue', exact: true }).click()
  await take.getByRole('button', { name: /^Hamur/ }).click()
  check(
    (await lines())[2]?.includes('/hamur-vue/button.json') === true,
    '/ui/create: a Hamur app takes its own Vue items',
    (await lines()).join(' | '),
  )
  await take.getByRole('button', { name: 'React', exact: true }).click()

  for (const name of ['App', 'Parts', 'Screens']) {
    await page.getByRole('button', { name, exact: true }).click()
    const cards = await page.locator('[data-ui-create-preview] [data-slot=card]').count()
    check(cards >= 6, `/ui/create: ${name} shows its previews`, `${cards} cards`)
  }
  for (const fw of frameworks) {
    const { status, body } = await json<{ files: Record<string, string> }>(
      `/r/${fw}/app/${CREATED}.json`,
    )
    check(
      status === 200 &&
        body?.files['app/styles/app.css']?.includes(`--primary: ${item?.cssVars.light.primary};`) &&
        'components.json' in body.files,
      `/r/${fw}/app/<code>.json is the theme as an app's files`,
      `status ${status}`,
    )
  }
  const hamurVue = await json<{ files: { content: string }[] }>('/r/hamur-vue/dialog.json')
  check(
    hamurVue.body?.files.some(({ content }) => content.includes("'#app/lib/utils'")) === true &&
      hamurVue.body.files.every(({ content }) => !/['"]@\//.test(content)),
    "/r/hamur-vue/dialog.json imports through a Hamur app's #app",
    `status ${hamurVue.status}`,
  )
  const served = await json(`/r/shadcn-svelte/create/${CREATED}.json`)
  const unknown = await json('/r/react/create/nothing.json')
  check(
    served.status === 200 && unknown.status === 404,
    '/r/<dir>/create/<code>.json serves a theme, and 404s a code that is none',
    `${served.status}, ${unknown.status}`,
  )
}

/**
 * The page's globals in `/ui/themes`'s callbacks, which run in the browser: the scripts' tsconfig
 * has no DOM lib, so they are typed loosely here.
 */
// oxlint-disable-next-line no-explicit-any -- browser globals, typed in the page, not here
type PageGlobals = Record<string, any>

/** A theme's tokens as the page exports them: `<selector> {`, one `--name: value;` a line. */
function block(selector: string, tokens: Record<string, string>) {
  const lines = Object.entries(tokens).map(([name, value]) => `  --${name}: ${value};`)
  return `${selector} {\n${lines.join('\n')}\n}`
}

function firstLine(expected: string, actual: string) {
  const a = expected.split('\n')
  const b = actual.split('\n')
  const line = a.findIndex((text, i) => text !== b[i])
  return `line ${line + 1}: expected ${JSON.stringify(a[line])}, got ${JSON.stringify(b[line])}`
}

console.log(`\nui-check: ${passed} passed, ${failures.length} failed`)
if (failures.length > 0) process.exit(1)
