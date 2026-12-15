import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, generateFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

browserDescribe("build.clientBundle inline", () => {
  let site: Awaited<ReturnType<typeof generateFixture>> | undefined
  beforeAll(async () => {
    site = await generateFixture("client-bundle-html", "client-bundle", async (root) => {
      await Bun.write(
        `${root}/app/mark.ts`,
        `export default () => {\n  document.documentElement.dataset.mark = "on";\n  return () => delete document.documentElement.dataset.mark;\n};\n`,
      )
      await Bun.write(
        `${root}/app/pages/marked.ts`,
        `import { Link, useHead } from "@hamur/adapter-html";\nimport mark from "../mark.ts?script";\nexport default () => {\n  useHead({ script: [mark] });\n  return "<h1>Marked</h1>" + Link({ to: "/", children: "Home" });\n};\n`,
      )
    })
  }, SERVER_TIMEOUT)
  const target = { label: "client-bundle-html", origin: () => site!.origin, output: () => site?.output() ?? "" }
  const shows = (page: Page, heading: string) =>
    page.waitFor(
      () => page.heading(),
      (value) => value === heading,
      `the page "${heading}"`,
    )
  const style = (selector: string, name: string) =>
    `getComputedStyle(document.querySelector(${JSON.stringify(selector)})).getPropertyValue(${JSON.stringify(name)})`

  browserTest(
    "the one index.html opened from file:// renders its routes with inline CSS and data: assets and navigates in one document",
    target,
    async (page) => {
      await page.goto("index.html")
      await shows(page, "Home")
      expect(
        await page.evaluate<number>(
          `document.querySelectorAll("script[src], link[rel=stylesheet], link[rel=modulepreload], script[type=importmap]").length`,
        ),
      ).toBe(0)
      expect(await page.evaluate<string>(style("h1", "color"))).toBe("rgb(102, 51, 153)")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `(() => { const img = document.querySelector("img"); return img.src.startsWith("data:image/svg+xml") && img.complete && img.naturalWidth === 40; })()`,
          ),
        (loaded) => loaded,
        "the logo from its data: URI",
      )
      await page.evaluate("window.__sameDocument = true")
      await page.click("About")
      await shows(page, "About")
      expect(await page.evaluate<string>("location.hash")).toBe("#/about")
      expect(await page.evaluate<string>(style(".pattern", "background-image"))).toMatch(/^url\("data:image\/svg\+xml/)
      await page.click("Home")
      await shows(page, "Home")
      await page.back()
      await shows(page, "About")
      expect(await page.evaluate<boolean>("window.__sameDocument === true")).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a page script runs from the one file, and its cleanup on the next page", target, async (page) => {
    const mark = () => page.evaluate<string | null>("document.documentElement.dataset.mark ?? null")
    await page.goto("index.html#/marked")
    await shows(page, "Marked")
    await page.waitFor(mark, (value) => value === "on", "the page script to start")
    await page.click("Home")
    await shows(page, "Home")
    await page.waitFor(mark, (value) => value === null, "the cleanup")
    expect(page.problems()).toEqual([])
  })
})
