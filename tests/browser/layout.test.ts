import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, LIBRARIES, libraryDescribe, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const MISMATCH = /mismatch|hydrat/i

browserDescribe("setPageLayout in route middleware and layout props", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `layout-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c515`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`layout-${library}`, "c515")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "the page the middleware gave the guest layout hydrates in it without a warning",
        target,
        async (page) => {
          await page.goto("/guest")
          await page.waitForLines(["Guest layout", "Collapsed true", "Guest page", "Layout guest"], ["Default layout"])
          await Bun.sleep(300)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
        },
      )

      browserTest(
        "a client navigation runs the middleware and renders the guest layout with its props, and leaving it renders the default again",
        target,
        async (page) => {
          await page.goto("/")
          await page.waitForLines(["Default layout", "Home page", "Layout default"])
          await Bun.sleep(300)
          await page.click("Guest")
          await page.waitForLines(["Guest layout", "Collapsed true", "Guest page", "Layout guest"], ["Default layout"])
          await page.click("Home")
          await page.waitForLines(["Default layout", "Home page", "Layout default"], ["Guest layout"])
          expect(page.documents).toHaveLength(1)
        },
      )

      browserTest(
        "a superseded navigation whose middleware calls setPageLayout late leaves the next navigation in its own layout",
        target,
        async (page) => {
          const held = (key: string) =>
            page.waitFor(
              () => page.evaluate<boolean>(`typeof window.__hamurHold?.${key} === "function"`),
              Boolean,
              `the ${key} middleware to hold`,
            )
          await page.goto("/")
          await page.waitForLines(["Default layout", "Home page", "Layout default"])
          await page.settle()
          await page.click("Late")
          await held("late")
          await page.click("Held")
          await held("held")
          await page.evaluate("window.__hamurHold.late()")
          await page.evaluate("window.__hamurHold.held()")
          await page.waitForPage("Held page", "/held")
          await page.waitForLines(["Default layout", "Held page", "Layout default"], ["Guest layout"])
          expect(page.documents).toHaveLength(1)
        },
      )
    })
  }
})
