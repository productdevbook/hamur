import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, button, click, open, openEntry, saved, serveCms, shows, text, type } from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"

const LINES = '[...document.querySelectorAll(".cms-translations li")].map((line) => line.textContent)'
const CURRENT = 'document.querySelector(".cms-translations [aria-current]")?.dataset.locale'

browserDescribe("the translations of an entry of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-translations", {
    locales: ["en", "fr"],
    files: { "locales/en.json": "{}\n", "locales/fr.json": "{}\n" },
  })

  adminTest(
    "an entry is translated from its editor, and the translation is out of date once its source is saved with a change",
    target,
    "ada",
    async (page) => {
      await openEntry(page, "hello", [["p", {}, "Text"]])
      await shows(page, LINES, ["en draft · source", "fr missing Translate to fr"])
      await click(page, button("Translate to fr"))
      await shows(page, LINES, ["en draft · source", "fr draft"])
      expect(await page.evaluate(CURRENT)).toBe("fr")

      await click(page, 'document.querySelector(".cms-translations a")')
      await shows(page, CURRENT, "en")
      await click(page, text("Text"))
      await type(page, "New ")
      await saved(page)
      await shows(page, LINES, ["en draft · source", "fr draft · out of date"])

      await open(page, "/admin/c/posts", "tbody tr")
      expect(
        await page.evaluate('[...document.querySelectorAll("tbody .cms-origin")].map((mark) => mark.textContent)'),
      ).toEqual(["out of date"])
    },
  )
})
