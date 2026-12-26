import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, LIBRARIES, libraryDescribe, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const MISMATCH = /mismatch|hydrat/i

browserDescribe("parallel slots render beside the main page", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `groups-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c518`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`groups-${library}`, "c518")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      if (library === "vue")
        browserTest(
          "outlet class, style and v-show stay off both page roots before and after hydration",
          target,
          async (page) => {
            const html = await (await fetch(server!.origin + "/dash/a")).text()
            expect(html).toContain("<h2>Main A</h2>")
            expect(html).toContain("<p>Team A slot a data</p>")
            await page.goto("/dash/a")
            await page.waitForLines(["Main A", "Team A slot a data"])
            await page.waitFor(
              () => page.evaluate(`document.querySelector('section[data-mounted="true"]') !== null`),
              Boolean,
              "Vue mount",
            )
            expect(
              await page.evaluate(
                `Array.from(document.querySelectorAll("#main > h2, #team > p"), el => [el.className, el.style.cssText])`,
              ),
            ).toEqual([
              ["", ""],
              ["", ""],
            ])
          },
        )

      browserTest(
        "a document renders and hydrates the main page and the slot side by side without a warning",
        target,
        async (page) => {
          await page.goto("/dash/a")
          await page.waitForLines(["Main A", "Team A slot a data"], ["Team index", "Team default"])
          await Bun.sleep(300)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
        },
      )

      browserTest(
        "a client navigation from /dash/a to /dash/settings replaces the main page and keeps the slot's /dash/a content",
        target,
        async (page) => {
          await page.goto("/dash/a")
          await page.waitForLines(["Main A", "Team A slot a data"])
          await Bun.sleep(300)
          await page.click("Open Settings")
          await page.waitForLines(["Main Settings", "Team A slot a data"], ["Main A", "Team default"])
          expect(await page.path()).toBe("/dash/settings")
          expect(page.documents).toHaveLength(1)
        },
      )

      browserTest(
        "a slot whose read fails shows its boundary beside the working page, after a load and after a click",
        target,
        async (page) => {
          await page.goto("/dash/broken")
          await page.waitForLines(["Main Broken", "Team failed 503"], ["Team Broken"])
          await Bun.sleep(300)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
          await page.click("Open A")
          await page.waitForLines(["Main A", "Team A slot a data"], ["Main Broken", "Team failed 503"])
          await page.click("Open Broken")
          await page.waitForLines(["Main Broken", "Team failed 503"], ["Main A", "Team A slot a data"])
          expect(page.documents).toHaveLength(1)
        },
      )

      browserTest(
        "the layout segments of a slot follow a navigation and stay those of the page it keeps",
        target,
        async (page) => {
          await page.goto("/dash/settings")
          await page.waitForLines(["Main Settings", "Team default", "Team path: none"])
          await Bun.sleep(300)
          await page.click("Open A")
          await page.waitForLines(["Main A", "Team path: a"], ["Team path: none"])
          await page.click("Open Broken")
          await page.waitForLines(["Main Broken", "Team path: broken"], ["Team path: a"])
          await page.click("Open A")
          await page.waitForLines(["Main A", "Team path: a"])
          await page.click("Open Settings")
          await page.waitForLines(["Main Settings", "Team A slot a data", "Team path: a"], ["Main A"])
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
          expect(page.documents).toHaveLength(1)
        },
      )

      browserTest(
        "a click shows the page with the pending component of a slow slot, then the slot",
        target,
        async (page) => {
          await page.goto("/dash/a")
          await page.waitForLines(["Main A", "Team A slot a data"])
          await Bun.sleep(300)
          await page.click("Open Slow")
          await page.waitForLines(["Main Slow", "Team loading"], ["Main A", "Team Slow slot slow data"])
          await page.waitForLines(["Main Slow", "Team Slow slot slow data"], ["Team loading"])
          expect(await page.path()).toBe("/dash/slow")
          expect(page.documents).toHaveLength(1)
        },
      )
    })
  }
})
