import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, type LogRecord } from "../../hamur/src/log/index.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../../tests/utils/app.ts"
import seo, { addSitemapSource } from "./index.ts"
import type { SitemapConfig } from "./types.ts"
import { slashed } from "./build/sitemap.ts"
import { mergeUrls, oversize, partCount, partRange, rootXml } from "./sitemap/answer.ts"
import { pageAlternates, readLocales } from "./sitemap/alternates.ts"
import { readCount, readRows, readSource } from "./sitemap/entries.ts"
import { resolveSitemap } from "./sitemap/options.ts"
import { clean, sitemapPaths } from "./sitemap/paths.ts"
import { absoluteUrl, escapeXml, indexXml, resolveUrl, urlsetXml, type SitemapUrl } from "./sitemap/xml.ts"
import { diagnostic } from "hamur/kit"

const NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9"

/** The `<urlset>` of a sitemap as its parts: the root tag, the declaration and each `<url>` as the list of its child elements. */
function parse(xml: string): { declaration: string; root: string; urls: Array<Array<[string, string]>> } {
  const declaration = xml.match(/^<\?xml[^>]*\?>/)?.[0] ?? ""
  const root = xml.match(/<urlset\b[^>]*>/)?.[0] ?? ""
  const urls = [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map((url) =>
    [...url[1]!.matchAll(/<(\w+)>(.*?)<\/\1>/gs)].map((child): [string, string] => [child[1]!, child[2]!]),
  )
  return { declaration, root, urls }
}

const locs = (xml: string): string[] => parse(xml).urls.map((url) => url[0]![1])

describe("sitemapPaths", () => {
  const base = { pages: [], listed: [], rules: {}, exclude: [], caseSensitive: true }

  test("page routes without params keep their order, a route with params is left out", () => {
    expect(sitemapPaths({ ...base, pages: ["/", "/about", "/blog/:slug", "/docs/*", "/docs/**", "/contact"] })).toEqual(
      ["/", "/about", "/contact"],
    )
  })

  test("a listed seed and a route rule with prerender: true follow the routes, each path once", () => {
    const rules = { "/pricing": { prerender: true }, "/api/**": { prerender: true }, "/about": { prerender: true } }
    expect(
      sitemapPaths({ ...base, pages: ["/", "/about"], listed: ["/extra", "/about/", "/extra?a=1#top"], rules }),
    ).toEqual(["/", "/about", "/extra", "/pricing"])
  })

  test("a /** rule with prerender: true does not list the files that have a rule of their own", () => {
    const headers = { "cache-control": "no-cache" }
    const rules = {
      "/**": { prerender: true as const },
      "/_version.json": { headers },
      "/sw.js": { headers },
      "/robots.txt": { swr: 600 },
      "/sitemap.xml": { swr: 600 },
      "/about": { headers },
    }
    expect(sitemapPaths({ ...base, rules })).toEqual(["/about"])
  })

  test("a noindex rule, a redirect rule and an exclude pattern leave a path out", () => {
    const rules = { "/admin/**": { noindex: true }, "/old": { redirect: "/new" }, "/admin/public": { noindex: false } }
    const pages = ["/", "/admin", "/admin/users", "/admin/public", "/old", "/private/a", "/private/b/c", "/kept"]
    expect(sitemapPaths({ ...base, pages, rules, exclude: ["/private/**"] })).toEqual(["/", "/admin/public", "/kept"])
  })

  test("a path under an access rule is left out, unless the sitemap has the same rule", () => {
    const basicAuth = { username: "a", password: "b" }
    const pages = ["/", "/office"]
    expect(sitemapPaths({ ...base, pages, rules: { "/office": { basicAuth } } })).toEqual(["/"])
    expect(sitemapPaths({ ...base, pages, rules: { "/**": { basicAuth } } })).toEqual(pages)
  })

  test("a path is percent-encoded and an absolute or protocol-relative seed is dropped", () => {
    expect(
      sitemapPaths({ ...base, listed: ["/blog/çalı", "https://evil.example/", "//evil.example/", "blog"] }),
    ).toEqual(["/blog/%C3%A7al%C4%B1"])
  })
})

describe("urlsetXml", () => {
  test("writes the declaration, the namespace and one url per entry", () => {
    const { declaration, root, urls } = parse(
      urlsetXml([{ loc: "https://example.com/" }, { loc: "https://example.com/a" }]),
    )
    expect(declaration).toBe('<?xml version="1.0" encoding="UTF-8"?>')
    expect(root).toBe(`<urlset xmlns="${NAMESPACE}">`)
    expect(urls).toEqual([[["loc", "https://example.com/"]], [["loc", "https://example.com/a"]]])
  })

  test("& < > ' and \" in a loc are escaped", () => {
    expect(escapeXml(`a&b<c>d'e"f`)).toBe("a&amp;b&lt;c&gt;d&apos;e&quot;f")
    expect(locs(urlsetXml([{ loc: "https://example.com/?a=1&b=<2>" }]))).toEqual([
      "https://example.com/?a=1&amp;b=&lt;2&gt;",
    ])
  })

  test("characters XML 1.0 cannot hold are dropped from every written value", () => {
    expect(escapeXml("a\u0000b\u0008c\u000Bd\u001Fe\uFFFEf\uFFFFg\uD800h\uDC00i")).toBe("abcdefghi")
    expect(escapeXml("tab\tnew\nline\r \u{1F600}")).toBe("tab\tnew\nline\r \u{1F600}")
    const xml = urlsetXml([
      {
        loc: "https://example.com/a\u0000b",
        alternates: [{ hreflang: "f\u0001r", href: "https://example.com/\uFFFF" }],
      },
    ])
    expect(xml).toContain("<loc>https://example.com/ab</loc>")
    expect(xml).toContain('hreflang="fr" href="https://example.com/"')
  })

  test("an empty list is an empty urlset", () => {
    expect(parse(urlsetXml([])).urls).toEqual([])
  })
})

describe("slashed", () => {
  test("a page path ends in a slash under trailingSlash always; the root and a file-like path stay", () => {
    expect([slashed("/about"), slashed("/blog/a"), slashed("/"), slashed("/feed.xml"), slashed("/about/")]).toEqual([
      "/about/",
      "/blog/a/",
      "/",
      "/feed.xml",
      "/about/",
    ])
  })
})

describe("absoluteUrl", () => {
  test("a path goes below site.url and app.baseURL", () => {
    expect(absoluteUrl("https://example.com", "/", "/")).toBe("https://example.com/")
    expect(absoluteUrl("https://example.com", "/", "/about")).toBe("https://example.com/about")
    expect(absoluteUrl("https://example.com", "/docs/", "/")).toBe("https://example.com/docs/")
    expect(absoluteUrl("https://example.com", "/docs/", "/about")).toBe("https://example.com/docs/about")
  })
})

describe("resolveSitemap", () => {
  const defaults = { sources: [], exclude: [], chunkSize: 50_000 }

  test("undefined and true give the defaults, false gives none", () => {
    expect(resolveSitemap(undefined)).toEqual(defaults)
    expect(resolveSitemap(true)).toEqual(defaults)
    expect(resolveSitemap({})).toEqual(defaults)
    expect(resolveSitemap(false)).toBeUndefined()
    expect(resolveSitemap({ exclude: ["/a/**"] })).toEqual({ ...defaults, exclude: ["/a/**"] })
    expect(resolveSitemap({ sources: ["/_sitemap/posts"], chunkSize: 100 })).toEqual({
      sources: ["/_sitemap/posts"],
      exclude: [],
      chunkSize: 100,
    })
  })

  test("each load error names its key", () => {
    expect(() => resolveSitemap("yes")).toThrow('seo.sitemap must be a boolean or an object (got "yes")')
    expect(() => resolveSitemap({ other: 1 })).toThrow("seo.sitemap.other is not an option")
    expect(() => resolveSitemap({ exclude: "/a" })).toThrow(
      'seo.sitemap.exclude must be an array of route rule patterns (got "/a")',
    )
    expect(() => resolveSitemap({ exclude: ["/a", "b"] })).toThrow(
      'seo.sitemap.exclude[1] must be a route rule pattern starting with "/"',
    )
    expect(() => resolveSitemap({ sources: "/a" })).toThrow(
      'seo.sitemap.sources must be an array of handler routes (got "/a")',
    )
    expect(() => resolveSitemap({ sources: ["/a", "posts"] })).toThrow(
      'seo.sitemap.sources[1] "posts" must be a path starting with "/"',
    )
    expect(() => resolveSitemap({ sources: [() => []] })).toThrow(
      /^HAMUR_E6428 seo\.sitemap\.sources\[0\] .+ must be a path starting with "\/"; see \S+$/,
    )
    expect(() => resolveSitemap({ sources: ["/sitemap.xml"] })).toThrow(
      'seo.sitemap.sources[0] "/sitemap.xml" is a route of the sitemap itself',
    )
    expect(() => resolveSitemap({ sources: ["/a", "/sitemap-:n.xml"] })).toThrow(
      'seo.sitemap.sources[1] "/sitemap-:n.xml" is a route of the sitemap itself',
    )
    expect(() => resolveSitemap({ sources: ["/sitemap-2.xml"] })).toThrow(
      'seo.sitemap.sources[0] "/sitemap-2.xml" is a route of the sitemap itself',
    )
    expect(() => resolveSitemap({ sources: ["/_sitemap/:kind"] })).toThrow(
      'seo.sitemap.sources[0] "/_sitemap/:kind" must be the literal route of a handler, without params or wildcards',
    )
    expect(() => resolveSitemap({ sources: ["/_sitemap/**"] })).toThrow(
      'seo.sitemap.sources[0] "/_sitemap/**" must be the literal route of a handler, without params or wildcards',
    )
    expect(() => resolveSitemap({ chunkSize: 60000 })).toThrow(
      "seo.sitemap.chunkSize must be an integer from 1 to 50000 (got 60000)",
    )
    expect(() => resolveSitemap({ chunkSize: 0 })).toThrow(
      "seo.sitemap.chunkSize must be an integer from 1 to 50000 (got 0)",
    )
    expect(() => resolveSitemap({ chunkSize: 1.5 })).toThrow(
      "seo.sitemap.chunkSize must be an integer from 1 to 50000 (got 1.5)",
    )
  })
})

describe("resolveUrl", () => {
  test("a relative URL resolves as a browser resolves it against site.url and app.baseURL, an absolute one is kept", () => {
    expect(resolveUrl("https://example.com", "/", "/blog/a")).toBe("https://example.com/blog/a")
    expect(resolveUrl("https://example.com", "/docs/", "og.png")).toBe("https://example.com/docs/og.png")
    expect(resolveUrl("https://example.com", "/docs/", "/og.png")).toBe("https://example.com/og.png")
    expect(resolveUrl("https://example.com", "/", "https://cdn.example.com/a.png")).toBe(
      "https://cdn.example.com/a.png",
    )
    expect(resolveUrl("https://example.com", "/", "http://[")).toBeUndefined()
  })
})

describe("urlsetXml extensions", () => {
  const url: SitemapUrl = {
    loc: "https://example.com/a",
    lastmod: "2026-01-02",
    changefreq: "daily",
    priority: 0.5,
    images: ["https://example.com/a.png"],
    videos: [
      {
        thumbnail_loc: "https://example.com/t.png",
        title: "T & T",
        description: "D",
        content_loc: "https://example.com/v.mp4",
        duration: 30,
      },
    ],
    alternates: [{ hreflang: "fr-FR", href: "https://example.com/fr/a" }],
  }

  test("the root names the image, video and xhtml namespaces and each field has its element", () => {
    const xml = urlsetXml([url, { loc: "https://example.com/b" }])
    expect(xml).toContain(
      `<urlset xmlns="${NAMESPACE}" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
    )
    expect(xml).toContain(
      "<url><loc>https://example.com/a</loc><lastmod>2026-01-02</lastmod><changefreq>daily</changefreq><priority>0.5</priority>" +
        "<image:image><image:loc>https://example.com/a.png</image:loc></image:image>" +
        "<video:video><video:thumbnail_loc>https://example.com/t.png</video:thumbnail_loc><video:title>T &amp; T</video:title><video:description>D</video:description><video:content_loc>https://example.com/v.mp4</video:content_loc><video:duration>30</video:duration></video:video>" +
        '<xhtml:link rel="alternate" hreflang="fr-FR" href="https://example.com/fr/a"/></url>',
    )
    expect(xml).toContain("<url><loc>https://example.com/b</loc></url>")
  })

  test("a namespace appears only when an entry uses it", () => {
    expect(parse(urlsetXml([{ loc: "https://example.com/a", images: ["https://example.com/a.png"] }])).root).toBe(
      `<urlset xmlns="${NAMESPACE}" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
    )
    expect(parse(urlsetXml([{ loc: "https://example.com/a", images: [] }])).root).toBe(`<urlset xmlns="${NAMESPACE}">`)
  })

  test("indexXml lists one sitemap per part", () => {
    expect(indexXml(["https://example.com/sitemap-1.xml", "https://example.com/sitemap-2.xml"])).toBe(
      `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="${NAMESPACE}"><sitemap><loc>https://example.com/sitemap-1.xml</loc></sitemap><sitemap><loc>https://example.com/sitemap-2.xml</loc></sitemap></sitemapindex>\n`,
    )
  })
})

describe("index and parts", () => {
  const many = (count: number): SitemapUrl[] =>
    Array.from({ length: count }, (_, index) => ({ loc: `https://example.com/p/${index + 1}` }))
  const partLoc = (part: number) => `https://example.com/sitemap-${part}.xml`

  test("50 000 URLs are one urlset, 50 001 are an index of two parts", () => {
    expect(rootXml(many(50_000), partCount(50_000, 50_000), partLoc)).toContain("<urlset ")
    const index = rootXml([], partCount(50_001, 50_000), partLoc)
    expect(index).toContain("<sitemapindex ")
    expect([...index.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])).toEqual([partLoc(1), partLoc(2)])
  })

  test("the parts hold URLs (n-1)·chunkSize + 1 to n·chunkSize, and a part past the end is undefined", () => {
    expect(partRange(50_001, 50_000, 1)).toEqual([0, 50_000])
    expect(partRange(50_001, 50_000, 2)).toEqual([50_000, 50_001])
    expect(partRange(50_001, 50_000, 3)).toBeUndefined()
    expect(partRange(50_001, 50_000, 0)).toBeUndefined()
    expect(partRange(10, 50_000, 1)).toBeUndefined()
  })

  test("chunkSize makes an index for fewer URLs", () => {
    expect(partCount(5, 2)).toBe(3)
    expect(partCount(4, 4)).toBe(0)
    expect(partRange(5, 2, 3)).toEqual([4, 5])
  })

  test("a paged answer needs a whole total and an array of entries", () => {
    expect(readCount("/s", { total: 3, entries: [] })).toBe(3)
    for (const value of [
      null,
      {},
      { total: 3 },
      { total: -1, entries: [] },
      { total: 1.5, entries: [] },
      { total: "3", entries: [] },
      { total: 3, entries: {} },
    ]) {
      expect(() => readCount("/s", value), JSON.stringify(value)).toThrow(
        "sitemap source /s answered a value that is not an array of entries",
      )
    }
    expect(readRows("/s", { total: 3, entries: [{ loc: "/a" }, { loc: "/b" }, { loc: "/c" }] }, 2)).toEqual([
      { loc: "/a" },
      { loc: "/b" },
    ])
  })

  test("a document over 50 MiB is named in a log line", () => {
    expect(oversize("/sitemap-2.xml", "x".repeat(52_428_800))).toBeUndefined()
    expect(oversize("/sitemap-2.xml", "é".repeat(26_214_401))).toBe(
      "/sitemap-2.xml is 51 MB, over the 50 MB a sitemap may hold; lower seo.sitemap.chunkSize",
    )
    expect(oversize("/sitemap-2.xml", "é".repeat(26_214_400))).toBeUndefined()
    expect(oversize("/sitemap-2.xml", "x".repeat(53 * 1_048_576 - 1))).toBe(
      "/sitemap-2.xml is 53 MB, over the 50 MB a sitemap may hold; lower seo.sitemap.chunkSize",
    )
  })

  test("a later entry with the same loc replaces the earlier one in place", () => {
    const merged = mergeUrls([
      [{ loc: "https://example.com/a" }, { loc: "https://example.com/b" }],
      [{ loc: "https://example.com/a", priority: 1 }, { loc: "https://example.com/c" }],
    ])
    expect(merged).toEqual([
      { loc: "https://example.com/a", priority: 1 },
      { loc: "https://example.com/b" },
      { loc: "https://example.com/c" },
    ])
  })
})

