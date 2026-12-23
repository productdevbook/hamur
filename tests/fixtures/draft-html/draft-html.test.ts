import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const SECRET = "fixture-draft-secret-0123456789abcdef"
const KEY = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => (i * 11 + 3) & 0xff)))
const saved = process.env.HAMUR_KEY

let fixture: Fixture

beforeAll(async () => {
  process.env.HAMUR_KEY = KEY
  fixture = await buildFixture("draft-html", { serve: "bun" })
}, 120_000)
afterAll(async () => {
  await fixture?.close()
  if (saved === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = saved
})

async function page(cookie?: string): Promise<{ renders: number; draft: string; cacheControl: string | null }> {
  const response = await fixture.fetch("/blog/a", { headers: { accept: "text/html", ...(cookie ? { cookie } : {}) } })
  const html = await response.text()
  return {
    renders: Number(/<p id="renders">(\d+)<\/p>/.exec(html)?.[1]),
    draft: /<p id="draft">(\w+)<\/p>/.exec(html)?.[1] ?? "",
    cacheControl: response.headers.get("cache-control"),
  }
}

test("an swr page is cached; after GET /api/draft it renders fresh with draft mode on and private, no-store; without the cookie the cached page answers", async () => {
  expect(await page()).toMatchObject({ renders: 1, draft: "false" })
  const cached = await page()
  expect(cached).toMatchObject({ renders: 1, draft: "false" })
  expect(cached.cacheControl).toStartWith("public, s-maxage=3600")

  for (const query of ["?secret=wrong", "?secret=", ""]) {
    const refused = await fixture.fetch(`/api/draft${query}`, { redirect: "manual" })
    expect(refused.status).toBe(401)
    expect(refused.headers.getSetCookie()).toEqual([])
  }

  const enabled = await fixture.fetch(`/api/draft?secret=${SECRET}&to=/blog/a`, { redirect: "manual" })
  expect(enabled.status).toBe(302)
  expect(enabled.headers.get("location")).toBe("/blog/a")
  const line = enabled.headers.getSetCookie().find((entry) => entry.startsWith("__hamur_draft="))!
  expect(line).toContain("HttpOnly")
  expect(line).toContain("Secure")
  expect(line).toContain("SameSite=None")
  expect(line).toContain("Max-Age=86400")
  const cookie = line.split(";")[0]!

  expect(await page(cookie)).toEqual({ renders: 2, draft: "true", cacheControl: "private, no-store" })
  expect(await page(cookie)).toEqual({ renders: 3, draft: "true", cacheControl: "private, no-store" })
  expect(await page()).toMatchObject({ renders: 1, draft: "false" })
  expect(await page(`${cookie.slice(0, -2)}${cookie.endsWith("AA") ? "BA" : "AA"}`)).toMatchObject({
    renders: 1,
    draft: "false",
  })
})
