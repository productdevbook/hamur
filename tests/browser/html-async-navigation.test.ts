import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

/** #147: a page the html adapter renders on a navigation shows its useFetch data once the request answers. */
browserDescribe("#147 html useFetch after a navigation", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-playground", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest("/ → Async shows the answer of /api/async without a document request", target, async (page) => {
      await page.goto("/")
      await page.click("Async")
      await page.waitForPage("Async: from-api", "/async")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})
