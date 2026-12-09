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

export const browserCommands = { parkPointer }
