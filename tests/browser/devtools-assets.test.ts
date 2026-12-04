import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const CARD = `${DOC}.querySelector('button[data-url="/a.png"]')`
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

const DROP = `(() => {
  const view = ${FRAME}.contentWindow;
  const bytes = Uint8Array.from(atob(${JSON.stringify(PNG)}), (char) => char.charCodeAt(0));
  const data = new view.DataTransfer();
  data.items.add(new view.File([bytes], "a.png", { type: "image/png" }));
  ${DOC}.querySelector("[data-drop]").dispatchEvent(new view.DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }));
})()`

/** The Assets tab on the html playground: a dropped file is written to public/ and served. */
browserDescribe("devtools Assets tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-assets", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "dropping a.png on the tab writes public/a.png, lists it with its dimensions, and GET /a.png serves it",
      target,
      async (page) => {
        expect((await fetch(`${server.origin}/a.png`)).status).toBe(404)
        await page.goto("/")
        await page.waitFor(
          () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
          (count) => count === 1,
          "the toolbar",
        )
        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/assets"`)
        await page.waitFor(
          () => page.evaluate<number>(`${DOC}.querySelector("[data-drop]") ? 1 : 0`),
          (found) => found === 1,
          "the drop zone",
        )

        await page.evaluate(DROP)
        await page.waitFor(
          () => page.evaluate<string>(`${CARD}?.querySelector("[data-detail]")?.textContent ?? ""`),
          (text) => text.endsWith("1×1"),
          "the uploaded card",
        )
        expect(await page.evaluate<string>(`${DOC}.querySelector("[data-pane]").dataset.url ?? ""`)).toBe("/a.png")

        const served = await fetch(`${server.origin}/a.png`)
        expect(served.status).toBe(200)
        expect(Buffer.from(await served.arrayBuffer()).toString("base64")).toBe(PNG)
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})
