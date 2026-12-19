import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, button, click, field, NOTICE, open, saved, serveCms, shows, STATE, text, type } from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT, type Page } from "./runner.ts"

const REVIEW = 'document.querySelector(".cms-review").textContent'

const signIn = async (page: Page, user: string) =>
  expect(
    await page.evaluate(
      `fetch("/test/login", { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify({ user }))} }).then((answer) => answer.status)`,
    ),
  ).toBe(200)

/** Puts a date and time in a picker, as its own calendar does. */
const pick = (page: Page, label: string, wall: string) =>
  page.evaluate(`(() => {
    const native = ${field(label)}
    native.value = ${JSON.stringify(wall)}
    native.dispatchEvent(new Event("input", { bubbles: true }))
    native.dispatchEvent(new Event("change", { bubbles: true }))
  })()`)

browserDescribe("the reviews and the dates of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-review")

  adminTest(
    "a contributor asks for a review, an admin sends it back, then schedules it and moves its dates, which the list shows",
    target,
    "cy",
    async (page) => {
      await open(page, "/admin/new/posts")
      await click(page, text(""))
      await type(page, "A draft")
      await saved(page)
      await click(page, button("Ask for review"))
      await shows(page, REVIEW, "Waits for review, asked by cy")
      const path = await page.evaluate<string>("location.pathname")

      await signIn(page, "ada")
      await open(page, path)
      await click(page, field("What to change"))
      await type(page, "Shorter")
      await click(page, button("Send back"))
      await shows(page, REVIEW, "Sent back by ada: Shorter")

      await signIn(page, "cy")
      await open(page, path)
      expect(await page.evaluate(REVIEW)).toBe("Sent back by ada: Shorter")
      await click(page, button("Ask for review"))
      await shows(page, REVIEW, "Waits for review, asked by cy")

      await signIn(page, "ada")
      await open(page, path)
      await pick(page, "Publish at (UTC)", "2999-01-15T09:30")
      await click(page, button("Publish"))
      await shows(page, NOTICE, "Scheduled")
      expect(await page.evaluate(STATE)).toBe("scheduled · version 5")
      expect(await page.evaluate(REVIEW)).toBe("")
      await pick(page, "Publish at (UTC)", "2999-01-16T09:30")
      await pick(page, "Unpublish at (UTC)", "2999-02-01T00:00")
      await click(page, button("Save dates"))
      await shows(page, NOTICE, "Dates saved")

      await open(page, "/admin/c/posts", "tbody tr")
      expect(await page.evaluate('document.querySelector("tbody .cms-when").textContent')).toBe(
        "at 2999-01-16 09:30 UTC, until 2999-02-01 00:00 UTC",
      )
    },
  )
})
