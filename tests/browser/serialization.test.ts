import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("serialization and useHydration", () => {
  eachPreview((library, target) => {
    browserTest(
      "a 100 KiB serialization: never loader is out of the payload, fetched before hydrate, and hydrates without a mismatch",
      target,
      async (page) => {
        await page.goto("/big-data")
        await page.waitForText("Big: 102403 end")
        expect(await page.evaluate(`document.getElementById("__hamur_payload").textContent.length < 2048`)).toBe(true)
        expect(
          await page.evaluate(`JSON.parse(document.getElementById("__hamur_payload").textContent).omitted`),
        ).toEqual(["big-data"])
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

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
