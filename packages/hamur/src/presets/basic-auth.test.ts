import { afterAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString("base64")}`
const CHALLENGE = 'Basic realm="Hamur", charset="UTF-8"'

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/admin.ts": `export default () => "<h1>admin rendered</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about rendered</h1>";`,
  "/admin/api": `export default (event) => ({ user: event.context.basicAuth?.username ?? null });`,
  "/api/open": `export default () => ({ open: true });`,
  "app/pages/exact.ts": `export default () => "<h1>exact rendered</h1>";`,
  "app/pages/lifted/open.ts": `export default () => "<h1>lifted open</h1>";`,
  "public/exact.html": "<p>exact file</p>",
  "public/exact/_search/lang~3Den/_payload.json": `{"text":"exact file"}`,
  "public/admin/secret.txt": "secret file",
  "public/open.txt": "open file",
  "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ ADMIN_PASSWORD: { default: "" } });\n`,
}

const rule = { basicAuth: { username: "admin", password: { "~env": "ADMIN_PASSWORD" } } }
const config = (
  preset: string,
  rules: Record<string, unknown> = {
    "/admin/**": rule,
    "/admin": { prerender: true },
    "/about": { prerender: true },
    "/exact": { ...rule, prerender: true },
  },
  extra = "",
) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, ${extra}routeRules: ${JSON.stringify(rules)} }));`

/** A GET sent over TCP as written: the client's URL handling does not reach the request target (`//admin/help`). */
async function rawGet(origin: string, target: string): Promise<string> {
  const { hostname, port } = new URL(origin)
  const chunks: Uint8Array[] = []
  const { promise, resolve } = Promise.withResolvers<void>()
  const socket = await Bun.connect({
    hostname,
    port: Number(port),
    socket: { data: (_socket, chunk) => void chunks.push(chunk), close: () => resolve(), error: () => resolve() },
  })
  socket.write(`GET ${target} HTTP/1.1\r\nHost: ${hostname}:${port}\r\nAccept: text/html\r\nConnection: close\r\n\r\n`)
  const timer = setTimeout(() => socket.end(), 3000)
  await promise
  clearTimeout(timer)
  return Buffer.concat(chunks).toString("latin1")
}

const running: Array<{ app?: FakeApp; served?: ServedOutput }> = []
afterAll(async () => {
  for (const { app, served } of running) {
    await served?.stop()
    await app?.cleanup()
  }
})

for (const runtime of ["bun", "node"] as const) {
  describe(`the basicAuth rule on the ${runtime} preset run by ${runtime}`, () => {
    const state: { app?: FakeApp; served?: ServedOutput } = {}
    running.push(state)
    let served: ServedOutput

    test("builds, prerenders the page under the rule and serves with the password from ADMIN_PASSWORD", async () => {
      state.app = await createApp(files, config(runtime))
      await build(await createContext({ rootDir: state.app.root }))
      expect(await Bun.file(join(state.app.root, ".output/public/admin/index.html")).text()).toContain("admin rendered")
      served = state.served = await serveOutput(state.app.root, runtime, { ADMIN_PASSWORD: "s3cret:ü" })
    })

    test("the prerendered page, a public file and an API route under the rule answer 401 without credentials", async () => {
      for (const path of [
        "/admin",
        "/admin/",
        "/admin/index.html",
        "/admin/_payload.json",
        "/admin/secret.txt",
        "/admin/api",
        "/%61dmin",
      ]) {
        const answer = await fetch(`${served.origin}${path}`, {
          headers: { accept: path.endsWith(".json") || path.endsWith("api") ? "application/json" : "text/html" },
        })
        expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
        expect(await answer.text()).not.toMatch(/admin rendered|secret file/)
      }
    })

    test("an exact-path rule also guards the files that serve its path", async () => {
      for (const path of [
        "/exact",
        "/exact/",
        "/exact/index.html",
        "/exact.html",
        "/exact/_payload.json",
        "/exact/%5Fpayload.json",
        "/exact/_payload%2Ejson",
        "/exact/_search/lang~3Den/_payload.json",
      ]) {
        const answer = await fetch(`${served.origin}${path}`, { headers: { accept: "text/html" } })
        expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
        expect(await answer.text()).not.toMatch(/exact rendered|exact file/)
      }
      const headers = { authorization: basic("admin:s3cret:ü") }
      expect(await (await fetch(`${served.origin}/exact/index.html`, { headers })).text()).toContain("exact rendered")
      expect((await fetch(`${served.origin}/exact/_payload.json`, { headers })).status).toBe(200)
    })

    test("wrong, malformed and Bearer credentials answer 401", async () => {
      for (const authorization of [
        basic("admin:wrong"),
        basic("admin:s3cret"),
        basic("admin"),
        "Basic %%%",
        "Bearer s3cret",
      ]) {
        const answer = await fetch(`${served.origin}/admin`, { headers: { authorization, accept: "text/html" } })
        expect([authorization, answer.status, answer.headers.get("www-authenticate")]).toEqual([
          authorization,
          401,
          CHALLENGE,
        ])
      }
    })

    test("the right credentials, UTF-8 and a colon in the password included, reach the page, the file and the route", async () => {
      const headers = { authorization: basic("admin:s3cret:ü") }
      const page = await fetch(`${served.origin}/admin`, { headers })
      expect([page.status, await page.text()]).toEqual([200, expect.stringContaining("admin rendered")])
      expect(await (await fetch(`${served.origin}/admin/secret.txt`, { headers })).text()).toBe("secret file")
      expect(await (await fetch(`${served.origin}/admin/api`, { headers })).json()).toEqual({ user: "admin" })
    })

    test("paths outside the rule are left alone", async () => {
      for (const path of ["/", "/about", "/open.txt", "/api/open"]) {
        const answer = await fetch(`${served.origin}${path}`)
        expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 200, null])
      }
    })
  })
}

