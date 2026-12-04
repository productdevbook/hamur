import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT, type Page } from "./runner.ts"

const SHADOW = `document.querySelector("hamur-devtools")?.shadowRoot`
const FRAME = `${SHADOW}?.querySelector("iframe")`
const PANEL = `${SHADOW}?.querySelector("[data-panel]")`
const PILL = `${SHADOW}?.querySelector("[data-pill]")`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const SETTINGS = `JSON.parse(localStorage.getItem("hamur:devtools") ?? "{}")`
const VIEW = `JSON.parse(sessionStorage.getItem("hamur:devtools:view") ?? "{}")`

interface Box {
  left: number
  top: number
  width: number
  height: number
}

const rectOf = (page: Page, expression: string) =>
  page.evaluate<Box>(
    `(() => { const box = ${expression}.getBoundingClientRect(); return { left: box.left, top: box.top, width: box.width, height: box.height }; })()`,
  )

const mouse = (
  page: Page,
  type: "mousePressed" | "mouseMoved" | "mouseReleased",
  x: number,
  y: number,
  options: { clickCount?: number; held?: boolean } = {},
) =>
  page.session.send("Input.dispatchMouseEvent", {
    type,
    x,
    y,
    button: type === "mouseMoved" && !options.held ? "none" : "left",
    buttons: type === "mouseReleased" || (type === "mouseMoved" && !options.held) ? 0 : 1,
    clickCount: options.clickCount ?? 1,
  })

async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }): Promise<void> {
  await mouse(page, "mouseMoved", from.x, from.y)
  await mouse(page, "mousePressed", from.x, from.y)
  for (const step of [0.25, 0.5, 1])
    await mouse(page, "mouseMoved", from.x + by.x * step, from.y + by.y * step, { held: true })
  await mouse(page, "mouseReleased", from.x + by.x, from.y + by.y)
}

async function toolbar(page: Page, path = "/"): Promise<void> {
  await page.goto(path)
  await page.waitFor(() => page.evaluate<boolean>(`${PILL} != null`), Boolean, "the toolbar")
}

async function openPanel(page: Page): Promise<void> {
  await page.evaluate(SHORTCUT)
  await page.waitFor(
    () => page.evaluate<boolean>(`${FRAME}?.contentDocument?.querySelector("[data-tabs] a") != null`),
    Boolean,
    "the panel",
  )
}

