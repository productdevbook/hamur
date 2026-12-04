import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

/** #148: the suspended useFetch of a page reached by a navigation calls use() again when React retries it. */
browserDescribe("#148 react useFetch after a navigation", () => {
  describe("apps/playground/react · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("react")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "react-playground", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest("/ → Async shows the answer of /api/async with no console problems", target, async (page) => {
      await page.goto("/")
      await page.click("Async")
      await page.waitForPage("Async: from-api", "/async")
      await Bun.sleep(300)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})
