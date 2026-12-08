import { expect, test } from "bun:test"
import { createPage } from "../../packages/hamur/src/test/index.ts"
import { qwikPagesEnabled, setupQwikFixture, textBecomes } from "./create-page-qwik.ts"
import { TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = qwikPagesEnabled("webkit")

await setupQwikFixture("qwik-parts", "webkit")

test.skipIf(!enabled)(
  "webkit: a client-only component far below the fold renders after load, with no scroll and no event",
  async () => {
    const page = await createPage("/client-below", { backend: "webkit", wait: "load" })
    try {
      expect(await textBecomes(page, "#map", "Map: below")).toBe("Map: below")
      expect(await page.evaluate<number>("window.scrollY")).toBe(0)
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!enabled)(
  "webkit: a server-only component keeps its HTML when its parent renders again, and takes the server's markup for new props",
  async () => {
    const page = await createPage("/server-rerender", { backend: "webkit", wait: "load" })
    try {
      expect(await page.text("#card")).toBe("Card: hello")
      await page.click("#bump")
      expect(await textBecomes(page, "#bump", "Bump: 1")).toBe("Bump: 1")
      expect(await page.text("#card")).toBe("Card: hello")
      await page.click("#change")
      expect(await textBecomes(page, "#card", "Card: changed")).toBe("Card: changed")
      expect(await page.html("#card")).toContain('data-server="yes"')
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
