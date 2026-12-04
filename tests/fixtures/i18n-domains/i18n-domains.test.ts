import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const html = { accept: "text/html" }

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("i18n-domains")
}, 60_000)
afterAll(() => fixture.close())

const page = async (url: string, headers: Record<string, string> = {}) => {
  const response = await fixture.fetch(url, { headers: { ...html, ...headers }, redirect: "manual" })
  return { response, text: await response.text() }
}

describe("the locale of the host", () => {
  test("GET /a-propos on example.fr renders French with no prefix", async () => {
    const { response, text } = await page("https://example.fr/a-propos")
    expect(response.status).toBe(200)
    expect(text).toContain('<html lang="fr-FR"')
    expect(text).toContain("<h1>À propos</h1>")
  })

  test("GET /about on example.com renders English", async () => {
    const { response, text } = await page("https://example.com/about", {
      "accept-language": "fr",
      cookie: "hamur_locale=fr",
    })
    expect(response.status).toBe(200)
    expect(text).toContain('<html lang="en"')
    expect(text).toContain("<h1>About</h1>")
  })

  test("a host no domain names renders the default locale, whatever ?locale, the cookie and Accept-Language say", async () => {
    const { response, text } = await page("https://unknown.test/about?locale=fr", {
      "accept-language": "fr",
      cookie: "hamur_locale=fr",
    })
    expect(response.status).toBe(200)
    expect(text).toContain('<html lang="en"')
    expect(text).toContain("<h1>About</h1>")
  })

  test("an answer the host decides carries no Vary: Cookie, Accept-Language", async () => {
    const { response } = await page("https://example.fr/a-propos")
    const vary = response.headers.get("vary") ?? ""
    expect(vary).not.toContain("Cookie")
    expect(vary).not.toContain("Accept-Language")
  })

  test("an X-Forwarded-Host is ignored without server.trustProxy", async () => {
    const { response, text } = await page("http://localhost/a-propos", { "x-forwarded-host": "example.fr" })
    expect(response.status).toBe(404)
    expect(text).toContain("<h1>Page not found</h1>")
  })
})

describe("routes on a host", () => {
  test("another locale's copy answers 404, with the error page in the host's locale", async () => {
    const { response, text } = await page("https://example.com/a-propos")
    expect(response.status).toBe(404)
    expect(text).toContain("<h1>Page not found</h1>")
  })

  test("an original whose host locale has a localized path answers 301 to it, query kept", async () => {
    const { response } = await page("https://example.fr/about?x=1&y=2")
    expect(response.status).toBe(301)
    const location = new URL(response.headers.get("location") ?? "", "https://example.fr")
    expect(location.pathname + location.search).toBe("/a-propos?x=1&y=2")
  })

  test("a page whose path is the same in every locale renders on each host in its locale", async () => {
    const french = await page("https://example.fr/")
    expect([french.response.status, french.text.includes("<h1>Accueil</h1>")]).toEqual([200, true])
    const english = await page("https://example.com/")
    expect([english.response.status, english.text.includes("<h1>Home</h1>")]).toEqual([200, true])
  })
})

describe("paths and head", () => {
  test("switchLocalePath to the other locale is absolute on its domain; a path in the host's locale stays relative", async () => {
    const { text } = await page("https://example.fr/a-propos")
    expect(text).toContain('href="https://example.com/about"')
    expect(text).toContain('href="/a-propos"')
    expect(text).toContain('id="home" href="/"')
  })

  test("hreflang and canonical use each locale's domain", async () => {
    const { text } = await page("https://example.fr/a-propos")
    expect(text).toMatch(
      /hreflang="en"[^>]*href="https:\/\/example\.com\/about"|href="https:\/\/example\.com\/about"[^>]*hreflang="en"/,
    )
    expect(text).toMatch(
      /hreflang="fr-FR"[^>]*href="https:\/\/example\.fr\/a-propos"|href="https:\/\/example\.fr\/a-propos"[^>]*hreflang="fr-FR"/,
    )
    expect(text).toMatch(/rel="canonical"[^>]*href="https:\/\/example\.fr\/a-propos"/)
  })
})

describe("route-rule cache", () => {
  test("one path on two hosts keeps one entry per host, each a HIT on the second round in its own locale", async () => {
    for (const [round, status] of [
      [1, "MISS"],
      [2, "HIT"],
    ] as const) {
      const fr = await page("https://example.fr/cached")
      expect([
        round,
        fr.response.headers.get("x-hamur-cache"),
        fr.text.includes("<h1>À propos</h1>"),
        fr.text.includes("<p>fr</p>"),
      ]).toEqual([round, status, true, true])
      const en = await page("https://example.com/cached")
      expect([
        round,
        en.response.headers.get("x-hamur-cache"),
        en.text.includes("<h1>About</h1>"),
        en.text.includes("<p>en</p>"),
      ]).toEqual([round, status, true, true])
    }
  })
})

describe("isr", () => {
  test("an isr path writes no seed, so each host renders its own locale", async () => {
    expect(await Bun.file(join(fixture.root, ".output/public/index.html")).exists()).toBe(false)
    expect(existsSync(join(fixture.root, ".output/server/isr"))).toBe(false)
    expect((await page("https://example.fr/")).text).toContain("<h1>Accueil</h1>")
    expect((await page("https://example.com/")).text).toContain("<h1>Home</h1>")
  })
})

describe("server.trustProxy", () => {
  let trusted: Fixture
  beforeAll(async () => {
    trusted = await buildFixture("i18n-domains", { config: { server: { trustProxy: true } } })
  }, 60_000)
  afterAll(() => trusted.close())

  test("with trustProxy an X-Forwarded-Host picks the locale", async () => {
    const response = await trusted.fetch("http://localhost/a-propos", {
      headers: { ...html, "x-forwarded-host": "example.fr" },
    })
    expect(response.status).toBe(200)
    const text = await response.text()
    expect(text).toContain('<html lang="fr-FR"')
    expect(text).toContain("<h1>À propos</h1>")
  })
})

test("an isr rule on the vercel preset is a build error, since its ISR cache keys on the path", async () => {
  await expect(buildFixture("i18n-domains", { preset: "vercel" })).rejects.toThrow(
    'i18n: locales[].domain cannot be used with an isr route rule on the vercel preset ("/"); its ISR cache keys on the path, not the host',
  )
}, 60_000)

test("app.origin is a build error", async () => {
  await expect(buildFixture("i18n-domains", { config: { app: { origin: "https://example.com" } } })).rejects.toThrow(
    "i18n: locales[].domain cannot be used with app.origin, which gives every request one host",
  )
}, 60_000)

test("the static preset is a build error", async () => {
  await expect(buildFixture("i18n-domains", { preset: "static" })).rejects.toThrow(
    "i18n: locales[].domain needs a server preset (static serves one host)",
  )
}, 60_000)
