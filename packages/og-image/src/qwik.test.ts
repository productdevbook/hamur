import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  process.env.HAMUR_OG_SECRET ??= "og-image-fixture-secret-0123456789abcdef"
  fixture = await buildFixture("qwik-modules")
}, 300_000)

afterAll(() => fixture?.close())

const page = async (path: string) =>
  (await (await fixture.fetch(path, { headers: { accept: "text/html" } })).text()).replace(/<!--[\s\S]*?-->/g, "")

test("defineOgImage writes og:image, and the .tsx template of app/og renders as well-formed XHTML", async () => {
  const html = await page("/other")
  const url = /<meta[^>]* property="og:image" content="([^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&")
  expect(url).toStartWith("https://example.com/_hamur/og/other.")
  const image = await fixture.fetch(new URL(url!).pathname + new URL(url!).search)
  expect(image.status).toBe(200)
  const svg = await image.text()
  expect(svg).toContain("A &lt;b&gt;")
  expect(svg).not.toMatch(/\sq:[a-z]|hamur-component|<script/)
})
