import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-mdx", origin: () => server!.origin, output: () => server?.output() ?? "" }

const visible = (page: Page) =>
  page.evaluate<string | null>(`document.querySelector("[data-mdx-pre]")?.getAttribute("data-visible") ?? null`)

browserDescribe("qwik · MDX", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-mdx", "qwik-mdx")
  }, 180_000)

  browserTest(
    "an MDX page renders its component$ with the spread props, resumes it and the provider's pre, and its layout reads useMarkdownPage()",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines([
        "Qwik MDX",
        "Frontmatter title: Qwik MDX",
        "Toc: First section|Second section",
        "Clicks: 5",
        "Copy",
      ])
      expect(await page.title()).toBe("Qwik MDX")
      expect(
        await page.evaluate<string | null>(`document.querySelector('meta[name="description"]')?.content ?? null`),
      ).toBe("An MDX page on Qwik")
      await page.waitFor(
        () => visible(page),
        (value) => value === "seen",
        "the pre's visible task to run",
      )
      await page.click("Clicks: 5")
      await page.waitForLines(["Clicks: 6"])
      await page.click("Copy")
      await page.waitForLines(["Copied"])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "the layout's table of contents follows a client navigation to the other MDX page",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Toc: First section|Second section"])
      await page.click("Other")
      await page.waitForLines(
        ["Frontmatter title: Other MDX", "Toc: Alpha|Beta"],
        ["Toc: First section|Second section"],
      )
      await page.click("Home")
      await page.waitForLines(["Toc: First section|Second section", "Clicks: 5"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
