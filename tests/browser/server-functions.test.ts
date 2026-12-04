import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, devFixture, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("server functions", () => {
  for (const mode of ["dev", "preview"] as const) {
    describe(`server-functions · ${mode}`, () => {
      let server: Awaited<ReturnType<typeof devFixture>>
      beforeAll(
        async () =>
          void (server = await (mode === "dev" ? devFixture : previewFixture)("server-functions", `fn-${mode}`)),
        SERVER_TIMEOUT,
      )
      afterAll(() => server?.stop())
      const target = {
        label: `server-functions-${mode}`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "the page hydrates and its client stub calls the server function, which returns a Date",
        target,
        async (page) => {
          await page.goto("/")
          await page.click("Get time")
          const result = () => page.evaluate<string>(`document.getElementById("result")?.textContent ?? ""`)
          await page.waitFor(
            result,
            (text) => text === "Date 2026-01-01T00:00:00.017Z",
            "the server function's Date in #result",
          )
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})
