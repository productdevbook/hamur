import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { addBuildLogSink, type LogRecord } from "../../../packages/hamur/src/log/index.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import { parse } from "../../../packages/hamur/src/shared/serialize.ts"

const html = { accept: "text/html" }

async function build(options: FixtureOptions = {}): Promise<{ fixture: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  try {
    return { fixture: await buildFixture("seo-tenants", options), logs }
  } finally {
    remove()
  }
}

const payloadSite = (page: string) =>
  (
    parse(page.match(/<script[^>]*id="__hamur_payload"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "{}") as {
      config?: { site?: Record<string, unknown> }
    }
  ).config?.site

const canonical = (page: string) => /<link rel="canonical" href="([^"]*)"/.exec(page)?.[1]
const ogImage = (page: string) => /property="og:image" content="([^"]*)"/.exec(page)?.[1]
const ids = (page: string): string[] => {
  const graph = /<script type="application\/ld\+json"[^>]*>([^<]*)<\/script>/.exec(page)?.[1]
  return graph ? (JSON.parse(graph) as { "@graph": Array<{ "@id": string }> })["@graph"].map((node) => node["@id"]) : []
}

describe("tenants on a server preset", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build()).fixture
  })
  afterAll(() => fixture.close())

  test("GET / with Host: b.com has canonical https://b.com/, the og:image on b.com and the payload's site of B", async () => {
    const page = await (await fixture.fetch("//b.com/", { headers: html })).text()
    expect(canonical(page)).toBe("https://b.com/")
    expect(page).toContain('<meta property="og:url" content="https://b.com/"')
    expect(page).toContain('<meta property="og:site_name" content="B"')
    expect(ogImage(page)).toBe("https://b.com/og.png")
    expect(page).not.toContain("https://example.com")
    expect(page).not.toContain("a.com")
  })

  test("each tenant's host, in any case, with a port or a trailing dot, reads its own site", async () => {
    expect(canonical(await (await fixture.fetch("//a.com/about", { headers: html })).text())).toBe(
      "https://a.com/about",
    )
    expect(canonical(await (await fixture.fetch("//WWW.A.COM:8080/about", { headers: html })).text())).toBe(
      "https://a.com/about",
    )
    expect(canonical(await (await fixture.fetch("//b.com./about", { headers: html })).text())).toBe(
      "https://b.com/about",
    )
    expect(canonical(await (await fixture.fetch("/about", { headers: html })).text())).toBe("https://example.com/about")
  })

  test("/robots.txt names the tenant's sitemap, and a tenant with indexable: false answers noindex", async () => {
    expect(
      (await (await fixture.fetch("//b.com/robots.txt")).text()).endsWith("\nSitemap: https://b.com/sitemap.xml\n"),
    ).toBe(true)
    expect(
      (await (await fixture.fetch("//a.com/robots.txt")).text()).endsWith("\nSitemap: https://a.com/sitemap.xml\n"),
    ).toBe(true)
    const closed = await fixture.fetch("//c.com/robots.txt")
    expect(await closed.text()).not.toContain("Sitemap:")
    expect((await fixture.fetch("//c.com/", { headers: html })).headers.get("x-robots-tag")).toBe("noindex, nofollow")
    expect((await fixture.fetch("//b.com/", { headers: html })).headers.get("x-robots-tag")).toBeNull()
  })

  test("the sitemap of one tenant never serves the other's URLs", async () => {
    const a = await (await fixture.fetch("//a.com/sitemap.xml")).text()
    const b = await (await fixture.fetch("//b.com/sitemap.xml")).text()
    expect(a).toContain("<loc>https://a.com/about</loc>")
    expect(a).not.toContain("b.com")
    expect(b).toContain("<loc>https://b.com/about</loc>")
    expect(b).not.toContain("a.com")
    expect(await (await fixture.fetch("//a.com/sitemap.xml")).text()).toBe(a)
  })

  test("/llms.txt is cached per tenant: its title and URLs are the tenant's", async () => {
    const a = await (await fixture.fetch("//a.com/llms.txt")).text()
    const b = await (await fixture.fetch("//b.com/llms.txt")).text()
    expect(a.startsWith("# A\n\n> An example site.\n")).toBe(true)
    expect(a).toMatch(/^- \[About[^\]]*\]\(https:\/\/a\.com\/about\)/m)
    expect(a).not.toContain("b.com")
    expect(b.startsWith("# B\n\n> An example site.\n")).toBe(true)
    expect(b).toMatch(/^- \[About[^\]]*\]\(https:\/\/b\.com\/about\)/m)
    expect(b).not.toContain("a.com")
    expect((await (await fixture.fetch("/llms.txt")).text()).startsWith("# Example\n")).toBe(true)
  })

  test("schema.org @ids use the tenant's site URL", async () => {
    const b = ids(await (await fixture.fetch("//b.com/blog/a", { headers: html })).text())
    expect(b).toContain("https://b.com/#website")
    expect(b).toContain("https://b.com/blog/a#webpage")
    expect(b.every((id) => id.startsWith("https://b.com/"))).toBe(true)
    expect(ids(await (await fixture.fetch("//a.com/blog/a", { headers: html })).text())).toContain(
      "https://a.com/#website",
    )
  })

  test("a tenant the tenant source answers reads its own site: canonical, payload site, robots, sitemap and /llms.txt", async () => {
    const page = await (await fixture.fetch("//d.com/about", { headers: html })).text()
    expect(canonical(page)).toBe("https://d.com/about")
    expect(page).toContain('<meta property="og:site_name" content="D"')
    expect(payloadSite(page)).toMatchObject({ url: "https://d.com", name: "D", tenant: "d" })
    expect(canonical(await (await fixture.fetch("//WWW.D.COM:8080/", { headers: html })).text())).toBe("https://d.com/")
    expect(payloadSite(await (await fixture.fetch("//b.com/", { headers: html })).text())).toMatchObject({
      tenant: "b-com",
    })
    expect(
      (await (await fixture.fetch("//d.com/robots.txt")).text()).endsWith("\nSitemap: https://d.com/sitemap.xml\n"),
    ).toBe(true)
    const sitemap = await (await fixture.fetch("//d.com/sitemap.xml")).text()
    expect(sitemap).toContain("<loc>https://d.com/about</loc>")
    expect(sitemap).not.toContain("example.com")
    const llms = await (await fixture.fetch("//d.com/llms.txt")).text()
    expect(llms.startsWith("# D\n\n> An example site.\n")).toBe(true)
    expect(llms).toMatch(/^- \[About[^\]]*\]\(https:\/\/d\.com\/about\)/m)
    expect(llms).not.toContain("example.com")
  })

  test("an unlisted Host gets the base site and is never written into a URL", async () => {
    for (const path of ["//evil.test/", "//a.com.evil.test/", "//xn--bcher-kva.test/"]) {
      const page = await (await fixture.fetch(path, { headers: html })).text()
      expect(canonical(page), path).toBe("https://example.com/")
      expect(ogImage(page), path).toBe("https://example.com/og.png")
    }
    expect(await (await fixture.fetch("//evil.test/robots.txt")).text()).toContain(
      "Sitemap: https://example.com/sitemap.xml",
    )
    const sitemap = await (await fixture.fetch("//evil.test/sitemap.xml")).text()
    expect(sitemap).toContain("<loc>https://example.com/about</loc>")
    expect(sitemap).not.toContain("evil.test")
    expect(await (await fixture.fetch("//evil.test/llms.txt")).text()).not.toContain("evil.test")
  })

  test("X-Forwarded-Host is ignored without server.trustProxy", async () => {
    const spoofed = await (
      await fixture.fetch("//a.com/", { headers: { ...html, "x-forwarded-host": "b.com" } })
    ).text()
    expect(canonical(spoofed)).toBe("https://a.com/")
    const unlisted = await (
      await fixture.fetch("//evil.test/", { headers: { ...html, "x-forwarded-host": "b.com" } })
    ).text()
    expect(canonical(unlisted)).toBe("https://example.com/")
    expect(
      await (await fixture.fetch("//a.com/robots.txt", { headers: { "x-forwarded-host": "b.com" } })).text(),
    ).toContain("Sitemap: https://a.com/sitemap.xml")
  })
})