describe("readSource", () => {
  const context = (warnings: string[]) => ({
    origin: "https://example.com",
    baseURL: "/",
    warn: (message: string) => void warnings.push(message),
  })

  test("a relative loc, image and alternate resolve against site.url; a Date is written as ISO and a string as given", () => {
    const warnings: string[] = []
    const urls = readSource(
      "/_sitemap/posts",
      [
        {
          loc: "/blog/a",
          lastmod: new Date("2026-01-02T03:04:05Z"),
          images: [{ loc: "/a.png" }],
          alternates: [{ hreflang: "fr", href: "/fr/blog/a" }],
        },
        { loc: "https://example.com/b", lastmod: "2026-01-03" },
      ],
      context(warnings),
    )
    expect(urls).toEqual([
      {
        loc: "https://example.com/blog/a",
        lastmod: "2026-01-02T03:04:05.000Z",
        images: ["https://example.com/a.png"],
        alternates: [{ hreflang: "fr", href: "https://example.com/fr/blog/a" }],
      },
      { loc: "https://example.com/b", lastmod: "2026-01-03" },
    ])
    expect(warnings).toEqual([])
  })

  test("lastmod is a W3C datetime: an ISO string is kept, anything else is left out and logged", () => {
    const warnings: string[] = []
    const entries = [
      "2026-01",
      "2026-01-02",
      "2026-01-02T03:04:05Z",
      "2026-01-02T03:04:05.123+02:00",
      "March 7, 2024",
      "1",
      "2026-13-45",
      "2026-01-02 03:04",
    ].map((lastmod) => ({ loc: `/p/${lastmod.length}`, lastmod }))
    const urls = readSource("/s", entries, context(warnings))
    expect(urls.map((url) => url.lastmod)).toEqual([
      "2026-01",
      "2026-01-02",
      "2026-01-02T03:04:05Z",
      "2026-01-02T03:04:05.123+02:00",
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(warnings).toEqual(['sitemap entry /p/13: lastmod "March 7, 2024" is not a date; left out'])
    expect(readSource("/s", [{ loc: "/a", lastmod: new Date("invalid") }], context([]))[0]!.lastmod).toBeUndefined()
  })

  test("a loc must be an http(s) URL on site.url's origin, else the entry is left out and logged", () => {
    const warnings: string[] = []
    const urls = readSource(
      "/s",
      [
        { loc: "https://evil.example/a" },
        { loc: "//evil.example/b" },
        { loc: "javascript:alert(1)" },
        { loc: "http://example.com/c" },
        { loc: "/kept" },
        { loc: "https://example.com/kept-too" },
      ],
      context(warnings),
    )
    expect(urls.map((url) => url.loc)).toEqual(["https://example.com/kept", "https://example.com/kept-too"])
    expect(warnings).toEqual([
      "sitemap entry https://evil.example/a: loc is not an http(s) URL on https://example.com; left out",
    ])
  })

  test("image, video and alternate URLs must be http(s)", () => {
    const warnings: string[] = []
    const [url] = readSource(
      "/s",
      [
        {
          loc: "/a",
          images: [{ loc: "javascript:x" }, { loc: "data:image/png;base64,AA" }, { loc: "/ok.png" }],
          videos: [
            { thumbnail_loc: "ftp://example.com/t.png", title: "T", description: "D", content_loc: "/v.mp4" },
            { thumbnail_loc: "/t.png", title: "T", description: "D", content_loc: "file:///v.mp4" },
          ],
          alternates: [
            { hreflang: "fr", href: "javascript:x" },
            { hreflang: "de", href: "https://example.com/de" },
          ],
        },
      ],
      context(warnings),
    )
    expect(url!.images).toEqual(["https://example.com/ok.png"])
    expect(url!.videos).toBeUndefined()
    expect(url!.alternates).toEqual([{ hreflang: "de", href: "https://example.com/de" }])
    expect(warnings).toHaveLength(3)
  })

  test("a value that is not an array of entries with a string loc throws the log line", () => {
    const error = "sitemap source /_sitemap/posts answered a value that is not an array of entries"
    for (const value of [{ loc: "/a" }, "x", [1], [{ loc: 1 }], [{ title: "a" }], null]) {
      expect(() => readSource("/_sitemap/posts", value, context([])), JSON.stringify(value)).toThrow(error)
      expect(() => readSource("/_sitemap/posts", value, context([]))).toThrow(
        expect.objectContaining({ code: "HAMUR_E6418" }),
      )
    }
  })

  test("a wrong field is left out and logged once per source and field", () => {
    const warnings: string[] = []
    const [first, second] = readSource(
      "/_sitemap/posts",
      [
        {
          loc: "/blog/a",
          priority: 2,
          changefreq: "sometimes",
          lastmod: "tomorrow-ish",
          videos: [{ thumbnail_loc: "/t.png", title: "T", description: "D" }],
        },
        { loc: "/blog/b", priority: -1 },
      ],
      context(warnings),
    )
    expect(first).toEqual({ loc: "https://example.com/blog/a" })
    expect(second).toEqual({ loc: "https://example.com/blog/b" })
    expect(warnings).toEqual([
      'sitemap entry /blog/a: lastmod "tomorrow-ish" is not a date; left out',
      'sitemap entry /blog/a: changefreq "sometimes" is not one of always, hourly, daily, weekly, monthly, yearly, never; left out',
      "sitemap entry /blog/a: priority 2 is outside 0 to 1; left out",
      "sitemap entry /blog/a: a video needs content_loc or player_loc; left out",
    ])
  })

  test("a video keeps its content_loc, player_loc and duration, with absolute URLs", () => {
    const [url] = readSource(
      "/s",
      [
        {
          loc: "/a",
          videos: [{ thumbnail_loc: "/t.png", title: "T", description: "D", player_loc: "/player", duration: 12 }],
        },
      ],
      context([]),
    )
    expect(url!.videos).toEqual([
      {
        thumbnail_loc: "https://example.com/t.png",
        title: "T",
        description: "D",
        player_loc: "https://example.com/player",
        duration: 12,
      },
    ])
  })
})

describe("pageAlternates", () => {
  const i18n = readLocales({ locales: ["en", { code: "fr", language: "fr-FR" }], defaultLocale: "en" })!
  const pages = [
    { name: "index", path: "/" },
    { name: "about", path: "/about" },
    { name: "index___fr", path: "/fr" },
    { name: "about___fr", path: "/fr/a-propos" },
    { name: "posts-id", path: "/posts/:id" },
    { name: "posts-id___fr", path: "/fr/posts/:id" },
  ]
  const all = new Set(["/", "/about", "/fr", "/fr/a-propos"])

  test("readLocales takes codes and objects, and none without the module", () => {
    expect(i18n).toEqual({
      locales: [
        { code: "en", language: "en" },
        { code: "fr", language: "fr-FR" },
      ],
      defaultLocale: "en",
    })
    expect(readLocales(undefined)).toBeUndefined()
    expect(readLocales({ locales: [], defaultLocale: "en" })).toBeUndefined()
  })

  test("each page and its copies share one set: a link per locale, then x-default for the default locale", () => {
    const alternates = pageAlternates(pages, i18n, all, clean)
    const about: Array<[string, string]> = [
      ["en", "/about"],
      ["fr-FR", "/fr/a-propos"],
      ["x-default", "/about"],
    ]
    expect(alternates["/about"]).toEqual(about)
    expect(alternates["/fr/a-propos"]).toEqual(about)
    expect(alternates["/"]).toEqual([
      ["en", "/"],
      ["fr-FR", "/fr"],
      ["x-default", "/"],
    ])
    expect(Object.keys(alternates).sort()).toEqual(["/", "/about", "/fr", "/fr/a-propos"])
  })

  test("a copy that is not listed is not an alternate; with the prefix strategy the default locale is a copy too", () => {
    expect(pageAlternates(pages, i18n, new Set(["/", "/about"]), clean)["/about"]).toEqual([
      ["en", "/about"],
      ["x-default", "/about"],
    ])
    const prefixed = [
      { name: "index___en", path: "/en" },
      { name: "index___fr", path: "/fr" },
    ]
    expect(pageAlternates(prefixed, i18n, new Set(["/en", "/fr"]), clean)["/fr"]).toEqual([
      ["en", "/en"],
      ["fr-FR", "/fr"],
      ["x-default", "/en"],
    ])
  })
})

async function build(
  options: FixtureOptions = {},
  env: Record<string, string | undefined> = {},
  name = "seo-basic",
): Promise<{ fixture: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  const before = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]))
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  try {
    return { fixture: await buildFixture(name, options), logs }
  } finally {
    remove()
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

describe("seo-basic /sitemap.xml", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build()).fixture
  })
  afterAll(() => fixture.close())

  test("answers application/xml with the urlset of every static page", async () => {
    const response = await fixture.fetch("/sitemap.xml")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8")
    const { declaration, root, urls } = parse(await response.text())
    expect(declaration).toBe('<?xml version="1.0" encoding="UTF-8"?>')
    expect(root).toBe(`<urlset xmlns="${NAMESPACE}">`)
    expect(urls.every((url) => url.length === 1 && url[0]![0] === "loc")).toBe(true)
    expect(urls.map((url) => url[0]![1]).sort()).toEqual([
      "https://example.com/",
      "https://example.com/about",
      "https://example.com/og",
    ])
  })

  test("the noindex page and the page with a param are absent", async () => {
    const text = await (await fixture.fetch("/sitemap.xml")).text()
    expect(text).not.toContain("/admin")
    expect(text).not.toContain("/blog")
  })

  test("/robots.txt ends with the Sitemap line", async () => {
    expect(
      (await (await fixture.fetch("/robots.txt")).text()).endsWith("\n\nSitemap: https://example.com/sitemap.xml\n"),
    ).toBe(true)
  })
})

