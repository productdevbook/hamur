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

test("Icon draws an <svg> from the collection, or a <span> with one rule in the head", async () => {
  const html = await page("/parts")
  expect(html).toMatch(/<svg[^>]* data-hamur-icon="test:dot"[^>]*><circle[^>]* r="6"/)
  expect(html).toMatch(/<span[^>]* class="i-test:dot"/)
  expect(html).toMatch(/<style[^>]*>[^<]*\.i-test\\:dot/)
})

test("customize$ rewrites the body and class goes on the <svg>", async () => {
  expect(await page("/parts")).toMatch(/<svg[^>]* class="small"[^>]*><circle[^>]* r="3"/)
})
