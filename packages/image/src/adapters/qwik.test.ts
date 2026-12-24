import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../../../tests/utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  process.env.HAMUR_OG_SECRET ??= "og-image-fixture-secret-0123456789abcdef"
  fixture = await buildFixture("qwik-modules")
}, 300_000)

afterAll(() => fixture?.close())

const page = async (path: string) =>
  (await (await fixture.fetch(path, { headers: { accept: "text/html" } })).text()).replace(/<!--[\s\S]*?-->/g, "")

const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? []

test("Img renders the <img> of getSizes with no listener, and preload adds its link", async () => {
  const html = await page("/parts")
  const img = tags(html, "img")[0]!
  expect(img).toMatch(/srcset="\/_hamur\/image\/[^"]+ 1w/)
  expect(img).toContain('loading="eager"')
  expect(img).toContain('fetchpriority="high"')
  expect(img).not.toContain("q-e:")
  expect(tags(html, "link").some((link) => link.includes('rel="preload"') && link.includes('as="image"'))).toBe(true)
})

test("Picture renders its <source> and the <img> in a <picture>", async () => {
  const html = await page("/parts")
  expect(html).toMatch(/<picture[^>]*><source[^>]* type="image\/webp"[^>]*><img[^>]* alt="picture"/)
})

test("a custom render writes its own markup, whose <img> listens for the load", async () => {
  const html = await page("/parts")
  expect(html).toContain('data-loaded="false"')
  expect(tags(html, "img").at(-1)).toContain("q-e:load=")
})

test("a placeholder paints the background of the <img> until it loads", async () => {
  const img = tags(await page("/"), "img")[1]!
  expect(img).toContain("background-image:")
  expect(img).toContain("q-e:load=")
  expect(img).toContain("q-e:qvisible=")
})
