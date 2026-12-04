import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("Svelte async SSR", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("svelte-async", "svelte-async")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "svelte-async", origin: () => server!.origin, output: () => server?.output() ?? "" }

  for (const [path, text] of [
    ["/", "42"],
    ["/deferred", "slow-value"],
  ] as const)
    browserTest(`${path} hydrates the awaited value without a mismatch`, target, async (page) => {
      await page.goto(path)
      await page.waitForText(text)
      expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
      expect(page.problems()).toEqual([])
    })
})
