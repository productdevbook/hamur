import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createContext } from "../../../packages/hamur/src/build/context.ts"
import { buildFixture, copyFixture, type Fixture } from "../../utils/app.ts"
import { useDomains, useStrategy, withoutLocaleParam } from "../../utils/i18n-reads.ts"
import { removeDirectory } from "../../utils/remove.ts"

const html = { accept: "text/html" }
const hrefOf = (page: string, text: string) => new RegExp(`<a[^>]*href="([^"]*)"[^>]*>${text}</a>`).exec(page)?.[1]

const STRATEGIES = [
  { strategy: "prefix_except_default", english: [""] },
  { strategy: "prefix", english: ["/en"] },
  { strategy: "prefix_and_default", english: ["", "/en"] },
]

describe.each(STRATEGIES)("$strategy", ({ strategy, english }) => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await buildFixture("i18n-reads", {
      config: { prerender: { routes: [`${english[0]}/posts/written`] } },
      prepare: (root) => useStrategy(root, strategy),
    })
  }, 60_000)
  afterAll(() => fixture.close())
  const pages = [...english.map((prefix) => ({ prefix, locale: "en" })), { prefix: "/fr", locale: "fr" }]

  test('param("locale") is the locale of the URL in the reads of a page and of its layout, whatever the cookie says', async () => {
    for (const { prefix, locale } of pages) {
      const response = await fixture.fetch(`${prefix}/posts/one`, { headers: { ...html, cookie: "hamur_locale=fr" } })
      const page = await response.text()
      expect(page).toContain(locale === "fr" ? "<h1>Article one</h1>" : "<h1>Post one</h1>")
      expect(page).toContain(locale === "fr" ? "Layout: Carte" : "Layout: Menu")
    }
  })

  test("a page the prerender wrote has it too", async () => {
    const written = (path: string) => Bun.file(join(fixture.root, `.output/public${path}/index.html`)).text()
    expect(await written("/fr/posts/written")).toContain("<h1>Article written</h1>")
    expect(await written(`${english[0]}/posts/written`)).toContain("<h1>Post written</h1>")
  })

  test("useRoute().params has it after the params of the path, and a page with its own [locale] keeps its value", async () => {
    for (const { prefix, locale } of pages) {
      expect(await fixture.html(`${prefix}/params/7`)).toContain("<p>Keys: id, locale</p>")
      expect(await fixture.html(`${prefix}/archive/2025`)).toContain(`<p>Locale: ${locale}</p>`)
      const guide = await fixture.html(`${prefix}/guide/ar`)
      expect(guide).toContain("<h1>Guide ar</h1>")
      expect(guide).toContain("<p>Post ar</p>")
      expect(await fixture.html(`${prefix}/tags`)).toContain("<h1>Tags none</h1>")
      expect(await fixture.html(`${prefix}/tags/ar`)).toContain("<h1>Tags ar</h1>")
    }
  })

  test("a link and switchLocalePath built from useRoute().params are those of the path alone", async () => {
    const fallback = english[0]!
    for (const { prefix } of pages) {
      const page = await fixture.html(`${prefix}/params/7`)
      expect(hrefOf(page, "Same page")).toBe(`${prefix}/params/7`)
      expect(hrefOf(page, "Français")).toBe("/fr/params/7")
      const guide = await fixture.html(`${prefix}/guide/ar`)
      expect([hrefOf(guide, "English"), hrefOf(guide, "Français")]).toEqual([`${fallback}/guide/ar`, "/fr/guide/ar"])
    }
  })

  test("a link that hands useRoute().params to a page with its own [locale], or to its query, has the locale", async () => {
    const page = await fixture.html("/fr/params/7")
    expect(hrefOf(page, "Own locale")).toBe("/fr/guide/fr")
    expect(hrefOf(page, "Own optional locale")).toBe("/fr/tags/fr")
    expect(hrefOf(page, "As a query")?.replaceAll("&amp;", "&")).toBe("/fr/a-propos?id=7&locale=fr")
  })

  test("meta.props: true gives a page the params of its path alone", async () => {
    for (const { prefix } of pages) expect(await fixture.html(`${prefix}/card/7`)).toContain("<p>Props: id</p>")
  })

  test("entries and dynamicParams: false name the params of the path, in every locale", async () => {
    for (const { prefix } of pages) {
      expect(await fixture.html(`${prefix}/archive/2026`)).toContain("<h1>Archive 2026</h1>")
      const missing = await fixture.fetch(`${prefix}/archive/1999`, { headers: html })
      expect(missing.status).toBe(404)
    }
  })

  test("the param types: Route.Params has the locale, HamurRoutes, which types a link, does not", async () => {
    const types = join(fixture.root, ".hamur/types")
    const page = (name: string) => Bun.file(join(types, "pages/app/pages", name)).text()
    expect(await page("params/+types/[id].d.ts")).toContain('  type Params = { "locale": string; id: string };\n')
    expect(await page("guide/+types/[locale].d.ts")).toContain("  type Params = { locale: string };\n")
    expect(await Bun.file(join(types, "routes.d.ts")).text()).toContain('"params-id___fr": { id: string };')
  })
})

