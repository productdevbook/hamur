import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, scriptsHolding, SERVER_TIMEOUT, type Page } from "./runner.ts"

const PAGE_TEXTS = ["Only the server renders this page text", "Seul le serveur rend ce texte de page"]

const textOf = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)

/** Clicks the island's counter until it leaves 0, which only a hydrated island does, and gives its text. */
const clickedCount = (page: Page) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById("count"); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && !text.startsWith("0 "),
    "the island to hydrate",
  )

for (const library of ["react", "vue"])
  browserDescribe(`i18n in islands · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = {
      label: `i18n-islands-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    beforeAll(async () => {
      server = await previewFixture(`i18n-islands-${library}`, `i18n-islands-${library}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())

    browserTest(
      "an island translates after it hydrates, and its locale switch loads the page in the other locale",
      target,
      async (page) => {
        await page.gotoScriptFree("/")
        expect(await textOf(page, "greeting")).toBe("Hello from the island")
        expect(await clickedCount(page)).toMatch(/^[1-9]\d* clicks?$/)

        await page.click("Francais")
        await page.waitFor(
          () => page.path(),
          (path) => path === "/fr",
          "the document of /fr",
        )
        await page.waitFor(
          () => textOf(page, "greeting"),
          (text) => text === "Bonjour depuis une ile",
          "the French greeting",
        )
        expect(await clickedCount(page)).toMatch(/^[1-9]\d* clics?$/)
        expect(await textOf(page, "switch")).toBe("English")
        expect(page.documents.map((url) => new URL(url).pathname)).toEqual(["/", "/fr"])
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "an island page loads its islands' messages, never the page's or the whole catalog",
      target,
      async (page) => {
        await page.gotoScriptFree("/fr")
        await clickedCount(page)
        expect(await scriptsHolding(page, ["Bonjour depuis une ile"])).toHaveLength(1)
        expect(await scriptsHolding(page, PAGE_TEXTS)).toEqual([])
        expect(await scriptsHolding(page, ["Hello from the island"])).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
