import { join } from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/items": `export default (event) => { event.response.headers.set("x-total", "3"); return { items: [] }; };`,
}

const config = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: { "/api/**": { cors: { origin: [/^https:\\/\\/([a-z0-9-]+\\.)?example\\.com$/, "https://app.test"], credentials: true, exposeHeaders: ["X-Total"], preflight: { status: 200 } } } } }));`

const running: Array<{ app?: FakeApp; served?: ServedOutput }> = []
afterAll(async () => {
  for (const { app, served } of running) {
    await served?.stop()
    await app?.cleanup()
  }
})

for (const runtime of ["bun", "node"] as const) {
  describe(`a cors rule with a RegExp origin on the ${runtime} preset run by ${runtime}`, () => {
    const state: { app?: FakeApp; served?: ServedOutput } = {}
    running.push(state)
    let served: ServedOutput

    test("builds with the RegExp in the server entry and serves", async () => {
      state.app = await createApp(files, config(runtime))
      await build(await createContext({ rootDir: state.app.root }))
      served = state.served = await serveOutput(state.app.root, runtime)
    })

    test("the RegExp matches a subdomain and the apex, not a look-alike; the answer exposes X-Total", async () => {
      const get = (origin: string) =>
        fetch(`${served.origin}/api/items`, { headers: { origin, accept: "application/json" } })
      const allowed = await get("https://a.example.com")
      expect([
        allowed.status,
        allowed.headers.get("access-control-allow-origin"),
        allowed.headers.get("access-control-allow-credentials"),
        allowed.headers.get("access-control-expose-headers"),
      ]).toEqual([200, "https://a.example.com", "true", "X-Total"])
      expect((await get("https://example.com")).headers.get("access-control-allow-origin")).toBe("https://example.com")
      expect((await get("https://app.test")).headers.get("access-control-allow-origin")).toBe("https://app.test")
      for (const origin of ["https://evilexample.com", "https://example.com.evil", "http://a.example.com"]) {
        const refused = await get(origin)
        expect([
          origin,
          refused.headers.get("access-control-allow-origin"),
          refused.headers.get("access-control-expose-headers"),
        ]).toEqual([origin, null, null])
      }
    })

    test("a preflight answers preflight.status 200", async () => {
      const answer = await fetch(`${served.origin}/api/items`, {
        method: "OPTIONS",
        headers: { origin: "https://a.example.com", "access-control-request-method": "PUT" },
      })
      expect([answer.status, answer.headers.get("access-control-allow-origin")]).toEqual([200, "https://a.example.com"])
    })
  })
}
