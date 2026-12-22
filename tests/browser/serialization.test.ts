import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("useHydration", () => {
  eachPreview((library, target) => {
    if (library === "react") {
      browserTest(
        "useHydration sets the server's value once, before the first render, without a mismatch",
        target,
        async (page) => {
          await page.goto("/about")
          await page.evaluate(`document.cookie = "hydration-probe=1; path=/"`)
          await page.goto("/about")
          await page.waitForText("About")
          const stamp = await page.evaluate(
            `JSON.parse(document.getElementById("__hamur_payload").textContent).hydration.stamp`,
          )
          expect(stamp).toMatch(/^server-/)
          expect(await page.evaluate("window.__hydration")).toEqual({
            value: stamp,
            events: ["set", "page:start", "app:mounted"],
          })
          expect(
            await page.evaluate(`JSON.parse(document.getElementById("__hamur_payload").textContent).state.hydration`),
          ).toBeUndefined()
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }
  })
})
