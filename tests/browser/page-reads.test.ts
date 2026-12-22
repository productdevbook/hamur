import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, LIBRARIES, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const dataRequests = (page: Page) =>
  page.requests
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/_hamur/fn/") || path.startsWith("/_hamur/data"))

for (const library of LIBRARIES)
  browserDescribe(`page reads · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`page-reads-${library}`, "page-reads")
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `page-reads-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "the data of the document stays through hydration, a render in the browser and a navigation away, with no request for it",
      target,
      async (page) => {
        await page.goto("/posts/hello?view=full")
        const shown = await page.waitForLines(
          ["Clicks: 0 in Section of hello", "Post hello", "Above: Section of hello", "Comment on hello"],
          ["Comments on their way"],
        )
        const layout = /^Layout: Section of hello, visit \d+$/m.exec(shown)?.[0]
        const visit = /visit (\d+)$/.exec(layout ?? "")?.[1]
        expect(visit).toBeDefined()
        expect(shown.split("\n")).toContain(`View: full, visit ${visit}`)
        expect(page.problems()).toEqual([])
        if (library !== "html") {
          await page.click("Add")
          await page.waitForLines(["Clicks: 1 in Section of hello", layout!, `View: full, visit ${visit}`])
        }
        await page.click("Home")
        await page.waitForPage("Home", "/")
        expect(page.documents).toHaveLength(1)
        expect(dataRequests(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
