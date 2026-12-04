import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

const failedLoad = (entry: { text: string }) => entry.text.startsWith("Failed to load resource")

browserDescribe("useRoute status, error and renderMode", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "route-status")) return

    browserTest(
      "/missing from the address bar keeps status 404, the error and the mode after hydration",
      target,
      async (page) => {
        await page.goto("/missing")
        await page.waitForText("Route status: 404 mode: ssr error: 404")
        await Bun.sleep(300)
        expect(await page.text()).toContain("Route status: 404 mode: ssr error: 404")
        expect(page.problems(failedLoad)).toEqual([])
      },
    )

    browserTest(
      "/route-status hydrates 200 ssr, and /route-status-loader hydrates the status its loader set",
      target,
      async (page) => {
        await page.goto("/route-status")
        await page.waitForText("Route status: 200 mode: ssr error: none")
        await Bun.sleep(300)
        expect(await page.text()).toContain("Route status: 200 mode: ssr error: none")
        await page.goto("/route-status-loader")
        await page.waitForText("Route status: 203 mode: ssr error: none")
        await Bun.sleep(300)
        expect(await page.text()).toContain("Route status: 203 mode: ssr error: none")
        expect(page.problems(failedLoad)).toEqual([])
      },
    )

    if (library === "html") return

    browserTest(
      "a client navigation to a page whose load calls a handler that sets a status gives the status the document gives",
      target,
      async (page) => {
        await page.goto("/route-status")
        await page.waitForText("Route status: 200 mode: ssr error: none")
        await page.click("Go teapot")
        await page.waitForText("Route status: 203 mode: ssr error: none")
        expect(await page.text()).toContain("Route status loader")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(failedLoad)).toEqual([])
      },
    )

    browserTest(
      "a client navigation to a page whose loader throws shows the error's status on the error page",
      target,
      async (page) => {
        await page.goto("/route-status")
        await page.waitForText("Route status: 200 mode: ssr error: none")
        await page.click("Go boom")
        await page.waitForText("Route status: 418 mode: ssr error: 418")
        expect(await page.text()).toContain("Conformance error page")
        expect(page.documents).toHaveLength(1)
        expect(page.problems((entry) => failedLoad(entry) || entry.text.includes("I'm a teapot"))).toEqual([])
      },
    )
  })
})