describe("tenants behind a trusted proxy", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build({ config: { server: { trustProxy: true, allowedHosts: ["b.com"] } } as never })).fixture
  })
  afterAll(() => fixture.close())

  test("X-Forwarded-Host picks the tenant only when server.allowedHosts lists it", async () => {
    expect(
      canonical(await (await fixture.fetch("/", { headers: { ...html, "x-forwarded-host": "b.com" } })).text()),
    ).toBe("https://b.com/")
    expect(
      canonical(await (await fixture.fetch("/", { headers: { ...html, "x-forwarded-host": "a.com" } })).text()),
    ).toBe("https://example.com/")
    expect(
      canonical(await (await fixture.fetch("/", { headers: { ...html, "x-forwarded-host": "b.com/x" } })).text()),
    ).toBe("https://example.com/")
  })
})

describe("prerendered and isr routes on a server preset", () => {
  let fixture: Fixture
  let logs: string[]
  beforeAll(async () => {
    ;({ fixture, logs } = await build({
      config: { routeRules: { "/about": { prerender: true }, "/blog/a": { isr: 60 } } } as never,
    }))
  })
  afterAll(() => fixture.close())

  test("the build warns once that tenant hosts render the prerendered paths on demand", () => {
    const lines = logs.filter((line) => line.includes("site.tenants:"))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(
      /^\[hamur\] HAMUR_W1199 site\.tenants: \d+ prerendered paths? renders? on demand for a tenant host; the prerendered files carry the base site; see \S+\/errors\/HAMUR_W1199$/,
    )
  })

  test("a prerendered route answers the base host from its file and renders for a tenant host", async () => {
    expect(canonical(await (await fixture.fetch("/about", { headers: html })).text())).toBe("https://example.com/about")
    expect(canonical(await (await fixture.fetch("//d.com/about", { headers: html })).text())).toBe(
      "https://d.com/about",
    )
    const b = await (await fixture.fetch("//b.com/about", { headers: html })).text()
    expect(canonical(b)).toBe("https://b.com/about")
    expect(b).not.toContain("https://example.com")
    expect(canonical(await (await fixture.fetch("//a.com/about", { headers: html })).text())).toBe(
      "https://a.com/about",
    )
  })

  test("an isr route serves its seed to the base host only, and each tenant keeps its own cache entry", async () => {
    expect(canonical(await (await fixture.fetch("/blog/a", { headers: html })).text())).toBe(
      "https://example.com/blog/a",
    )
    for (let round = 0; round < 2; round++) {
      expect(canonical(await (await fixture.fetch("//b.com/blog/a", { headers: html })).text())).toBe(
        "https://b.com/blog/a",
      )
      expect(canonical(await (await fixture.fetch("//a.com/blog/a", { headers: html })).text())).toBe(
        "https://a.com/blog/a",
      )
    }
    expect(canonical(await (await fixture.fetch("/blog/a", { headers: html })).text())).toBe(
      "https://example.com/blog/a",
    )
  })
})

