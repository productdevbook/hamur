import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, click, field, open, openEntry, press, saved, serveCms, shows, type } from "./cms-page.ts"
import { browserDescribe, openPage, SERVER_TIMEOUT } from "./runner.ts"

const HERE = 'document.querySelector(".cms-here").textContent'
const HELD = '[...document.querySelectorAll(".cms-held")].map((line) => line.textContent)'
const VALUES = `[${field("Path")}.value, ${field("title")}.value]`
/** Whether the title is read-only, and the text that describes it. */
const LOCKED = `((title) => [title.readOnly, (title.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((id) => document.getElementById(id).textContent)])(${field("title")})`

browserDescribe("two members in one entry of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-holds")

  adminTest(
    "each sees the other, the field one edits is read-only to the other, both save what they edit, and it is free once its editor is gone",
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
        await shows(ada, HELD, ["title: cy is editing this"])
        expect(await ada.evaluate(LOCKED)).toEqual([true, ["title: cy is editing this"]])
        await click(ada, field("title"))
        await type(ada, "?")
        expect(await ada.evaluate(VALUES)).toEqual(["/shared", "shared"])
        expect(
          await ada.evaluate(
            'fetch("/admin/api/c/posts/shared", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: 1, data: { title: "Mine" } }) }).then(async (answer) => [answer.status, await answer.json()])',
          ),
        ).toEqual([409, { message: '"title" is being edited by cy' }])
        await click(ada, field("Path"))
        await press(ada, "End")
        await type(ada, "/moved")
        await saved(ada)
        await press(cy, "End")
        await type(cy, "!")
        await saved(cy)
        expect(await cy.evaluate(VALUES)).toEqual(["/shared/moved", "shared!"])
      } finally {
        await cy.close()
      }

      await shows(ada, HERE, "")
      await shows(ada, HELD, [])
      expect(await ada.evaluate(LOCKED)).toEqual([false, []])
      await saved(ada)
      expect(await ada.evaluate(VALUES)).toEqual(["/shared/moved", "shared!"])
      await click(ada, field("title"))
      await press(ada, "End")
      await type(ada, "?")
      await saved(ada)
      expect(await ada.evaluate(VALUES)).toEqual(["/shared/moved", "shared!?"])
    },
    409,
  )
})
