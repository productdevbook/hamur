import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const TOKEN = "fixture-revalidate-token-0123456789abcdef"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("revalidate-html", { serve: "bun" })
}, 120_000)
afterAll(() => fixture?.close())

const renders = async () => Number(/<p id="renders">(\d+)<\/p>/.exec(await fixture.html("/blog/a"))?.[1])

const revalidate = (token: string, body: unknown) =>
  fixture.fetch("/_hamur/revalidate", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  })

test('a wrong token gives 401; the right token with paths: ["/blog/a"] gives 200 and the next GET /blog/a renders again', async () => {
  expect(await renders()).toBe(1)
  expect(await renders()).toBe(1)

  const refused = await revalidate(TOKEN.replace(/f$/, "e"), { paths: ["/blog/a"] })
  expect(refused.status).toBe(401)
  expect(refused.headers.get("www-authenticate")).toBe("Bearer")
  expect(await refused.json()).toEqual({ error: "Unauthorized" })
  expect(await renders()).toBe(1)

  const before = Date.now()
  const done = await revalidate(TOKEN, { paths: ["/blog/a"] })
  expect(done.status).toBe(200)
  const body = (await done.json()) as { revalidated: boolean; now: number }
  expect(body.revalidated).toBe(true)
  expect(body.now).toBeGreaterThanOrEqual(before)
  expect(await renders()).toBe(2)
  expect(await renders()).toBe(2)
})
