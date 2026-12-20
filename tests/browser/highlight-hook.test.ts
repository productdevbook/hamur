import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

const READ = `(() => {
  const pres = [...document.querySelectorAll("pre")]
  const [pre] = pres
  return {
    count: pres.length,
    className: pre?.className,
    style: pre?.getAttribute("style"),
    tabindex: pre?.getAttribute("tabindex"),
    code: pre?.getAttribute("data-code"),
    lines: pre?.querySelectorAll("span.line").length,
    nested: pre?.querySelectorAll("pre").length,
  }
})()`

browserDescribe("A whole pre from the markdown:highlight hook", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "highlight-hook")) return

    browserTest(
      "/highlight-hook keeps its one pre, with the hook's class, style and tabindex, after hydration",
      target,
      async (page) => {
        await page.goto("/highlight-hook")
        await Bun.sleep(500)
        const read = await page.evaluate<{
          count: number
          className: string
          style: string
          tabindex: string
          code: string
          lines: number
          nested: number
        }>(READ)
        expect(read).toMatchObject({
          count: 1,
          tabindex: "0",
          code: "const a = 1\n",
          lines: 1,
          nested: 0,
        })
        expect(read.className.trim()).toBe("shiki nord")
        expect(read.style).toContain("background-color:#2e3440ff")
        expect(read.style).toContain("--shiki-dark:#d8dee9")
        expect(page.problems((entry) => entry.text.startsWith("Failed to load resource"))).toEqual([])
      },
    )
  })
})
