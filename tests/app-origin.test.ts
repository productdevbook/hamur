import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const ORIGIN = "https://example.com"
const FORM = { "content-type": "application/x-www-form-urlencoded" }

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

function files(): Record<string, string> {
  return {
    "app/pages/index.ts": `export default () => "home";\n`,
    "POST /submit": `export default () => new Response("submitted");\n`,
    "GET /url": `import { getRequestURL } from "hamur/server";\nexport default (event) => new Response(getRequestURL(event).href);\n`,
    "GET /go": `import { sendRedirect } from "hamur/server";\nexport default (event) => sendRedirect(event, "https://example.com/x");\n`,
    "plugin failStart": `if (process.env.FAIL_LOAD) throw ((globalThis.__pad = "${"x".repeat(100_000)}"), new Error("a plugin failed at load"));\nexport default () => { if (process.env.FAIL_START) throw ((globalThis.__pad = "${"x".repeat(100_000)}"), new Error("a plugin failed at start")); };\n`,
  }
}

async function built(preset: "bun" | "node"): Promise<FakeApp> {
  const app = await createApp(
    files(),
    "import { defineConfig } from " +
      DEFINE_CONFIG +
      '\nexport default defineConfig(() => ({ framework: "fake", preset: "' +
      preset +
      '", server: { trustProxy: true } }));',
  )
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

for (const runtime of ["bun", "node"] as const) {
  describe("app.origin on the " + runtime + " preset", () => {
    let app: FakeApp
    beforeAll(async () => {
      app = await built(runtime)
    }, 120_000)

    test("HAMUR_ORIGIN is the origin of getRequestURL and of the origin check, and wins over x-forwarded-host", async () => {
      const served = await serveOutput(app.root, runtime, { HAMUR_ORIGIN: ORIGIN })
      try {
        expect(served.origin).toStartWith("http://127.0.0.1:")
        const post = await fetch(served.origin + "/submit", {
          method: "POST",
          body: "a=1",
          headers: { ...FORM, origin: ORIGIN },
        })
        expect([post.status, await post.text()]).toEqual([200, "submitted"])
        const url = await (await fetch(served.origin + "/url?q=1")).text()
        expect(url).toBe(ORIGIN + "/url?q=1")
        expect(new URL(url).origin).toBe(ORIGIN)
        const forwarded = await (
          await fetch(served.origin + "/url", {
            headers: { "x-forwarded-host": "evil.test", "x-forwarded-proto": "http" },
          })
        ).text()
        expect(forwarded).toBe(ORIGIN + "/url")
        const redirect = await fetch(served.origin + "/go", { redirect: "manual" })
        expect([redirect.status, redirect.headers.get("location")]).toEqual([302, ORIGIN + "/x"])
      } finally {
        await served.stop()
      }
    }, 60_000)

    test("without HAMUR_ORIGIN the same POST is refused with 403 and sendRedirect to that origin is external", async () => {
      const served = await serveOutput(app.root, runtime)
      try {
        const post = await fetch(served.origin + "/submit", {
          method: "POST",
          body: "a=1",
          headers: { ...FORM, origin: ORIGIN },
        })
        expect(post.status).toBe(403)
        expect(new URL(await (await fetch(served.origin + "/url")).text()).origin).toBe(served.origin)
        expect((await fetch(served.origin + "/go", { redirect: "manual" })).status).toBe(500)
      } finally {
        await served.stop()
      }
    }, 60_000)

    test("a HAMUR_ORIGIN with a path fails the start", async () => {
      await expect(serveOutput(app.root, runtime, { HAMUR_ORIGIN: "https://a.test/x" })).rejects.toThrow(
        'HAMUR_ORIGIN must be an origin such as "https://example.com" (got "https://a.test/x")',
      )
    }, 60_000)

    if (runtime === "node")
      test("a start error thrown on a line longer than a pipe holds prints its message and exits with 1", async () => {
        await expect(serveOutput(app.root, runtime, { FAIL_START: "1" })).rejects.toThrow(
          /exited with 1:[\s\S]*Error: a plugin failed at start/,
        )
      }, 60_000)

    if (runtime === "node")
      test("an app module that throws at load on a line longer than a pipe holds prints its message and exits with 1", async () => {
        await expect(serveOutput(app.root, runtime, { FAIL_LOAD: "1" })).rejects.toThrow(
          /exited with 1:[\s\S]*Error: a plugin failed at load/,
        )
      }, 60_000)
  })
}