describe("seo.sitemap", () => {
  test("exclude leaves a path out, a redirect rule does too", async () => {
    const { fixture } = await build({
      config: {
        use: [seo({ sitemap: { exclude: ["/about"] } })],
        routeRules: { "/admin/**": { noindex: true }, "/": { redirect: "/about" } },
      },
    })
    try {
      expect(locs(await (await fixture.fetch("/sitemap.xml")).text())).toEqual(["https://example.com/og"])
    } finally {
      await fixture.close()
    }
  })

  test("false serves no sitemap and drops the Sitemap line", async () => {
    const { fixture } = await build({ config: { use: [seo({ sitemap: false })] } })
    try {
      expect((await fixture.fetch("/sitemap.xml")).status).toBe(404)
      expect(await (await fixture.fetch("/robots.txt")).text()).not.toContain("Sitemap:")
    } finally {
      await fixture.close()
    }
  })

  test("a wrong value is a build error naming the key", async () => {
    await expect(build({ config: { use: [seo({ sitemap: "yes" as never })] } })).rejects.toThrow(
      'seo.sitemap must be a boolean or an object (got "yes")',
    )
  })
})

describe("without site.url", () => {
  test("the build warns once, the answer is a 500 and robots.txt has no Sitemap line", async () => {
    const { fixture, logs } = await build(
      {
        prepare: async (root) => {
          const file = join(root, "hamur.config.ts")
          await writeFile(file, (await readFile(file, "utf8")).replace(/^\s*site: .*\n/m, ""))
        },
      },
      { HAMUR_SITE_URL: undefined },
    )
    try {
      expect(
        logs.filter(
          (line) =>
            line ===
            "[seo] " +
              diagnostic(
                { code: "HAMUR_W6411", message: "site.url is not set; /sitemap.xml needs HAMUR_SITE_URL at run time" },
                {},
              ),
        ),
      ).toHaveLength(1)
      const response = await fixture.fetch("/sitemap.xml")
      expect(response.status).toBe(500)
      expect(await response.text()).toBe("@hamur/seo: sitemap needs site.url (set site.url or HAMUR_SITE_URL)")
      expect(await (await fixture.fetch("/robots.txt")).text()).not.toContain("Sitemap:")
    } finally {
      await fixture.close()
    }
  })
})

