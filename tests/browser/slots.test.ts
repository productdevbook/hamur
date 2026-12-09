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
    })
  }
})
