import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, pageFile } from "./runner.ts"

const mismatches = (console: Array<{ text: string }>) => console.filter((entry) => /mismatch/i.test(entry.text))

browserDescribe("teleports", () => {
  eachPreview((library, target) => {
    if (pageFile(library, "teleport")) {
      browserTest(
        "K55 · /teleport keeps the element the server wrote into #teleports after hydration, once, without a mismatch",
        target,
        async (page) => {
          await page.goto("/teleport")
          await page.waitForText("Teleport")
          await Bun.sleep(300)
          expect(await page.evaluate("document.querySelectorAll('#m').length")).toBe(1)
          expect(await page.evaluate("document.querySelector('#teleports #m')?.textContent")).toBe("x")
          expect(await page.evaluate("document.getElementById('__hamur').contains(document.getElementById('m'))")).toBe(
            false,
          )
          expect(mismatches(page.console)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "portal")) {
      browserTest(
        "K55 · /portal hydrates with a ClientOnly-wrapped portal without a mismatch, then shows its element once in the body",
        target,
        async (page) => {
          await page.goto("/portal")
          await page.waitForText("Portal")
          await page.waitFor(
            () => page.evaluate<number>("document.querySelectorAll('#p').length"),
            (count) => count === 1,
            "the portaled element",
          )
          expect(await page.evaluate("document.getElementById('p').parentElement === document.body")).toBe(true)
          expect(await page.evaluate("document.getElementById('p').textContent")).toBe("portaled")
          expect(mismatches(page.console)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (library !== "vue" && pageFile(library, "teleport-body")) {
      browserTest(
        "K55 · /teleport-body has its body element once after hydration, without a mismatch",
        target,
        async (page) => {
          await page.goto("/teleport-body")
          await page.waitForText("Teleport body")
          await Bun.sleep(300)
          expect(await page.evaluate("document.querySelectorAll('#b').length")).toBe(1)
          expect(await page.evaluate("document.getElementById('b').parentElement.closest('#__hamur') === null")).toBe(
            true,
          )
          expect(mismatches(page.console)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }
  })
})
