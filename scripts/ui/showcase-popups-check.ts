/**
 * `bun scripts/ui/showcase-check.ts --docs --popups [--only select,menu] [--frameworks vue]
 *   [--browser chromium|webkit|all]`: every popup demo in the docs page's preview (BN-286; the
 * Main3 board's preview since BN-334), against the built site (`bun run build && bun run preview`
 * in apps/ui, 5200). Also part of every `--docs` run, in Chromium, for the components
 * it checks.
 *
 * For each component with a popup and each framework, at 1440 × 900, scrolled so the preview is
 * in the middle of the window: the demo's trigger opens its popup the way a reader would (a click,
 * a right click, a hover, typing) and the popup must be
 *
 * - inside the viewport and on top where it is drawn (the point at its middle hits it, so a popup
 *   clipped by the stage or drawn off screen fails);
 * - an anchored popup (the component has a Positioner): next to the trigger, at most 24px from it,
 *   or over it (Select's alignItemWithTrigger, Context Menu).
 *
 * A popup inside a transformed or contained ancestor takes it as its fixed box, so viewport
 * coordinates land offset: the failure this check exists for.
 */
import { chromium, webkit, type Browser, type Page } from '@playwright/test'
import { yieldIfWanted } from './lib/lock.ts'

type Fw = 'react' | 'vue' | 'svelte' | 'angular' | 'solid'
const FRAMEWORKS: Fw[] = ['react', 'vue', 'svelte', 'angular', 'solid']

interface PopupDemo {
  /** Opens the popup from the stage; returns the element the popup belongs next to. */
  open: (page: Page) => Promise<void>
  /** The element the reader used: the popup's anchor. */
  anchor: string
  /** Placed by a positioner next to the anchor; else a dialog anywhere in the window. */
  anchored: boolean
}

/** The preview's stage (components/LivePreview.tsx) and the example mounted in it. */
const STAGE = '.cp-preview [data-stage]'
const MOUNT = `${STAGE} .cp-mount`
/** The example's trigger: the first control that says it opens something. */
const trigger = `${MOUNT} :is([aria-haspopup], [aria-expanded])`
const input = `${MOUNT} input`
const click = (sel: string) => (page: Page) => page.locator(sel).first().click()
const hover = (sel: string) => (page: Page) => page.locator(sel).first().hover()
const anchoredAt = (sel: string, open = click(sel)): PopupDemo => ({
  open,
  anchor: sel,
  anchored: true,
})
const dialogAt = (sel: string): PopupDemo => ({ open: click(sel), anchor: sel, anchored: false })

export const POPUP_DEMOS: Record<string, PopupDemo> = {
  select: anchoredAt(trigger),
  combobox: anchoredAt(input),
  autocomplete: anchoredAt(input, async (page) => {
    const field = page.locator(input).first()
    await field.click()
    await field.pressSequentially('e')
  }),
  menu: anchoredAt(trigger),
  // The context menu's trigger is the area it opens on; it says nothing about a popup.
  'context-menu': anchoredAt(`${MOUNT} > * > *`, (page) =>
    page.locator(`${MOUNT} > * > *`).first().click({ button: 'right' }),
  ),
  menubar: anchoredAt(`${MOUNT} [role=menubar] [aria-haspopup]`),
  popover: anchoredAt(trigger),
  tooltip: anchoredAt(`${MOUNT} button`, hover(`${MOUNT} button`)),
  'preview-card': anchoredAt(`${MOUNT} a`, hover(`${MOUNT} a`)),
  'navigation-menu': anchoredAt(trigger),
  dialog: dialogAt(trigger),
  'alert-dialog': dialogAt(trigger),
  drawer: dialogAt(trigger),
}

/** The open popup: a visible menu, listbox, dialog or tooltip, or a positioned popup. */
const POPUP =
  '[role=menu], [role=listbox], [role=dialog], [role=alertdialog], [role=tooltip], [data-side][data-open]'

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}
interface Measure {
  popup: Box | null
  anchor: Box | null
  hit: boolean
  fixedBox: string
}

async function measure(page: Page, anchorSelector: string): Promise<Measure> {
  return page.evaluate(
    ({ anchorSel, popupSel }) => {
      const box = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
      const shown = (el: Element) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && !el.closest('[hidden]')
      }
      const candidates = [...document.querySelectorAll(popupSel)].filter(shown)
      // The outermost: a menu inside the Popup mark is the same popup.
      const popup = candidates.find((el) => !candidates.some((o) => o !== el && o.contains(el)))
      const anchor = document.querySelector(anchorSel)
      let hit = false
      let fixedBox = ''
      if (popup) {
        const r = popup.getBoundingClientRect()
        const x = Math.min(Math.max((r.left + r.right) / 2, 0), innerWidth - 1)
        const y = Math.min(Math.max((r.top + r.bottom) / 2, 0), innerHeight - 1)
        const at = document.elementFromPoint(x, y)
        hit = !!at && (popup.contains(at) || at.contains(popup))
        // What a fixed positioner inside it would take as its box (for the failure message).
        for (let p = popup.parentElement; p; p = p.parentElement) {
          const cs = getComputedStyle(p)
          if (cs.transform !== 'none' || /paint|layout|strict|content/.test(cs.contain)) {
            fixedBox = `${p.className || p.tagName} (${cs.transform !== 'none' ? cs.transform : `contain: ${cs.contain}`})`
            break
          }
        }
      }
      return {
        popup: popup ? box(popup.getBoundingClientRect()) : null,
        anchor: anchor ? box(anchor.getBoundingClientRect()) : null,
        hit,
        fixedBox,
      }
    },
    { anchorSel: anchorSelector, popupSel: POPUP },
  )
}

