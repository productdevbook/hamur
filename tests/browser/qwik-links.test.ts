import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-links", origin: () => server!.origin, output: () => server?.output() ?? "" }

const ariaCurrent = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)}).getAttribute("aria-current")`)

browserDescribe("qwik · links", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-links", "qwik-links")
  }, 180_000)

  browserTest("a navigation renders again only the links whose match changed", target, async (page) => {
    await page.goto("/")
    await page.waitForLines(["Home page"])
    await page.click("About")
    await page.waitForLines(["About page"], ["Home page"])
    await page.waitFor(
      () => ariaCurrent(page, "about-link"),
      (value) => value === "page",
      "the about link's aria-current",
    )
    expect(await ariaCurrent(page, "home-link")).toBe(null)
    const renders = await page.evaluate<Record<string, number>>("window.__linkRenders")
    expect(renders["/"]).toBeGreaterThan(0)
    expect(renders["/about"]).toBeGreaterThan(0)
    expect(renders["/contact"]).toBeUndefined()
    expect(page.problems()).toEqual([])
  })
})
