import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const PROMO = `document.getElementById("promo")?.textContent ?? ""`

browserDescribe("i18n run-time catalogs", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "i18n-remote", origin: () => server!.origin, output: () => server?.output() ?? "" }
  const catalogRequests = (requests: string[], code: string) =>
    requests.filter((url) => new URL(url).pathname === "/_hamur/i18n/" + code).length

  beforeAll(async () => {
    server = await previewFixture("i18n-remote", "c974")
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "/fr hydrates with the catalog's messages, fetched once through the head's preload",
    target,
    async (page) => {
      await page.goto("/fr")
      await page.waitForPage("Accueil du CMS", "/fr")
      expect(await page.evaluate<string>(PROMO)).toBe("Offre du jour")
      expect(catalogRequests(page.requests, "fr"), "requests for /_hamur/i18n/fr").toBe(1)
      expect(page.console.filter((entry) => /mismatch|preload/i.test(entry.text))).toEqual([])
      expect(page.problems(), "console problems").toEqual([])
    },
  )

  browserTest("a client navigation from / to /fr renders a key only the catalog has", target, async (page) => {
    await page.goto("/")
    await page.waitForPage("Home", "/")
    expect(await page.evaluate<string>(PROMO)).toBe("Deal of the day")
    expect(catalogRequests(page.requests, "fr"), "requests for /_hamur/i18n/fr on /").toBe(0)
    await page.click("FR")
    await page.waitForPage("Accueil du CMS", "/fr")
    expect(await page.evaluate<string>(PROMO)).toBe("Offre du jour")
    expect(catalogRequests(page.requests, "fr"), "requests for /_hamur/i18n/fr after the navigation").toBe(1)
    expect(page.documents, "document requests").toHaveLength(1)
    expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
    expect(page.problems(), "console problems").toEqual([])
  })
})
