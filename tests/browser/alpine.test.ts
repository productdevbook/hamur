import { afterAll, beforeAll, describe, expect } from "bun:test"
import { linkFixtureDeps } from "../utils/vite-compat.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("@hamur/alpine in an html app", () => {
  describe("alpine-html", () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: "alpine-html-c940", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewFixture("alpine-html", "c940", (root) => linkFixtureDeps(root, "alpine-html"))
    }, SERVER_TIMEOUT)
    afterAll(() => void server?.stop())

    browserTest(
      "a counter increments after hydration and the entrypoint's magic is registered before the first component",
      target,
      async (page) => {
        await page.goto("/")
        await page.waitForText("Hello from the entrypoint")
        await page.click("Home count 0")
        await page.waitForText("Home count 1")
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a counter increments after a Link navigation and after back", target, async (page) => {
      await page.goto("/")
      await page.waitForText("Hello from the entrypoint")
      await page.click("Home count 0")
      await page.waitForText("Home count 1")
      await page.click("Other")
      await page.waitForText("Other count 0")
      await page.click("Other count 0")
      await page.waitForText("Other count 1")
      await page.back()
      await page.waitForText("Home count 0")
      await page.click("Home count 0")
      await page.waitForText("Home count 1")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("a script-free page gets no Alpine", target, async (page) => {
      await page.gotoScriptFree("/plain")
      expect(await page.evaluate("typeof window.Alpine")).toBe("undefined")
      await page.click("Plain count 0")
      await Bun.sleep(300)
      expect(await page.text()).toContain("Plain count 0")
    })
  })
})