describe("an empty path segment does not lift basicAuth on the bun preset", () => {
  const state: { app?: FakeApp; served?: ServedOutput } = {}
  running.push(state)

  test("/admin//help is served by the catch-all and gets 401; only /admin/help itself is lifted", async () => {
    const pages = {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/admin/help.ts": `export default () => "<h1>help open</h1>";`,
      "app/pages/admin/[...path].ts": `export default ({ path }) => "<h1>admin catch-all " + path.join("|") + "</h1>";`,
      "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ ADMIN_PASSWORD: { default: "" } });\n`,
    }
    state.app = await createApp(pages, config("bun", { "/admin/**": rule, "/admin/help": { basicAuth: false } }))
    await build(await createContext({ rootDir: state.app.root }))
    const served = (state.served = await serveOutput(state.app.root, "bun", { ADMIN_PASSWORD: "s3cret" }))
    const open = await fetch(`${served.origin}/admin/help`, { headers: { accept: "text/html" } })
    expect([open.status, await open.text()]).toEqual([200, expect.stringContaining("help open")])
    for (const path of ["/admin//help", "/admin/help//", "/admin/%2Fhelp"]) {
      const answer = await fetch(`${served.origin}${path}`, { headers: { accept: "text/html" } })
      expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
      expect(await answer.text()).not.toContain("catch-all")
    }
    const inside = await fetch(`${served.origin}/admin//help`, {
      headers: { accept: "text/html", authorization: basic("admin:s3cret") },
    })
    expect([inside.status, await inside.text()]).toEqual([200, expect.stringContaining("admin catch-all |help")])
    const root = await rawGet(served.origin, "//admin/help")
    expect([root.slice(9, 12), root]).toEqual(["404", expect.not.stringMatching(/help open|catch-all/)])
  })
})

