import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

const failedLoad = (entry: { text: string }) => entry.text.startsWith("Failed to load resource")

const clickLinkTo = `(to) => {
  const anchor = document.createElement("a")
  anchor.href = to
  anchor.textContent = "go"
  document.body.append(anchor)
  anchor.click()
}`

browserDescribe("Navigate with state", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "navigate-state")) return

    for (const [to, label] of [
      ["/navigate-state", "push"],
      ["/navigate-state-replace", "replace"],
    ] as const) {
      browserTest(
        `a client navigation to a page that renders Navigate (${label}) with state shows the state at the target`,
        target,
        async (page) => {
          await page.goto("/navigate-state-target")
          await page.waitForText("State from: none")
          const length = await page.evaluate<number>("history.length")
          await page.evaluate(`(${clickLinkTo})(${JSON.stringify(to)})`)
          await page.waitForText("State from: old")
          expect(await page.path()).toBe("/navigate-state-target")
          expect(await page.evaluate<number>("history.length")).toBe(label === "push" ? length + 2 : length + 1)
          expect(page.documents).toHaveLength(1)
          expect(page.problems(failedLoad)).toEqual([])
        },
      )
    }
  })
})
