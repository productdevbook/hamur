import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const events = (page: Page) => page.evaluate<string[]>(`window.__navEvents ?? []`)

browserDescribe("navigation DOM events", () => {
  eachPreview((_library, target) => {
    browserTest(
      "a plain script counting hamur:afternavigate shows 1 after load and 2 after one navigation",
      target,
      async (page) => {
        await page.goto("/navevents")
        await page.waitForText("Events away")
        await page.waitFor(
          () => events(page),
          (log) => log.length === 1,
          "1 event",
        )
        expect(await events(page)).toEqual(["enter"])

        await page.click("Events away")
        await page.waitForPage("About", "/about")
        await page.waitFor(
          () => events(page),
          (log) => log.length === 2,
          "2 events",
        )
        expect(await events(page)).toEqual(["enter", "link"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
