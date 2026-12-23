import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("memo-html")
}, 120_000)
afterAll(() => fixture?.close())

const lines = async () => {
  const html = await fixture.html("/")
  return ["layout", "line"].map((id) => new RegExp(`<p id="${id}">([^<]*)</p>`).exec(html)?.[1])
}

test("a layout and a page that read getMe, and getUser itself or through a handler, run each once per page request, and memo(findUser)(1) twice runs once", async () => {
  expect(await lines()).toEqual(["1 1", "1 1 1 1"])
  expect(await lines()).toEqual(["2 2", "2 2 2 2"])
})
