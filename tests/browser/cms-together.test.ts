import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, button, click, open, openEntry, press, saved, serveCms, shows, text, type } from "./cms-page.ts"
import { browserDescribe, openPage, SERVER_TIMEOUT, type Page } from "./runner.ts"

const HERE = 'document.querySelector(".cms-here").textContent'
const TEXTS = '[...document.querySelectorAll(".cms-blocks [data-text]")].map((one) => one.textContent)'
/** The name on each caret of the others, and the text that describes the first paragraph. */
const PEERS = '[...document.querySelectorAll(".cms-peers[aria-hidden=true] .cms-peer")].map((one) => one.textContent)'
const DESCRIBED =
  '((id) => id && document.getElementById(id).textContent)(document.querySelector(".cms-blocks [data-text]").getAttribute("aria-describedby"))'
const SOURCE = 'document.querySelector(".cms-source")'

browserDescribe("two members in one body of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-together")

  adminTest(
    "they type in one paragraph, split it and see the same; each undoes their own, a source that is open stays, and one save has it all",
    target,
    "ada",
    async (ada) => {
      const cy = await openPage(target.origin())
      const both = async (expected: string[]) => {
        for (const page of [ada, cy] as Page[]) await shows(page, TEXTS, expected)
      }
      try {
        await cy.session.send("Emulation.setFocusEmulationEnabled", { enabled: true })
        await open(cy, "/", "h1")
        await cy.evaluate(
          'fetch("/test/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user: "cy" }) }).then((answer) => answer.status)',
        )
        await openEntry(cy, "pair", [
          ["p", {}, "one two"],
          ["p", {}, "last"],
        ])
        await open(ada, "/admin/c/posts/pair")
        await shows(cy, HERE, "ada has this entry open too")
        await shows(ada, HERE, "cy has this entry open too")

        await click(cy, text("one two"))
        await press(cy, "End")
        await type(cy, "!")
        await both(["one two!", "last"])
        await shows(ada, PEERS, ["cy"])
        await shows(ada, DESCRIBED, "cy is typing here")

        await click(ada, text("one two!"))
        await press(ada, "Home")
        await Promise.all([type(ada, "abc"), type(cy, "xyz")])
        await both(["abcone two!xyz", "last"])
        await Promise.all([press(ada, "Enter"), type(cy, "?")])
        await both(["abc", "one two!xyz?", "last"])

        await click(ada, text("last"))
        await press(ada, "End")
        await type(ada, "ing")
        await both(["abc", "one two!xyz?", "lasting"])
        await press(ada, "Control+z")
        await both(["abc", "one two!xyz?", "last"])

        await click(ada, button("Markdown"))
        await ada.waitFor(() => ada.evaluate<boolean>(`${SOURCE} !== null`), Boolean, "the source")
        await type(cy, "+")
        await shows(cy, TEXTS, ["abc", "one two!xyz?+", "last"])
        await shows(
          ada,
          '[...document.querySelectorAll(".cms-document [role=status]")].some((one) => one.textContent.startsWith("Others changed this meanwhile."))',
          true,
        )
        expect(await ada.evaluate(`${SOURCE}.value.includes("+")`)).toBe(false)
        await click(ada, button("Markdown"))
        await both(["abc", "one two!xyz?+", "last"])

        expect(await saved(ada)).toEqual([
          ["p", {}, "abc"],
          ["p", {}, "one two!xyz?+"],
          ["p", {}, "last"],
        ])
      } finally {
        await cy.close()
      }
      await shows(ada, PEERS, [])
    },
  )
})
