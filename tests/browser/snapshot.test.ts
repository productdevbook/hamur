import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const note = (page: Page) =>
  page.evaluate<string | null>(`document.querySelector('[name="snapshot-note"]')?.value ?? null`)

browserDescribe("snapshots", () => {
  eachPreview((_library, target) => {
    browserTest("text typed into a textarea is back after navigating away and back", target, async (page) => {
      await page.goto("/snapshot")
      await page.waitForText("Leave snapshot")
      await page.evaluate(`document.querySelector('[name="snapshot-note"]').value = "typed before leaving"`)
      await page.click("Leave snapshot")
      await page.waitFor(
        () => page.path(),
        (path) => path === "/about",
        "/about",
      )
      await page.waitForText("About")

      await page.back()
      await page.waitFor(
        () => page.path(),
        (path) => path === "/snapshot",
        "/snapshot",
      )
      await page.waitFor(
        () => note(page),
        (value) => value === "typed before leaving",
        "the typed text in the textarea",
      )
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
  })
})
