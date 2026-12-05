import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

interface Marks {
  classes: string[]
  current: string | null
}

const marks = (page: Page, text: string) =>
  page.evaluate<Marks>(`(() => {
    const link = [...document.querySelectorAll("a")].find((node) => node.textContent.trim() === ${JSON.stringify(text)});
    return { classes: [...link.classList].filter((name) => name.startsWith("router-link")), current: link.getAttribute("aria-current") };
  })()`)

const EXACT: Marks = { classes: ["router-link-active", "router-link-exact-active"], current: "page" }
const NONE: Marks = { classes: [], current: null }

browserDescribe("Link marks the active and exact-active link", () => {
  eachPreview((library, target) => {
    browserTest(
      "K46 · About is exact-active on /about after hydration, and the marks follow a client navigation",
      target,
      async (page) => {
        await page.goto("/about")
        expect(await marks(page, "About")).toEqual(EXACT)
        expect(await marks(page, "Home")).toEqual(NONE)
        await page.click("Home")
        await page.waitForPage("Home", "/")
        await page.waitFor(
          () => marks(page, "Home"),
          (value) => Bun.deepEquals(value, EXACT),
          "Home to be exact-active",
        )
        expect(await marks(page, "Home")).toEqual(EXACT)
        expect(await marks(page, "About")).toEqual(NONE)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("K46 · a nested parent link is active but not exact-active on the child", target, async (page) => {
      await page.goto("/nested")
      expect(await marks(page, "Parent")).toEqual(EXACT)
      expect(await marks(page, "Child")).toEqual(NONE)
      await page.click("Child")
      await page.waitFor(
        () => marks(page, "Child"),
        (value) => value.current === "page",
        "Child to be exact-active",
      )
      expect(await marks(page, "Parent")).toEqual({ classes: ["router-link-active"], current: null })
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})
