import { expect } from "bun:test"
import { browserDescribe, browserTest, caughtBeforeFirstByte, eachPreview, type Page } from "./runner.ts"

const recordNavigation = (page: Page) =>
  page.evaluate(`(() => {
    const seen = (window.__navigation = []);
    const record = () => {
      const line = document.body.innerText.split("\\n").map((text) => text.trim()).find((text) => text.startsWith("Navigation:"));
      if (line && seen.at(-1) !== line) seen.push(line);
    };
    new MutationObserver(record).observe(document.body, { subtree: true, childList: true, characterData: true });
  })()`)
const s2Top = (page: Page) =>
  page.evaluate<number>(`Math.round(document.getElementById("s2").getBoundingClientRect().top) || 0`)
const finished = (page: Page) => page.evaluate<string[]>("window.__finish ?? []")

browserDescribe("a client navigation finishes once the new page is in the DOM", () => {
  eachPreview((library, target) => {
    browserTest(
      "K42 · Slow hash lands on #s2 once Slow shows, and back to /slowdata restores 2500",
      target,
      async (page) => {
        await page.viewport(1000, 600)
        await page.goto("/about")
        await recordNavigation(page)
        await page.click("Slow hash")
        await page.waitForText("Slow: slow-ok")
        await page.waitFor(
          () => page.evaluate<string[]>("window.__navigation"),
          (lines) => lines.at(-1) === "Navigation: idle",
          "Navigation: idle",
        )
        expect(await page.evaluate<string[]>("window.__navigation.slice(0, 1)")).toEqual([
          library === "html" ? "Navigation: idle" : "Navigation: loading",
        ])
        await page.waitFor(
          () => s2Top(page),
          (top) => Math.abs(top) <= 2,
          "#s2 at the top of the viewport",
        )
        await page.evaluate("scrollTo(0, 2500)")
        await page.waitFor(
          () => page.scrollY(),
          (y) => y === 2500,
          "scrollY 2500",
        )
        await page.evaluate(`document.querySelector('#__hamur a[href="/about"]').click()`)
        await page.waitForPage("About", "/about")
        await page.back()
        await page.waitForText("Slow: slow-ok")
        await page.waitFor(
          () => page.scrollY(),
          (y) => Math.abs(y - 2500) <= 2,
          "scrollY 2500 back on /slowdata",
        )
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("K43 · Await shows Await ok after a client navigation", target, async (page) => {
      await page.goto("/about")
      await page.click("Await")
      await page.waitForText("Await ok", 2000)
      expect(await page.path()).toBe("/await-page")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "K47 · a layout's ErrorBoundary shows the fallback for a page that throws, on a direct load and on a client navigation",
      target,
      async (page) => {
        await page.goto("/lay-throw")
        await page.waitForText("Layout caught: lay kaboom")
        expect((await page.text()).split("\n")).toContain("Keep layout")
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        await page.goto("/about")
        await page.click("Layout throw")
        await page.waitForText("Layout caught: lay kaboom")
        expect(await page.path()).toBe("/lay-throw")
        expect((await page.text()).split("\n")).toContain("Keep layout")
        expect(page.documents).toHaveLength(2)
        expect(page.problems(caughtBeforeFirstByte(library))).toEqual([])
      },
    )

    browserTest("K44 · page:finish reads the h1 of the page it finished", target, async (page) => {
      await page.goto("/")
      await page.click("About")
      await page.waitForPage("About", "/about")
      await page.waitFor(
        () => finished(page),
        (seen) => seen.length === 2,
        "the page:finish of About",
      )
      await page.click("Slow hash")
      await page.waitFor(
        () => finished(page),
        (seen) => seen.length === 3,
        "the page:finish of Slow",
      )
      expect(await finished(page)).toEqual(["Home", "About", "Slow"])
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})