describe("the app's own sitemap", () => {
  test("a public/sitemap.xml is served as written and the module logs it", async () => {
    const { fixture, logs } = await build({
      prepare: async (root) => {
        await mkdir(join(root, "public"), { recursive: true })
        await writeFile(join(root, "public/sitemap.xml"), "<own/>")
      },
    })
    try {
      expect(await (await fixture.fetch("/sitemap.xml")).text()).toBe("<own/>")
      expect(
        logs.filter((line) => line === "[seo] public/sitemap.xml exists; @hamur/seo serves no /sitemap.xml"),
      ).toHaveLength(1)
    } finally {
      await fixture.close()
    }
  })
})

describe("the static preset", () => {
  test("writes .output/public/sitemap.xml", async () => {
    const { fixture } = await build({ preset: "static" })
    try {
      const text = await readFile(join(fixture.root, ".output/public/sitemap.xml"), "utf8")
      expect(locs(text).sort()).toEqual(["https://example.com/", "https://example.com/about", "https://example.com/og"])
    } finally {
      await fixture.close()
    }
  })
})

describe("a static preset other than static", () => {
  test("cloudflare-pages-static writes .output/public/sitemap.xml and robots.txt", async () => {
    const { fixture } = await build({ preset: "cloudflare-pages-static" })
    try {
      const text = await readFile(join(fixture.root, ".output/public/sitemap.xml"), "utf8")
      expect(locs(text).sort()).toEqual(["https://example.com/", "https://example.com/about", "https://example.com/og"])
      const robots = await readFile(join(fixture.root, ".output/public/robots.txt"), "utf8")
      expect(robots).toContain("Disallow: /drafts/")
    } finally {
      await fixture.close()
    }
  })
})

