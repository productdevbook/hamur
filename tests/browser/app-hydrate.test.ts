import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, devFixture, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** Clicks `id` until its count leaves 0, which only a hydrated button does. */
const counted = (page: Page, id: string) =>
  page.waitFor(
    () =>
      page.evaluate<string>(
        `(() => { const button = document.getElementById("${id}"); button.click(); return button.textContent; })()`,
      ),
    (text) => !text.endsWith(" 0"),
    `#${id} to count`,
  )

const heading = (page: Page, text: string) =>
  page.waitFor(
    () => page.evaluate<string>(`document.querySelector("h1")?.textContent ?? ""`),
    (found) => found.startsWith(text),
    `the heading ${text}`,
  )

for (const mode of ["build", "dev"] as const)
  browserDescribe(`app.hydrate · ${mode}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const start = mode === "build" ? previewFixture : devFixture
    beforeAll(async () => void (server = await start("app-hydrate", `app-hydrate-${mode}`)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `app-hydrate-${mode}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("a page without meta.hydrate runs its island alone", target, async (page) => {
      await page.gotoScriptFree("/")
      await counted(page, "counter")
      expect(page.problems()).toEqual([])
    })

    browserTest(
      'a page with meta.hydrate: "full" hydrates and navigates to another in the browser',
      target,
      async (page) => {
        await page.goto("/editor")
        await counted(page, "edits")
        const documents = page.documents.length
        await page.click("Live")
        await heading(page, "Live")
        expect(page.documents.length).toBe(documents)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a link from a full page to an island page loads its document", target, async (page) => {
      await page.goto("/editor")
      const documents = page.documents.length
      await page.click("Text")
      await heading(page, "Text")
      expect(page.documents.length).toBe(documents + 1)
      expect(page.problems()).toEqual([])
    })
  })
