import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("memo-html")
}, 120_000)
afterAll(() => fixture?.close())

const line = async () => /<p id="line">([^<]*)<\/p>/.exec(await fixture.html("/"))?.[1]

test('a parent and a child load calling getUser() and ctx.fetch("/api/me") run each once per page request, and memo(findUser)(1) twice runs once', async () => {
  expect(await line()).toBe("1 1 1 1 1 1")
  expect(await line()).toBe("2 2 2 2 2 2")
})
