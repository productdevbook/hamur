import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import {
  adminTest,
  button,
  click,
  NOTICE,
  open,
  openEntry,
  press,
  saved,
  serveCms,
  shows,
  text,
  type,
} from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"

const DIFFERENCES = '[...document.querySelectorAll(".cms-differences li")].map((one) => one.textContent)'

browserDescribe("the revisions, the trash and the audit log of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-history")

  adminTest(
    "an edit is compared and undone as a new version, the entry goes to the trash and back, and the log tells it",
    target,
    "ada",
    async (page) => {
      await openEntry(page, "told", [["p", {}, "First"]])
      await click(page, text("First"))
      await press(page, "End")
      await type(page, " line")
      await saved(page)

      await click(page, button("Revisions"))
      await click(page, button("Compare"))
      await shows(page, DIFFERENCES, ["Body › 1. Paragraph · ChangedBeforeFirstAfterFirst line"])
      await page.evaluate("void (window.confirm = () => true)")
      await click(page, button("Restore"))
      await shows(page, NOTICE, "Version 1 is saved as version 3")
      let isPresent = false
      const off = page.session.on("Network.responseReceived", ({ response }) => {
        if (response.url.endsWith("/told/presence")) isPresent = true
      })
      await click(page, '[...document.querySelectorAll("a")].find((one) => one.textContent === "Back to the entry")')
      await shows(page, `${text("First")} !== undefined`, true)
      // Sent as the entry opens; one that reaches the server after the entry is in the trash is a 409.
      await page.waitFor(() => Promise.resolve(isPresent), Boolean, "the answer of told/presence").finally(off)

      await click(page, button("Move to trash"))
      await shows(page, "location.pathname", "/admin/c/posts")
      await open(page, "/admin/trash", '[data-id="posts/told"]')
      await click(page, button("Restore"))
      await shows(page, NOTICE, "told is back, draft")

      await open(page, "/admin/audit", "tbody tr")
      expect(
        await page.evaluate('[...document.querySelectorAll("tbody tr")].map((row) => row.children[2].textContent)'),
      ).toEqual(["Taken out of the trash", "Moved to the trash", "Restored version 1", "Saved", "Created"])
    },
  )
})
