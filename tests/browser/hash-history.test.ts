import { beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, generateFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

browserDescribe("app.history hash", () => {
  let site: Awaited<ReturnType<typeof generateFixture>> | undefined
  // From file:// the folder of index.html is the only place its scripts are found under, so it is the base.
  beforeAll(async () => {
    site = await generateFixture("hash-history-html", "hash-history", (root) =>
      editFile(root, "hamur.config.ts", (source) =>
        source.replace("app: {", `app: { baseURL: ${JSON.stringify(`${join(root, ".output/public")}/`)},`),
      ),
    )
  }, SERVER_TIMEOUT)
  const target = { label: "hash-history-html", origin: () => site!.origin, output: () => site?.output() ?? "" }
  const shows = (page: Page, heading: string) =>
    page.waitFor(
      () => page.heading(),
      (value) => value === heading,
      `the page "${heading}"`,
    )
  const href = (page: Page, text: string) =>
    page.evaluate<string | null>(
      `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === ${JSON.stringify(text)})?.getAttribute("href") ?? null`,
    )

  browserTest(
    "a static SPA opened from file:// navigates between two pages through #/ links, back and forward, in one document",
    target,
    async (page) => {
      await page.goto("index.html")
      await shows(page, "Home")
      await page.evaluate("window.__sameDocument = true")
      expect(await href(page, "About")).toBe("#/about")
      await page.click("About")
      await shows(page, "About")
      expect(await page.evaluate<string>("location.hash")).toBe("#/about")
      expect(await href(page, "Home")).toBe("#/")
      await page.click("Home")
      await shows(page, "Home")
      expect(await page.evaluate<string>("location.hash")).toBe("#/")
      await page.back()
      await shows(page, "About")
      await page.forward()
      await shows(page, "Home")
      expect(await page.evaluate<boolean>("window.__sameDocument === true")).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )
})
