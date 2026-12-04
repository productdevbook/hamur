import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile, type Page } from "./runner.ts"

const loaded = (page: Page) =>
  page.evaluate<boolean[]>("[globalThis.__lazyCounterLoaded === true, globalThis.__lazyNeverLoaded === true]")
const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))

async function hover(page: Page, text: string): Promise<void> {
  const box = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = [...document.querySelectorAll("button")].find((node) => node.textContent.trim() === ${JSON.stringify(text)}).getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 })
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...box })
}

browserDescribe("lazy hydration", () => {
  eachPreview((library, target) => {
    if (library === "html" || !pageFile(library, "lazy-hydration")) return

    browserTest(
      "/lazy-hydration keeps the server markup and loads no lazy chunk until the pointer enters, then hydrates once; the never part never loads",
      target,
      async (page) => {
        await page.goto("/lazy-hydration")
        await page.waitForLines(["Lazy hydration", "lazy-count: 2", "never-hydrated", "hydrated-calls: 0"])
        expect(await loaded(page)).toEqual([false, false])
        await hover(page, "lazy-count: 2")
        await page.waitForLines(["hydrated-calls: 1"])
        await page.click("lazy-count: 2")
        await page.waitForLines(["lazy-count: 3", "hydrated-calls: 1"])
        await page.settle()
        expect(await loaded(page)).toEqual([true, false])
        expect(await page.text()).not.toContain("hydrated-calls: 2")
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a click before the trigger hydrates the part and reaches the hydrated button once",
      target,
      async (page) => {
        await page.goto("/lazy-hydration")
        await page.waitForLines(["lazy-count: 2", "hydrated-calls: 0"])
        await page.evaluate(
          `[...document.querySelectorAll("button")].find((node) => node.textContent.trim() === "lazy-count: 2").click()`,
        )
        await page.waitForLines(["lazy-count: 3", "hydrated-calls: 1"])
        await page.settle()
        expect(await page.text()).not.toContain("lazy-count: 4")
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
