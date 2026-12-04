import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const LIBRARIES = ["vue"]

browserDescribe("a keyed Outlet mounts its page again when the key changes", () => {
  for (const library of LIBRARIES) {
    describe(`outlet-key-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c1832`, origin: () => server!.origin, output: () => server?.output() ?? "" }
      const pages = (page: { evaluate<T>(expression: string): Promise<T> }) =>
        page.evaluate<number>(`document.querySelectorAll("main").length`)

      beforeAll(async () => {
        server = await previewFixture(`outlet-key-${library}`, "c1832")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest("a hydrated page shows again after the key changes", target, async (page) => {
        await page.goto("/")
        await page.waitForText("Index page")
        await Bun.sleep(300)
        await page.click("Flip key")
        await page.waitForText("Key 1")
        await page.waitForText("Index page")
        await Bun.sleep(300)
        expect(await pages(page)).toBe(1)
        expect(page.problems()).toEqual([])
      })

      browserTest("a page still resolving shows once after the key changes", target, async (page) => {
        await page.goto("/slow")
        await page.click("Flip key")
        await page.waitForText("Key 1")
        await page.waitForText("Slow page")
        await Bun.sleep(600)
        expect(await page.text()).toContain("Slow page")
        expect(await pages(page)).toBe(1)
        expect(page.problems()).toEqual([])
      })
    })
  }
})
