import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

const mismatches = (console: Array<{ text: string }>) =>
  console.filter((entry) => /mismatch|did not match|extra attributes/i.test(entry.text))

browserDescribe("pre-hydration scripts", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "prehydrate")) return
    browserTest(
      "/prehydrate runs the head script and the onPrehydrate script before app:created, drops their marks, and hydration keeps the class the head script set",
      target,
      async (page) => {
        await page.goto("/prehydrate")
        await page.waitForLines(["Prehydrate", "prehydrate-target"])
        expect(await page.evaluate("window.__c612")).toEqual({ element: "section", head: "set" })
        expect(await page.evaluate("document.documentElement.className")).toBe("c612-dark")
        expect(await page.evaluate("document.querySelectorAll('[data-hamur-p]').length")).toBe(0)
        expect(await page.evaluate("document.querySelectorAll('section + script').length")).toBe(0)
        expect(mismatches(page.console)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
