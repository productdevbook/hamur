import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let site: Fixture

beforeAll(async () => {
  site = await buildFixture("load-files")
})

afterAll(() => site?.close())

test("the page's parent() gets the value of the layout's .load.ts in the document", async () => {
  expect(await site.html("/")).toMatch(/<h1>ada \d+ server<\/h1>/)
})
