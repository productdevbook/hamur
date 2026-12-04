import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const LIBRARIES = ["html", "preact", "react", "solid", "svelte", "vue"]
const MISMATCH = /mismatch|hydrat/i

browserDescribe("remount on meta.key and in route templates", () => {
  for (const library of LIBRARIES) {
    describe(`remount-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c505`, origin: () => server!.origin, output: () => server?.output() ?? "" }
      const stateful = library !== "html"
      const count = (kept: number) => `Count ${stateful ? kept : 0}`

      beforeAll(async () => {
        server = await previewFixture(`remount-${library}`, "c505")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "the server renders the template around the page, and the page hydrates without a warning",
        target,
        async (page) => {
          const html = await (await fetch(new URL("/t/a", server!.origin), { headers: { accept: "text/html" } })).text()
          expect(html).toContain("Layout count 0")
          expect(html).toContain("Template count 0")
          expect(html).toContain("Template page")
          await page.goto("/t/a")
          await page.waitForText("Template page a")
          await Bun.sleep(300)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
        },
      )

      browserTest("without meta.key a page keeps its state when only the param changes", target, async (page) => {
        await page.goto("/u/1")
        await page.waitForText("User page 1")
        await Bun.sleep(300)
        await page.click("Count 0")
        if (stateful) await page.waitForText("Count 1")
        await page.click("Plain 2")
        await page.waitForText("User page 2")
        expect(await page.text()).toContain(count(1))
        expect(page.documents).toHaveLength(1)
      })

      browserTest("with meta.key a page mounts again when the key changes", target, async (page) => {
        await page.goto("/k/1")
        await page.waitForText("Key page 1")
        await Bun.sleep(300)
        await page.click("Count 0")
        if (stateful) await page.waitForText("Count 1")
        await page.click("Keyed 2")
        await page.waitForText("Key page 2")
        const text = await page.text()
        expect(text).toContain("Count 0")
        expect(text).not.toContain("Count 1")
        expect(page.documents).toHaveLength(1)
      })

      browserTest(
        "a template mounts again on every URL change under it while the layout above it stays",
        target,
        async (page) => {
          await page.goto("/t/a")
          await page.waitForText("Template page a")
          await Bun.sleep(300)
          await page.click("Layout count 0")
          await page.click("Template count 0")
          if (stateful) await page.waitForLines(["Layout count 1", "Template count 1"])
          for (const [link, id] of [
            ["Template b", "b"],
            ["Template a", "a"],
          ] as const) {
            await page.click(link)
            await page.waitForText(`Template page ${id}`)
            const text = await page.text()
            expect(text).toContain(`Layout count ${stateful ? 1 : 0}`)
            expect(text).toContain("Template count 0")
            if (stateful) await page.click("Template count 0")
            if (stateful) await page.waitForText("Template count 1")
          }
          expect(page.documents).toHaveLength(1)
        },
      )
    })
  }
})
