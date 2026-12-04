import { afterAll, beforeAll, expect } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const KEYS = Array.from({ length: 196 }, (_, index) => String(index + 1).padStart(3, "0"))

const marker = (locale: string, name: string) => locale.toUpperCase() + "_MARK_" + name + "_"

async function publicJs(root: string): Promise<Map<string, string>> {
  const dir = join(root, ".output/public")
  const files = new Map<string, string>()
  for (const name of await readdir(dir, { recursive: true }))
    if (name.endsWith(".js")) files.set("/" + name, await readFile(join(dir, name), "utf8"))
  return files
}

browserDescribe("i18n split per route", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  const target = { label: "i18n-split", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewFixture("i18n-split", "c969")
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "the JS a browser loads for /fr holds the 3 messages of the page and the shared ones, and no other key",
    target,
    async (page) => {
      await page.goto("/fr")
      await page.waitForPage(marker("fr", "001"), "/fr")
      const files = await publicJs(server!.root)
      const loaded = [...new Set(page.requests.map((url) => new URL(url).pathname))].filter((path) => files.has(path))
      const text = loaded.map((path) => files.get(path)!).join("\n")
      expect(KEYS.filter((key) => text.includes(marker("fr", key)))).toEqual(["001", "002", "003"])
      expect(text).toContain(marker("fr", "NAV_ABOUT"))
      expect(text).not.toContain("EN_MARK_")
      expect(page.problems(), "console problems").toEqual([])
    },
  )

  browserTest(
    "a client navigation to /fr/a-propos loads the about chunk once and a second visit loads nothing",
    target,
    async (page) => {
      const files = await publicJs(server!.root)
      const about = [...files]
        .filter(([, source]) => source.includes(marker("fr", "004")) && !source.includes(marker("fr", "100")))
        .map(([path]) => path)
      expect(about, "the chunk of the about route in fr").toHaveLength(1)
      const requestsOf = () => page.requests.filter((url) => new URL(url).pathname === about[0]).length

      await page.goto("/fr")
      expect(requestsOf(), "requests for the about chunk on /fr").toBe(0)
      await page.click(marker("fr", "NAV_ABOUT"))
      await page.waitForPage(marker("fr", "004"), "/fr/a-propos")
      expect(requestsOf(), "requests for the about chunk after the first visit").toBe(1)

      await page.click(marker("fr", "NAV_HOME"))
      await page.waitForPage(marker("fr", "001"), "/fr")
      await page.click(marker("fr", "NAV_ABOUT"))
      await page.waitForPage(marker("fr", "004"), "/fr/a-propos")
      expect(requestsOf(), "requests for the about chunk after the second visit").toBe(1)
      expect(page.documents, "document requests").toHaveLength(1)
      expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
      expect(page.problems(), "console problems").toEqual([])
    },
  )
})
