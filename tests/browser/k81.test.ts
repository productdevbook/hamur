import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("K81 · can after SSR, hydration and a client call", () => {
  eachPreview((_library, target) => {
    browserTest(
      "K81 · the rename button is in the server HTML, stays after hydration and is gone after a call that denies it",
      target,
      async (page) => {
        const served = await fetch(new URL("/k81", target.origin()), { headers: { accept: "text/html" } })
        expect(await served.text()).toMatch(/<button[^>]*>K81 Rename<\/button>/)
        await page.goto("/k81")
        await page.waitForLines(["K81 note: K81 note", "K81 Rename", "K81 locked: none"])
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
        await page.click("K81 Toggle lock")
        await page.waitForLines(["K81 locked: true"], ["K81 Rename"])
        expect(page.documents).toHaveLength(1)
        await page.click("K81 Toggle lock")
        await page.waitForLines(["K81 locked: false", "K81 Rename"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
