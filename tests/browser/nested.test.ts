import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile, type Page } from "./runner.ts"

const sectionKept = (page: Page) =>
  page.evaluate<boolean>(`document.querySelector("section") === window.__k34 && window.__k34.k34 === "kept"`)
const childLines = async (page: Page) => (await page.text()).split("\n").filter((line) => line === "Child").length

/** Waits for `/nested` (the link `Child` alone) or `/nested/child` (the link and the child's own text). */
const waitForLevel = (page: Page, path: string, children: number) =>
  page.waitFor(
    async () => [await page.path(), await childLines(page)],
    ([at, lines]) => at === path && lines === children,
    `${path} with ${children} line(s) "Child"`,
  )

browserDescribe("nested pages", () => {
  eachPreview((library, target) => {
    // html repaints the whole root on every navigation by design.
    if (library === "html" || !pageFile(library, "nested")) return

    browserTest(
      "K34 · the parent page keeps its element while a child level appears and disappears",
      target,
      async (page) => {
        await page.goto("/nested")
        await waitForLevel(page, "/nested", 1)
        await page.evaluate(
          `(() => { window.__k34 = document.querySelector("section"); window.__k34.k34 = "kept"; })()`,
        )

        await page.click("Child")
        await waitForLevel(page, "/nested/child", 2)
        expect(await sectionKept(page)).toBe(true)

        await page.click("Parent")
        await waitForLevel(page, "/nested", 1)
        expect(await sectionKept(page)).toBe(true)

        await page.click("Child")
        await waitForLevel(page, "/nested/child", 2)
        expect(await sectionKept(page)).toBe(true)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
