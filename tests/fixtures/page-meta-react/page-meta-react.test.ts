import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("page-meta-react")
})

afterAll(() => fixture.close())

const metaOf = (html: string) => JSON.parse(html.match(/<p id="meta">(.*?)<\/p>/)![1]!.replace(/&quot;/g, '"'))

test("the server reads the page's meta export into route.meta", async () => {
  expect(metaOf(await fixture.html("/"))).toEqual({ layout: false, section: "home", ssr: true })
  expect(metaOf(await fixture.html("/guide/intro"))).toEqual({ section: "guide" })
})

test("a page without a meta export has an empty route.meta", async () => {
  expect(metaOf(await fixture.html("/plain"))).toEqual({})
})

test("meta.ssr false answers the shell without rendering the page", async () => {
  const html = await fixture.html("/shell")
  expect(html).toContain('<div id="__hamur"></div>')
  expect(html).not.toContain("Shell only on the client")
})

test("meta stays a named export of the page's client chunk", async () => {
  const dir = join(fixture.root, ".output/public/_hamur")
  const files = (await readdir(dir)).filter((file) => file.endsWith(".js"))
  const texts = await Promise.all(files.map((file) => Bun.file(join(dir, file)).text()))
  const text = texts.find((source) => source.includes("Guide intro"))!
  const name = text.match(/export\s*\{[^}]*?\b(\w+) as meta\b/)?.[1] ?? "meta"
  expect(text).toMatch(new RegExp(`\\b${name}\\s*=\\s*\\{section:"guide"\\}`))
})

test("meta.head sets <html lang> and the title on the server render", async () => {
  const html = await fixture.html("/tr")
  expect(html).toMatch(/<html[^>]*\blang="tr"/)
  expect(html).toContain("<title")
  expect(html).toContain("Merhaba")
})

test("meta.head reaches the shell of a page with ssr false", async () => {
  const html = await fixture.html("/tr-shell")
  expect(html).toMatch(/<html[^>]*\blang="tr"/)
  expect(html).toContain("Kabuk</title>")
  expect(html).not.toContain("<h1>Kabuk</h1>")
})

test("a page without meta.head leaves <html> without the lang of another page", async () => {
  expect(await fixture.html("/plain")).not.toMatch(/<html[^>]*\blang="tr"/)
})

test("meta.alias serves the page at its file path and each alias under one name", async () => {
  for (const path of ["/aliased", "/a", "/b"]) {
    const html = await fixture.html(path)
    expect(html).toContain("Aliased page")
    expect(html).toContain('<p id="route">aliased</p>')
  }
})

test("meta.redirect answers 307 without importing the page module", async () => {
  const response = await fixture.fetch("/old", { redirect: "manual" })
  expect(response.status).toBe(307)
  expect(response.headers.get("location")).toBe("/x")
  expect((globalThis as { hamurOldPageImported?: boolean }).hamurOldPageImported).toBeUndefined()
})

test("meta.path replaces the file path, and typegen lists the route under it", async () => {
  expect(await fixture.html("/p/7")).toMatch(/Item (<!-- -->)?7/)
  expect((await fixture.fetch("/item", { headers: { accept: "text/html" } })).status).toBe(404)
  const routes = await Bun.file(join(fixture.root, ".hamur/types/routes.d.ts")).text()
  expect(routes).toContain('"item": { id: string }')
  expect(routes).toContain('"item": `/p/${string}`')
  expect(routes).toContain('"aliased": `/aliased` | `/a` | `/b`')
})

test("meta.props passes the params to the page component as props", async () => {
  expect(await fixture.html("/greet/ada")).toMatch(/Hello (<!-- -->)?ada/)
})

test("meta.rules swr gives /news the cache-control of a config rule with the same swr", async () => {
  const fromPage = (await fixture.fetch("/news", { headers: { accept: "text/html" } })).headers.get("cache-control")
  expect(fromPage).toContain("stale-while-revalidate")
  const configured = await buildFixture("page-meta-react", {
    config: { routeRules: { "/news": { swr: 60 } } },
    prepare: (root) =>
      Bun.write(join(root, "app/pages/news.tsx"), `export default function News() { return <h1>News</h1>; }`).then(
        () => undefined,
      ),
  })
  try {
    expect((await configured.fetch("/news", { headers: { accept: "text/html" } })).headers.get("cache-control")).toBe(
      fromPage,
    )
  } finally {
    await configured.close()
  }
})