const blocks = (xml: string): string[] => [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map((match) => match[1]!)
const blockOf = (xml: string, loc: string): string =>
  blocks(xml).find((block) => block.startsWith(`<loc>${loc}</loc>`)) ?? ""
const PAGES = [
  "https://example.com/",
  "https://example.com/about",
  "https://example.com/fr",
  "https://example.com/fr/a-propos",
]
const POSTS = ["https://example.com/blog/a", "https://example.com/blog/b?x=1&amp;y=2", "https://example.com/blog/c"]
const seoSitemap = (sitemap: Record<string, unknown>): FixtureOptions => ({
  config: { use: [seo({ sitemap: sitemap as SitemapConfig })] },
})

test("a source's URL under an access rule is left out", async () => {
  const routeRules = { "/blog/a": { basicAuth: { username: "a", password: "b" } } }
  const { fixture } = await build({ config: { routeRules } as never }, {}, "seo-sitemap")
  try {
    const found = locs(await (await fixture.fetch("/sitemap.xml")).text())
    expect(found.slice(4)).toEqual(POSTS.slice(1))
  } finally {
    await fixture.close()
  }
}, 60_000)

describe("seo-sitemap: sources, images, videos and alternates", () => {
  let fixture: Fixture
  let xml: string
  beforeAll(async () => {
    fixture = (await build({}, {}, "seo-sitemap")).fixture
    xml = await (await fixture.fetch("/sitemap.xml")).text()
  })
  afterAll(() => fixture.close())

  test("a source adding 3 URLs adds 3 <url> after the pages, in config order", () => {
    const found = locs(xml)
    expect(found.slice(0, 4).sort()).toEqual(PAGES)
    expect(found.slice(4)).toEqual(POSTS)
    expect(blocks(xml)).toHaveLength(7)
  })

  test("the root names the image, video and xhtml namespaces", () => {
    const { root } = parse(xml)
    expect(root).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"')
    expect(root).toContain('xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"')
    expect(root).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
  })

  test("an entry's fields, its image and the escaped query of another are written", () => {
    expect(blockOf(xml, POSTS[0]!)).toBe(
      `<loc>${POSTS[0]}</loc><lastmod>2026-01-02</lastmod><changefreq>weekly</changefreq><priority>0.8</priority><image:image><image:loc>https://example.com/img/a.png</image:loc></image:image>`,
    )
    expect(blockOf(xml, POSTS[1]!)).toBe(`<loc>${POSTS[1]}</loc>`)
  })

  test("a wrong priority and a video without content_loc or player_loc are left out; the entry's alternate is its own", () => {
    const block = blockOf(xml, POSTS[2]!)
    expect(block).not.toContain("<priority>")
    expect([...block.matchAll(/<video:video>/g)]).toHaveLength(1)
    expect(block).toContain(
      "<video:title>Tour</video:title><video:description>A tour</video:description><video:content_loc>https://example.com/tour.mp4</video:content_loc><video:duration>90</video:duration>",
    )
    expect(block).toContain('<xhtml:link rel="alternate" hreflang="fr-FR" href="https://example.com/fr/blog/c"/>')
    expect([...block.matchAll(/<xhtml:link/g)]).toHaveLength(1)
  })

  test("with @hamur/i18n each page and its copy carry one alternate per locale and x-default", () => {
    const set = [
      '<xhtml:link rel="alternate" hreflang="en" href="https://example.com/about"/>',
      '<xhtml:link rel="alternate" hreflang="fr-FR" href="https://example.com/fr/a-propos"/>',
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/about"/>',
    ].join("")
    expect(blockOf(xml, "https://example.com/about")).toBe(`<loc>https://example.com/about</loc>${set}`)
    expect(blockOf(xml, "https://example.com/fr/a-propos")).toBe(`<loc>https://example.com/fr/a-propos</loc>${set}`)
    expect(blockOf(xml, "https://example.com/")).toContain(
      '<xhtml:link rel="alternate" hreflang="fr-FR" href="https://example.com/fr"/>',
    )
  })

  test("without an index a part answers 404", async () => {
    expect((await fixture.fetch("/sitemap-1.xml")).status).toBe(404)
  })
})

describe("seo-sitemap: a source that fails", () => {
  test("a status other than 2xx answers 500 naming the source", async () => {
    const { fixture } = await build(seoSitemap({ sources: ["/_sitemap/broken"] }), {}, "seo-sitemap")
    try {
      const response = await fixture.fetch("/sitemap.xml")
      expect(response.status).toBe(500)
      expect(await response.text()).toBe("@hamur/seo: sitemap source /_sitemap/broken failed")
    } finally {
      await fixture.close()
    }
  })

  test("an answer that is not an array of entries answers 500", async () => {
    const { fixture } = await build(seoSitemap({ sources: ["/_sitemap/wrong"] }), {}, "seo-sitemap")
    try {
      const response = await fixture.fetch("/sitemap.xml")
      expect(response.status).toBe(500)
      expect(await response.text()).toBe("@hamur/seo: sitemap source /_sitemap/wrong failed")
    } finally {
      await fixture.close()
    }
  })

  test("a path that is no GET handler route fails the build", async () => {
    await expect(build(seoSitemap({ sources: ["/_sitemap/posts", "/nope"] }), {}, "seo-sitemap")).rejects.toThrow(
      'seo.sitemap.sources[1] "/nope" is not the route of a GET handler',
    )
  })
})

describe("seo-sitemap: the index", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build(seoSitemap({ sources: ["/_sitemap/posts"], chunkSize: 2 }), {}, "seo-sitemap")).fixture
  })
  afterAll(() => fixture.close())

  test("/sitemap.xml is a sitemapindex of /sitemap-<n>.xml parts", async () => {
    const response = await fixture.fetch("/sitemap.xml")
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8")
    const text = await response.text()
    expect(text).toContain(`<sitemapindex xmlns="${NAMESPACE}">`)
    expect([...text.matchAll(/<sitemap><loc>(.*?)<\/loc><\/sitemap>/g)].map((match) => match[1])).toEqual(
      [1, 2, 3, 4].map((part) => `https://example.com/sitemap-${part}.xml`),
    )
  })

  test("each part holds at most chunkSize URLs and the parts together hold the list", async () => {
    const found: string[] = []
    for (const part of [1, 2, 3, 4]) {
      const response = await fixture.fetch(`/sitemap-${part}.xml`)
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8")
      const list = locs(await response.text())
      expect(list.length).toBe(part === 4 ? 1 : 2)
      found.push(...list)
    }
    expect(found.slice(0, 4).sort()).toEqual(PAGES)
    expect(found.slice(4)).toEqual(POSTS.slice(0, 3))
  })

  test("a part past the end and a name that is no number answer 404", async () => {
    for (const path of ["/sitemap-5.xml", "/sitemap-0.xml", "/sitemap-x.xml", "/sitemap-01.xml"])
      expect((await fixture.fetch(path)).status, path).toBe(404)
  })
})

