import type { BrowserCommand } from 'vitest/node'

/**
 * Moves the real pointer out of the page. Headless Chromium on Linux starts every page with the
 * pointer at (0, 0), where the first fixture element renders, and hovers it with trusted events on
 * the next frame (a second `mouseenter`, a popup opening on hover). A pointer parked inside the
 * test iframe instead sends a trusted `pointermove` whenever the iframe's layout shifts, which a
 * scrub or drag in progress counts as movement.
 */
const parkPointer: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.move(-20, -20)
}

/**
 * A real press at a point of the test frame. `userEvent.click` scrolls its element into view first,
 * which with `scroll-padding` moves the page before the pointer is down.
 */
const pressAt: BrowserCommand<[x: number, y: number, width: number]> = async (
  context,
  x,
  y,
  width,
) => {
  const frame = await (await context.frame()).frameElement()
  const box = (await frame.boundingBox())!
  const scale = box.width / width
  await context.page.mouse.click(box.x + x * scale, box.y + y * scale)
}

/** A real tap at a point of the test frame, in Chromium: elsewhere a page without `hasTouch` has none. */
const tapAt: BrowserCommand<[x: number, y: number, width: number]> = async (
  context,
  x,
  y,
  width,
) => {
  const frame = await (await context.frame()).frameElement()
  const box = (await frame.boundingBox())!
  const scale = box.width / width
  const session = await context.context.newCDPSession(context.page)
  const point = { x: box.x + x * scale, y: box.y + y * scale }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await session.detach()
}

/** A real wheel step over an element of the test page. */
const wheelOver: BrowserCommand<[selector: string, deltaY: number]> = async (
  { page, iframe },
  selector,
  deltaY,
) => {
  await iframe.locator(selector).hover()
  await page.mouse.wheel(0, deltaY)
}

const heldRoutes = new WeakMap<object, (() => Promise<void>)[]>()

/** Leaves every request with `held` in its query without an answer until `releaseRequests`. */
const holdRequests: BrowserCommand<[]> = async ({ page }) => {
  const held: (() => Promise<void>)[] = []
  heldRoutes.set(page, held)
  await page.route(/[?&]held\b/, (route) => {
    held.push(() => route.fallback())
  })
}

const releaseRequests: BrowserCommand<[]> = async ({ page }) => {
  await Promise.all((heldRoutes.get(page) ?? []).splice(0).map((release) => release()))
  await page.unroute(/[?&]held\b/)
}

export const browserCommands = {
  parkPointer,
  pressAt,
  tapAt,
  wheelOver,
  holdRequests,
  releaseRequests,
}
