import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture, outputText } from "../../utils/vite-compat.ts"
import fonts from "../../../packages/fonts/src/index.ts"

const links = (html: string): string[] => html.match(/<link rel="preload" as="font"[^>]*>/g) ?? []
const hrefs = (html: string): string[] => links(html).map((link) => /href="([^"]*)"/.exec(link)![1]!)

async function pages(
  options: FixtureOptions,
  run: (html: (path: string) => Promise<string>, root: string) => Promise<void>,
): Promise<void> {
  const app = await buildFixture("fonts-preload", options)
  try {
    await run(app.html, app.root)
  } finally {
    await app.close()
  }
}

describe("fonts-preload build", () => {
  test("/ preloads the font its own CSS uses, before the first stylesheet; /about has its own and none of /", async () => {
    await pages({}, async (html) => {
      const home = await html("/")
      expect(hrefs(home)).toHaveLength(1)
      expect(hrefs(home)[0]).toMatch(/^\/_hamur\/Alpha-400-[0-9a-zA-Z]+\.woff2$/)
      expect(links(home)[0]).toMatch(/^<link rel="preload" as="font" type="font\/woff2" href="[^"]+" crossorigin>$/)
      const firstSheet = home.search(/<link rel="stylesheet"|<style data-hamur-href/)
      expect(firstSheet).toBeGreaterThan(-1)
      expect(home.indexOf(links(home)[0]!)).toBeLessThan(firstSheet)
      const about = await html("/about")
      expect(hrefs(about)).toHaveLength(1)
      expect(hrefs(about)[0]).toMatch(/^\/_hamur\/Beta-400-/)
    })
  }, 120_000)

  test("a family with preload: false and a font inlined as a data: URI get no link", async () => {
    await pages({}, async (html) => {
      const home = await html("/")
      expect(home).not.toContain("Gamma")
      expect(home).not.toContain("data:font")
      expect(hrefs(home).some((href) => href.includes("Tiny"))).toBe(false)
    })
  }, 120_000)

  test("the client bundle holds no preload link, so a navigation to /about adds none", async () => {
    await pages({}, async (_html, root) => {
      expect(await outputText(join(root, ".output/public/_hamur"))).not.toContain('as="font"')
    })
  }, 120_000)

  test("fonts.defaults.preload: false writes none; a family with preload: true still gets its link", async () => {
    const config = {
      use: [fonts({ fallbacks: false, defaults: { preload: false }, families: [{ name: "Alpha", preload: true }] })],
    }
    await pages({ config }, async (html) => {
      expect(hrefs(await html("/"))).toHaveLength(1)
      expect(hrefs(await html("/about"))).toEqual([])
    })
    await pages({ config: { use: [fonts({ fallbacks: false, defaults: { preload: false } })] } }, async (html) => {
      expect(links(await html("/"))).toEqual([])
    })
  }, 240_000)

  test("app.cdnURL prefixes the font URL", async () => {
    await pages({ config: { app: { cdnURL: "https://cdn.test" } } as never }, async (html) => {
      expect(hrefs(await html("/"))[0]).toMatch(/^https:\/\/cdn\.test\/_hamur\/Alpha-400-/)
    })
  }, 120_000)
})

describe("fonts-preload dev", () => {
  test("hamur dev writes no preload link", async () => {
    const dev = await devFixture("fonts-preload")
    try {
      const html = await dev.until(
        async () => (await fetch(`${dev.base}/`, { headers: { accept: "text/html" } })).text(),
        (text) => text.includes("Home"),
        "the page",
      )
      expect(links(html)).toEqual([])
    } finally {
      await dev.stop()
    }
  }, 120_000)
})