describe("seo-sitemap: a paged source", () => {
  let fixture: Fixture
  const calls = async (): Promise<string[]> => (await fixture.fetch("/_sitemap/paged-calls")).json()
  beforeAll(async () => {
    fixture = (await build(seoSitemap({ sources: ["/_sitemap/paged"], chunkSize: 50_000 }), {}, "seo-sitemap")).fixture
  })
  afterAll(() => fixture.close())

  test("the index counts the 120 000 entries and the 4 pages as three parts, asking the source for the count only", async () => {
    await calls()
    const text = await (await fixture.fetch("/sitemap.xml")).text()
    expect([...text.matchAll(/<sitemap><loc>(.*?)<\/loc><\/sitemap>/g)].map((match) => match[1])).toEqual(
      [1, 2, 3].map((part) => `https://example.com/sitemap-${part}.xml`),
    )
    expect(await calls()).toEqual(["0:0"])
  })

  test("part 2 asks the source for its slice and nothing else", async () => {
    await fixture.fetch("/sitemap.xml")
    await calls()
    const list = locs(await (await fixture.fetch("/sitemap-2.xml")).text())
    expect(list).toHaveLength(50_000)
    expect(list[0]).toBe("https://example.com/book/49997")
    expect(list.at(-1)).toBe("https://example.com/book/99996")
    expect(await calls()).toEqual(["49996:50000"])
  })

  test("part 1 holds the pages first and the part past the end is 404", async () => {
    const list = locs(await (await fixture.fetch("/sitemap-1.xml")).text())
    expect(list).toHaveLength(50_000)
    expect(list.slice(0, 4).sort()).toEqual(PAGES)
    expect(list[4]).toBe("https://example.com/book/1")
    expect(locs(await (await fixture.fetch("/sitemap-3.xml")).text())).toHaveLength(20_004)
    expect((await fixture.fetch("/sitemap-4.xml")).status).toBe(404)
  })
})

