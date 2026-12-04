import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const calls = () => ((globalThis as { __i18nRemoteCalls?: Record<string, number> }).__i18nRemoteCalls ??= {})

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("i18n-remote")
})
afterAll(() => fixture.close())

describe("run-time catalogs", () => {
  test("a key only the catalog has renders on the server for /fr, and the catalog wins over the file key by key", async () => {
    const html = await fixture.html("/fr")
    expect(html).toContain('<p id="promo">Offre du jour</p>')
    expect(html).toContain("<h1>Accueil du CMS</h1>")
    expect(await fixture.html("/")).toContain('<p id="promo">Deal of the day</p>')
  })

  test("the head preloads the page locale's run-time catalog at the version the payload carries", async () => {
    const html = await fixture.html("/fr")
    const found = /<link\b[^>]*href="\/_hamur\/i18n\/fr\?v=(\d+)"[^>]*>/.exec(html)
    expect(found).not.toBeNull()
    const [link, version] = [found![0], found![1]!]
    expect(html).toContain("i18nCatalog")
    expect(html.slice(html.indexOf("i18nCatalog"))).toContain(version)
    expect(link).toContain('rel="preload"')
    expect(link).toContain('as="fetch"')
    expect(link).toContain("crossorigin")
  })

  test("GET /_hamur/i18n/<code> answers the run-time messages with Cache-Control public, max-age=<ttl>; an unknown code is 404 and POST 405", async () => {
    const response = await fixture.fetch("/_hamur/i18n/fr")
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("public, max-age=300")
    expect(response.headers.get("content-type")).toStartWith("application/json")
    expect(await response.json()).toEqual({ "home.title": "Accueil du CMS", "promo.title": "Offre du jour" })
    expect((await fixture.fetch("/_hamur/i18n/xx")).status).toBe(404)
    const post = await fixture.fetch("/_hamur/i18n/fr", { method: "POST" })
    expect(post.status).toBe(405)
    expect(post.headers.get("allow")).toBe("GET, HEAD")
  })

  test("concurrent requests for one locale share one load", async () => {
    const answers = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        index % 2 ? fixture.fetch("/_hamur/i18n/de") : fixture.fetch("/de", { headers: { accept: "text/html" } }),
      ),
    )
    expect(answers.map((answer) => answer.status)).toEqual(Array(8).fill(200))
    expect(await answers[1]!.json()).toEqual({ "promo.title": "Angebot des Tages" })
    expect(await answers[0]!.text()).toContain('<p id="promo">Angebot des Tages</p>')
    expect(calls().de).toBe(1)
  })

  test("a failing load logs once per ttl and the file catalogs answer", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const first = await fixture.html("/es")
      const second = await fixture.html("/es")
      for (const html of [first, second]) {
        expect(html).toContain("<h1>Inicio</h1>")
        expect(html).toContain('<p id="promo">Oferta del archivo</p>')
      }
      const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("catalog load"))
      expect(lines).toEqual(['[hamur] i18n: catalog load("es") failed: CMS is down; the file catalogs answer'])
      expect(calls().es).toBe(1)
      const answer = await fixture.fetch("/_hamur/i18n/es")
      expect(answer.headers.get("cache-control")).toBe("no-store")
      expect(await answer.json()).toEqual({})
    } finally {
      warn.mockRestore()
    }
  })
})

test("the static preset is a build error", async () => {
  await expect(buildFixture("i18n-remote", { preset: "static" })).rejects.toThrow(
    "i18n.catalog needs a server preset (static has no server to load the catalog)",
  )
}, 60_000)