describe("where the basicAuth rule can run", () => {
  async function outcome(
    preset: string,
    rules: Record<string, unknown>,
    given: Record<string, string> = files,
    extra?: string,
  ): Promise<{ error?: string; warnings: string[] }> {
    const app = await createApp(given, config(preset, rules, extra))
    const warnings: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void warnings.push(line)
    try {
      await build(await createContext({ rootDir: app.root }))
      return { warnings }
    } catch (error) {
      return { error: (error as Error).message, warnings }
    } finally {
      console.warn = warn
      await app.cleanup()
    }
  }

  const protectedRule = { "/admin/**": rule }
  const prerendered = { "/admin/**": rule, "/admin": { prerender: true } }
  const withoutPublic = Object.fromEntries(Object.entries(files).filter(([name]) => !name.startsWith("public/")))
  const notProtected = (platform: string, pattern = "/admin/**") =>
    "[hamur] " +
    diagnostic(
      "HAMUR_W2045",
      `Route rule "${pattern}" basicAuth does not protect files the ${platform} platform serves itself`,
    )

  test("a static build fails, naming the rule", async () => {
    const { error } = await outcome("static", protectedRule)
    expect(error).toContain('Route rule "/admin/**" basicAuth needs a server; the static preset has none')
  })

  for (const platform of ["vercel", "netlify"]) {
    test(`a prerendered page under the rule fails the ${platform} build`, async () => {
      const { error } = await outcome(platform, prerendered, withoutPublic)
      expect(error).toBe(
        `Route rule "/admin/**" basicAuth does not protect /admin/index.html, which the ${platform} platform serves itself; drop prerender for these paths`,
      )
    })

    test(`a page or a public/ file a rule names by its file fails the ${platform} build`, async () => {
      const page = await outcome(platform, { "/admin.html": rule, "/admin": { prerender: true } }, withoutPublic)
      expect(page.error).toBe(
        `Route rule "/admin.html" basicAuth does not protect /admin/index.html, which the ${platform} platform serves itself; drop prerender for these paths`,
      )
      const file = await outcome(
        platform,
        { "/files/:name(.*\\.pdf)": rule },
        { ...withoutPublic, "public/files/a.pdf": "x" },
      )
      expect(file.error).toBe(
        `Route rule "/files/:name(.*\\\\.pdf)" basicAuth does not protect /files/a.pdf, which the ${platform} platform serves itself; serve the file from a server route instead`,
      )
    })

    test(`a public/ file under the rule warns once per rule on ${platform}, the build goes on`, async () => {
      const { error, warnings } = await outcome(platform, protectedRule, { ...files, "public/admin/other.txt": "o" })
      expect(error).toBeUndefined()
      expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([notProtected(platform)])
    })
  }

  test("no file under the rule, no complaint on vercel and netlify", async () => {
    for (const platform of ["vercel", "netlify"]) {
      const { error, warnings } = await outcome(platform, protectedRule, withoutPublic)
      expect([platform, error, warnings.filter((line) => line.includes("basicAuth"))]).toEqual([
        platform,
        undefined,
        [],
      ])
    }
  })

  test("a prerendered page and a public/ file under the rule build on cloudflare without a warning: run_worker_first sends them to the worker", async () => {
    for (const [rules, given] of [
      [prerendered, withoutPublic],
      [protectedRule, files],
    ] as const) {
      const { error, warnings } = await outcome("cloudflare", rules, given)
      expect([error, warnings.filter((line) => line.includes("basicAuth"))]).toEqual([undefined, []])
    }
  })

  for (const platform of ["vercel", "netlify"]) {
    test(`basicAuth: false on a path lifts the ${platform} check there: its page and files are not named`, async () => {
      const rules = { "/lifted/**": rule, "/lifted/open/**": { basicAuth: false }, "/lifted/open": { prerender: true } }
      const { error, warnings } = await outcome(platform, rules, {
        ...withoutPublic,
        "public/lifted/open/extra.txt": "x",
      })
      expect([platform, error]).toEqual([platform, undefined])
      expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([])
    })

    test(`a whole-site rule warns on ${platform} about the /_hamur/ bundles the platform serves`, async () => {
      const { error, warnings } = await outcome(platform, { "/**": rule }, withoutPublic)
      expect(error).toBeUndefined()
      expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([notProtected(platform, "/**")])
    })
  }

  test("a bun build with a prerendered page is quiet", async () => {
    const { error, warnings } = await outcome("bun", prerendered)
    expect([error, warnings.filter((line) => line.includes("basicAuth"))]).toEqual([undefined, []])
  })

  test("an env name app/env.ts does not declare fails the config", async () => {
    const { "app/env.ts": _, ...undeclared } = withoutPublic
    const { error } = await outcome("bun", protectedRule, undeclared)
    expect(error).toContain(
      'routeRules["/admin/**"].basicAuth.password reads env "ADMIN_PASSWORD", which app/env.ts does not declare',
    )
  })

  test("a literal password warns at build and is not an error", async () => {
    const { error, warnings } = await outcome(
      "bun",
      { "/admin/**": { basicAuth: { username: "a", password: "literal" } } },
      withoutPublic,
      "",
    )
    expect(error).toBeUndefined()
    expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2044",
          'Route rule "/admin/**" basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")',
        ),
    ])
  })

  test("a malformed rule fails the config", async () => {
    const { error } = await outcome("bun", { "/admin/**": { basicAuth: { username: "a" } } }, withoutPublic, "")
    expect(error).toContain(
      'routeRules["/admin/**"].basicAuth must be false or { username: string, password: string | env("NAME"), realm?: string }',
    )
  })
})
