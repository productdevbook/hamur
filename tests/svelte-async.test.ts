import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "./utils/app.ts"

let app: Fixture

beforeAll(async () => {
  app = await buildFixture("svelte-async")
}, 60_000)

afterAll(() => app.close())

test("a top-level await in markup is in the server HTML", async () => {
  const html = await app.html("/")
  expect(html).toMatch(/id="n"[^>]*>(?:<!--[^>]*-->)*42/)
})

test("Await renders the deferred value on the server, not its fallback", async () => {
  const html = await app.html("/deferred")
  expect(html).toMatch(/id="slow"[^>]*>(?:<!--[^>]*-->)*slow-value/)
  expect(html).not.toContain("waiting")
})
