import { expect, test } from "bun:test"
import { createPage } from "../../packages/hamur/src/test/index.ts"
import { qwikPagesEnabled, setupQwikFixture, textBecomes } from "./create-page-qwik.ts"
import { TEST_TIMEOUT } from "./runner.ts"

await setupQwikFixture("qwik-parts")

const COMPONENTS = "/_hamur/components/"

test.skipIf(!qwikPagesEnabled())(
  "a server-only component asks its endpoint again when its props change, and not when its parent renders again",
  async () => {
    const page = await createPage("/server-rerender", { wait: "load" })
    try {
      const asked = () => page.requests.filter((request) => new URL(request.url).pathname.startsWith(COMPONENTS))
      expect(await page.text("#card")).toBe("Card: hello")
      expect(asked()).toEqual([])

      await page.click("#bump")
      expect(await textBecomes(page, "#bump", "Bump: 1")).toBe("Bump: 1")
      await Bun.sleep(500)
      expect(await page.text("#card")).toBe("Card: hello")
      expect(asked()).toEqual([])

      await page.click("#change")
      expect(await textBecomes(page, "#card", "Card: changed")).toBe("Card: changed")
      expect(asked()).toHaveLength(1)
      expect(await page.html("#card")).toContain('data-server="yes"')
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!qwikPagesEnabled())(
  "two copies of a server-only component with equal props both keep the server's HTML when their parent renders again",
  async () => {
    const page = await createPage("/server-copies", { wait: "load" })
    try {
      const asked = () => page.requests.filter((request) => new URL(request.url).pathname.startsWith(COMPONENTS))
      expect(await page.text("#first #card")).toBe("Card: same")
      expect(await page.text("#second #card")).toBe("Card: same")

      await page.click("#bump")
      expect(await textBecomes(page, "#bump", "Bump: 1")).toBe("Bump: 1")
      await Bun.sleep(500)
      expect(await page.text("#first #card")).toBe("Card: same")
      expect(await page.text("#second #card")).toBe("Card: same")
      expect(asked()).toEqual([])
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!qwikPagesEnabled())(
  "a client-only component far below the fold renders after load, with no scroll and no event",
  async () => {
    const page = await createPage("/client-below", { wait: "load" })
    try {
      expect(await textBecomes(page, "#map", "Map: below")).toBe("Map: below")
      expect(await page.evaluate<number>("window.scrollY")).toBe(0)
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
