import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { buildFixture, type Fixture, type FixtureOptions } from "./utils/app.ts"
import { findWorkerd } from "./utils/workerd.ts"

const RUNS: Array<{ label: string; options: FixtureOptions }> = [
  { label: "bun", options: { serve: "bun" } },
  { label: "node", options: { preset: "node", serve: "node" } },
]
if (findWorkerd()) RUNS.push({ label: "workerd", options: { preset: "cloudflare", serve: "workerd" } })
else test.skip("workerd not found; skipping (CI installs it)", () => {})

const PRIVATE = "private, no-store"
const OWN = ["cache-control", "cdn-cache-control", "etag", "last-modified"]

for (const { label, options } of RUNS)
  for (const asyncContext of [true, false])
    describe(`what a read writes on the answer, on ${label} with server.asyncContext ${asyncContext}`, () => {
      let app: Fixture
      beforeAll(async () => {
        app = await buildFixture("read-headers-html", { ...options, config: { server: { asyncContext } } })
      }, 120_000)
      afterAll(() => app?.close())

      const ask = (path: string, user?: string, headers: Record<string, string> = {}) =>
        app.fetch(path, {
          headers: { accept: "text/html", ...(user === undefined ? {} : { "x-user": user }), ...headers },
          redirect: "manual",
        })

      test("the max-age and the etag of a handler do not reach the page of a visitor, nor a redirect", async () => {
        for (const user of ["ada", "eve"]) {
          const response = await ask("/posts", user, { "if-none-match": '"posts"' })
          expect(response.status).toBe(200)
          expect(await response.text()).toContain(`Signed in as ${user}`)
          const moved = await ask("/away", user)
          expect([moved.status, moved.headers.get("location")]).toEqual([302, `/home?user=${user}`])
          for (const { headers } of [response, moved]) {
            expect(OWN.filter((name) => headers.has(name))).toEqual([])
            expect(headers.get("x-total")).toBe("2")
          }
        }
      })

      test("a private of a read wins over a max-age of another, of the component and of a route rule", async () => {
        for (const path of ["/hidden", "/ruled"])
          for (const user of ["ada", "eve"]) {
            const response = await ask(path, user)
            expect(await response.text()).toContain(`Signed in as ${user}`)
            expect([response.headers.get("cache-control"), response.headers.has("cdn-cache-control")]).toEqual([
              PRIVATE,
              false,
            ])
            expect(response.headers.get("set-cookie")).toContain(`seen=${user}`)
          }
      })

      test("what a lazy read writes after the headers left is lost", async () => {
        const response = await ask("/late")
        expect(await response.text()).toContain("the late value")
        expect([response.headers.get("cache-control"), response.headers.has("set-cookie")]).toEqual([
          "public, max-age=60",
          false,
        ])
      })
    })
