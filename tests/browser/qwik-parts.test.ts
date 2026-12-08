import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-parts", origin: () => server!.origin, output: () => server?.output() ?? "" }

browserDescribe("qwik · client parts", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-parts", "qwik-parts")
  }, 180_000)

  browserTest("a Markdown page's component$ counts after the server's HTML resumed", target, async (page) => {
    await page.gotoScriptFree("/md-components")
    await page.waitForLines(["Markdown components", "Heads up", "Tally: 3"])
    await page.click("Tally: 3")
    await page.waitForLines(["Tally: 4"], ["Tally: 3"])
    await page.click("Tally: 4")
    await page.waitForLines(["Tally: 5"])
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("/deferred shows its fallback, then swaps the value in without a reload", target, async (page) => {
    await page.gotoScriptFree("/deferred")
    await page.waitForLines(["Fast: 1", "Slow: 2"], ["Waiting"])
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("ClientOnly shows its content, useHydrated turns true and Time keeps its text", target, async (page) => {
    await page.gotoScriptFree("/client-parts")
    await page.waitForLines(
      ["Client content", "Hydrated: true", "March 4, 2026"],
      ["Client fallback", "Hydrated: false"],
    )
    await page.click("Count: 0")
    await page.waitForLines(["Count: 1"])
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a client navigation to a page with a server-only or a client-only component renders it",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Parts"])
      await page.click("Server part page")
      await page.waitForLines(["Server part", "Card: hello"], ["Parts"])
      await page.evaluate("history.back()")
      await page.waitForLines(["Parts"], ["Server part"])
      await page.click("Client part page")
      await page.waitForLines(["Client part", "Map: north"], ["Parts"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
