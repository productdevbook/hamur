import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("can in hamur/app", () => {
  for (const library of ["react", "html"]) {
    describe(`authz-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c2010`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`authz-${library}`, "c2010")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "a button shown by can is in the server HTML, stays after hydration and follows a call that changed the decision",
        target,
        async (page) => {
          const served = await fetch(target.origin(), { headers: { accept: "text/html" } })
          expect(served.headers.get("cache-control")).toBe("private, no-store")
          expect(await served.text()).toMatch(/<button type="button"(?: id="rename")?>Rename<\/button>/)
          await page.goto("/")
          await page.waitForText("Rename")
          expect(page.problems()).toEqual([])
          await page.click("Toggle lock")
          await page.waitForNoText("Rename")
          await page.click("Toggle lock")
          await page.waitForText("Rename")
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})
