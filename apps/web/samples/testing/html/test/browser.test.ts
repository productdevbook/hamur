import { createPage, hasBrowser, setup } from "hamur/test"
import { expect, test } from "bun:test"

setup({ browser: true })

test.skipIf(!hasBrowser())(
  "a click on a link shows the next page and the console stays clean",
  async () => {
    const page = await createPage("/")
    try {
      expect(await page.text("h1")).toBe("Hello, Hamur")
      await page.click("a[href='/about']")
      await page.waitFor("#about-title")
      expect(await page.text("#about-title")).toBe("About")
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  60_000,
)