const fmt = (b: Box | null) =>
  b
    ? `${Math.round(b.left)},${Math.round(b.top)}–${Math.round(b.right)},${Math.round(b.bottom)}`
    : 'none'

/** The same rect, to the pixel (a popup that stopped moving). */
const same = (a: Box | null, b: Box | null) => !!a && !!b && fmt(a) === fmt(b)

/** Why a measured popup is wrong, or null. */
function problem(m: Measure, demo: PopupDemo, vw: number, vh: number): string | null {
  const { popup, anchor } = m
  if (!popup) return 'no popup opened'
  if (!anchor) return 'the trigger is gone'
  const where = `popup ${fmt(popup)}, trigger ${fmt(anchor)}${m.fixedBox ? `, fixed box ${m.fixedBox}` : ''}`
  const slack = 1
  if (
    popup.left < -slack ||
    popup.top < -slack ||
    popup.right > vw + slack ||
    popup.bottom > vh + slack
  )
    return `outside the ${vw}×${vh} viewport: ${where}`
  if (!m.hit) return `not visible at its own middle (clipped or covered): ${where}`
  if (demo.anchored) {
    const dx = Math.max(0, anchor.left - popup.right, popup.left - anchor.right)
    const dy = Math.max(0, anchor.top - popup.bottom, popup.top - anchor.bottom)
    const gap = Math.hypot(dx, dy)
    if (gap > 24) return `${Math.round(gap)}px from its trigger: ${where}`
  }
  return null
}

async function close(page: Page) {
  await page.keyboard.press('Escape')
  await page.mouse.move(2, 2)
  await page
    .waitForFunction(
      (sel) => {
        return ![...document.querySelectorAll(sel)].some((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden'
        })
      },
      POPUP,
      { timeout: 3000 },
    )
    .catch(() => {})
  await page.waitForTimeout(150)
}

/** Opens the popup until it shows (hover-opened popups wait for their delay), then measures it. */
async function openAndMeasure(page: Page, demo: PopupDemo) {
  await demo.open(page)
  let m = await measure(page, demo.anchor)
  for (let i = 0; i < 20 && (!m.popup || !m.hit); i++) {
    await page.waitForTimeout(100)
    m = await measure(page, demo.anchor)
  }
  // Let an opening animation (a drawer's slide) and the positioner's last update settle: the
  // popup's rect the same on three reads 100ms apart, for at most 3s.
  let still = 0
  for (let i = 0; i < 30 && still < 2; i++) {
    await page.waitForTimeout(100)
    const next = await measure(page, demo.anchor)
    still = same(m.popup, next.popup) ? still + 1 : 0
    m = next
  }
  return m
}

export async function runPopups(o: {
  browser: Browser
  base: string
  only: string[]
  frameworks?: string[]
  label?: string
}) {
  const ids = Object.keys(POPUP_DEMOS).filter((id) => !o.only.length || o.only.includes(id))
  const fws = FRAMEWORKS.filter((f) => !o.frameworks?.length || o.frameworks.includes(f))
  const tag = `popups${o.label ? ` ${o.label}` : ''}`
  let failed = 0
  const width = 1440
  const height = 900
  const context = await o.browser.newContext({ viewport: { width, height }, colorScheme: 'dark' })
  for (const fw of fws) {
    for (const id of ids) {
      const demo = POPUP_DEMOS[id]
      const what = `${tag} ${fw}/${id}`
      // A unit of work of the browser lock (BN-365).
      await yieldIfWanted()
      const page = await context.newPage()
      const notes: string[] = []
      try {
        await page.goto(`${o.base}/docs/${id}/?framework=${fw}`)
        await page.waitForSelector(demo.anchor, { timeout: 30000 })
        // The preview says how long the mount took once it has mounted.
        await page.waitForSelector(`${STAGE} .u-rendered:has-text("mounted in")`, {
          timeout: 30000,
        })
        await page.evaluate(
          (sel) =>
            document.querySelector(sel)!.scrollIntoView({ block: 'center', behavior: 'instant' }),
          STAGE,
        )
        const m = await openAndMeasure(page, demo)
        const why = problem(m, demo, width, height)
        if (why) notes.push(why)
        await close(page)
      } catch (e) {
        notes.push((e as Error).message.split('\n')[0])
      }
      await page.close()
      if (notes.length) {
        failed++
        console.log(`FAIL docs ${what}: ${notes.join('; ')}`)
      } else
        console.log(
          `ok   docs ${what}: ${demo.anchored ? 'next to its trigger' : 'inside the window'}`,
        )
    }
  }
  await context.close()
  return failed
}

/** `--popups` on its own: the browsers `--browser` names (chromium by default, `all` for both). */
export async function runPopupsIn(o: {
  base: string
  only: string[]
  frameworks: string[]
  browser: string
}) {
  const engines = o.browser === 'all' ? ['chromium', 'webkit'] : [o.browser]
  let failed = 0
  for (const name of engines) {
    const engine = name === 'webkit' ? webkit : name === 'chromium' ? chromium : null
    if (!engine) throw new Error(`--browser ${name}: use chromium, webkit or all`)
    const browser = await engine.launch()
    failed += await runPopups({
      browser,
      base: o.base,
      only: o.only,
      frameworks: o.frameworks,
      label: name,
    })
    await browser.close()
  }
  return failed
}
