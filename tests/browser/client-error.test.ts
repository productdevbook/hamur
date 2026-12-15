import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, STATEFUL } from "./runner.ts"

const thrown = (entry: { text: string }) => entry.text.includes("client kaboom")
// Svelte 5.57 warns and mounts again when a component throws while it hydrates inside a boundary.
const thrownWhileHydrating = (entry: { text: string }) => thrown(entry) || entry.text.startsWith("Failed to hydrate")

browserDescribe("client error", () => {
  eachPreview((library, target) => {
    browserTest(
      "K28 · a page that throws during a client navigation shows the error page, and the navigator goes on",
      target,
      async (page) => {
        await page.goto("/")
        await page.click("Client error")
        await page.waitForLines(["Conformance error page", "500 client kaboom"], ["Home", "App root"])
        expect(await page.path()).toBe("/client-error")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(thrown)).toEqual([])

        await page.back()
        await page.waitForPage("Home", "/")
        await page.click("About")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
      },
    )

    browserTest(
      "K28 · a page that throws during a client navigation leaves no error in the layout of the next page",
      target,
      async (page) => {
        await page.goto("/")
        await page.click("Client error")
        await page.waitForLines(["Conformance error page", "500 client kaboom"], ["Home", "App root"])
        await page.evaluate(`(() => {
          self.staleFrames = 0
          const frame = () => {
            const text = document.getElementById("__hamur").innerText
            if (text.includes("Conformance error page") || !text.includes("Home")) return void requestAnimationFrame(frame)
            if (text.includes("K61 layout error")) self.staleFrames++
            self.homeFrames = (self.homeFrames ?? 0) + 1
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        })()`)

        await page.back()
        await page.waitForPage("Home", "/")
        await page.waitFor(
          () => page.evaluate<number>("self.homeFrames ?? 0"),
          (frames) => frames >= 5,
          "five frames of the page",
        )
        expect(await page.evaluate<number>("self.staleFrames")).toBe(0)
      },
    )

    if (STATEFUL.includes(library)) {
      browserTest("K28 · a page that throws while it hydrates shows the error page", target, async (page) => {
        await page.goto("/client-error")
        await page.waitForLines(["Conformance error page", "500 client kaboom"], ["Client error"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems(library === "svelte" ? thrownWhileHydrating : thrown)).toEqual([])
      })
    }
  })
})
