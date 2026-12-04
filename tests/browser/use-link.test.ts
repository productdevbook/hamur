import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const current = (page: Page, text: string) =>
  page.evaluate<string | null>(
    `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === ${JSON.stringify(text)})?.getAttribute("aria-current") ?? null`,
  )

browserDescribe("useLink builds a link of your own", () => {
  eachPreview((library, target) => {
    browserTest(
      "a MyButtonLink gets aria-current on its page and its anchor navigates without a document request",
      target,
      async (page) => {
        await page.goto("/use-link")
        expect(await current(page, "Self")).toBe("page")
        expect(await current(page, "Away")).toBeNull()
        await page.click("Away")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    if (library === "html") return

    browserTest(
      "the button of a MyButtonLink navigates through link.navigate without a document request",
      target,
      async (page) => {
        await page.goto("/use-link")
        await page.waitForText("Away button")
        await Bun.sleep(300)
        await page.click("Away button")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
