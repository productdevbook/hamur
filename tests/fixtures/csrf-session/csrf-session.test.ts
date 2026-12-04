import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
let server: ReturnType<typeof Bun.serve>
let base: string

beforeAll(async () => {
  fixture = await buildFixture("csrf-session")
  const app = (await import(join(fixture.root, ".output/server/index.mjs"))).default
  server = Bun.serve({ ...app, port: 0 })
  base = `http://localhost:${server.port}`
})

afterAll(async () => {
  server?.stop(true)
  await fixture?.close()
})

const pairs = (response: Response) => response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]!)

function jar(...lists: string[][]): string {
  const cookies = new Map<string, string>()
  for (const list of lists) for (const pair of list) cookies.set(pair.slice(0, pair.indexOf("=")), pair)
  return [...cookies.values()].join("; ")
}

async function visit(cookie?: string): Promise<{ token: string; cookies: string[] }> {
  const response = await fetch(`${base}/form`, { headers: cookie ? { cookie } : {} })
  expect(response.status).toBe(200)
  const token = (await response.text()).match(/name="_csrf" value="([^"]+)"/)![1]!
  return { token, cookies: pairs(response) }
}

const post = (cookie: string, token: string) =>
  fetch(`${base}/form`, {
    method: "POST",
    headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
    body: `_csrf=${encodeURIComponent(token)}`,
  })

test("a first visit with no cookies renders a form whose token submits", async () => {
  const first = await visit()
  expect(first.cookies.some((pair) => pair.startsWith("__Host-hamur-session="))).toBe(true)
  const response = await post(jar(first.cookies), first.token)
  expect(response.status).toBe(200)
  expect((await response.json()).ok).toBe(true)
})

test("a visit with an existing session renders a form whose token submits", async () => {
  const first = await visit()
  const session = first.cookies.filter((pair) => pair.startsWith("__Host-hamur-session="))
  const again = await visit(jar(session))
  const response = await post(jar(session, again.cookies), again.token)
  expect(response.status).toBe(200)
})

test("session A's token with session B's cookies is 403", async () => {
  const a = await visit()
  const b = await visit()
  expect((await post(jar(b.cookies), a.token)).status).toBe(403)
  const bSession = b.cookies.filter((pair) => pair.startsWith("__Host-hamur-session="))
  expect((await post(jar(a.cookies, bSession), a.token)).status).toBe(403)
})