describe("seo-sitemap: one run for the index and its parts", () => {
  test("the parts come from the list the index was built from, even when a source answers differently later", async () => {
    const { fixture } = await build(seoSitemap({ sources: ["/_sitemap/counter"], chunkSize: 1 }), {}, "seo-sitemap")
    try {
      const index = await (await fixture.fetch("/sitemap.xml")).text()
      const parts = [...index.matchAll(/<sitemap><loc>(.*?)<\/loc><\/sitemap>/g)].map((match) => match[1])
      expect(parts).toHaveLength(5)
      expect(await (await fixture.fetch("/sitemap.xml")).text()).toBe(index)
      expect(locs(await (await fixture.fetch("/sitemap-5.xml")).text())).toEqual(["https://example.com/counted/1"])
      expect((await fixture.fetch("/sitemap-6.xml")).status).toBe(404)
    } finally {
      await fixture.close()
    }
  })

  test("a request that carries the source header is refused with 508", async () => {
    const { fixture } = await build({}, {}, "seo-sitemap")
    try {
      expect((await fixture.fetch("/sitemap.xml", { headers: { "x-hamur-sitemap-source": "1" } })).status).toBe(508)
    } finally {
      await fixture.close()
    }
  })
})

describe("seo.sitemap: false", () => {
  test("serves neither /sitemap.xml nor a part", async () => {
    const { fixture } = await build({ config: { use: [seo({ sitemap: false })] } }, {}, "seo-sitemap")
    try {
      expect((await fixture.fetch("/sitemap.xml")).status).toBe(404)
      expect((await fixture.fetch("/sitemap-1.xml")).status).toBe(404)
    } finally {
      await fixture.close()
    }
  })
})

