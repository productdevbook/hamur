import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
const read = (file: string) => Bun.file(join(fixture.root, ".output/public", file)).text()

beforeAll(async () => {
  fixture = await buildFixture("i18n-seo-prefix")
}, 60_000)
afterAll(() => fixture.close())

test("index.html is the locale root page and every page lives under its code", async () => {
  const root = await read("index.html")
  expect(root).toContain('http-equiv="refresh"')
  expect(root).toContain("/en")
  const files = (await readdir(join(fixture.root, ".output/public"), { recursive: true })).map((file) =>
    file.split("\\").join("/"),
  )
  for (const file of ["en/index.html", "fr/index.html", "en/about/index.html", "fr/about/index.html"])
    expect(files).toContain(file)
  expect(files).not.toContain("about/index.html")
  expect(await read("en/index.html")).toContain('rel="canonical" href="https://example.com/en"')
})
