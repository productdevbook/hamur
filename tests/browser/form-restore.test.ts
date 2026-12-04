import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const valueOf = (page: Page, name: string) =>
  page.evaluate<string | null>(`document.querySelector('[name="${name}"]')?.value ?? null`)
const scripts = (page: Page, disabled: boolean) =>
  page.session.send("Emulation.setScriptExecutionDisabled", { value: disabled })

browserDescribe("keeping values and focus", () => {
  eachPreview((library, target) => {
    browserTest(
      "with JavaScript off an invalid post re-renders with the typed email and the typed note in their fields",
      target,
      async (page) => {
        await scripts(page, true)
        try {
          await page.gotoScriptFree("/signup")
          await page.evaluate(
            `document.querySelector('[name="email"]').value = "bad@x.io"; document.querySelector('[name="note"]').value = "typed note"`,
          )
          const from = page.documents.length
          await page.click("Join")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count > from,
            "the document request of the post",
          )
          await page.waitForLines(["Email: Email is invalid"])
          expect(await valueOf(page, "email")).toBe("bad@x.io")
          expect(await valueOf(page, "note")).toBe("typed note")
          expect(await page.path()).toBe("/signup")
        } finally {
          await scripts(page, false)
        }
      },
    )

    browserTest(
      "after a client submission with an issue the email field has the focus and the typed note stays",
      target,
      async (page) => {
        await page.goto("/signup")
        await page.evaluate(
          `document.querySelector('[name="email"]').value = "bad@x.io"; document.querySelector('[name="note"]').value = "typed note"`,
        )
        await page.click("Join")
        await page.waitForText("Email: Email is invalid")
        if (library !== "html")
          await page.waitFor(
            () => page.evaluate<string>("document.activeElement?.name ?? ''"),
            (name) => name === "email",
            "the focus on the email field",
          )
        expect(await valueOf(page, "note")).toBe("typed note")
        expect(page.documents).toHaveLength(library === "html" ? 2 : 1)
        expect(page.problems((entry) => entry.text.includes("status of 400"))).toEqual([])
      },
    )
  })
})
