import { beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, editFile, generateAndPreview, LIBRARIES, SERVER_TIMEOUT } from "./runner.ts"
import { NOT_STATIC } from "../utils/pages.ts"

browserDescribe("static payload files", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · hamur generate`, () => {
      let server: Awaited<ReturnType<typeof generateAndPreview>> | undefined
      beforeAll(async () => {
        server = await generateAndPreview(library, "generate", (root) =>
          editFile(root, "hamur.config.ts", (source) =>
            source.replace(
              "export default defineConfig(() => ({",
              `export default defineConfig(() => ({\n  prerender: { failOnError: false },\n  ignore: ${JSON.stringify(NOT_STATIC)},`,
            ),
          ),
        )
      }, SERVER_TIMEOUT)
      const target = {
        label: `${library}-generate`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "K48 · a client navigation to a prerendered useFetch page shows the build's data and state from one payload file",
        target,
        async (page) => {
          await page.goto("/about")
          await page.waitForPage("About", "/about")
          await page.click("Static fetch")
          await page.waitForLines(["Fetch: 42", "State: from-build"])
          expect(await page.path()).toBe("/static-fetch")
          const requests = page.requests.map((url) => new URL(url))
          expect(
            requests.filter(
              (url) => url.pathname === "/static-fetch/_payload.json" && /^\?_b=[0-9a-f]{16}$/.test(url.search),
            ),
          ).toHaveLength(1)
          expect(requests.filter((url) => url.pathname === "/api/n")).toEqual([])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})
