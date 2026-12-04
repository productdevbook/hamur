import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

const mismatches = (console: Array<{ text: string }>) => console.filter((entry) => /mismatch/i.test(entry.text))

browserDescribe("client-only parts", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "client-parts")) return
    browserTest(
      "/client-parts swaps the ClientOnly fallback for its children after mount, shows the DevOnly fallback, and hydrates without a mismatch",
      target,
      async (page) => {
        await page.goto("/client-parts")
        await page.waitForLines(
          ["Client parts", "client-children", "dev-fallback"],
          ["client-fallback", "DEVONLY_MARKER_C610"],
        )
        expect(await page.evaluate("document.querySelectorAll('template[data-hamur-client]').length")).toBe(0)
        expect(mismatches(page.console)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
