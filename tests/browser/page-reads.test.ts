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
    // The client of a resumed page starts at its first event, which `goto` would wait for.
    const open = (page: Page, path: string) => (library === "qwik" ? page.gotoScriptFree(path) : page.goto(path))
    /** Waits for the error of `code` at `path`: Qwik's root boundary shows its message in place, any other library the error page. */
    const waitForFailure = (page: Page, path: string, code: string) =>
      library === "qwik"
        ? page.waitFor(
            async () => `${await page.path()} ${await page.text()}`,
            (shown) => shown.startsWith(`${path} ${code} `),
            `${code} at ${path}`,
          )
        : page.waitForPage("Error page", path)
    const target = {
      label: `page-reads-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "the data of the document stays through hydration, a render in the browser and a navigation away, with no request for it",
      target,
      async (page) => {
        await open(page, "/posts/hello?view=full")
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

    browserTest(
      "a page that alone read its layout's data leaves for one that does not, under that layout",
      target,
      async (page) => {
        await open(page, "/shelf/first")
        expect(await page.text()).toMatch(/^Visit \d+ of the shelf$/m)
        await page.click("Second")
        await page.waitForPage("Second shelf", "/shelf/second")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a page without reads that renders the component of a page with them fails as its document does",
      target,
      async (page) => {
        const answer = await fetch(new URL("/twin/b", server!.origin), { headers: { accept: "text/html" } })
        expect(answer.status).toBe(500)
        expect(await answer.text()).toContain("Error page")
        await open(page, "/twin/a")
        expect(await page.text()).toMatch(/^Visit \d+ of the twin$/m)
        await page.click("Other twin")
        await waitForFailure(page, "/twin/b", "HAMUR_E3082")
      },
    )

    if (library === "qwik")
      browserTest(
        "a resumed instance that two pages with one component and one meta.key share never shows the first page's data on the second",
        target,
        async (page) => {
          await open(page, "/keyed/a")
          expect(await page.text()).toMatch(/^Visit \d+ of the first page$/m)
          await page.click("Other page")
          await waitForFailure(page, "/keyed/b", "HAMUR_E3081")
        },
      )
  })
