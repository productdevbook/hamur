import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile, type Page } from "./runner.ts"

const loads = async (page: Page) => {
  const text = await page.waitFor(
    () => page.text(),
    (value) => /^Parent loads: \d+$/m.test(value),
    "a line Parent loads: <n>",
  )
  return Number(/^Parent loads: (\d+)$/m.exec(text)![1])
}

browserDescribe("route data across the chain", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "matches")) return

    browserTest(
      "a layout's useMatches() and useRouteData() follow a client navigation, keep the kept parent, hide the unmatched child and update after router.refresh",
      target,
      async (page) => {
        await page.goto("/matches/child")
        await page.waitForText("Titles: Parent title|Child title")
        await page.waitForText('Child data: {"title":"Child title"}')
        await page.waitForText("Layout data: null")
        const first = await loads(page)
        await page.click("Matches parent")
        await page.waitForText("Child data: null")
        expect(await page.text()).toContain("Titles: Parent title")
        expect(await page.text()).not.toContain("Child title")
        await page.click("Matches child")
        await page.waitForText("Titles: Parent title|Child title")
        await page.waitForText('Child data: {"title":"Child title"}')
        expect(await loads(page)).toBe(first)
        if (library !== "html") {
          await page.click("Invalidate matches")
          await page.waitFor(
            () => loads(page),
            (value) => value > first,
            "the parent loader to run again after router.refresh",
          )
          expect(await page.text()).toContain("Titles: Parent title|Child title")
        }
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a client navigation from another page to /matches/child fills the layout with the chain's data",
      target,
      async (page) => {
        await page.goto("/about")
        await page.click("MatchesChild")
        await page.waitForText("Titles: Parent title|Child title")
        await page.waitForText('Child data: {"title":"Child title"}')
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
