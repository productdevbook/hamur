import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("basic-react")
})

afterAll(() => fixture.close())

test("/ renders the home page with a Link", async () => {
  const response = await fixture.fetch("/")
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain("<h1>Home</h1>")
  expect(html).toContain("Route <!-- -->/")
  expect(html).toContain('<a href="/about" data-hamur-prefetch="hover visible tap">About</a>')
})

test("/about renders the about page with a replace Link", async () => {
  const response = await fixture.fetch("/about")
  expect(response.status).toBe(200)
  const html = await fixture.html("/about")
  expect(html).toContain("<h1>About</h1>")
  expect(html).toContain("Route <!-- -->/about")
  expect(html).toContain('<a href="/" data-hamur-prefetch="hover visible tap" data-hamur-replace="">Home</a>')
})

test("the document carries the payload and the client entry", async () => {
  const html = await fixture.html("/about")
  expect(html).toContain('<div id="__hamur"><main>')
  expect(html).toContain('id="__hamur_payload"')
  expect(html).toMatch(/<script type="module" src="\/_hamur\/[0-9a-f]{16}\.js" fetchpriority="low"><\/script>/)
})

test("the build lives in a temp dir, not in the fixture", async () => {
  expect(fixture.root).not.toContain("tests/fixtures")
  expect(await Bun.file(`${import.meta.dir}/.output/hamur.json`).exists()).toBe(false)
})

test("static assets are served by the built handler", async () => {
  const entry = (await fixture.html("/")).match(/src="(\/_hamur\/[0-9a-f]{16}\.js)"/)![1]!
  const response = await fixture.fetch(entry)
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toContain("javascript")
})

test("the scripts / loads at start, the entry and its modulepreloads, stay within 175500 bytes gzip", async () => {
  const html = await fixture.html("/")
  const urls = new Set(
    [
      ...html.matchAll(/<(?:script type="module" src|link rel="modulepreload" href)="(\/_hamur\/[0-9a-f]{16}\.js)"/g),
    ].map((match) => match[1]!),
  )
  let gzip = 0
  for (const url of urls) gzip += Bun.gzipSync(await (await fixture.fetch(url)).bytes()).length
  console.log(`basic-react start scripts: ${urls.size} files, ${gzip} B gzip`)
  expect(urls.size).toBeGreaterThan(1)
  expect(gzip).toBeLessThanOrEqual(175500)
})
