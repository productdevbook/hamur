import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("search-codec-html")
})

afterAll(async () => {
  await fixture?.close()
})

test("the server reads the search through app/search.ts and writes a Link query with it", async () => {
  const q = encodeURIComponent(JSON.stringify({ view: "grid", page: 4 }))
  const html = await fixture.html(`/list?q=${q}`)
  expect(html).toContain('<pre>{"view":"grid","page":4}</pre>')
  expect(html).toContain(`href="/list?q=${encodeURIComponent(JSON.stringify({ view: "grid", page: 2 }))}"`)
})
