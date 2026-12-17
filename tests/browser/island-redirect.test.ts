import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("a handler's redirect inside an island", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-redirect", "islands-redirect")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-redirect", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("loads the redirect's target as a document on an island page", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { document.getElementById("go")?.click(); return location.pathname + location.search })()`,
        ),
      (where) => where === "/done?from=island",
      "the island's redirect to land on /done",
    )
    expect(await page.evaluate<string>(`document.querySelector("h1").textContent`)).toBe("Done")
    expect(page.problems()).toEqual([])
  })
})
