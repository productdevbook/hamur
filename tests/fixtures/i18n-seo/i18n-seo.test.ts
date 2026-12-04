import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
const read = (file: string) => Bun.file(join(fixture.root, ".output/public", file)).text()

beforeAll(async () => {
  fixture = await buildFixture("i18n-seo")
}, 60_000)
afterAll(() => fixture.close())

const PAGES: Record<string, string> = {
  "index.html": "/",
  "fr/index.html": "/fr",
  "ar/index.html": "/ar",
  "about/index.html": "/about",
  "fr/a-propos/index.html": "/fr/a-propos",
  "ar/hawl/index.html": "/ar/hawl",
  "posts/1/index.html": "/posts/1",
  "fr/posts/1/index.html": "/fr/posts/1",
  "ar/posts/1/index.html": "/ar/posts/1",
}

test("every seeded page exists in every locale", async () => {
  const files = (await readdir(join(fixture.root, ".output/public"), { recursive: true })).map((file) =>
    file.split("\\").join("/"),
  )
  for (const file of Object.keys(PAGES)) expect(files).toContain(file)
  expect(files).not.toContain("fr/feed.xml")
  expect(files).not.toContain("fr/feed.xml/index.html")
  expect(files).toContain("feed.xml")
})

test("the root is the English page, with no redirect", async () => {
  const page = await read("index.html")
  expect(page).toContain("<h1>Home</h1>")
  expect(page).not.toContain('http-equiv="refresh"')
})

test("every written page carries the reciprocal hreflang set", async () => {
  const sets = new Map<string, string[]>([
    ["", ["/", "/fr", "/ar"]],
    ["about", ["/about", "/fr/a-propos", "/ar/hawl"]],
    ["posts", ["/posts/1", "/fr/posts/1", "/ar/posts/1"]],
  ])
  const tagsOf = (page: string) =>
    [...page.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`).sort()
  for (const [file, path] of Object.entries(PAGES)) {
    const [en, fr, ar] = [...sets.values()].find((set) => set.includes(path))!
    const url = (p: string) => `https://example.com${p === "/" ? "/" : p}`
    const page = await read(file)
    expect(tagsOf(page)).toEqual(
      [`ar-EG ${url(ar!)}`, `en ${url(en!)}`, `fr-FR ${url(fr!)}`, `x-default ${url(en!)}`].sort(),
    )
    expect(page).toContain(`rel="canonical" href="${url(path)}"`)
    expect(page).toContain(`<html lang="${path.startsWith("/fr") ? "fr-FR" : path.startsWith("/ar") ? "ar-EG" : "en"}"`)
  }
  expect(await read("ar/index.html")).toContain('dir="rtl"')
  expect(await read("fr/a-propos/index.html")).toContain('<meta property="og:locale" content="fr_FR"')
})
