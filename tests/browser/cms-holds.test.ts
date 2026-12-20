import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, click, field, open, openEntry, saved, serveCms, shows, type } from "./cms-page.ts"
import { browserDescribe, openPage, SERVER_TIMEOUT } from "./runner.ts"

const HERE = 'document.querySelector(".cms-here").textContent'
const HELD = '[...document.querySelectorAll(".cms-held")].map((line) => line.textContent)'
const IS_INERT = `${field("title")}.closest("[inert]") !== null`

browserDescribe("two members in one entry of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-holds")

  adminTest(
    "each sees the other, the field one edits is refused to the other, and it is free once its editor is gone",
    target,
    "ada",
    async (ada) => {
      const cy = await openPage(target.origin())
      try {
        await cy.session.send("Emulation.setFocusEmulationEnabled", { enabled: true })
        await open(cy, "/", "h1")
        await cy.evaluate(
          'fetch("/test/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user: "cy" }) }).then((answer) => answer.status)',
        )
        await openEntry(cy, "shared", [["p", {}, "Text"]])
        await shows(cy, HERE, "")

        await open(ada, "/admin/c/posts/shared")
        await shows(ada, HERE, "cy has this entry open too")
        await shows(cy, HERE, "ada has this entry open too")

        await click(cy, field("title"))
        await type(cy, "!")
        await shows(ada, HELD, ["title: cy is editing this"])
        expect(await ada.evaluate(IS_INERT)).toBe(true)
        expect(
          await ada.evaluate(
            'fetch("/admin/api/c/posts/shared", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: 1, data: { title: "Mine" } }) }).then(async (answer) => [answer.status, await answer.json()])',
          ),
        ).toEqual([409, { message: '"title" is being edited by cy' }])
        await click(ada, field("Path"))
        await type(ada, "/moved")
        await saved(ada)
      } finally {
        await cy.close()
      }

      await shows(ada, HERE, "")
      await shows(ada, HELD, [])
      await click(ada, field("title"))
      await type(ada, "Free ")
      await saved(ada)
    },
    409,
  )
})
