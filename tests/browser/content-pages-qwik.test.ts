import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "content-pages-qwik", origin: () => server!.origin, output: () => server?.output() ?? "" }

const read = (page: Page) =>
  page.evaluate<{ heading: string; toc: string[]; alert: string | null; title: string }>(`({
    heading: document.querySelector("#content h1")?.textContent ?? "",
    toc: [...document.querySelectorAll("#toc a")].map((link) => link.textContent),
    alert: document.querySelector("#content .alert")?.getAttribute("data-type") ?? null,
    title: document.title,
  })`)

browserDescribe("qwik · @hamur/content/qwik", () => {
  beforeAll(async () => {
    server = await previewFixture("content-pages-qwik", "content-pages-qwik")
  }, 180_000)

  browserTest(
    "a catch-all page renders an entry with its MDC component and its toc, and a Link to another entry updates the page",
    target,
    async (page) => {
      await page.gotoScriptFree("/docs/intro")
      const first = await page.waitFor(
        () => read(page),
        (value) => value.heading === "Introduction",
        "the intro entry",
      )
      expect(first.alert).toBe("info")
      expect(first.toc).toContain("Setup")
      expect(first.title).toBe("Introduction")
      await page.click("Install page")
      const second = await page.waitFor(
        () => read(page),
        (value) => value.heading === "Install",
        "the install entry",
      )
      expect(second.alert).toBeNull()
      expect(second.toc).not.toContain("Setup")
      expect(second.title).toBe("Install Hamur")
      expect(await page.path()).toBe("/docs/guide/install")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