describe("seo-sitemap on the static preset", () => {
  test("writes sitemap.xml and every part the index names", async () => {
    const { fixture } = await build(
      { preset: "static", ...seoSitemap({ sources: ["/_sitemap/posts"], chunkSize: 2 }) },
      {},
      "seo-sitemap",
    )
    try {
      const file = (name: string) => readFile(join(fixture.root, ".output/public", name), "utf8")
      expect(await file("sitemap.xml")).toContain("<sitemapindex ")
      const found: string[] = []
      for (const part of [1, 2, 3, 4]) found.push(...locs(await file(`sitemap-${part}.xml`)))
      expect(found.slice(0, 4).sort()).toEqual(PAGES)
      expect(found.slice(4)).toEqual(POSTS)
      await expect(file("sitemap-5.xml")).rejects.toThrow()
    } finally {
      await fixture.close()
    }
  })
})

describe("seo-sitemap-module: a module's source called in process", () => {
  let fixture: Fixture
  const sitemap = async (host: string) => locs(await (await fixture.fetch(`//${host}/sitemap.xml`)).text())
  const runs = async () => (await (await fixture.fetch("/_posts/runs")).json()) as string[]
  beforeAll(async () => {
    fixture = (await build({}, {}, "seo-sitemap-module")).fixture
  })
  afterAll(() => fixture.close())

  test("each tenant gets its own list, even when tenants share a site URL, and the list is kept per tenant", async () => {
    expect(await sitemap("a.com")).toContain("https://shared.example/a/posts/1")
    expect(await sitemap("b.com")).toContain("https://shared.example/b/posts/1")
    expect(await sitemap("example.com")).toContain("https://example.com/base/posts/1")
    expect(await runs()).toEqual(["a", "b", "base"])
    const a = await sitemap("a.com")
    expect(a).not.toContain("https://shared.example/b/posts/1")
    expect(a).not.toContain("https://example.com/base/posts/1")
    expect(await sitemap("b.com")).not.toContain("https://shared.example/a/posts/1")
    expect(await runs()).toEqual([])
  })

  test("a URL source still lists its entries beside the module's, after the pages", async () => {
    const found = await sitemap("a.com")
    expect(found.slice(0, 2).sort()).toEqual(["https://shared.example/", "https://shared.example/about"])
    expect(found.slice(2)).toEqual(["https://shared.example/from-url", "https://shared.example/a/posts/1"])
  })

  test("a tag the source sets drops the list of every tenant when it is revalidated", async () => {
    await sitemap("a.com")
    await sitemap("b.com")
    expect(await runs()).toEqual([])
    expect((await fixture.fetch("/_posts/publish", { method: "POST" })).status).toBe(200)
    expect(await sitemap("a.com")).toContain("https://shared.example/a/posts/2")
    expect(await sitemap("b.com")).toContain("https://shared.example/b/posts/2")
    expect(await runs()).toEqual(["a", "b"])
    expect(await sitemap("a.com")).toContain("https://shared.example/a/posts/2")
    expect(await runs()).toEqual([])
  })
})

describe("seo-sitemap-module: a source that fails", () => {
  test("answers 500 naming the source's place and no path", async () => {
    const { fixture } = await build(
      {
        prepare: (root) =>
          writeFile(
            join(root, "modules/posts-source.ts"),
            `import { defineSitemapSource } from "@hamur/seo/server"
export default defineSitemapSource(async () => {
  throw new Error("database is down")
})
`,
          ),
      },
      {},
      "seo-sitemap-module",
    )
    try {
      const response = await fixture.fetch("/sitemap.xml")
      expect(response.status).toBe(500)
      const body = await response.text()
      expect(body).toBe("@hamur/seo: sitemap source module 1 failed")
      expect(body).not.toContain("posts-source")
    } finally {
      await fixture.close()
    }
  })
})

const visitorSource = (paged: boolean) => `import { defineSitemapSource } from "@hamur/seo/server"
export default defineSitemapSource(async (event, { offset, limit }) => {
  const who = (event.request.headers.get("cookie") ?? "anonymous").replace(/\\W/g, "-")
  const rows = [0, 1].slice(offset, offset + limit).map((row) => ({ loc: \`/seen/\${who}/\${row}\` }))
  if (${paged}) return { total: 2, entries: rows }
  return [{ loc: \`/seen/\${who}\` }]
})
`

describe("seo-sitemap-module: a source never sees the visitor", () => {
  const visitor = { headers: { cookie: "visitor=ada", authorization: "Bearer ada" } }
  const source = (paged: boolean) => (root: string) =>
    writeFile(join(root, "modules/posts-source.ts"), visitorSource(paged))

  test("without the request context the list is built on an anonymous event", async () => {
    const { fixture } = await build(
      { prepare: source(false), config: { server: { asyncContext: false } } },
      {},
      "seo-sitemap-module",
    )
    try {
      const first = locs(await (await fixture.fetch("/sitemap.xml", visitor)).text())
      expect(first).toContain("https://example.com/seen/anonymous")
      expect(first.join(" ")).not.toContain("ada")
      expect(locs(await (await fixture.fetch("/sitemap.xml")).text())).toEqual(first)
    } finally {
      await fixture.close()
    }
  })

  test("the rows of a paged source run on the same anonymous event as its total", async () => {
    const { fixture } = await build({ prepare: source(true) }, {}, "seo-sitemap-module")
    try {
      for (const init of [visitor, {}]) {
        const found = locs(await (await fixture.fetch("/sitemap.xml", init)).text())
        expect(found).toContain("https://example.com/seen/anonymous/0")
        expect(found).toContain("https://example.com/seen/anonymous/1")
        expect(found.join(" ")).not.toContain("ada")
      }
    } finally {
      await fixture.close()
    }
  })
})

describe("addSitemapSource", () => {
  test("takes the absolute path of a .ts, .js or .mjs file", () => {
    for (const path of ["sitemap.ts", "/app/sitemap.json", "/app/sitemap", 3 as never])
      expect(() => addSitemapSource(path)).toThrow(
        `addSitemapSource takes an absolute .ts, .js or .mjs path (got ${typeof path === "string" ? JSON.stringify(path) : path})`,
      )
  })
})
