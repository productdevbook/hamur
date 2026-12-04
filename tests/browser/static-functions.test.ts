import { afterAll, beforeAll, expect } from "bun:test"
import { functionInputHash } from "../../packages/hamur/src/shared/function-hash.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const ID = new Bun.CryptoHasher("sha256").update("#server#forecast").digest("hex").slice(0, 16)

browserDescribe("prerendered server functions", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("static-functions", "static-functions")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "static-functions", origin: () => server!.origin, output: () => server?.output() ?? "" }
  const calls = (urls: string[]) =>
    urls.map((url) => new URL(url).pathname).filter((path) => path.startsWith("/_hamur/fn/"))

  browserTest(
    "a prerendered input is one GET of its file and shows the value, with no POST and no console errors",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitForText("42")
      const before = page.requests.length
      await page.click("Call oslo")
      await page.waitForText("Call osloCall tokyoResult: oslo 12")
      expect(calls(page.requests.slice(before))).toEqual([`/_hamur/fn/${ID}/${functionInputHash("oslo")}.json`])
      expect(page.requests.slice(before).filter((url) => new URL(url).search.includes("input="))).toEqual([])
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("an input that was not prerendered shows a 404 HamurError", target, async (page) => {
    await page.goto("/")
    await page.waitForText("42")
    const before = page.requests.length
    await page.click("Call tokyo")
    await page.waitForText("Call osloCall tokyoError: HamurError 404")
    expect(calls(page.requests.slice(before))).toEqual([`/_hamur/fn/${ID}/${functionInputHash("tokyo")}.json`])
    expect(page.problems((entry) => /404/.test(entry.text))).toEqual([])
  })
})
