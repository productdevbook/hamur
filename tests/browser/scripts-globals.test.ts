import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const count = (page: Page, expression: string) => page.evaluate<number>(expression)
const tags = (page: Page, src: string) => count(page, `document.querySelectorAll('script[src="${src}"]').length`)

browserDescribe("@hamur/scripts globals", () => {
  describe("scripts-globals · preview", () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture("scripts-globals", "scripts-globals")
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "scripts-globals", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(
      "a global script loads once across two pages and a navigation, and useScripts() shows it loaded",
      target,
      async (page) => {
        await page.goto("/")
        await page.waitForPage("Globals", "/")
        await page.waitFor(
          () => count(page, "window.__globalRuns ?? 0"),
          (runs) => runs === 1,
          "the global script's first run",
        )
        await page.waitForLines(["support: loaded"])
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.waitForLines(["support: loaded"])
        await page.click("Home")
        await page.waitForPage("Globals", "/")
        await page.settle()
        expect(await count(page, "window.__globalRuns")).toBe(1)
        expect(await tags(page, "/global.js")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