/** The panel stays open across reloads, floats, and the pill is dragged, on the html playground. */
browserDescribe("devtools dock", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-dock", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "the panel reopens on the same tab after a reload and stays closed after it was closed",
      target,
      async (page) => {
        await toolbar(page)
        await openPanel(page)
        await page.evaluate(
          `document.querySelector("hamur-devtools").shadowRoot.querySelector("iframe").contentWindow.location.hash = "#/config"`,
        )
        await page.waitFor(
          () => page.evaluate<string>(`${VIEW}.tab ?? ""`),
          (tab) => tab === "config",
          "the kept tab",
        )
        expect(await page.evaluate<boolean>(`${VIEW}.open`)).toBe(true)

        await toolbar(page)
        await page.waitFor(
          () => page.evaluate<string>(`${FRAME}?.contentWindow?.location.hash ?? ""`),
          (hash) => hash === "#/config",
          "the panel on the same tab",
        )
        expect(await page.evaluate<boolean>(`${PANEL}.hidden`)).toBe(false)
        expect(
          await page.evaluate<string>(`${SHADOW}.querySelector("[data-hamur]").getAttribute("aria-expanded")`),
        ).toBe("true")

        await page.evaluate(SHORTCUT)
        await page.waitFor(() => page.evaluate<boolean>(`${PANEL}.hidden`), Boolean, "the panel closed")
        expect(await page.evaluate<boolean>(`${VIEW}.open`)).toBe(false)
        await toolbar(page)
        expect(await page.evaluate<boolean>(`${FRAME} == null`)).toBe(true)
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )

    browserTest(
      "a drag of the pill moves it and survives a reload, a short press is still a click",
      target,
      async (page) => {
        await toolbar(page)
        const box = await rectOf(page, PILL)
        const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
        await drag(page, from, { x: -200, y: -400 })
        const kept = await page.waitFor(
          () => page.evaluate<{ x: number; y: number } | null>(`${SETTINGS}.pill ?? null`),
          (pill) => pill !== null,
          "the kept place",
        )
        expect(kept!.x).toBeCloseTo((box.left - 200) / 1000, 3)
        expect(kept!.y).toBeCloseTo((box.top - 400) / 800, 3)
        expect(
          await page.evaluate<string>(`${SHADOW}.querySelector("[data-hamur]").getAttribute("aria-expanded")`),
        ).toBe("false")

        await toolbar(page)
        const placed = await rectOf(page, PILL)
        expect(placed.left).toBeCloseTo(box.left - 200, 0)
        expect(placed.top).toBeCloseTo(box.top - 400, 0)

        await drag(page, { x: placed.left + 20, y: placed.top + 20 }, { x: 2, y: 1 })
        await page.waitFor(
          () => page.evaluate<string>(`${SHADOW}.querySelector("[data-hamur]").getAttribute("aria-expanded")`),
          (expanded) => expanded === "true",
          "the click opened the panel",
        )
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )

    browserTest(
      "the panel resized from its corner keeps its rectangle across a reload and stays inside a smaller window",
      target,
      async (page) => {
        await toolbar(page)
        await openPanel(page)
        const docked = await rectOf(page, PANEL)
        await drag(page, { x: docked.left + 2, y: docked.top + 2 }, { x: 100, y: 60 })
        const kept = await page.waitFor(
          () =>
            page.evaluate<{ x: number; y: number; width: number; height: number } | null>(
              `${SETTINGS}.panel?.width ? ${SETTINGS}.panel : null`,
            ),
          (panel) => panel !== null,
          "the kept rectangle",
        )
        expect(kept).toEqual({ x: 100, y: docked.top + 60, width: docked.width - 100, height: docked.height - 60 })

        await toolbar(page)
        await page.waitFor(() => page.evaluate<boolean>(`${PANEL}?.hidden === false`), Boolean, "the panel reopened")
        const floating = await rectOf(page, PANEL)
        expect({ x: floating.left, y: floating.top, width: floating.width, height: floating.height }).toEqual(kept!)

        await page.viewport(600, 500)
        await page.waitFor(
          async () => rectOf(page, PANEL),
          (now) => now.left + now.width <= 600 && now.top + now.height <= 500 && now.width >= 240 && now.height >= 120,
          "the panel inside the smaller window",
        )
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )

    browserTest(
      "the panel moves by its header and docks again on a double click",
      target,
      async (page) => {
        await toolbar(page)
        await openPanel(page)
        const docked = await rectOf(page, PANEL)
        const header = { x: docked.left + 120, y: docked.top + 24 }
        await drag(page, header, { x: 50, y: -80 })
        const moved = await page.waitFor(
          () => page.evaluate<{ x: number; y: number } | null>(`${SETTINGS}.panel?.width ? ${SETTINGS}.panel : null`),
          (panel) => panel !== null,
          "the kept rectangle",
        )
        // The docked panel spans the window, so clampRect keeps it at x 0 and only the vertical move shows.
        expect(moved!.x).toBe(
          Math.max(0, Math.min(docked.left + 50, (await page.evaluate<number>("innerWidth")) - docked.width)),
        )
        expect(moved!.y).toBe(docked.top - 80)

        const at = { x: header.x + 50, y: header.y - 80 }
        await mouse(page, "mousePressed", at.x, at.y)
        await mouse(page, "mouseReleased", at.x, at.y)
        await mouse(page, "mousePressed", at.x, at.y, { clickCount: 2 })
        await mouse(page, "mouseReleased", at.x, at.y, { clickCount: 2 })
        await page.waitFor(
          () => page.evaluate<string>(`${SETTINGS}.panel?.dock ?? ""`),
          (dock) => dock === "bottom",
          "the panel docked",
        )
        expect((await rectOf(page, PANEL)).left).toBe(0)
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})
