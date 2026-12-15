import { beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const manifestRequests = (page: Page) =>
  page.requests.map((url) => new URL(url).pathname).filter((path) => path.includes("/_hamur/manifest/"))

browserDescribe('app.routeDiscovery "lazy" in the navigator', () => {
  for (const library of ["react", "html"]) {
    describe(`conformance-${library} · lazy route discovery`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      const target = {
        label: `${library}-lazy-routes`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewChanged(
          library,
          "lazy-routes",
          (root) =>
            editFile(root, "hamur.config.ts", (source) =>
              source.replace("app: {", 'app: { routeDiscovery: "lazy", link: { prefetchOn: "interaction" },'),
            ),
          ["blog"],
        )
      }, SERVER_TIMEOUT)

      browserTest(
        "a navigation to an unseen page reads its segment's file once; a second navigation to it reads none",
        target,
        async (page) => {
          await page.goto("/")
          await page.waitForPage("Home", "/")
          expect(manifestRequests(page)).toEqual([])
          await page.click("About")
          await page.waitForPage("About", "/about")
          expect(manifestRequests(page)).toHaveLength(1)
          expect(manifestRequests(page)[0]).toMatch(/^\/_hamur\/manifest\/[0-9a-f]{16}\/about\.json$/)
          await page.click("Home")
          await page.waitForPage("Home", "/")
          await page.click("About")
          await page.waitForPage("About", "/about")
          expect(manifestRequests(page)).toHaveLength(1)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a navigation inside the document's own segment reads no file", target, async (page) => {
        await page.goto("/blog/a")
        await page.click("Blog b")
        await page.waitForPage("Post: b", "/blog/b")
        expect(manifestRequests(page)).toEqual([])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    })
  }
})
