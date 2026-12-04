import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const LIBRARIES = ["angular", "html", "preact", "react", "solid", "svelte", "vue"]
const MISMATCH = /mismatch|hydrat/i

browserDescribe("pending route components in the adapters", () => {
  for (const library of LIBRARIES) {
    describe(`boundaries-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c504`, origin: () => server!.origin, output: () => server?.output() ?? "" }
      const stateful = library !== "html"
      const layout = `Layout count ${stateful ? 1 : 0}`

      beforeAll(async () => {
        server = await previewFixture(`boundaries-${library}`, "c504")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "a navigation to /slow shows #pending at about 1 s and #slow at 2 s while the layout stays mounted",
        target,
        async (page) => {
          await page.goto("/quick")
          await page.waitForText("Quick page")
          await Bun.sleep(300)
          await page.click("Layout count 0")
          if (stateful) await page.waitForText("Layout count 1")
          await page.click("Slow")
          const started = Date.now()
          await page.waitForLines(["Pending", layout], ["Quick page", "Slow page"], 3000)
          const pendingAt = Date.now() - started
          expect(pendingAt).toBeGreaterThan(700)
          expect(pendingAt).toBeLessThan(1700)
          expect(
            await page.evaluate<boolean>(
              `document.querySelector("#pending") !== null && document.querySelector("#slow") === null`,
            ),
          ).toBe(true)
          await page.waitForLines(["Slow page", layout], ["Pending"], 4000)
          const slowAt = Date.now() - started
          expect(slowAt).toBeGreaterThan(1800)
          expect(slowAt).toBeLessThan(3500)
          expect(await page.path()).toBe("/slow")
          expect(
            await page.evaluate<boolean>(
              `document.querySelector("#slow") !== null && document.querySelector("#pending") === null`,
            ),
          ).toBe(true)
          if (stateful) await page.click(layout)
          if (stateful) await page.waitForText("Layout count 2")
          expect(page.documents).toHaveLength(1)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
        },
      )

      browserTest("a navigation to /brisk, whose load takes 500 ms, never shows #pending", target, async (page) => {
        await page.goto("/quick")
        await page.waitForText("Quick page")
        await Bun.sleep(300)
        await page.click("Brisk")
        const seen: boolean[] = []
        const until = Date.now() + 2000
        while (Date.now() < until) {
          seen.push(await page.evaluate<boolean>(`document.querySelector("#pending") !== null`))
          if (await page.evaluate<boolean>(`document.querySelector("#brisk") !== null`)) break
          await Bun.sleep(25)
        }
        expect(await page.evaluate<boolean>(`document.querySelector("#brisk") !== null`)).toBe(true)
        expect(seen.some(Boolean)).toBe(false)
        await Bun.sleep(1200)
        expect(await page.evaluate<boolean>(`document.querySelector("#pending") === null`)).toBe(true)
      })
    })
  }
})
