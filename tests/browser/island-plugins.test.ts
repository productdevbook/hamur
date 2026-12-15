import { afterAll, beforeAll, expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { browserDescribe, browserTest, islandChunkURL, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const attributeOf = (page: Page, id: string, name: string) =>
  page.evaluate<string | null>(
    `document.getElementById(${JSON.stringify(id)})?.getAttribute(${JSON.stringify(name)}) ?? null`,
  )

/** Clicks the element `id` until its text is not `before`, which only a hydrated island changes, and gives its text. */
const clickedAway = (page: Page, id: string, before: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && text !== before,
    `the ${id} island to hydrate`,
  )

/** Clicks the Search island's button until it shows a hit, and gives the text of its hits. */
const searched = (page: Page) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { document.getElementById("search")?.click(); return document.getElementById("hits")?.textContent ?? null; })()`,
      ),
    Boolean,
    "a hit of the search",
  )

browserDescribe("client plugins on island pages · i18n, content and seo", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "island-plugins", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("island-plugins", "island-plugins")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  /** The URL of each client plugin's own chunk, from the build's manifest. */
  const pluginURLs = () => {
    const manifest = JSON.parse(readFileSync(join(server!.root, ".output/server/manifest.json"), "utf8")) as {
      islands: { plugins?: Array<{ js: string[] }> }
    }
    return (manifest.islands.plugins ?? []).flatMap(({ js }) => js.map((url) => new URL(url, server!.origin).href))
  }

  browserTest(
    "a page whose island reads none of the modules requests no chunk of their plugins, and its island hydrates",
    target,
    async (page) => {
      await page.gotoScriptFree("/plain")
      expect(await clickedAway(page, "count", "count 0")).toMatch(/^count [1-9]\d*$/)
      expect(pluginURLs().length).toBeGreaterThan(0)
      expect(page.requests.filter((url) => pluginURLs().includes(url))).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("an island that calls useI18n shows the locale's text after it hydrated", target, async (page) => {
    await page.gotoScriptFree("/fr/translated")
    expect(await clickedAway(page, "count", "count 0")).toMatch(/^count [1-9]\d*$/)
    expect(await page.evaluate<string | null>(`document.getElementById("greeting")?.textContent ?? null`)).toBe(
      "Bonjour depuis une ile",
    )
    expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "an island that renders a Link keeps the locale's path after it renders again, and a Link it adds gets it too",
    target,
    async (page) => {
      await page.gotoScriptFree("/fr/linked")
      expect(await attributeOf(page, "first", "href")).toBe("/fr/plain")
      expect(await clickedAway(page, "more", "more")).toBe("shown")
      expect(await attributeOf(page, "first", "href")).toBe("/fr/plain")
      expect(await attributeOf(page, "second", "href")).toBe("/fr/translated")
      expect(page.console.filter((entry) => entry.text.includes("is not resolved by plugin"))).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a react island that calls useSearchCollection finds a hit", target, async (page) => {
    await page.gotoScriptFree("/search")
    expect(await searched(page)).toBe("Introduction")
    expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
    expect(page.problems()).toEqual([])
  })
})

browserDescribe("content search in an html island", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "islands-html-search", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("islands-html-search", "islands-html-search")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "an html island that calls useSearchCollection finds a hit and the page never requests the islands' app",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      expect(await searched(page)).toBe("Introduction")
      expect(await page.evaluate<string | null>(`document.getElementById("status")?.textContent ?? null`)).toBe("ready")
      expect(page.requests).not.toContain(islandChunkURL(server!, "island-app"))
      expect(page.problems()).toEqual([])
    },
  )
})
