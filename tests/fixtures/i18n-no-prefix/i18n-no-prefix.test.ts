import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const html = { accept: "text/html" }

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("i18n-no-prefix")
})
afterAll(() => fixture.close())

const page = async (path: string, headers: Record<string, string> = {}) => {
  const response = await fixture.fetch(path, { headers: { ...html, ...headers } })
  return { response, text: await response.text() }
}

describe("the locale from the request", () => {
  test('GET /about with Accept-Language fr renders French with <html lang="fr-FR">, and its loader sees fr', async () => {
    const { response, text } = await page("/about", { "accept-language": "fr" })
    expect(response.status).toBe(200)
    expect(text).toContain('<html lang="fr-FR"')
    expect(text).toContain("<h1>À propos</h1>")
    expect(text).toContain("<p>fr</p>")
    const vary = response.headers.get("vary") ?? ""
    expect(vary).toContain("Cookie")
    expect(vary).toContain("Accept-Language")
  })

  test("the cookie hamur_locale=en wins over Accept-Language, and ?locale=fr over the cookie", async () => {
    const english = await page("/about", { cookie: "hamur_locale=en", "accept-language": "fr" })
    expect(english.text).toContain('<html lang="en"')
    expect(english.text).toContain("<h1>About</h1>")
    expect(english.text).toContain("<p>en</p>")
    const query = await page("/about?locale=fr", { cookie: "hamur_locale=en" })
    expect(query.text).toContain("<h1>À propos</h1>")
    expect(query.text).toContain("<p>fr</p>")
  })

  test("no header renders the default locale", async () => {
    const { text } = await page("/")
    expect(text).toContain('<html lang="en"')
    expect(text).toContain("<h1>Home</h1>")
  })
})

describe("head", () => {
  test("og:locale follows the request; no hreflang and no og:locale:alternate; the canonical is the one URL", async () => {
    const { text } = await page("/about", { "accept-language": "fr" })
    expect(text).toContain('property="og:locale" content="fr_FR"')
    expect(text).not.toContain("og:locale:alternate")
    expect(text).not.toContain("hreflang")
    expect(text).toMatch(/rel="canonical"[^>]*href="https:\/\/k54\.test\/about"/)
  })
})

describe("route-rule cache", () => {
  const varies = (response: Response) => {
    const vary = response.headers.get("vary") ?? ""
    return vary.includes("Cookie") && vary.includes("Accept-Language")
  }

  test("a swr page keeps one entry per locale, a second round is a HIT, and every answer is private and varies", async () => {
    for (const [round, status] of [
      [1, "MISS"],
      [2, "HIT"],
    ] as const) {
      const fr = await page("/cached", { "accept-language": "fr" })
      expect([
        round,
        fr.response.headers.get("x-hamur-cache"),
        fr.text.includes("<h1>À propos</h1>"),
        fr.text.includes("<p>fr</p>"),
        fr.text.includes('<html lang="fr-FR"'),
      ]).toEqual([round, status, true, true, true])
      const en = await page("/cached", { cookie: "hamur_locale=en" })
      expect([
        round,
        en.response.headers.get("x-hamur-cache"),
        en.text.includes("<h1>About</h1>"),
        en.text.includes("<p>en</p>"),
      ]).toEqual([round, status, true, true])
      for (const answer of [fr.response, en.response])
        expect([round, varies(answer), answer.headers.get("cache-control")]).toEqual([round, true, "private"])
    }
  })

  test("a 304 of a cached page varies too", async () => {
    const { response } = await page("/cached", { "accept-language": "fr" })
    const etag = response.headers.get("etag")
    expect(etag).not.toBeNull()
    const again = await fixture.fetch("/cached", {
      headers: { ...html, "accept-language": "fr", "if-none-match": etag! },
    })
    expect(again.status).toBe(304)
    expect(varies(again)).toBe(true)
  })

  test("a rule's headers.vary joins the door's Vary", async () => {
    const { response } = await page("/about", { "accept-language": "fr" })
    const vary = response.headers.get("vary") ?? ""
    for (const name of ["Cookie", "Accept-Language", "X-Theme"]) expect(vary).toContain(name)
  })
})

describe("prerender", () => {
  test("a page with prerender: true is not written on a server preset, so a French visitor gets French", async () => {
    const { response, text } = await page("/", { "accept-language": "fr" })
    expect(text).toContain('<html lang="fr-FR"')
    expect(text).toContain("<h1>Accueil</h1>")
    expect(response.headers.get("vary") ?? "").toContain("Accept-Language")
    expect(await Bun.file(join(fixture.root, ".output/public/index.html")).exists()).toBe(false)
  })
})

describe("types", () => {
  test("HamurRoutes lists no ___<code> name and i18n.d.ts is as committed", async () => {
    const routes = await Bun.file(join(fixture.root, "generated/types/routes.d.ts")).text()
    expect(routes).toContain('"about": {};')
    expect(routes).not.toContain("___")
    const committed = await Bun.file(join(import.meta.dir, "generated/types/i18n.d.ts")).text()
    expect(await Bun.file(join(fixture.root, "generated/types/i18n.d.ts")).text()).toBe(committed)
  })
})