for (const origin of [undefined, "https://example.com"])
  describe(`tenants' cache entries ${origin ? "under HAMUR_ORIGIN" : "without HAMUR_ORIGIN"}`, () => {
    let fixture: Fixture
    beforeAll(async () => {
      const before = process.env.HAMUR_ORIGIN
      if (origin) process.env.HAMUR_ORIGIN = origin
      try {
        fixture = (await build({ config: { routeRules: { "/cached": { cache: { maxAge: 60 } } } } as never })).fixture
      } finally {
        if (before === undefined) delete process.env.HAMUR_ORIGIN
        else process.env.HAMUR_ORIGIN = before
      }
    })
    afterAll(() => fixture.close())

    const cached = async (host: string) => {
      const page = await (await fixture.fetch(`//${host}/cached`, { headers: html })).text()
      return {
        text: /<p>tenant \S+ render \d+<\/p>/.exec(page)?.[0],
        canonical: canonical(page),
        site: payloadSite(page),
      }
    }

    test("one config tenant, two source tenants and the base site keep their own entry, canonical and payload site, and the cached page reads its tenant", async () => {
      const first = {
        a: await cached("a.com"),
        d: await cached("d.com"),
        e: await cached("e.com"),
        base: await cached("example.com"),
      }
      expect(first.a).toEqual({
        text: "<p>tenant a-com render 1</p>",
        canonical: "https://a.com/cached",
        site: expect.objectContaining({ url: "https://a.com", name: "A", tenant: "a-com" }),
      })
      expect(first.d).toEqual({
        text: "<p>tenant d render 2</p>",
        canonical: "https://d.com/cached",
        site: expect.objectContaining({ url: "https://d.com", name: "D", tenant: "d" }),
      })
      expect(first.e).toEqual({
        text: "<p>tenant e render 3</p>",
        canonical: "https://e.com/cached",
        site: expect.objectContaining({ url: "https://e.com", name: "E", tenant: "e" }),
      })
      expect(first.base.text).toBe("<p>tenant base render 4</p>")
      expect(first.base.canonical).toBe("https://example.com/cached")
      expect(first.base.site).toMatchObject({ url: "https://example.com", name: "Example" })
      expect(first.base.site).not.toHaveProperty("tenant")
      expect({
        a: await cached("a.com"),
        d: await cached("d.com"),
        e: await cached("e.com"),
        base: await cached("example.com"),
      }).toEqual(first)
    })

    test("each tenant's sitemap lists its own locs", async () => {
      for (const [host, url] of [
        ["a.com", "https://a.com"],
        ["d.com", "https://d.com"],
        ["e.com", "https://e.com"],
        ["example.com", "https://example.com"],
      ] as const) {
        const sitemap = await (await fixture.fetch(`//${host}/sitemap.xml`)).text()
        expect(sitemap, host).toContain(`<loc>${url}/cached</loc>`)
        expect(
          [...sitemap.matchAll(/<loc>(https:\/\/[^/<]+)/g)].every(([, at]) => at === url),
          host,
        ).toBe(true)
      }
    })
  })

describe("the static preset", () => {
  test("logs once that tenants need a server preset and prerenders every page with the base site", async () => {
    const { fixture, logs } = await build({ preset: "static" })
    try {
      expect(logs.filter((line) => line.includes("site.tenants"))).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2056",
            "site.tenants needs a server preset; the static preset serves every host with site.url",
          ),
      ])
      expect(canonical(await (await fixture.fetch("//b.com/about", { headers: html })).text())).toBe(
        "https://example.com/about",
      )
    } finally {
      await fixture.close()
    }
  })
})
