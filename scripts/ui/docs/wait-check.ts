/**
 * Checks what the site shows while a page or a part of one is on its way: the sign under the header
 * and the link that stays down, the page that stands without a connection, a part's keys and the room
 * they keep, and the failure with its second try. `ui-check.ts` runs it with its own checks; alone, it
 * serves the built site itself (`bun run build` in apps/ui first).
 *
 *   bun scripts/ui/docs/wait-check.ts
 */
import { join, resolve } from 'node:path'
import { chromium, type Browser, type Page, type Route } from '@playwright/test'
import { serveSite } from '../serve-site.ts'

export type Check = (ok: boolean, what: string, detail?: string) => void

/** Holds or fails what the page asks for from now on, until `release`. */
async function gate(page: Page, what: 'hold' | 'fail') {
  const held: Route[] = []
  let open = false
  await page.route('**/*', (route) => {
    if (open) return route.continue()
    if (what === 'fail') return route.abort()
    held.push(route)
  })
  return async () => {
    open = true
    await Promise.all(held.map((route) => route.continue().catch(() => {})))
  }
}

/** The page once it is live and quiet, after the reader's first sign. */
async function ready(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.mouse.move(700, 8)
  await page.keyboard.press('Shift')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(600)
}

const signIs = (page: Page, state: string) =>
  page
    .locator(`.wait[data-on="${state}"]`)
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    )

/** How far the page has moved by itself since `watchShifts`. */
const watchShifts = (page: Page) =>
  page.evaluate(`globalThis.moved = 0; new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) globalThis.moved += entry.value
  }).observe({ type: 'layout-shift' })`)
const moved = (page: Page) => page.evaluate<number>('globalThis.moved')

const heightOf = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())?.height ?? 0

const LINK = '.ds-foot a[href^="/changelog"]'
const NEXT = 'a[data-component="slider"]'
const LOOK = '[data-peek="slider"]'

export async function checkWaits(browser: Browser, base: string, check: Check) {
  const visit = async (path: string, run: (page: Page) => Promise<void>) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const page = await context.newPage()
    try {
      await ready(page, base + path)
      await run(page)
    } catch (error) {
      check(false, `the waits of ${path}`, (error as Error).message.split('\n')[0])
    } finally {
      await context.close()
    }
  }

  for (const [kind, path] of [
    ['the home page', '/'],
    ['a component list', '/components'],
  ])
    await visit(path, async (page) => {
      const link = page.locator(LINK).first()
      await link.scrollIntoViewIfNeeded()
      const release = await gate(page, 'hold')
      // The page cannot be asked while another document is on its way, so it tells.
      const said: string[] = []
      page.on(
        'console',
        (message) => message.text().startsWith('wait:') && said.push(message.text()),
      )
      // A press with no pointer over the link first, which would load the page ahead.
      await page.evaluate(`{
        const link = document.querySelector('${LINK}')
        const tell = () => console.log('wait:' + [document.querySelector('.wait')?.dataset.on,
          link.hasAttribute('data-wait'), document.getElementById('main')?.getAttribute('aria-busy'),
          document.querySelector('.wait [role=status]')?.textContent].join('|'))
        setTimeout(tell, 500)
        setTimeout(tell, 3300)
        setTimeout(() => link.click())
      }`)
      await page.waitForTimeout(3600)
      check(
        said[0] === 'wait:busy|true|true|',
        `${kind}: the pressed link stays down and the sign shows while the next page loads`,
        said[0],
      )
      check(
        /^wait:slow\|.*\|\S/.test(said[1] ?? ''),
        `${kind}: the sign says so after three seconds`,
        said[1],
      )
      await release()
      await page.waitForURL('**/changelog*', { timeout: 15_000 })
      await page.locator('.wait:not([data-on])').waitFor({ state: 'attached' })
      check(true, `${kind}: the sign goes with the wait`)
    })

  await visit('/components', async (page) => {
    const link = page.locator(LINK).first()
    await link.scrollIntoViewIfNeeded()
    await page.context().setOffline(true)
    await link.click({ noWaitAfter: true })
    check(
      (await signIs(page, 'offline')) && new URL(page.url()).pathname.startsWith('/components'),
      'without a connection the page stands and the sign says why',
    )
    await page.context().setOffline(false)
    check(
      await page
        .locator('.wait:not([data-on])')
        .waitFor({ state: 'attached', timeout: 5000 })
        .then(() => true),
      'the sign goes when the connection is back',
    )
  })

  await visit('/components', async (page) => {
    await page.locator(NEXT).first().scrollIntoViewIfNeeded()
    const release = await gate(page, 'hold')
    await page.locator(NEXT).first().hover()
    await page.locator(`${LOOK} .down`).waitFor()
    await watchShifts(page)
    const kept = await heightOf(page, `${LOOK} .down`)
    check(
      (await page.locator(`${LOOK} .down`).getAttribute('aria-busy')) === 'true',
      'a part on its way is drawn and busy',
    )
    await release()
    await page.locator(`${LOOK} .down`).waitFor({ state: 'detached' })
    await page.waitForTimeout(500)
    const height = await heightOf(page, `${LOOK} .cp-mount`)
    check(
      Math.abs(kept - height) <= 1,
      'a part is as high as what stood for it',
      `${kept}, then ${height}`,
    )
    check((await moved(page)) < 0.001, 'nothing moves when a part comes', String(await moved(page)))
  })

  await visit('/components', async (page) => {
    await page.locator(NEXT).first().scrollIntoViewIfNeeded()
    const release = await gate(page, 'fail')
    await page.locator(NEXT).first().hover()
    const again = page.locator(`${LOOK} .down[data-gone] button`)
    await again.waitFor()
    check(
      (await page.locator('.wait [role="status"]').textContent()) !== '',
      'a part that did not come says so',
    )
    await release()
    await again.click()
    await page.locator(`${LOOK} .slider`).first().waitFor({ timeout: 10_000 })
    check((await page.locator(`${LOOK} .down`).count()) === 0, 'Try again brings the part')
  })
}

if (import.meta.main) {
  const site = serveSite(join(resolve(import.meta.dirname, '../../..'), 'apps/ui/.output/public'))
  const browser = await chromium.launch()
  try {
    await checkWaits(browser, site.url, (ok, what, detail) => {
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${!ok && detail ? ` (${detail})` : ''}`)
      if (!ok) process.exitCode = 1
    })
  } finally {
    await browser.close()
    await site.stop()
  }
}
