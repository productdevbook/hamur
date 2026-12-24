import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

process.env.HAMUR_OG_SECRET ??= "og-image-fixture-secret-0123456789abcdef"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-modules", origin: () => server!.origin, output: () => server?.output() ?? "" }

const read = (page: Page) =>
  page.evaluate<{ images: number[]; icons: number; background: string }>(`({
    images: [...document.querySelectorAll("main img")].map((img) => img.complete ? img.naturalWidth : 0),
    icons: document.querySelectorAll('main svg[data-hamur-icon="test:dot"] circle').length,
    background: document.querySelector("#watched")?.style.backgroundImage ?? "",
  })`)

browserDescribe("qwik · @hamur/image/qwik and @hamur/icon/qwik", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-modules", "qwik-modules")
  }, 180_000)

  browserTest(
    "a page with Img and Icon resumes, and both are there after a client navigation and back",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home", "Loads: 1"])
      const home = await page.waitFor(
        () => read(page),
        (value) => value.images.every((width) => width > 0) && value.background === "",
        "the loaded images of the resumed page",
      )
      expect(home.images.length).toBe(2)
      expect(home.icons).toBe(1)
      await page.click("Other page")
      await page.waitForLines(["Other"], ["Home"])
      const other = await page.waitFor(
        () => read(page),
        (value) => value.images.length === 1 && value.images[0]! > 0,
        "the image after the navigation",
      )
      expect(other.icons).toBe(1)
      await page.click("Home page")
      await page.waitForLines(["Home", "Loads: 1"], ["Other"])
      expect((await read(page)).icons).toBe(1)
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