describe("where no URL holds the locale", () => {
  const variants: Array<[string, (root: string) => Promise<void>]> = [
    ["no_prefix", (root) => useStrategy(root, "no_prefix")],
    ["domains", useDomains],
  ]

  test.each(variants)(
    'under %s param("locale") in the reads of a page or a layout fails',
    async (_name, prepare) => {
      const root = await copyFixture("i18n-reads")
      const failure = async () => {
        const error = await createContext({ rootDir: root }).then(
          () => undefined,
          (reason: unknown) => reason as Error,
        )
        return error?.message
      }
      try {
        await prepare(root)
        expect(await failure()).toMatch(
          /HAMUR_E1500 app\/pages\/posts\/\[id\]\.ts:\d+: reads\.post takes param\("locale"\), but \/posts\/:id has only "id"/,
        )
        await withoutLocaleParam(root, ["page"])
        expect(await failure()).toMatch(
          /HAMUR_E1501 app\/layouts\/default\.ts:\d+: reads\.menu takes param\("locale"\), but .* has no such param/,
        )
      } finally {
        await removeDirectory(root)
      }
    },
    60_000,
  )

  test("under no_prefix a read answers in the locale of the cookie, and with domains in the one of the host", async () => {
    const single = await buildFixture("i18n-reads", {
      prepare: async (root) => {
        await useStrategy(root, "no_prefix")
        await withoutLocaleParam(root)
      },
    })
    try {
      for (const [locale, title] of [
        ["en", "Post one"],
        ["fr", "Article one"],
      ]) {
        const response = await single.fetch("/posts/one", { headers: { ...html, cookie: `hamur_locale=${locale}` } })
        expect(await response.text()).toContain(`<h1>${title}</h1>`)
      }
      expect(await single.html("/params/7")).toContain("<p>Keys: id</p>")
    } finally {
      await single.close()
    }
    const hosts = await buildFixture("i18n-reads", {
      prepare: async (root) => {
        await useDomains(root)
        await withoutLocaleParam(root)
      },
    })
    try {
      for (const [host, title] of [
        ["example.com", "Post one"],
        ["example.fr", "Article one"],
      ]) {
        const response = await hosts.fetch(`https://${host}/posts/one`, {
          headers: { ...html, cookie: "hamur_locale=en" },
        })
        const page = await response.text()
        expect(page).toContain(`<h1>${title}</h1>`)
        expect(page).toContain(host === "example.fr" ? "Layout: Carte" : "Layout: Menu")
      }
      const params = await hosts.fetch("https://example.fr/params/7", { headers: html })
      expect(await params.text()).toContain("<p>Keys: id</p>")
    } finally {
      await hosts.close()
    }
  }, 120_000)
})
