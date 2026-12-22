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
      expect(hrefOf(page, "Two")).toBe(`${locale === "fr" ? "/fr" : english[0]}/posts/two`)
    }
  })

  test("at a URL no page matches the layout reads in the locale of the URL, and the not-found page shows", async () => {
    for (const [path, menu] of [
      ["/fr/nope", "Carte"],
      ["/nope", "Menu"],
      [`${english.at(-1)}/nope`, "Menu"],
    ]) {
      const response = await fixture.fetch(path!, { headers: { ...html, cookie: "hamur_locale=fr" } })
      expect(response.status).toBe(404)
      const page = await response.text()
      expect(page).toContain("<h1>Nothing here</h1>")
      expect(page).toContain(`Layout: ${menu}`)
    }
  })

  test("a page the prerender wrote has it too", async () => {
    const written = (path: string) => Bun.file(join(fixture.root, `.output/public${path}/index.html`)).text()
    expect(await written("/fr/posts/written")).toContain("<h1>Article written</h1>")
    expect(await written(`${english[0]}/posts/written`)).toContain("<h1>Post written</h1>")
  })

  if (english.includes(""))
    test("a slot page has that of the page it stands in", async () => {
      expect(await fixture.html("/posts/one")).toContain("<aside><p>Post side</p></aside>")
    })

  test("useRoute().params, and what a load file lists, are the params of the path; a page with its own [locale] keeps its value", async () => {
    for (const { prefix } of pages) {
      const params = await fixture.html(`${prefix}/params/7`)
      expect(params).toContain("<p>Keys: id</p>")
      expect(params).toContain("<p>Load: id</p>")
      const guide = await fixture.html(`${prefix}/guide/ar`)
      expect(guide).toContain("<h1>Guide ar</h1>")
      expect(guide).toContain("<p>Post ar</p>")
      expect(await fixture.html(`${prefix}/tags`)).toContain("<h1>Tags none</h1>")
      expect(await fixture.html(`${prefix}/tags/ar`)).toContain("<h1>Tags ar</h1>")
    }
  })

  test("a link built from useRoute().params, its query, a page with its own [[locale]] and switchLocalePath get no locale from them", async () => {
    const fallback = english[0]!
    for (const { prefix, locale } of pages) {
      const page = await fixture.html(`${prefix}/params/7`)
      expect(hrefOf(page, "Same page")).toBe(`${prefix}/params/7`)
      expect(hrefOf(page, "Own optional locale")).toBe(`${locale === "fr" ? "/fr" : fallback}/tags`)
      expect(hrefOf(page, "As a query")).toBe(`${locale === "fr" ? "/fr/a-propos" : `${fallback}/about`}?id=7`)
      expect(hrefOf(page, "Français")).toBe("/fr/params/7")
      const guide = await fixture.html(`${prefix}/guide/ar`)
      expect([hrefOf(guide, "English"), hrefOf(guide, "Français")]).toEqual([`${fallback}/guide/ar`, "/fr/guide/ar"])
    }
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

  test("the param types are those of the path", async () => {
    const types = join(fixture.root, ".hamur/types")
    const page = (name: string) => Bun.file(join(types, "pages/app/pages", name)).text()
    expect(await page("params/+types/[id].d.ts")).toContain("  type Params = { id: string };\n")
    expect(await page("guide/+types/[locale].d.ts")).toContain("  type Params = { locale: string };\n")
    expect(await Bun.file(join(types, "routes.d.ts")).text()).toContain('"params-id___fr": { id: string };')
  })
})

test.each(["prefix_except_default", "prefix"])(
  "under %s the 404.html of a static build is the not-found page in the default locale",
  async (strategy) => {
    const fixture = await buildFixture("i18n-reads", {
      preset: "static",
      prepare: async (root) => {
        await useStrategy(root, strategy)
        for (const folder of ["archive", "card", "guide", "params", "posts", "tags"])
          await removeDirectory(join(root, "app/pages", folder))
        await Bun.write(join(root, "app/pages/index.ts"), 'export default () => "<main><h1>Home</h1></main>"\n')
      },
    })
    try {
      const page = await Bun.file(join(fixture.root, ".output/public/404.html")).text()
      expect(page).toContain("<h1>Nothing here</h1>")
      expect(page).toContain("Layout: Menu")
    } finally {
      await fixture.close()
    }
  },
  60_000,
)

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
        for (const path of ["/fr/nope", "/nope"]) {
          const lost = await single.fetch(path, { headers: { ...html, cookie: `hamur_locale=${locale}` } })
          expect(lost.status).toBe(404)
          const page = await lost.text()
          expect(page).toContain("<h1>Nothing here</h1>")
          expect(page).toContain(locale === "fr" ? "Layout: Carte" : "Layout: Menu")
        }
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
